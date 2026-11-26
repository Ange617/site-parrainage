const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');

// Route publique de connexion
router.post('/login', authController.login);

// Route protégée permettant au frontend de vérifier si la session est toujours valide
router.get('/me', authMiddleware, (req, res) => {
  res.json({ admin: req.admin });
});

module.exports = router;