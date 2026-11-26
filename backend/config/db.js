const { Pool } = require('pg');
require('dotenv').config();

// Création d'un pool de connexions avec les paramètres du fichier .env
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

// Vérification immédiate de la connexion au démarrage
pool.connect((err, client, release) => {
  if (err) {
    console.error('Erreur de connexion à PostgreSQL :', err.stack);
  } else {
    console.log('Connecté avec succès à la base de données gid_connect');
    release(); // Libère la connexion pour le pool
  }
});

module.exports = pool;