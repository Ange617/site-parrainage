const pool = require('../config/db');

exports.getPublicStatus = async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT edition, resultats_publies FROM parametres_evenement WHERE id = 1'
        );

        if (result.rows.length === 0) {
            return res.json({ edition: '2026-2027', resultats_publies: false });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Erreur lors de la récupération du statut public :', error);
        res.status(500).json({ message: 'Impossible de vérifier le statut de la cérémonie.' });
    }
};