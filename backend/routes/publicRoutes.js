const express = require('express');
const router = express.Router();
const publicController = require('../controllers/publicController');

// Route publique en lecture seule (aucune donnée personnelle exposée)
router.get('/statut', publicController.getPublicStatus);

module.exports = router;