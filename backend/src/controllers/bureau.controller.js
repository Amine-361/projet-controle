const prisma = require('../config/prisma');

// ─── GET tous les bureaux ────────────────────
const getTousBureaux = async (req, res) => {
  try {
    const bureaux = await prisma.bureau.findMany({
      include: {
        chef: { select: { id: true, nom: true, prenom: true, email: true } },
        brigades: {
          include: {
            chef: { select: { id: true, nom: true, prenom: true } },
            _count: { select: { agents: true } }
          }
        },
        _count: { select: { brigades: true } }
      },
      orderBy: { nom: 'asc' }
    });
    res.json({ success: true, data: bureaux });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET un bureau ───────────────────────────
const getBureau = async (req, res) => {
  try {
    const bureau = await prisma.bureau.findUnique({
      where: { id: req.params.id },
      include: {
        chef: { select: { id: true, nom: true, prenom: true, email: true } },
        brigades: {
          include: {
            chef: { select: { id: true, nom: true, prenom: true } },
            agents: {
              include: {
                utilisateur: { select: { nom: true, prenom: true, email: true } }
              }
            }
          }
        }
      }
    });
    if (!bureau) return res.status(404).json({ success: false, message: 'Bureau introuvable' });
    res.json({ success: true, data: bureau });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST créer un bureau ────────────────────
const creerBureau = async (req, res) => {
  try {
    const { nom, description, chefId } = req.body;
    if (!nom) return res.status(400).json({ success: false, message: 'Nom requis' });

    const bureau = await prisma.bureau.create({
      data: { nom, description, chefId: chefId || null },
      include: {
        chef: { select: { id: true, nom: true, prenom: true } }
      }
    });
    res.status(201).json({ success: true, data: bureau, message: 'Bureau créé avec succès' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PUT modifier un bureau ──────────────────
const modifierBureau = async (req, res) => {
  try {
    const { nom, description, chefId, actif } = req.body;
    const bureau = await prisma.bureau.update({
      where: { id: req.params.id },
      data: {
        ...(nom !== undefined && { nom }),
        ...(description !== undefined && { description }),
        ...(chefId !== undefined && { chefId }),
        ...(actif !== undefined && { actif }),
      },
      include: {
        chef: { select: { id: true, nom: true, prenom: true } },
        _count: { select: { brigades: true } }
      }
    });
    res.json({ success: true, data: bureau, message: 'Bureau modifié avec succès' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── DELETE supprimer un bureau ──────────────
const supprimerBureau = async (req, res) => {
  try {
    // Vérifier s'il a des brigades actives
    const count = await prisma.brigade.count({
      where: { bureauId: req.params.id, actif: true }
    });
    if (count > 0) {
      return res.status(400).json({
        success: false,
        message: `Impossible de supprimer: ce bureau contient ${count} brigade(s) active(s)`
      });
    }
    await prisma.bureau.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Bureau supprimé avec succès' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── Assigner des brigades à un bureau ───────
const assignerBrigades = async (req, res) => {
  try {
    const { brigadeIds } = req.body; // array of brigade IDs
    const { id: bureauId } = req.params;

    // Vérifier que le bureau existe
    const bureau = await prisma.bureau.findUnique({ where: { id: bureauId } });
    if (!bureau) return res.status(404).json({ success: false, message: 'Bureau introuvable' });

    // Mettre à jour toutes les brigades
    await prisma.brigade.updateMany({
      where: { id: { in: brigadeIds } },
      data: { bureauId }
    });

    res.json({ success: true, message: `${brigadeIds.length} brigade(s) assignée(s) au bureau` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getTousBureaux,
  getBureau,
  creerBureau,
  modifierBureau,
  supprimerBureau,
  assignerBrigades,
};
