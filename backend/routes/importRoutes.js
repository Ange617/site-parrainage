const express = require('express');
const router = express.Router();
const multer = require('multer');
const importController = require('../controllers/importController');
const authMiddleware = require('../middleware/authMiddleware');

// Stockage en mémoire vive pour le fichier CSV (5 Mo max)
const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const isCsv =
      file.originalname.toLowerCase().endsWith('.csv') ||
      file.mimetype.includes('csv') ||
      file.mimetype === 'text/plain' ||
      file.mimetype === 'application/vnd.ms-excel';

    if (isCsv) {
      cb(null, true);
    } else {
      cb(new Error('Veuillez sélectionner un fichier au format .csv.'), false);
    }
  },
});

const handleCsvUpload = (req, res, next) => {
  csvUpload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message });
    }
    next();
  });
};

// Routes strictement réservées aux administrateurs connectés
router.use(authMiddleware);

router.post('/apercu', handleCsvUpload, importController.previewCsvImport);
router.post('/confirmer', importController.confirmCsvImport);

module.exports = router;