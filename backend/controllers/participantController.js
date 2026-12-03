const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

const photosDir = path.join(__dirname, '..', 'uploads', 'photos');

// Utilitaire : supprime un fichier photo local sans planter si déjà absent
const removeLocalPhoto = (filename) => {
    if (!filename) return;
    const filePath = path.join(photosDir, path.basename(filename));
    if (fs.existsSync(filePath)) {
        fs.unlink(filePath, (err) => {
            if (err) console.error('Erreur suppression photo locale :', err);
        });
    }
};

// Utilitaire : nettoie une chaîne vide en null
const cleanText = (val) => {
    if (val === undefined || val === null) return null;
    const trimmed = String(val).trim();
    return trimmed === '' ? null : trimmed;
};

// 1. Lister les participants avec recherche et filtres combinables
exports.getAllParticipants = async (req, res) => {
    try {
        const { search, niveau, specialite, etat } = req.query;
        const conditions = [];
        const values = [];

        if (search && search.trim() !== '') {
            values.push(`%${search.trim()}%`);
            const idx = values.length;
            conditions.push(`(nom ILIKE $${idx} OR prenom ILIKE $${idx} OR email ILIKE $${idx})`);
        }

        if (niveau === '1' || niveau === '2') {
            values.push(Number(niveau));
            conditions.push(`niveau = $${values.length}`);
        }

        if (specialite && specialite.trim() !== '') {
            values.push(specialite.trim());
            conditions.push(`specialite = $${values.length}`);
        }

        if (etat === 'incomplet') {
            conditions.push(`(
        (photo_url IS NULL OR TRIM(photo_url) = '')
        OR date_naissance IS NULL
        OR (niveau = 2 AND (specialite IS NULL OR TRIM(specialite) = ''))
      )`);
        } else if (etat === 'valide') {
            conditions.push(`est_valide = TRUE`);
        } else if (etat === 'non_valide') {
            conditions.push(`est_valide = FALSE`);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

        const query = `
      SELECT id, nom, prenom, TO_CHAR(date_naissance, 'YYYY-MM-DD') AS date_naissance,
             niveau, specialite, email, telephone, photo_url, presentation,
             est_valide, parrain_id, created_at
      FROM participants
      ${whereClause}
      ORDER BY nom ASC, prenom ASC;
    `;

        // Liste distincte des spécialités existantes pour alimenter le filtre et les suggestions
        const specQuery = `
      SELECT DISTINCT specialite
      FROM participants
      WHERE specialite IS NOT NULL AND TRIM(specialite) <> ''
      ORDER BY specialite ASC;
    `;

        const [participantsResult, specResult] = await Promise.all([
            pool.query(query, values),
            pool.query(specQuery),
        ]);

        res.json({
            participants: participantsResult.rows,
            specialites: specResult.rows.map((r) => r.specialite),
        });
    } catch (error) {
        console.error('Erreur chargement participants :', error);
        res.status(500).json({ message: 'Impossible de charger la liste des participants.' });
    }
};

// 2. Créer un participant
exports.createParticipant = async (req, res) => {
    const uploadedFile = req.file ? req.file.filename : null;

    try {
        const nom = cleanText(req.body.nom);
        const prenom = cleanText(req.body.prenom);
        const niveau = Number(req.body.niveau);
        const date_naissance = cleanText(req.body.date_naissance);
        const specialite = niveau === 2 ? cleanText(req.body.specialite) : null;
        const email = cleanText(req.body.email);
        const telephone = cleanText(req.body.telephone);
        const presentation = cleanText(req.body.presentation);
        const est_valide = req.body.est_valide === 'true' || req.body.est_valide === true;

        if (!nom || !prenom || (niveau !== 1 && niveau !== 2)) {
            removeLocalPhoto(uploadedFile);
            return res.status(400).json({
                message: 'Le nom, le prénom et le niveau (1 ou 2) sont obligatoires.',
            });
        }

        const result = await pool.query(
            `INSERT INTO participants
        (nom, prenom, date_naissance, niveau, specialite, email, telephone, photo_url, presentation, est_valide)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, nom, prenom, TO_CHAR(date_naissance, 'YYYY-MM-DD') AS date_naissance,
                 niveau, specialite, email, telephone, photo_url, presentation, est_valide, parrain_id;`,
            [nom, prenom, date_naissance, niveau, specialite, email, telephone, uploadedFile, presentation, est_valide]
        );

        res.status(201).json({
            message: 'Participant ajouté avec succès.',
            participant: result.rows[0],
        });
    } catch (error) {
        removeLocalPhoto(uploadedFile);
        console.error('Erreur création participant :', error);
        res.status(500).json({ message: 'Impossible d’enregistrer le participant.' });
    }
};

// 3. Modifier un participant
exports.updateParticipant = async (req, res) => {
    const { id } = req.params;
    const newUploadedFile = req.file ? req.file.filename : null;

    try {
        const existingResult = await pool.query('SELECT * FROM participants WHERE id = $1', [id]);
        if (existingResult.rows.length === 0) {
            removeLocalPhoto(newUploadedFile);
            return res.status(404).json({ message: 'Participant introuvable.' });
        }
        const existing = existingResult.rows[0];

        const nom = cleanText(req.body.nom);
        const prenom = cleanText(req.body.prenom);
        const niveau = Number(req.body.niveau);
        const date_naissance = cleanText(req.body.date_naissance);
        const specialite = niveau === 2 ? cleanText(req.body.specialite) : null;
        const email = cleanText(req.body.email);
        const telephone = cleanText(req.body.telephone);
        const presentation = cleanText(req.body.presentation);
        const est_valide = req.body.est_valide === 'true' || req.body.est_valide === true;

        if (!nom || !prenom || (niveau !== 1 && niveau !== 2)) {
            removeLocalPhoto(newUploadedFile);
            return res.status(400).json({
                message: 'Le nom, le prénom et le niveau (1 ou 2) sont obligatoires.',
            });
        }

        // Si le niveau change de 1 vers 2, on efface parrain_id pour respecter chk_n2_sans_parrain
        const parrainId = niveau === 2 ? null : existing.parrain_id;
        const photoUrl = newUploadedFile || existing.photo_url;

        const result = await pool.query(
            `UPDATE participants
       SET nom = $1, prenom = $2, date_naissance = $3, niveau = $4, specialite = $5,
           email = $6, telephone = $7, photo_url = $8, presentation = $9,
           est_valide = $10, parrain_id = $11
       WHERE id = $12
       RETURNING id, nom, prenom, TO_CHAR(date_naissance, 'YYYY-MM-DD') AS date_naissance,
                 niveau, specialite, email, telephone, photo_url, presentation, est_valide, parrain_id;`,
            [nom, prenom, date_naissance, niveau, specialite, email, telephone, photoUrl, presentation, est_valide, parrainId, id]
        );

        // Si une nouvelle photo a remplacé l'ancienne, on supprime l'ancienne du disque
        if (newUploadedFile && existing.photo_url) {
            removeLocalPhoto(existing.photo_url);
        }

        res.json({
            message: 'Participant mis à jour avec succès.',
            participant: result.rows[0],
        });
    } catch (error) {
        removeLocalPhoto(newUploadedFile);
        console.error('Erreur modification participant :', error);
        res.status(500).json({ message: 'Impossible de modifier le participant.' });
    }
};

// 4. Basculer rapidement l'état de validation (est_valide)
exports.toggleValidation = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query(
            `UPDATE participants
       SET est_valide = NOT est_valide
       WHERE id = $1
       RETURNING id, est_valide;`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Participant introuvable.' });
        }

        res.json({
            message: result.rows[0].est_valide ? 'Dossier validé.' : 'Validation retirée.',
            participant: result.rows[0],
        });
    } catch (error) {
        console.error('Erreur bascule validation :', error);
        res.status(500).json({ message: 'Impossible de modifier le statut de validation.' });
    }
};

// 5. Supprimer un participant
exports.deleteParticipant = async (req, res) => {
    try {
        const { id } = req.params;

        // Garde-fou : empêcher la suppression si le tirage est déjà verrouillé
        const paramRes = await pool.query('SELECT statut_tirage FROM parametres_evenement WHERE id = 1');
        if (paramRes.rows[0]?.statut_tirage === 'verrouille') {
            return res.status(409).json({
                message: 'Suppression impossible : le tirage au sort est actuellement verrouillé.',
            });
        }

        const result = await pool.query(
            'DELETE FROM participants WHERE id = $1 RETURNING id, photo_url;',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Participant introuvable.' });
        }

        removeLocalPhoto(result.rows[0].photo_url);
        res.json({ message: 'Participant supprimé avec succès.' });
    } catch (error) {
        console.error('Erreur suppression participant :', error);
        res.status(500).json({ message: 'Impossible de supprimer le participant.' });
    }
};