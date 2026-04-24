const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');

// ─── Login ───────────────────────────────────
const login = async (req, res) => {
  try {
    const { email, motDePasse } = req.body;
    if (!email || !motDePasse) {
      return res.status(400).json({ success: false, message: 'Email et mot de passe requis' });
    }

    const utilisateur = await prisma.utilisateur.findUnique({
      where: { email },
      include: {
        agent: {
          include: {
            brigade: {
              include: { bureau: true }
            }
          }
        }
      }
    });

    if (!utilisateur || !utilisateur.actif) {
      return res.status(401).json({ success: false, message: 'Email ou mot de passe incorrect' });
    }

    const motDePasseValide = await bcrypt.compare(motDePasse, utilisateur.motDePasse);
    if (!motDePasseValide) {
      return res.status(401).json({ success: false, message: 'Email ou mot de passe incorrect' });
    }

    const token = jwt.sign(
      { id: utilisateur.id, role: utilisateur.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    const { motDePasse: _, ...userSansMotDePasse } = utilisateur;

    res.json({
      success: true,
      data: {
        token,
        utilisateur: userSansMotDePasse
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};

// ─── Profil connecté (détails complets) ──────
const getMe = async (req, res) => {
  try {
    const utilisateur = await prisma.utilisateur.findUnique({
      where: { id: req.user.id },
      select: {
        id: true, nom: true, prenom: true, email: true,
        role: true, telephone: true, actif: true, createdAt: true,
        // Infos agent (si AGENT ou CHEF_BRIGADE)
        agent: {
          include: {
            brigade: {
              include: {
                bureau: { select: { id: true, nom: true, description: true } },
                chef: { select: { id: true, nom: true, prenom: true } },
                _count: { select: { agents: true, ordresMission: true } }
              }
            }
          }
        },
        // Bureau dirigé (si CHEF_BUREAU)
        bureauDirige: {
          include: {
            brigades: {
              include: {
                chef: { select: { id: true, nom: true, prenom: true } },
                _count: { select: { agents: true, ordresMission: true } }
              }
            },
            _count: { select: { brigades: true } }
          }
        },
        // Brigade dirigée (si CHEF_BRIGADE)
        brigadeDirigee: {
          include: {
            bureau: { select: { id: true, nom: true } },
            agents: {
              include: { utilisateur: { select: { nom: true, prenom: true } } }
            },
            _count: { select: { agents: true, ordresMission: true } }
          }
        }
      }
    });
    res.json({ success: true, data: utilisateur });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};

// ─── Changer mot de passe ────────────────────
const changerMotDePasse = async (req, res) => {
  try {
    const { ancienMotDePasse, nouveauMotDePasse } = req.body;
    const utilisateur = await prisma.utilisateur.findUnique({ where: { id: req.user.id } });

    const valide = await bcrypt.compare(ancienMotDePasse, utilisateur.motDePasse);
    if (!valide) {
      return res.status(400).json({ success: false, message: 'Ancien mot de passe incorrect' });
    }

    const hash = await bcrypt.hash(nouveauMotDePasse, 12);
    await prisma.utilisateur.update({
      where: { id: req.user.id },
      data: { motDePasse: hash }
    });

    res.json({ success: true, message: 'Mot de passe modifié avec succès' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};

module.exports = { login, getMe, changerMotDePasse };