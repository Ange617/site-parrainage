const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const authMiddleware = require('../middleware/authMiddleware');

// Route strictement protégée par le middleware JWT
router.get('/dashboard', authMiddleware, dashboardController.getDashboardStats);

module.exports = router;