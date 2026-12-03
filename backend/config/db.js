const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
});

pool.connect()
  .then((client) => {
    console.log('Connecté avec succès à la base de données PostgreSQL (Neon)');
    client.release();
  })
  .catch((err) => {
    console.error('Erreur de connexion à PostgreSQL :', err);
  });

module.exports = pool;