const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
  // Le frontend enverra le jeton dans l'en-tête : "Authorization: Bearer <token>"
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Accès refusé. Jeton manquant.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    // Vérifie la signature et la date d'expiration du jeton
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.admin = decoded; // Rend les infos de l'admin disponibles pour la suite
    next(); // Autorise le passage vers la route protégée
  } catch (error) {
    return res.status(401).json({ message: 'Session expirée ou jeton invalide.' });
  }
};