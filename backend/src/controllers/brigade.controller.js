const prisma = require('../config/prisma');

const getToutesBrigades = async (req, res) => {
  try {
    let whereClause = {};
    if (req.user.role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      if (bureau) whereClause = { bureauId: bureau.id };
    }
    const brigades = await prisma.brigade.findMany({
      where: whereClause,
      include: {
        bureau: { select: { id: true, nom: true } },
        chef: { select: { id: true, nom: true, prenom: true, email: true } },
        agents: { include: { utilisateur: { select: { nom: true, prenom: true, email: true, telephone: true } } } },
        affectationsZone: { where: { actif: true }, include: { zone: { select: { id: true, nom: true, quartier: true } } } },
        ordresMission: {
          select: { id: true, reference: true, dateMission: true, statut: true, typeMission: true },
          orderBy: { dateMission: 'desc' }, take: 5
        },
        _count: { select: { agents: true, ordresMission: true } }
      },
      orderBy: { nom: 'asc' }
    });
    res.json({ success: true, data: brigades });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

const getBrigade = async (req, res) => {
  try {
    const brigade = await prisma.brigade.findUnique({
      where: { id: req.params.id },
      include: {
        bureau: true,
        chef: { select: { id: true, nom: true, prenom: true, email: true, telephone: true } },
        agents: { include: { utilisateur: { select: { nom: true, prenom: true, email: true, telephone: true } } } },
        affectationsZone: { where: { actif: true }, include: { zone: true } },
        ordresMission: {
          include: {
            zone: { select: { nom: true } },
            missionAgents: { include: { agent: { include: { utilisateur: { select: { nom: true, prenom: true } } } } } }
          },
          orderBy: { dateMission: 'desc' }
        },
        _count: { select: { agents: true, ordresMission: true } }
      }
    });

    if (!brigade) return res.status(404).json({ success: false, message: 'Brigade introuvable' });

    // Vérifier accès si chef de bureau
    if (req.user.role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      if (!bureau || brigade.bureauId !== bureau.id) {
        return res.status(403).json({ success: false, message: 'Accès refusé à cette brigade' });
      }
    }

    res.json({ success: true, data: brigade });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

const creerBrigade = async (req, res) => {
  try {
    const { nom, bureauId, chefId, zoneId } = req.body;
    if (!nom || !bureauId || !zoneId) return res.status(400).json({ success: false, message: 'Nom, bureauId et zoneId sont requis' });

    // Vérifier que le chef n'est pas déjà chef d'une autre brigade
    if (chefId) {
      const dejaBrigade = await prisma.brigade.findFirst({ where: { chefId } });
      if (dejaBrigade) return res.status(400).json({ success: false, message: 'Ce chef de brigade est déjà responsable d\'une autre brigade.' });
    }

    const brigade = await prisma.brigade.create({
      data: { 
        nom, 
        bureauId, 
        chefId: chefId || null,
        // Créer l'affectation de zone par défaut
        affectationsZone: {
          create: [{ zoneId: zoneId, dateDebut: new Date(), actif: true }]
        }
      },
      include: { 
        bureau: { select: { id: true, nom: true } }, 
        chef: { select: { id: true, nom: true, prenom: true } },
        affectationsZone: { include: { zone: true } }
      }
    });

    // Auto-ajouter le chef comme agent dans sa brigade
    if (chefId) {
      const alreadyAgent = await prisma.agent.findUnique({ where: { utilisateurId: chefId } });
      if (!alreadyAgent) {
        const chef = await prisma.utilisateur.findUnique({ where: { id: chefId } });
        await prisma.agent.create({
          data: {
            utilisateurId: chefId,
            brigadeId: brigade.id,
            matricule: `CB-${brigade.id.slice(0, 6).toUpperCase()}`,
            grade: 'Chef de brigade'
          }
        });
      } else {
        // Mettre à jour sa brigade si déjà agent
        await prisma.agent.update({ where: { utilisateurId: chefId }, data: { brigadeId: brigade.id } });
      }
    }

    res.status(201).json({ success: true, data: brigade, message: 'Brigade créée avec succès' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

const modifierBrigade = async (req, res) => {
  try {
    const { nom, bureauId, chefId, actif, zoneId } = req.body;

    // Vérifier que le nouveau chef n'est pas déjà chef d'une autre brigade
    if (chefId) {
      const dejaBrigade = await prisma.brigade.findFirst({ where: { chefId, id: { not: req.params.id } } });
      if (dejaBrigade) return res.status(400).json({ success: false, message: 'Ce chef de brigade est déjà responsable d\'une autre brigade.' });
    }

    const brigade = await prisma.brigade.update({
      where: { id: req.params.id },
      data: {
        ...(nom !== undefined && { nom }),
        ...(bureauId !== undefined && { bureauId }),
        ...(chefId !== undefined && { chefId }),
        ...(actif !== undefined && { actif }),
      },
      include: { 
        bureau: { select: { id: true, nom: true } }, 
        chef: { select: { id: true, nom: true, prenom: true } }, 
        _count: { select: { agents: true } },
        affectationsZone: { where: { actif: true }, include: { zone: true } }
      }
    });

    // Mettre à jour l'affectation de zone si fournie et différente
    if (zoneId) {
      const currentAffectation = brigade.affectationsZone?.[0];
      if (!currentAffectation || currentAffectation.zoneId !== zoneId) {
        // Désactiver l'ancienne s'il y en a une
        if (currentAffectation) {
          await prisma.affectationZone.update({
            where: { id: currentAffectation.id },
            data: { actif: false, dateFin: new Date() }
          });
        }
        // Créer la nouvelle
        await prisma.affectationZone.create({
          data: {
            brigadeId: brigade.id,
            zoneId: zoneId,
            dateDebut: new Date(),
            actif: true
          }
        });
        
        // Rafraîchir la brigade
        const updatedBrigade = await prisma.brigade.findUnique({
          where: { id: req.params.id },
          include: { 
            bureau: { select: { id: true, nom: true } }, 
            chef: { select: { id: true, nom: true, prenom: true } }, 
            _count: { select: { agents: true } },
            affectationsZone: { where: { actif: true }, include: { zone: true } }
          }
        });
        Object.assign(brigade, updatedBrigade);
      }
    }

    // Auto-ajouter le nouveau chef comme agent s'il ne l'est pas
    if (chefId) {
      const alreadyAgent = await prisma.agent.findUnique({ where: { utilisateurId: chefId } });
      if (!alreadyAgent) {
        await prisma.agent.create({
          data: { utilisateurId: chefId, brigadeId: brigade.id, matricule: `CB-${brigade.id.slice(0, 6).toUpperCase()}`, grade: 'Chef de brigade' }
        });
      } else {
        await prisma.agent.update({ where: { utilisateurId: chefId }, data: { brigadeId: brigade.id } });
      }
    }

    res.json({ success: true, data: brigade, message: 'Brigade modifiée avec succès' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

const supprimerBrigade = async (req, res) => {
  try {
    const agentsCount = await prisma.agent.count({ where: { brigadeId: req.params.id } });
    if (agentsCount > 0) return res.status(400).json({ success: false, message: `Impossible de supprimer: cette brigade contient ${agentsCount} agent(s)` });
    await prisma.brigade.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Brigade supprimée avec succès' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

module.exports = { getToutesBrigades, getBrigade, creerBrigade, modifierBrigade, supprimerBrigade };