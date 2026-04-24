const express = require('express');
const router = express.Router();
const prisma = require('../config/prisma');
const bcrypt = require('bcryptjs');
const { authenticate, isChefService } = require('../middleware/auth.middleware');

router.use(authenticate);

// GET tous les utilisateurs
router.get('/', isChefService, async (req, res) => {
  const utilisateurs = await prisma.utilisateur.findMany({
    select: { id: true, nom: true, prenom: true, email: true, role: true, telephone: true, actif: true, createdAt: true }
  });
  res.json({ success: true, data: utilisateurs });
});

// POST créer utilisateur — chef service ne peut pas créer un autre CHEF_SERVICE
router.post('/', isChefService, async (req, res) => {
  try {
    const { nom, prenom, email, motDePasse, role, telephone } = req.body;

    // Interdire création d'un autre CHEF_SERVICE
    if (role === 'CHEF_SERVICE') {
      const existingChef = await prisma.utilisateur.findFirst({ where: { role: 'CHEF_SERVICE' } });
      if (existingChef) {
        return res.status(400).json({ success: false, message: 'Il ne peut y avoir qu\'un seul Chef de Service dans le système.' });
      }
    }

    const hash = await bcrypt.hash(motDePasse, 12);
    const utilisateur = await prisma.utilisateur.create({
      data: { nom, prenom, email, motDePasse: hash, role, telephone },
      select: { id: true, nom: true, prenom: true, email: true, role: true }
    });
    res.status(201).json({ success: true, data: utilisateur });
  } catch (err) {
    if (err.code === 'P2002') return res.status(400).json({ success: false, message: 'Cet e-mail est déjà utilisé.' });
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT modifier utilisateur
router.put('/:id', isChefService, async (req, res) => {
  try {
    const { nom, prenom, email, role, telephone, actif } = req.body;

    // Interdire de changer un rôle vers CHEF_SERVICE s'il en existe déjà un autre
    if (role === 'CHEF_SERVICE') {
      const existingChef = await prisma.utilisateur.findFirst({
        where: { role: 'CHEF_SERVICE', id: { not: req.params.id } }
      });
      if (existingChef) {
        return res.status(400).json({ success: false, message: 'Il ne peut y avoir qu\'un seul Chef de Service dans le système.' });
      }
    }

    const utilisateur = await prisma.utilisateur.update({
      where: { id: req.params.id },
      data: { nom, prenom, email, role, telephone, actif },
      select: { id: true, nom: true, prenom: true, email: true, role: true, actif: true }
    });
    res.json({ success: true, data: utilisateur });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET chefs de bureau disponibles (sans bureau assigné)
router.get('/chefs-bureau-disponibles', isChefService, async (req, res) => {
  try {
    const { excludeId } = req.query; // bureau actuel en édition
    // Chefs de bureau qui ne dirigent pas déjà un bureau
    const chefsOccupes = await prisma.bureau.findMany({
      where: excludeId ? { chefId: { not: null }, id: { not: excludeId } } : { chefId: { not: null } },
      select: { chefId: true }
    });
    const idsOccupes = chefsOccupes.map(b => b.chefId).filter(Boolean);
    const chefs = await prisma.utilisateur.findMany({
      where: { role: 'CHEF_BUREAU', actif: true, id: { notIn: idsOccupes } },
      select: { id: true, nom: true, prenom: true, email: true }
    });
    res.json({ success: true, data: chefs });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// GET chefs de brigade disponibles (sans brigade assignée)
router.get('/chefs-brigade-disponibles', isChefService, async (req, res) => {
  try {
    const { excludeId } = req.query; // brigade actuelle en édition
    const chefsOccupes = await prisma.brigade.findMany({
      where: excludeId ? { chefId: { not: null }, id: { not: excludeId } } : { chefId: { not: null } },
      select: { chefId: true }
    });
    const idsOccupes = chefsOccupes.map(b => b.chefId).filter(Boolean);
    const chefs = await prisma.utilisateur.findMany({
      where: { role: 'CHEF_BRIGADE', actif: true, id: { notIn: idsOccupes } },
      select: { id: true, nom: true, prenom: true, email: true }
    });
    res.json({ success: true, data: chefs });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;