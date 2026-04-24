const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, isChefBureau, isChefService, isEnTerrain } = require('../middleware/auth.middleware');
const { sendPVMail } = require('../utils/email');

// ══════════════════════════════════════════════
// ORDRES DE MISSION
// ══════════════════════════════════════════════
const ordreMissionRouter = express.Router();
ordreMissionRouter.use(authenticate);

ordreMissionRouter.get('/', async (req, res) => {
  try {
    let where = {};
    const role = req.user.role;

    if (role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      if (!bureau) return res.json({ success: true, data: [] });
      const brigadeIds = (await prisma.brigade.findMany({ where: { bureauId: bureau.id }, select: { id: true } })).map(b => b.id);
      where = { brigadeId: { in: brigadeIds } };
    } else if (role === 'CHEF_BRIGADE') {
      // Voit uniquement les missions de sa brigade
      const brigade = await prisma.brigade.findFirst({ where: { chefId: req.user.id } });
      if (brigade) where = { brigadeId: brigade.id };
      else return res.json({ success: true, data: [] });
    } else if (role === 'AGENT') {
      // L'agent ne voit pas la liste globale — utilise /mes-missions
      return res.status(403).json({ success: false, message: 'Utilisez /mes-missions pour consulter vos missions.' });
    }
    // CHEF_SERVICE : voit tout

    const ordres = await prisma.ordreMission.findMany({
      where,
      include: {
        brigade: { select: { nom: true } },
        zone: { select: { nom: true } },
        createur: { select: { nom: true, prenom: true } },
        missionAgents: { include: { agent: { include: { utilisateur: { select: { nom: true, prenom: true } } } } } },
        _count: { select: { fichesActivite: true } }
      },
      orderBy: { dateMission: 'desc' }
    });
    res.json({ success: true, data: ordres });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// GET missions actives de l'agent connecté (pour le formulaire fiche)
ordreMissionRouter.get('/mes-missions', async (req, res) => {
  try {
    const agent = await prisma.agent.findUnique({ where: { utilisateurId: req.user.id } });
    if (!agent) return res.status(404).json({ success: false, message: 'Agent introuvable' });

    const ordres = await prisma.ordreMission.findMany({
      where: {
        statut: 'EN_COURS',
        missionAgents: { some: { agentId: agent.id } }
      },
      include: {
        brigade: { select: { nom: true } },
        zone: { select: { nom: true, quartier: true } },
        createur: { select: { nom: true, prenom: true } },
        missionAgents: { include: { agent: { include: { utilisateur: { select: { nom: true, prenom: true } } } } } },
        fichesActivite: { where: { agentId: agent.id }, select: { id: true, commercantId: true } }
      },
      orderBy: { dateMission: 'desc' }
    });
    res.json({ success: true, data: ordres });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});
ordreMissionRouter.get('/agents-brigade/:brigadeId', isChefBureau, async (req, res) => {
  try {
    const { brigadeId } = req.params;
    // Chef bureau: vérifier que la brigade lui appartient
    if (req.user.role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      const brigade = await prisma.brigade.findUnique({ where: { id: brigadeId } });
      if (!bureau || brigade?.bureauId !== bureau.id) {
        return res.status(403).json({ success: false, message: 'Cette brigade ne vous appartient pas' });
      }
    }
    const agents = await prisma.agent.findMany({
      where: { brigadeId },
      include: { utilisateur: { select: { nom: true, prenom: true, email: true } } }
    });
    res.json({ success: true, data: agents });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

ordreMissionRouter.post('/', isChefBureau, async (req, res) => {
  try {
    if (req.user.role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      const brigade = await prisma.brigade.findUnique({ where: { id: req.body.brigadeId } });
      if (!bureau || brigade?.bureauId !== bureau.id) {
        return res.status(403).json({ success: false, message: 'Cette brigade ne dépend pas de votre bureau' });
      }
    }

    const { agentIds, ...missionData } = req.body;
    const count = await prisma.ordreMission.count();
    const reference = `OM-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    const ordre = await prisma.ordreMission.create({
      data: {
        ...missionData,
        reference,
        createurId: req.user.id,
        missionAgents: agentIds ? { create: agentIds.map(id => ({ agentId: id })) } : undefined
      },
      include: {
        brigade: { select: { nom: true } },
        zone: { select: { nom: true } },
        missionAgents: { include: { agent: { include: { utilisateur: { select: { nom: true, prenom: true, id: true } } } } } }
      }
    });

    // ── Envoyer notification à chaque agent participant ──
    if (agentIds && agentIds.length > 0) {
      const agents = await prisma.agent.findMany({
        where: { id: { in: agentIds } },
        select: { utilisateurId: true }
      });
      const dateFmt = new Date(missionData.dateMission).toLocaleDateString('fr-DZ');
      await prisma.notification.createMany({
        data: agents.map(a => ({
          utilisateurId: a.utilisateurId,
          titre: `📋 Nouvelle mission : ${reference}`,
          message: `Vous avez été affecté à la mission ${reference} — Brigade: ${ordre.brigade?.nom} — Zone: ${ordre.zone?.nom} — Date: ${dateFmt}. Objectif: ${missionData.objectif}. N'oubliez pas de cliquer sur "Démarrer" avant de commencer sur le terrain.`,
          type: 'MISSION',
          cibleId: ordre.id
        }))
      });
    }

    res.status(201).json({ success: true, data: ordre });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

ordreMissionRouter.put('/:id/commencer', async (req, res) => {
  try {
    const agent = await prisma.agent.findUnique({ where: { utilisateurId: req.user.id } });
    const mission = await prisma.ordreMission.findUnique({
      where: { id: req.params.id },
      include: { missionAgents: true }
    });

    if (!mission) return res.status(404).json({ success: false, message: 'Mission introuvable' });

    const estParticipant = mission.missionAgents.some(ma => ma.agentId === agent?.id);

    if (!estParticipant) {
      return res.status(403).json({ success: false, message: "Seuls les agents participants peuvent démarrer cette mission" });
    }

    const ordre = await prisma.ordreMission.update({
      where: { id: req.params.id },
      data: { statut: 'EN_COURS' }
    });
    res.json({ success: true, data: ordre });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

ordreMissionRouter.put('/:id/statut', isChefBureau, async (req, res) => {
  try {
    // Vérifier propriété si chef de bureau
    if (req.user.role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      const mission = await prisma.ordreMission.findUnique({
        where: { id: req.params.id },
        include: { brigade: true }
      });
      if (!bureau || mission?.brigade?.bureauId !== bureau.id) {
        return res.status(403).json({ success: false, message: 'Action interdite sur cette mission' });
      }
    }

    const ordre = await prisma.ordreMission.update({
      where: { id: req.params.id },
      data: { statut: req.body.statut }
    });
    res.json({ success: true, data: ordre });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ══════════════════════════════════════════════
// FICHES D'ACTIVITÉ
// ══════════════════════════════════════════════
const ficheActiviteRouter = express.Router();
ficheActiviteRouter.use(authenticate);

const mapInfractionToEnum = (str) => {
  if (!str) return 'AUTRE';
  const s = str.toLowerCase();
  if (s.includes('affichage')) return 'PRIX_NON_AFFICHE';
  if (s.includes('excessif')) return 'PRIX_EXCESSIF';
  if (s.includes('facture')) return 'FACTURE_ABSENTE';
  if (s.includes('rc absent')) return 'RC_ABSENT';
  if (s.includes('trompeuse')) return 'PRATIQUE_TROMPEUSE';
  if (s.includes('qualité')) return 'QUALITE_INSUFFISANTE';
  if (s.includes('hygiène')) return 'HYGIENE';
  if (s.includes('déloyale')) return 'CONCURRENCE_DELOYALE';
  return 'AUTRE';
};

ficheActiviteRouter.get('/', async (req, res) => {
  try {
    const { ordreMissionId, agentId, dateDebut, dateFin } = req.query;
    let where = {
      ...(ordreMissionId && { ordreMissionId }),
      ...(agentId && { agentId }),
      ...(dateDebut && dateFin && { dateVisite: { gte: new Date(dateDebut), lte: new Date(dateFin) } })
    };

    // RBAC
    if (req.user.role === 'AGENT') {
      const agent = await prisma.agent.findUnique({ where: { utilisateurId: req.user.id } });
      if (agent) where.agentId = agent.id;
    } else if (req.user.role === 'CHEF_BRIGADE') {
      const brigade = await prisma.brigade.findFirst({ where: { chefId: req.user.id } });
      if (brigade) {
        const agentIds = (await prisma.agent.findMany({ where: { brigadeId: brigade.id }, select: { id: true } })).map(a => a.id);
        where.agentId = { in: agentIds };
      }
    } else if (req.user.role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      if (!bureau) return res.json({ success: true, data: [] });
      const brigadeIds = (await prisma.brigade.findMany({ where: { bureauId: bureau.id }, select: { id: true } })).map(b => b.id);
      const agentIds = (await prisma.agent.findMany({ where: { brigadeId: { in: brigadeIds } }, select: { id: true } })).map(a => a.id);
      where.agentId = { in: agentIds };
    }

    const fiches = await prisma.ficheActivite.findMany({
      where,
      include: {
        commercant: { select: { nomCommercial: true, nomGerant: true, typeActivite: true, adresse: true, numRegistreCommerce: true } },
        agent: { include: { utilisateur: { select: { nom: true, prenom: true } } } },
        ordreMission: {
          select: {
            reference: true, typeMission: true, objectif: true,
            brigade: { select: { nom: true } },
            zone: { select: { nom: true } },
            // Inclure tous les agents de la mission
            missionAgents: {
              include: { agent: { include: { utilisateur: { select: { nom: true, prenom: true } }, brigade: { select: { nom: true } } } } }
            }
          }
        },
        violations: true
      },
      orderBy: { dateVisite: 'desc' }
    });
    res.json({ success: true, data: fiches });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// PUT modifier une fiche (par n'importe quel agent de la même mission)
ficheActiviteRouter.put('/:id', isEnTerrain, async (req, res) => {
  try {
    if (['CHEF_SERVICE', 'CHEF_BUREAU'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "Seuls les agents peuvent modifier une fiche" });
    }

    const fiche = await prisma.ficheActivite.findUnique({
      where: { id: req.params.id },
      include: { ordreMission: { include: { missionAgents: { select: { agentId: true } } } } }
    });
    if (!fiche) return res.status(404).json({ success: false, message: 'Fiche introuvable' });

    // Vérifier que l'agent est dans la même mission
    const agent = await prisma.agent.findUnique({ where: { utilisateurId: req.user.id } });
    const estDansMission = fiche.ordreMission?.missionAgents?.some(ma => ma.agentId === agent?.id);
    if (!estDansMission && fiche.agentId !== agent?.id) {
      return res.status(403).json({ success: false, message: "Vous n'êtes pas dans cette mission" });
    }

    const { natureControle, natureInfraction, localisationCommerciale, observations, resultat } = req.body;

    // Mettre à jour TOUTES les fiches liées à ce commerçant dans cette mission
    await prisma.ficheActivite.updateMany({
      where: { ordreMissionId: fiche.ordreMissionId, commercantId: fiche.commercantId },
      data: { natureControle, natureInfraction, localisationCommerciale, observations, resultat }
    });

    // Gérer la violation liée à la fiche principale (celle avec numConvocation)
    const mainFiche = await prisma.ficheActivite.findFirst({
      where: { ordreMissionId: fiche.ordreMissionId, commercantId: fiche.commercantId, numConvocation: { not: null } }
    });

    if (mainFiche) {
      if (resultat === 'NON_CONFORME') {
        await prisma.violation.upsert({
          where: { ficheActiviteId: mainFiche.id },
          update: { 
            typeViolation: mapInfractionToEnum(natureInfraction), 
            description: natureInfraction || "Infraction constatée lors du contrôle",
            commercantId: mainFiche.commercantId
          },
          create: {
            ficheActiviteId: mainFiche.id,
            commercantId: mainFiche.commercantId,
            typeViolation: mapInfractionToEnum(natureInfraction),
            description: natureInfraction || "Infraction constatée lors du contrôle",
            gravite: 'MOYENNE'
          }
        });
      } else {
        // Si c'est redevenu conforme, on peut supprimer la violation (si pas de PV déjà établi)
        const existingV = await prisma.violation.findUnique({ where: { ficheActiviteId: mainFiche.id }, include: { pv: true } });
        if (existingV && !existingV.pv) {
          await prisma.violation.delete({ where: { id: existingV.id } });
        }
      }
    }

    const updated = await prisma.ficheActivite.findUnique({
      where: { id: req.params.id },
      include: { commercant: { select: { nomCommercial: true } }, ordreMission: { select: { reference: true } } }
    });
    res.json({ success: true, data: updated });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Seuls les agents et chefs de brigade en mission peuvent créer une fiche
ficheActiviteRouter.post('/', isEnTerrain, async (req, res) => {
  try {
    if (['CHEF_SERVICE', 'CHEF_BUREAU'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "Seuls les agents peuvent remplir une fiche d'activité" });
    }

    const agent = await prisma.agent.findUnique({
      where: { utilisateurId: req.user.id },
      include: { brigade: { include: { bureau: { include: { chef: { select: { id: true } } } }, chef: { select: { id: true } } } } }
    });
    if (!agent) return res.status(404).json({ success: false, message: 'Agent introuvable' });

    // Numéro de convocation séquentiel
    const lastFiche = await prisma.ficheActivite.findFirst({ orderBy: { numConvocation: 'desc' }, select: { numConvocation: true } });
    const numConvocation = (lastFiche?.numConvocation || 0) + 1;

    // Données communes
    const { ordreMissionId, commercantId, natureControle, natureInfraction, localisationCommerciale, observations, resultat } = req.body;

    // Créer la fiche principale (pour l'agent qui remplit)
    const fiche = await prisma.ficheActivite.create({
      data: { ordreMissionId, commercantId, natureControle, natureInfraction, localisationCommerciale, observations, resultat, agentId: agent.id, numConvocation },
      include: {
        commercant: { select: { nomCommercial: true, numRegistreCommerce: true, typeActivite: true, adresse: true } },
        ordreMission: { select: { reference: true, typeMission: true } }
      }
    });

    // Créer une fiche pour chaque autre agent de la mission (même contenu, sans numConvocation)
    const autresAgents = await prisma.missionAgent.findMany({
      where: { ordreMissionId, agentId: { not: agent.id } },
      select: { agentId: true }
    });
    for (const ma of autresAgents) {
      await prisma.ficheActivite.create({
        data: { ordreMissionId, commercantId, natureControle, natureInfraction, localisationCommerciale, observations, resultat, agentId: ma.agentId, numConvocation: null }
      });
    }

    // Créer une violation si NON_CONFORME (liée à la fiche principale)
    if (resultat === 'NON_CONFORME') {
      await prisma.violation.create({
        data: {
          ficheActiviteId: fiche.id,
          commercantId: commercantId,
          typeViolation: mapInfractionToEnum(natureInfraction),
          description: natureInfraction || "Infraction constatée lors du contrôle",
          gravite: 'MOYENNE'
        }
      });
    }

    // Mettre à jour le statut de la mission vers TERMINEE
    await prisma.ordreMission.update({
      where: { id: ordreMissionId },
      data: { statut: 'TERMINEE' }
    });

    // Envoyer notifications — chef brigade, chef bureau, chef service
    const commercant = await prisma.commercant.findUnique({ where: { id: commercantId }, select: { nomCommercial: true } });
    const ordreMission = await prisma.ordreMission.findUnique({ where: { id: ordreMissionId }, select: { reference: true } });
    const notifDestinataires = [];

    // Chef de brigade
    if (agent.brigade?.chef?.id) notifDestinataires.push(agent.brigade.chef.id);
    // Chef de bureau
    if (agent.brigade?.bureau?.chef?.id) notifDestinataires.push(agent.brigade.bureau.chef.id);
    // Chef de service
    const chefService = await prisma.utilisateur.findFirst({ where: { role: 'CHEF_SERVICE' }, select: { id: true } });
    if (chefService) notifDestinataires.push(chefService.id);

    if (notifDestinataires.length > 0) {
      await prisma.notification.createMany({
        data: notifDestinataires.map(uid => ({
          utilisateurId: uid,
          titre: `📋 Fiche d'activité — Mission ${ordreMission?.reference}`,
          message: `Fiche N°${numConvocation} enregistrée par ${req.user.prenom} ${req.user.nom} — Commerçant : ${commercant?.nomCommercial} — Résultat : ${resultat}`,
          type: 'INFO'
        }))
      });
    }

    res.status(201).json({ success: true, data: fiche });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ══════════════════════════════════════════════
// VIOLATIONS & PV
// ══════════════════════════════════════════════
const violationRouter = express.Router();
violationRouter.use(authenticate);

violationRouter.get('/', async (req, res) => {
  try {
    let where = {};

    // RBAC: filtrer selon le rôle
    if (req.user.role === 'AGENT') {
      // Agent voit seulement ses propres violations
      const agent = await prisma.agent.findUnique({ where: { utilisateurId: req.user.id } });
      if (agent) {
        const ficheIds = (await prisma.ficheActivite.findMany({ where: { agentId: agent.id }, select: { id: true } })).map(f => f.id);
        where.ficheActiviteId = { in: ficheIds };
      }
    } else if (req.user.role === 'CHEF_BRIGADE') {
      // Chef de brigade voit toutes les violations de sa brigade
      const brigade = await prisma.brigade.findFirst({ where: { chefId: req.user.id } });
      if (brigade) {
        const agentIds = (await prisma.agent.findMany({ where: { brigadeId: brigade.id }, select: { id: true } })).map(a => a.id);
        const ficheIds = (await prisma.ficheActivite.findMany({ where: { agentId: { in: agentIds } }, select: { id: true } })).map(f => f.id);
        where.ficheActiviteId = { in: ficheIds };
      }
    } else if (req.user.role === 'CHEF_BUREAU') {
      // Voit violations des brigades de son bureau
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      if (!bureau) return res.json({ success: true, data: [] });
      const brigadeIds = (await prisma.brigade.findMany({ where: { bureauId: bureau.id }, select: { id: true } })).map(b => b.id);
      const agentIds = (await prisma.agent.findMany({ where: { brigadeId: { in: brigadeIds } }, select: { id: true } })).map(a => a.id);
      const ficheIds = (await prisma.ficheActivite.findMany({ where: { agentId: { in: agentIds } }, select: { id: true } })).map(f => f.id);
      where.ficheActiviteId = { in: ficheIds };
    }
    // CHEF_SERVICE: voit tout

    const violations = await prisma.violation.findMany({
      where,
      include: {
        commercant: { select: { nomCommercial: true, typeActivite: true, adresse: true, numRegistreCommerce: true } },
        ficheActivite: { 
          select: { 
            dateVisite: true, 
            ordreMission: { 
              select: { 
                reference: true,
                missionAgents: { include: { agent: { include: { utilisateur: { select: { nom: true, prenom: true } } } } } }
              } 
            } 
          } 
        },
        pv: true
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ success: true, data: violations });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

violationRouter.post('/', isEnTerrain, async (req, res) => {
  try {
    if (['CHEF_SERVICE', 'CHEF_BUREAU'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Seuls les agents peuvent créer une violation' });
    }
    const violation = await prisma.violation.create({
      data: req.body,
      include: { commercant: { select: { nomCommercial: true } } }
    });
    res.status(201).json({ success: true, data: violation });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

violationRouter.post('/:id/pv', isEnTerrain, async (req, res) => {
  try {
    if (['CHEF_SERVICE', 'CHEF_BUREAU'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Seuls les agents peuvent établir un PV' });
    }
    // Générer un numéro de PV simple (ex: PV-2024-001)
    const count = await prisma.pvConstatation.count();
    const numeroPv = `PV-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;

    const { pdfBase64, ...pvData } = req.body;

    const pv = await prisma.pvConstatation.create({
      data: { ...pvData, violationId: req.params.id, numeroPv }
    });
    const violation = await prisma.violation.update({ 
      where: { id: req.params.id }, 
      data: { statut: 'PV_ETABLI' },
      include: { commercant: { select: { nomCommercial: true } } }
    });
    
    // Envoyer l'email au commerçant s'il est fourni
    if (req.body.emailCommercant) {
      await sendPVMail(req.body.emailCommercant, violation.commercant?.nomCommercial || 'Cher commerçant', numeroPv, pdfBase64);
    }
    
    res.status(201).json({ success: true, data: pv });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ══════════════════════════════════════════════
// PLANS DE CONTRÔLE
// ══════════════════════════════════════════════
const planControleRouter = express.Router();
planControleRouter.use(authenticate, isChefBureau);

planControleRouter.get('/', async (req, res) => {
  let where = {};
  if (req.user.role === 'CHEF_BUREAU') {
    const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
    if (bureau) where = { brigade: { bureauId: bureau.id } };
  }
  const plans = await prisma.planControle.findMany({
    where,
    include: {
      brigade: { select: { nom: true } },
      zone: { select: { nom: true } }
    },
    orderBy: { semaineDebut: 'desc' }
  });
  res.json({ success: true, data: plans });
});

planControleRouter.post('/generer', async (req, res) => {
  try {
    const { semaineDebut, semaineFin } = req.body;
    
    let whereB = { actif: true };
    if (req.user.role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      if (bureau) whereB.bureauId = bureau.id;
    }

    const brigades = await prisma.brigade.findMany({ 
      where: whereB, 
      include: { 
        affectationsZone: { where: { actif: true }, include: { zone: true } } 
      } 
    });

    const plans = [];
    for (const brigade of brigades) {
      if (brigade.affectationsZone.length > 0) {
        const zone = brigade.affectationsZone[0].zone;
        // Déterminer période sensible
        const mois = new Date().getMonth() + 1;
        let periodeSensible = 'NORMALE';
        if (mois === 3 || mois === 4) periodeSensible = 'RAMADAN';
        else if (mois === 9) periodeSensible = 'RENTREE_SCOLAIRE';
        else if (mois === 7 || mois === 8) periodeSensible = 'ETE';

        const plan = await prisma.planControle.create({
          data: { semaineDebut: new Date(semaineDebut), semaineFin: new Date(semaineFin), brigadeId: brigade.id, zoneId: zone.id, periodeSensible, autoGenere: true }
        });
        plans.push(plan);
      }
    }
    res.status(201).json({ success: true, data: plans, message: `${plans.length} plan(s) généré(s)` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ══════════════════════════════════════════════
// RECOMMANDATIONS
// ══════════════════════════════════════════════
const recommandationRouter = express.Router();
recommandationRouter.use(authenticate, isChefBureau);

recommandationRouter.get('/', async (req, res) => {
  let where = { traitee: false };
  if (req.user.role === 'CHEF_BUREAU') {
    const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
    if (bureau) {
      where.zone = { affectationsBrigade: { some: { brigade: { bureauId: bureau.id }, actif: true } } };
    }
  }
  const recs = await prisma.recommandation.findMany({
    where,
    include: { zone: { select: { nom: true, quartier: true } } },
    orderBy: { scorePriorite: 'desc' }
  });
  res.json({ success: true, data: recs });
});

recommandationRouter.post('/generer', async (req, res) => {
  try {
    const dateDebut = new Date();
    dateDebut.setMonth(dateDebut.getMonth() - 3);

    let whereV = { createdAt: { gte: dateDebut } };
    let bureauId = null;
    if (req.user.role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      if (bureau) {
        bureauId = bureau.id;
        whereV.ficheActivite = { agent: { brigade: { bureauId: bureau.id } } };
      }
    }

    const violations = await prisma.violation.findMany({
      where: whereV,
      include: {
        commercant: { include: { zone: true } }
      }
    });

    const statsZone = {};
    for (const v of violations) {
      const zoneId = v.commercant.zoneId;
      const zonenom = v.commercant.zone.nom;
      if (!statsZone[zoneId]) statsZone[zoneId] = { nom: zonenom, count: 0, typeActivite: {} };
      statsZone[zoneId].count++;
      statsZone[zoneId].typeActivite[v.commercant.typeActivite] = (statsZone[zoneId].typeActivite[v.commercant.typeActivite] || 0) + 1;
    }

    const recs = [];
    for (const [zoneId, stats] of Object.entries(statsZone)) {
      if (stats.count >= 3) {
        const topActivite = Object.entries(stats.typeActivite).sort((a, b) => b[1] - a[1])[0];
        const rec = await prisma.recommandation.create({
          data: {
            zoneId,
            typeActivite: topActivite ? topActivite[0] : null,
            scorePriorite: Math.min(100, stats.count * 10),
            raison: `${stats.count} violation(s) enregistrée(s) dans cette zone ces 3 derniers mois`
          }
        });
        recs.push(rec);
      }
    }

    // Recommandations saisonnières limitées aux zones du bureau
    const mois = new Date().getMonth() + 1;
    if (mois === 3 || mois === 4) {
      const zones = await prisma.zone.findMany({ 
        where: bureauId ? { affectationsBrigade: { some: { brigade: { bureauId }, actif: true } } } : {},
        take: 3 
      });
      for (const zone of zones) {
        await prisma.recommandation.create({
          data: { zoneId: zone.id, typeActivite: 'BOUCHERIE', scorePriorite: 90, raison: 'Période Ramadan: surveillance renforcée des boucheries recommandée' }
        });
      }
    }

    res.status(201).json({ success: true, data: recs, message: `${recs.length} recommandation(s) générée(s)` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

recommandationRouter.put('/:id/traiter', async (req, res) => {
  const rec = await prisma.recommandation.update({ where: { id: req.params.id }, data: { traitee: true } });
  res.json({ success: true, data: rec });
});

// ══════════════════════════════════════════════
// STATISTIQUES
// ══════════════════════════════════════════════
const statistiqueRouter = express.Router();
statistiqueRouter.use(authenticate, isChefBureau);

statistiqueRouter.get('/dashboard', async (req, res) => {
  try {
    let whereOM = {};
    let whereV = {};
    let whereA = {};
    let whereC = { actif: true };

    if (req.user.role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      if (bureau) {
        whereOM = { brigade: { bureauId: bureau.id } };
        whereV = { ficheActivite: { agent: { brigade: { bureauId: bureau.id } } } };
        whereA = { brigade: { bureauId: bureau.id } };
        // Pour les commerçants, on filtre par les zones affectées aux brigades du bureau
        whereC = { 
          actif: true,
          zone: { affectationsBrigade: { some: { brigade: { bureauId: bureau.id }, actif: true } } }
        };
      }
    }

    const todayStart = new Date(); 
    todayStart.setHours(0, 0, 0, 0);

    const [
      totalMissions, missionsAujourdhui, totalViolations,
      totalCommerçants, totalAgents, missionParStatut,
      violationsParType, violationsParZone, agentsDisponibles
    ] = await Promise.all([
      prisma.ordreMission.count({ where: whereOM }),
      prisma.ordreMission.count({ where: { ...whereOM, dateMission: { gte: todayStart } } }),
      prisma.violation.count({ where: whereV }),
      prisma.commercant.count({ where: whereC }),
      prisma.agent.count({ where: whereA }),
      prisma.ordreMission.groupBy({ 
        by: ['statut'], 
        _count: true,
        where: whereOM 
      }),
      prisma.violation.groupBy({ 
        by: ['typeViolation'], 
        _count: true, 
        orderBy: { _count: { typeViolation: 'desc' } }, 
        take: 5,
        where: whereV
      }),
      prisma.violation.findMany({ 
        where: whereV,
        include: { commercant: { include: { zone: { select: { nom: true } } } } } 
      }),
      prisma.agent.count({ where: { ...whereA, disponible: true } })
    ]);

    res.json({
      success: true,
      data: {
        totalMissions, missionsAujourdhui, totalViolations,
        totalCommerçants, totalAgents, agentsDisponibles,
        missionParStatut, violationsParType,
      }
    });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ══════════════════════════════════════════════
// JOURNAL DES ACTIVITÉS (Traçabilité)
// ══════════════════════════════════════════════
const journalRouter = express.Router();
journalRouter.use(authenticate, isChefBureau);

journalRouter.get('/', async (req, res) => {
  try {
    let whereF = {};
    let whereV = {};
    let wherePV = {};
    let whereOM = {};

    if (req.user.role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      if (!bureau) return res.json({ success: true, data: [] });

      const brigadeIds = (await prisma.brigade.findMany({ where: { bureauId: bureau.id }, select: { id: true } })).map(b => b.id);
      const agentIds = (await prisma.agent.findMany({ where: { brigadeId: { in: brigadeIds } }, select: { id: true } })).map(a => a.id);

      whereF = { agentId: { in: agentIds } };
      whereV = { ficheActivite: { agentId: { in: agentIds } } };
      wherePV = { violation: { ficheActivite: { agentId: { in: agentIds } } } };
      whereOM = { brigadeId: { in: brigadeIds } };
    }

    const [fiches, violations, pvs, missions] = await Promise.all([
      prisma.ficheActivite.findMany({
        where: whereF,
        include: {
          agent: { include: { utilisateur: { select: { nom: true, prenom: true, role: true } } } },
          commercant: { select: { nomCommercial: true } }
        },
        orderBy: { dateVisite: 'desc' },
        take: 50
      }),
      prisma.violation.findMany({
        where: whereV,
        include: {
          ficheActivite: { include: { agent: { include: { utilisateur: { select: { nom: true, prenom: true, role: true } } } } } },
          commercant: { select: { nomCommercial: true } }
        },
        orderBy: { createdAt: 'desc' },
        take: 30
      }),
      prisma.pvConstatation.findMany({
        where: wherePV,
        include: {
          violation: {
            include: {
              ficheActivite: { include: { agent: { include: { utilisateur: { select: { nom: true, prenom: true, role: true } } } } } },
              commercant: { select: { nomCommercial: true } }
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: 30
      }),
      prisma.ordreMission.findMany({
        where: whereOM,
        include: {
          createur: { select: { nom: true, prenom: true, role: true } },
          brigade: { select: { nom: true } }
        },
        orderBy: { createdAt: 'desc' },
        take: 30
      })
    ]);

    // Fusionner et trier par date
    const events = [
      ...fiches.map(f => ({
        id: `fiche-${f.id}`,
        type: 'FICHE_ACTIVITE',
        description: `Fiche d'activité — ${f.commercant?.nomCommercial || '?'}`,
        utilisateur: f.agent?.utilisateur,
        date: f.dateVisite,
        detail: `Résultat: ${f.resultat}`
      })),
      ...violations.map(v => ({
        id: `violation-${v.id}`,
        type: 'VIOLATION',
        description: `Violation — ${v.commercant?.nomCommercial || '?'}`,
        utilisateur: v.ficheActivite?.agent?.utilisateur,
        date: v.createdAt,
        detail: `Type: ${v.typeViolation}`
      })),
      ...pvs.map(p => ({
        id: `pv-${p.id}`,
        type: 'PV',
        description: `PV établi — ${p.violation?.commercant?.nomCommercial || '?'}`,
        utilisateur: p.violation?.ficheActivite?.agent?.utilisateur,
        date: p.createdAt,
        detail: `N° ${p.numeroPv}`
      })),
      ...missions.map(m => ({
        id: `mission-${m.id}`,
        type: 'ORDRE_MISSION',
        description: `Ordre de mission créé — Brigade ${m.brigade?.nom || '?'}`,
        utilisateur: m.createur,
        date: m.createdAt,
        detail: `Réf: ${m.reference}`
      }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 100);

    res.json({ success: true, data: events });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Statistiques par agent (performance)
journalRouter.get('/agents-perf', async (req, res) => {
  try {
    let brigadeIds = null;
    if (req.user.role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      if (bureau) brigadeIds = (await prisma.brigade.findMany({ where: { bureauId: bureau.id }, select: { id: true } })).map(b => b.id);
    }
    const agents = await prisma.agent.findMany({
      where: brigadeIds ? { brigadeId: { in: brigadeIds } } : {},
      include: {
        utilisateur: { select: { nom: true, prenom: true } },
        brigade: { select: { nom: true } },
        _count: { select: { fichesActivite: true } }
      }
    });

    const perf = await Promise.all(agents.map(async (agent) => {
      const violations = await prisma.violation.count({
        where: { ficheActivite: { agentId: agent.id } }
      });
      const zonesVisitees = await prisma.ficheActivite.findMany({
        where: { agentId: agent.id },
        select: { commercant: { select: { zoneId: true } } },
        distinct: ['commercantId']
      });
      const zonesUniques = new Set(zonesVisitees.map(f => f.commercant?.zoneId).filter(Boolean)).size;
      return {
        id: agent.id,
        nom: `${agent.utilisateur.prenom} ${agent.utilisateur.nom}`,
        brigade: agent.brigade?.nom,
        nbMissions: agent._count.fichesActivite,
        nbViolations: violations,
        nbZones: zonesUniques
      };
    }));

    res.json({ success: true, data: perf });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Tableau de bord surveillance brigades (sorties aujourd'hui)
journalRouter.get('/brigades-today', async (req, res) => {
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);

    let whereB = {};
    if (req.user.role === 'CHEF_BUREAU') {
      const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
      if (bureau) whereB = { bureauId: bureau.id };
    }

    const brigades = await prisma.brigade.findMany({
      where: { actif: true, ...whereB },
      include: {
        agents: { include: { utilisateur: { select: { nom: true, prenom: true } } } },
        bureau: { select: { nom: true } }
      }
    });

    const result = await Promise.all(brigades.map(async (brigade) => {
      const missionsAujourdhui = await prisma.ordreMission.findMany({
        where: { brigadeId: brigade.id, dateMission: { gte: today, lt: tomorrow } },
        select: { id: true, statut: true, reference: true }
      });
      const fichesAujourdhui = await prisma.ficheActivite.count({
        where: { agent: { brigadeId: brigade.id }, dateVisite: { gte: today, lt: tomorrow } }
      });
      const violationsAujourdhui = await prisma.violation.count({
        where: { ficheActivite: { agent: { brigadeId: brigade.id }, dateVisite: { gte: today, lt: tomorrow } } }
      });
      return {
        id: brigade.id,
        nom: brigade.nom,
        bureau: brigade.bureau?.nom,
        nbAgents: brigade.agents.length,
        sortieAujourdhui: missionsAujourdhui.length > 0,
        nbMissions: missionsAujourdhui.length,
        nbFiches: fichesAujourdhui,
        nbViolations: violationsAujourdhui,
        missions: missionsAujourdhui
      };
    }));

    res.json({ success: true, data: result });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = {
  ordreMissionRouter,
  ficheActiviteRouter,
  violationRouter,
  planControleRouter,
  recommandationRouter,
  statistiqueRouter,
  journalRouter
};