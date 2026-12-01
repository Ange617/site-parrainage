-- Table principale des étudiants (filleuls Niveau 1 et parrains Niveau 2)
CREATE TABLE IF NOT EXISTS participants (
    id SERIAL PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    date_naissance DATE,
    niveau SMALLINT NOT NULL CHECK (niveau IN (1, 2)),
    specialite VARCHAR(150),
    email VARCHAR(150),
    telephone VARCHAR(50),
    photo_url TEXT,
    presentation TEXT,
    est_valide BOOLEAN NOT NULL DEFAULT FALSE,
    parrain_id INTEGER REFERENCES participants(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    -- 1. Un étudiant de Niveau 1 ne peut jamais avoir de spécialité
    CONSTRAINT chk_n1_sans_specialite CHECK (niveau = 2 OR specialite IS NULL),
    -- 2. Un étudiant de Niveau 2 ne peut jamais être assigné comme filleul d'un autre
    CONSTRAINT chk_n2_sans_parrain CHECK (niveau = 1 OR parrain_id IS NULL)
);

-- Table unique de configuration pour l'édition 2026-2027
CREATE TABLE IF NOT EXISTS parametres_evenement (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    edition VARCHAR(20) NOT NULL DEFAULT '2026-2027',
    statut_tirage VARCHAR(30) NOT NULL DEFAULT 'non_effectue'
        CHECK (statut_tirage IN ('non_effectue', 'brouillon', 'verrouille')),
    resultats_publies BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Initialisation de la ligne par défaut (confidentiel avant la cérémonie)
INSERT INTO parametres_evenement (id, edition, statut_tirage, resultats_publies)
VALUES (1, '2026-2027', 'non_effectue', FALSE)
ON CONFLICT (id) DO NOTHING;