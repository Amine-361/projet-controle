const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');

// ─── Vérification JWT ────────────────────────
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Token manquant' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const utilisateur = await prisma.utilisateur.findUnique({
      where: { id: decoded.id },
      include: { agent: { include: { brigade: { include: { bureau: true } } } } }
    });

    if (!utilisateur || !utilisateur.actif) {
      return res.status(401).json({ success: false, message: 'Utilisateur inactif ou introuvable' });
    }

    req.user = utilisateur;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Token invalide ou expiré' });
  }
};

// ─── Vérification des rôles ──────────────────
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Accès refusé — permissions insuffisantes'
      });
    }
    next();
  };
};

// ─── Raccourcis de rôles ─────────────────────
const isChefService  = authorize('CHEF_SERVICE');
const isChefBureau   = authorize('CHEF_SERVICE', 'CHEF_BUREAU');
const isChefBrigade  = authorize('CHEF_SERVICE', 'CHEF_BUREAU', 'CHEF_BRIGADE');
const isAgent        = authorize('CHEF_SERVICE', 'CHEF_BUREAU', 'CHEF_BRIGADE', 'AGENT');

// ─── Chef Bureau: accès à ses brigades seulement ─
const checkBureauAccess = async (req, res, next) => {
  if (req.user.role === 'CHEF_SERVICE') return next();
  if (req.user.role !== 'CHEF_BUREAU') {
    return res.status(403).json({ success: false, message: 'Accès refusé' });
  }
  // Vérifier que la brigade appartient au bureau du chef
  const brigadeId = req.params.brigadeId || req.body.brigadeId;
  if (brigadeId) {
    const brigade = await prisma.brigade.findUnique({ where: { id: brigadeId } });
    const bureau  = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
    if (!bureau || brigade?.bureauId !== bureau.id) {
      return res.status(403).json({ success: false, message: 'Cette brigade ne vous appartient pas' });
    }
  }
  next();
};

// ─── Chef Brigade: accès terrain (double rôle) ─
// Quand un chef de brigade est assigné à une mission active → droits agent
const isEnTerrain = async (req, res, next) => {
  const user = req.user;
  // Agent classique → OK
  if (user.role === 'AGENT') return next();
  // Chef de brigade → vérifier s'il est dans une mission active
  if (user.role === 'CHEF_BRIGADE') {
    const agent = await prisma.agent.findUnique({
      where: { utilisateurId: user.id },
      include: {
        missionAgents: {
          include: {
            ordreMission: true
          }
        }
      }
    });
    const missionActive = agent?.missionAgents?.some(
      ma => ma.ordreMission.statut === 'EN_COURS'
    );
    if (missionActive) return next();
    return res.status(403).json({
      success: false,
      message: 'Chef de brigade: vous devez être assigné à une mission active pour effectuer cette action sur le terrain'
    });
  }
  if (['CHEF_SERVICE', 'CHEF_BUREAU'].includes(user.role)) return next();
  return res.status(403).json({ success: false, message: 'Accès refusé' });
};

module.exports = {
  authenticate,
  authorize,
  isChefService,
  isChefBureau,
  isChefBrigade,
  isAgent,
  isEnTerrain,
  checkBureauAccess,
};
