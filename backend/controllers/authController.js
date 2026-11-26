const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

exports.login = async (req, res) => {
  const { email, password } = req.body;

  // 1. Validation de base des champs reçus
  if (!email || !password) {
    return res.status(400).json({ message: 'Veuillez renseigner l’email et le mot de passe.' });
  }

  try {
    // 2. Recherche de l'administrateur par email
    const result = await pool.query('SELECT * FROM admins WHERE email = $1', [email]);
    const admin = result.rows[0];

    // Message volontairement générique pour ne pas indiquer si l'email existe ou non
    if (!admin) {
      return res.status(401).json({ message: 'Identifiants incorrects.' });
    }

    // 3. Comparaison sécurisée du mot de passe saisi avec le hash en base
    const isMatch = await bcrypt.compare(password, admin.mot_de_passe_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Identifiants incorrects.' });
    }

    // 4. Création du jeton JWT signé avec notre clé secrète (.env)
    const token = jwt.sign(
      { id: admin.id, email: admin.email, nom: admin.nom },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    // 5. Renvoi du jeton et des infos non sensibles au frontend
    res.json({
      message: 'Connexion réussie',
      token,
      admin: {
        id: admin.id,
        nom: admin.nom,
        email: admin.email,
      },
    });
  } catch (error) {
    console.error('Erreur lors de la connexion :', error);
    res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};