const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

router.get('/:filename', async (req, res) => {
    try {
        // 1. Vérifier si les résultats sont officiellement publiés
        const statusResult = await pool.query(
            'SELECT resultats_publies FROM parametres_evenement WHERE id = 1'
        );
        const isPublished = statusResult.rows[0]?.resultats_publies === true;

        // 2. Si non publié, exiger un jeton administrateur valide
        if (!isPublished) {
            const authHeader = req.headers.authorization;
            const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
            const token = bearerToken || req.query.token;

            if (!token) {
                return res.status(403).json({ message: 'Accès refusé avant la publication officielle.' });
            }

            try {
                jwt.verify(token, process.env.JWT_SECRET);
            } catch {
                return res.status(401).json({ message: 'Jeton invalide ou expiré.' });
            }
        }

        // 3. Sécuriser le nom du fichier et vérifier son existence
        const safeFilename = path.basename(req.params.filename);
        const filePath = path.join(__dirname, '..', 'uploads', 'photos', safeFilename);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ message: 'Photo introuvable.' });
        }

        res.sendFile(filePath);
    } catch (error) {
        console.error('Erreur lors de la récupération de la photo :', error);
        res.status(500).json({ message: 'Impossible de charger la photo.' });
    }
});

module.exports = router;