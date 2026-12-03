const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');
const pool = require('../config/db');

const photosDir = path.join(__dirname, '..', 'uploads', 'photos');

// Garantit l'existence du dossier local des photos
if (!fs.existsSync(photosDir)) {
  fs.mkdirSync(photosDir, { recursive: true });
}

// Normalise une chaîne (minuscules + suppression des accents) pour comparer facilement
const normalizeText = (value) => {
  if (!value) return '';
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
};

const cleanText = (value) => {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
};

// Détecte automatiquement si le CSV utilise la virgule (Google Sheets) ou le point-virgule (Excel FR)
const detectDelimiter = (csvText) => {
  const firstLine = csvText.split(/\r?\n/)[0] || '';
  const commas = (firstLine.match(/,/g) || []).length;
  const semicolons = (firstLine.match(/;/g) || []).length;
  return semicolons > commas ? ';' : ',';
};

// Associe les intitulés exacts de ton Google Forms aux champs internes de GID-CONNECT
const mapHeaders = (headers) => {
  const mapping = {};

  for (const rawHeader of headers) {
    const h = normalizeText(rawHeader).replace(/\s+/g, ' ');

    // IMPORTANT : vérifier "filiere / specialite" AVANT "niveau" car l'intitulé contient "niveaux 2"
    if (h.includes('filiere') || h.includes('specialite') || h.includes('option')) {
      mapping.specialite = rawHeader;
    } else if (h.includes('prenom')) {
      mapping.prenom = rawHeader;
    } else if (/\bnoms?\b/.test(h) || h.includes('nom(s)') || h.includes('nom de famille')) {
      mapping.nom = rawHeader;
    } else if (h.includes('naissance')) {
      mapping.date_naissance = rawHeader;
    } else if (h.includes('photo') || h.includes('portrait') || h.includes('image')) {
      mapping.photo_source = rawHeader;
    } else if (
      h.includes('decrir') ||
      h.includes('presentation') ||
      h.includes('description') ||
      h.includes('quelques mots')
    ) {
      mapping.presentation = rawHeader;
    } else if (h.includes('telephone') || h.includes('phone') || h.includes('whatsapp') || h === 'tel') {
      mapping.telephone = rawHeader;
    } else if (h.includes('email') || h.includes('e-mail') || h.includes('mail')) {
      mapping.email = rawHeader;
    } else if (h.includes('niveau')) {
      mapping.niveau = rawHeader;
    }
  }

  return mapping;
};

// Convertit "Niveau 1", "L2", "2", etc. en entier 1 ou 2
const parseNiveau = (rawValue) => {
  const text = normalizeText(rawValue);
  if (!text) return null;
  if (text === '1' || text.includes('1') || text.includes('filleul')) return 1;
  if (text === '2' || text.includes('2') || text.includes('parrain')) return 2;
  return null;
};

// Convertit JJ/MM/AAAA (Google Forms FR) ou AAAA-MM-JJ en format SQL YYYY-MM-DD
const parseDateToISO = (rawValue) => {
  const cleaned = cleanText(rawValue);
  if (!cleaned) return { iso: null, invalid: false };

  let year, month, day;

  // Format YYYY-MM-DD ou YYYY/MM/DD
  const isoMatch = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  // Format DD/MM/YYYY ou DD-MM-YYYY (ou M/D/YYYY si export anglophone)
  const frMatch = cleaned.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (frMatch) {
    const p1 = Number(frMatch[1]);
    const p2 = Number(frMatch[2]);
    year = Number(frMatch[3]);
    // Si le 2e nombre dépasse 12, c'est un format américain M/D/YYYY
    if (p2 > 12 && p1 <= 12) {
      month = p1;
      day = p2;
    } else {
      day = p1;
      month = p2;
    }
  } else {
    return { iso: null, invalid: true };
  }

  if (year < 1950 || year > new Date().getFullYear() || month < 1 || month > 12 || day < 1 || day > 31) {
    return { iso: null, invalid: true };
  }

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    return { iso: null, invalid: true };
  }

  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return { iso: `${year}-${mm}-${dd}`, invalid: false };
};

