const express = require('express');
const router = express.Router();
const participantController = require('../controllers/participantController');
const authMiddleware = require('../middleware/authMiddleware');
const handlePhotoUpload = require('../middleware/uploadMiddleware');

// Toutes ces routes sont strictement réservées aux administrateurs connectés
router.use(authMiddleware);

router.get('/', participantController.getAllParticipants);
router.post('/', handlePhotoUpload, participantController.createParticipant);
router.put('/:id', handlePhotoUpload, participantController.updateParticipant);
router.patch('/:id/valider', participantController.toggleValidation);
router.delete('/:id', participantController.deleteParticipant);

module.exports = router;