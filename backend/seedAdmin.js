const bcrypt = require('bcrypt');
const pool = require('./config/db');

async function createAdmin() {
  const nom = 'Administrateur GID';
  const email = 'admin@gid-connect.cm';
  const motDePasseClair = 'AdminGID2026!'; // À personnaliser si tu le souhaites

  try {
    // 1. Génération du "sel" et hachage du mot de passe (10 tours de chiffrement)
    const saltRounds = 10;
    const motDePasseHash = await bcrypt.hash(motDePasseClair, saltRounds);

    // 2. Insertion sécurisée dans PostgreSQL (requête paramétrée $1, $2, $3 contre les injections SQL)
    const query = `
      INSERT INTO admins (nom, email, mot_de_passe_hash)
      VALUES ($1, $2, $3)
      ON CONFLICT (email) DO NOTHING
      RETURNING id, nom, email;
    `;
    const values = [nom, email, motDePasseHash];

    const result = await pool.query(query, values);

    if (result.rows.length > 0) {
      console.log('Compte administrateur créé :', result.rows[0]);
    } else {
      console.log('Cet administrateur existe déjà en base.');
    }
  } catch (error) {
    console.error('Erreur lors de la création de l’admin :', error);
  } finally {
    await pool.end(); // Ferme proprement le script
  }
}

createAdmin();