// Extrait le premier lien valide (Google Drive ou URL directe) depuis la cellule Google Forms
const extractPhotoUrl = (rawValue) => {
  const cleaned = cleanText(rawValue);
  if (!cleaned) return null;
  // Google Forms sépare plusieurs fichiers par une virgule : on prend le premier lien
  const firstLink = cleaned.split(',')[0].trim();
  return firstLink.startsWith('http://') || firstLink.startsWith('https://') ? firstLink : null;
};

// Extrait l'identifiant d'un fichier Google Drive (/open?id=..., /file/d/.../view, /uc?id=...)
const extractGoogleDriveId = (url) => {
  if (!url) return null;
  const queryIdMatch = url.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (queryIdMatch) return queryIdMatch[1];

  const pathIdMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (pathIdMatch) return pathIdMatch[1];

  return null;
};

// Télécharge la photo depuis Google Drive (ou lien direct) et la stocke dans backend/uploads/photos/
const downloadRemotePhoto = async (sourceUrl) => {
  if (!sourceUrl) return { filename: null, warning: null };

  const driveId = extractGoogleDriveId(sourceUrl);
  const downloadUrl = driveId
    ? `https://drive.google.com/uc?export=download&id=${driveId}`
    : sourceUrl;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000); // 15 secondes max par image

  try {
    const response = await fetch(downloadUrl, {
      redirect: 'follow',
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        filename: null,
        warning: `Téléchargement refusé (HTTP ${response.status}). Vérifiez le partage temporaire du dossier Drive.`,
      };
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    let ext = null;
    if (contentType.includes('image/jpeg') || contentType.includes('image/jpg')) {
      ext = '.jpg';
    } else if (contentType.includes('image/png')) {
      ext = '.png';
    } else if (contentType.includes('image/webp')) {
      ext = '.webp';
    } else {
      return {
        filename: null,
        warning:
          'Image non récupérable (dossier Google Drive encore privé ou format non supporté : utilisez JPG, PNG ou WebP).',
      };
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length === 0) {
      return { filename: null, warning: 'Le fichier image téléchargé est vide.' };
    }
    if (buffer.length > 3 * 1024 * 1024) {
      return { filename: null, warning: 'La photo dépasse la limite de 3 Mo.' };
    }

    const filename = `import-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    fs.writeFileSync(path.join(photosDir, filename), buffer);

    return { filename, warning: null };
  } catch (err) {
    return {
      filename: null,
      warning:
        err.name === 'AbortError'
          ? 'Délai dépassé lors du téléchargement de la photo.'
          : 'Erreur réseau lors du téléchargement de la photo.',
    };
  } finally {
    clearTimeout(timeout);
  }
};

// Charge les empreintes des participants existants en base pour détecter les doublons
const loadExistingKeys = async () => {
  const result = await pool.query('SELECT nom, prenom, niveau, email FROM participants');
  const existingEmails = new Set();
  const existingIdentities = new Set();

  for (const row of result.rows) {
    if (row.email) existingEmails.add(normalizeText(row.email));
    existingIdentities.add(`${normalizeText(row.nom)}|${normalizeText(row.prenom)}|${row.niveau}`);
  }

  return { existingEmails, existingIdentities };
};

// 1. ANALYSE ET APERÇU DU CSV (aucune écriture en base ni sur le disque)
exports.previewCsvImport = async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ message: 'Aucun fichier CSV n’a été envoyé.' });
    }

    const csvText = req.file.buffer.toString('utf-8');
    const delimiter = detectDelimiter(csvText);

    let records;
    try {
      records = parse(csvText, {
        columns: true,
        skip_empty_lines: true,
        bom: true,
        trim: true,
        relax_column_count: true,
        delimiter,
      });
    } catch (parseErr) {
      return res.status(400).json({
        message: `Le fichier CSV est mal formaté : ${parseErr.message}`,
      });
    }

    if (records.length === 0) {
      return res.status(400).json({ message: 'Le fichier CSV ne contient aucune ligne de données.' });
    }

    const headers = Object.keys(records[0]);
    const mapping = mapHeaders(headers);

    const manquantes = [];
    if (!mapping.nom) manquantes.push('Nom');
    if (!mapping.prenom) manquantes.push('Prénom');
    if (!mapping.niveau) manquantes.push('Niveau');

    if (manquantes.length > 0) {
      return res.status(400).json({
        message: `Colonne(s) indispensable(s) introuvable(s) : ${manquantes.join(', ')}. Colonnes lues : ${headers.join(' | ')}`,
        colonnesDetectees: mapping,
      });
    }

    const { existingEmails, existingIdentities } = await loadExistingKeys();
    const seenEmailsInCsv = new Set();
    const seenIdentitiesInCsv = new Set();

    const rows = records.map((record, index) => {
      const lineNumber = index + 2; // +2 car la ligne 1 contient les en-têtes
      const nom = cleanText(record[mapping.nom]);
      const prenom = cleanText(record[mapping.prenom]);
      const niveau = parseNiveau(record[mapping.niveau]);
      const rawDate = mapping.date_naissance ? record[mapping.date_naissance] : null;
      const { iso: date_naissance, invalid: invalidDate } = parseDateToISO(rawDate);
      const rawSpec = mapping.specialite ? cleanText(record[mapping.specialite]) : null;
      const specialite = niveau === 2 ? rawSpec : null; // Jamais de spécialité pour Niveau 1
      const email = mapping.email ? cleanText(record[mapping.email]) : null;
      const telephone = mapping.telephone ? cleanText(record[mapping.telephone]) : null;
      const presentation = mapping.presentation ? cleanText(record[mapping.presentation]) : null;
      const photo_source = mapping.photo_source ? extractPhotoUrl(record[mapping.photo_source]) : null;

      const errors = [];
      const warnings = [];

      if (!nom) errors.push('Nom manquant');
      if (!prenom) errors.push('Prénom manquant');
      if (!niveau) errors.push('Niveau invalide (attendu : 1 ou 2)');

      // Détection des doublons (base Neon + intérieur du fichier CSV)
      const normEmail = email ? normalizeText(email) : null;
      const identityKey = nom && prenom && niveau ? `${normalizeText(nom)}|${normalizeText(prenom)}|${niveau}` : null;

      if (normEmail && existingEmails.has(normEmail)) {
        errors.push('Doublon : cette adresse e-mail existe déjà en base');
      } else if (identityKey && existingIdentities.has(identityKey)) {
        errors.push('Doublon : ce participant existe déjà en base');
      } else if (normEmail && seenEmailsInCsv.has(normEmail)) {
        errors.push('Doublon dans le fichier CSV (e-mail en double)');
      } else if (identityKey && seenIdentitiesInCsv.has(identityKey)) {
        errors.push('Doublon dans le fichier CSV (même nom, prénom et niveau)');
      }

      if (errors.length === 0) {
        if (normEmail) seenEmailsInCsv.add(normEmail);
        if (identityKey) seenIdentitiesInCsv.add(identityKey);
      }

      // Avertissements qualité (non bloquants)
      if (invalidDate) {
        warnings.push(`Format de date non reconnu ("${rawDate}")`);
      } else if (!date_naissance) {
        warnings.push('Date de naissance manquante');
      }

      if (niveau === 2 && !specialite) {
        warnings.push('Filière / spécialité manquante (Niveau 2)');
      }

      if (!photo_source) {
        warnings.push('Lien photo manquant');
      }

      let statut = 'pret';
      if (errors.length > 0) statut = 'erreur';
      else if (warnings.length > 0) statut = 'incomplet';

      return {
        lineNumber,
        statut,
        errors,
        warnings,
        data: {
          nom,
          prenom,
          date_naissance,
          niveau,
          specialite,
          email,
          telephone,
          presentation,
          photo_source,
        },
      };
    });

    const summary = {
      total: rows.length,
      prets: rows.filter((r) => r.statut === 'pret').length,
      incomplets: rows.filter((r) => r.statut === 'incomplet').length,
      erreurs: rows.filter((r) => r.statut === 'erreur').length,
    };

    res.json({
      mapping,
      summary,
      rows,
    });
  } catch (error) {
    console.error('Erreur lors de l’aperçu CSV :', error);
    res.status(500).json({ message: 'Impossible d’analyser le fichier CSV.' });
  }
};

// 2. CONFIRMATION : téléchargement local des photos Drive + insertion transactionnelle
exports.confirmCsvImport = async (req, res) => {
  const { participants } = req.body;

  if (!Array.isArray(participants) || participants.length === 0) {
    return res.status(400).json({ message: 'Aucun participant valide à importer.' });
  }

  const savedPhotoFiles = [];
  const photoWarnings = [];
  const readyToInsert = [];
  let skippedDuplicates = 0;

  try {
    // Re-vérification défensive des doublons contre Neon avant d'insérer
    const { existingEmails, existingIdentities } = await loadExistingKeys();

    for (const item of participants) {
      const nom = cleanText(item.nom);
      const prenom = cleanText(item.prenom);
      const niveau = Number(item.niveau);
      if (!nom || !prenom || (niveau !== 1 && niveau !== 2)) continue;

      const email = cleanText(item.email);
      const normEmail = email ? normalizeText(email) : null;
      const identityKey = `${normalizeText(nom)}|${normalizeText(prenom)}|${niveau}`;

      if ((normEmail && existingEmails.has(normEmail)) || existingIdentities.has(identityKey)) {
        skippedDuplicates++;
        continue;
      }

      if (normEmail) existingEmails.add(normEmail);
      existingIdentities.add(identityKey);

      // Téléchargement local de la photo Google Drive avant la transaction SQL
      let localPhotoFilename = null;
      if (item.photo_source) {
        const downloadResult = await downloadRemotePhoto(item.photo_source);
        if (downloadResult.filename) {
          localPhotoFilename = downloadResult.filename;
          savedPhotoFiles.push(localPhotoFilename);
        } else if (downloadResult.warning) {
          photoWarnings.push({
            participant: `${prenom} ${nom}`,
            message: downloadResult.warning,
          });
        }
      }

      readyToInsert.push({
        nom,
        prenom,
        date_naissance: cleanText(item.date_naissance),
        niveau,
        specialite: niveau === 2 ? cleanText(item.specialite) : null,
        email,
        telephone: cleanText(item.telephone),
        photo_url: localPhotoFilename,
        presentation: cleanText(item.presentation),
      });
    }

    if (readyToInsert.length === 0) {
      return res.status(409).json({
        message: 'Aucun nouveau participant importé (toutes les lignes sélectionnées existent déjà).',
      });
    }

    // Insertion atomique dans PostgreSQL (Neon)
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      for (const p of readyToInsert) {
        await client.query(
          `INSERT INTO participants
            (nom, prenom, date_naissance, niveau, specialite, email, telephone, photo_url, presentation, est_valide)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, FALSE)`,
          [
            p.nom,
            p.prenom,
            p.date_naissance,
            p.niveau,
            p.specialite,
            p.email,
            p.telephone,
            p.photo_url,
            p.presentation,
          ]
        );
      }

      await client.query('COMMIT');
    } catch (dbErr) {
      await client.query('ROLLBACK');
      throw dbErr;
    } finally {
      client.release();
    }

    res.status(201).json({
      message: `${readyToInsert.length} participant(s) importé(s) avec succès.`,
      rapport: {
        importes: readyToInsert.length,
        photosTelechargees: savedPhotoFiles.length,
        doublonsIgnores: skippedDuplicates,
        alertesPhotos: photoWarnings,
      },
    });
  } catch (error) {
    // Nettoyage des photos téléchargées si la transaction SQL a échoué
    for (const filename of savedPhotoFiles) {
      const fullPath = path.join(photosDir, filename);
      if (fs.existsSync(fullPath)) {
        fs.unlink(fullPath, () => { });
      }
    }
    console.error('Erreur lors de la confirmation de l’import CSV :', error);
    res.status(500).json({ message: 'Échec de l’enregistrement des participants en base.' });
  }
};