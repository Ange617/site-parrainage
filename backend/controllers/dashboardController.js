const pool = require('../config/db');

exports.getDashboardStats = async (req, res) => {
    try {
        // 1. Calcul de tous les indicateurs participants en une seule requête SQL
        const statsQuery = `
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE niveau = 1)::int AS niveau1,
        COUNT(*) FILTER (WHERE niveau = 2)::int AS niveau2,
        COUNT(*) FILTER (WHERE est_valide = TRUE)::int AS valides,
        COUNT(*) FILTER (WHERE photo_url IS NULL OR TRIM(photo_url) = '')::int AS sans_photo,
        COUNT(*) FILTER (WHERE date_naissance IS NULL)::int AS sans_date_naissance,
        COUNT(*) FILTER (WHERE niveau = 2 AND (specialite IS NULL OR TRIM(specialite) = ''))::int AS n2_sans_specialite,
        COUNT(*) FILTER (
          WHERE (photo_url IS NULL OR TRIM(photo_url) = '')
             OR date_naissance IS NULL
             OR (niveau = 2 AND (specialite IS NULL OR TRIM(specialite) = ''))
        )::int AS incomplets,
        COUNT(*) FILTER (WHERE niveau = 1 AND parrain_id IS NOT NULL)::int AS filleuls_assignes
      FROM participants;
    `;

        // 2. Récupération de l'état global du parrainage (tirage et publication)
        const paramsQuery = `
      SELECT edition, statut_tirage, resultats_publies, updated_at
      FROM parametres_evenement
      WHERE id = 1;
    `;

        const [statsResult, paramsResult] = await Promise.all([
            pool.query(statsQuery),
            pool.query(paramsQuery),
        ]);

        const stats = statsResult.rows[0];
        const params = paramsResult.rows[0];

        // Règle métier : au moins 1 parrain N2 et au moins autant de N1 que de N2
        const equilibreValide = stats.niveau2 > 0 && stats.niveau1 >= stats.niveau2;

        res.json({
            effectifs: {
                total: stats.total,
                niveau1: stats.niveau1,
                niveau2: stats.niveau2,
                equilibreValide,
            },
            qualite: {
                valides: stats.valides,
                incomplets: stats.incomplets,
                sansPhoto: stats.sans_photo,
                sansDateNaissance: stats.sans_date_naissance,
                n2SansSpecialite: stats.n2_sans_specialite,
            },
            parrainage: {
                filleulsAssignes: stats.filleuls_assignes,
                filleulsNonAssignes: stats.niveau1 - stats.filleuls_assignes,
            },
            statut: params,
        });
    } catch (error) {
        console.error('Erreur lors du chargement du tableau de bord :', error);
        res.status(500).json({ message: 'Impossible de charger les statistiques.' });
    }
};