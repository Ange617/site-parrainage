const express = require('express');
const cors = require('cors');
require('dotenv').config();
require('./config/db'); // Initialise la connexion PostgreSQL

const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const publicRoutes = require('./routes/publicRoutes');
const participantRoutes = require('./routes/participantRoutes');
const photoRoutes = require('./routes/photoRoutes');
const importRoutes = require('./routes/importRoutes');

const app = express();

// Middlewares globaux
app.use(cors()); // Autorise les requêtes depuis React
app.use(express.json()); // Permet de lire le JSON envoyé dans req.body

// Routes de l'API
app.use('/api/admin', authRoutes);
app.use('/api/admin', dashboardRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/admin/participants', participantRoutes);
app.use('/api/admin/import', importRoutes);
app.use('/api/photos', photoRoutes); // Route pour récupérer les photos des participants


// Route de test rapide
app.get('/', (req, res) => {
  res.send('API GID-CONNECT opérationnelle');
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Serveur démarré sur http://localhost:${PORT}`);
});