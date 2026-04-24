// ══════════════════════════════════════════════
// agent.routes.js
// ══════════════════════════════════════════════
const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, isChefBureau, isChefService } = require('../middleware/auth.middleware');

const agentRouter = express.Router();
agentRouter.use(authenticate);

agentRouter.get('/', isChefBureau, async (req, res) => {
  try {
    let where = {};
    if (req.user.role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      if (bureau) {
        const brigades = await prisma.brigade.findMany({ where: { bureauId: bureau.id }, select: { id: true } });
        where = { brigadeId: { in: brigades.map(b => b.id) } };
      }
    } else if (req.user.role === 'CHEF_BRIGADE') {
      const agent = await prisma.agent.findUnique({ where: { utilisateurId: req.user.id } });
      if (agent) where = { brigadeId: agent.brigadeId };
    }
    const agents = await prisma.agent.findMany({
      where,
      include: {
        utilisateur: { select: { nom: true, prenom: true, email: true, telephone: true, role: true } },
        brigade: { select: { id: true, nom: true } }
      }
    });
    res.json({ success: true, data: agents });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

agentRouter.post('/', isChefService, async (req, res) => {
  try {
    const { utilisateurId, brigadeId, matricule, grade } = req.body;
    const agent = await prisma.agent.create({
      data: { utilisateurId, brigadeId, matricule, grade },
      include: { utilisateur: { select: { nom: true, prenom: true } }, brigade: { select: { nom: true } } }
    });
    res.status(201).json({ success: true, data: agent });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

agentRouter.put('/:id', isChefService, async (req, res) => {
  try {
    const { brigadeId, grade, disponible } = req.body;
    const agent = await prisma.agent.update({
      where: { id: req.params.id },
      data: { brigadeId, grade, disponible },
    });
    res.json({ success: true, data: agent });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

agentRouter.delete('/:id', isChefService, async (req, res) => {
  try {
    await prisma.agent.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Agent supprimé' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = agentRouter;
