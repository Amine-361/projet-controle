const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, isChefService, isChefBureau, isEnTerrain } = require('../middleware/auth.middleware');

// ── Fonction : point dans polygon (Ray Casting) ──
function pointInPolygon(lat, lng, polygon) {
  if (!polygon || polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const intersect = ((yi > lng) !== (yj > lng)) && (lat < (xj - xi) * (lng - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

// ── Fonction : distance entre 2 points ──
function calcDist(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ══════════════════════════════════════════════
// ZONES
// ══════════════════════════════════════════════
const zoneRouter = express.Router();
zoneRouter.use(authenticate);

zoneRouter.get('/', async (req, res) => {
  let where = {};
  if (req.user.role === 'CHEF_BUREAU') {
    const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
    if (!bureau) return res.json({ success: true, data: [] });
    // Zones qui ont au moins une affectation de brigade appartenant à ce bureau
    where = { 
      affectationsBrigade: { some: { brigade: { bureauId: bureau.id }, actif: true } } 
    };
  }
  const zones = await prisma.zone.findMany({
    where,
    include: { _count: { select: { commercants: true } } },
    orderBy: { nom: 'asc' }
  });
  res.json({ success: true, data: zones });
});

zoneRouter.get('/:id', async (req, res) => {
  const zone = await prisma.zone.findUnique({
    where: { id: req.params.id },
    include: {
      commercants: true,
      affectations: { where: { actif: true }, include: { brigade: { select: { nom: true } } } },
      _count: { select: { commercants: true } }
    }
  });
  if (!zone) return res.status(404).json({ success: false, message: 'Zone introuvable' });
  res.json({ success: true, data: zone });
});

zoneRouter.post('/', isChefService, async (req, res) => {
  try {
    const zone = await prisma.zone.create({ data: req.body });
    res.status(201).json({ success: true, data: zone });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

zoneRouter.put('/:id', isChefService, async (req, res) => {
  try {
    const zone = await prisma.zone.update({ where: { id: req.params.id }, data: req.body });
    res.json({ success: true, data: zone });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

zoneRouter.delete('/:id', isChefService, async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.$transaction(async (tx) => {
      // 1. Supprimer recommandations liées à la zone
      await tx.recommandation.deleteMany({ where: { zoneId: id } });

      // 2. Supprimer plans de contrôle liés à la zone
      await tx.planControle.deleteMany({ where: { zoneId: id } });

      // 3. Pour chaque ordre de mission lié à la zone → supprimer agents + fiches
      const ordres = await tx.ordreMission.findMany({
        where: { zoneId: id }, select: { id: true }
      });
      const ordreIds = ordres.map(o => o.id);
      if (ordreIds.length > 0) {
        // Fiches activité → violations → PV  (cascade dans ce sens)
        const fiches = await tx.ficheActivite.findMany({
          where: { ordreMissionId: { in: ordreIds } }, select: { id: true }
        });
        const ficheIds = fiches.map(f => f.id);
        if (ficheIds.length > 0) {
          const violations = await tx.violation.findMany({
            where: { ficheActiviteId: { in: ficheIds } }, select: { id: true }
          });
          const violIds = violations.map(v => v.id);
          if (violIds.length > 0) {
            await tx.pvConstatation.deleteMany({ where: { violationId: { in: violIds } } });
            await tx.violation.deleteMany({ where: { id: { in: violIds } } });
          }
          await tx.ficheActivite.deleteMany({ where: { id: { in: ficheIds } } });
        }
        await tx.missionAgent.deleteMany({ where: { ordreMissionId: { in: ordreIds } } });
        await tx.ordreMission.deleteMany({ where: { id: { in: ordreIds } } });
      }

      // 4. Supprimer affectations de brigade liées à la zone
      await tx.affectationZone.deleteMany({ where: { zoneId: id } });

      // 5. Supprimer les commerçants (et leurs fiches / violations) liés à la zone
      const commercants = await tx.commercant.findMany({
        where: { zoneId: id }, select: { id: true }
      });
      const commercantIds = commercants.map(c => c.id);
      if (commercantIds.length > 0) {
        const fiches2 = await tx.ficheActivite.findMany({
          where: { commercantId: { in: commercantIds } }, select: { id: true }
        });
        const ficheIds2 = fiches2.map(f => f.id);
        if (ficheIds2.length > 0) {
          const violations2 = await tx.violation.findMany({
            where: { ficheActiviteId: { in: ficheIds2 } }, select: { id: true }
          });
          const violIds2 = violations2.map(v => v.id);
          if (violIds2.length > 0) {
            await tx.pvConstatation.deleteMany({ where: { violationId: { in: violIds2 } } });
            await tx.violation.deleteMany({ where: { id: { in: violIds2 } } });
          }
          await tx.ficheActivite.deleteMany({ where: { id: { in: ficheIds2 } } });
        }
        await tx.commercant.deleteMany({ where: { id: { in: commercantIds } } });
      }

      // 6. Supprimer la zone
      await tx.zone.delete({ where: { id } });
    });

    res.json({ success: true, message: 'Zone supprimée avec succès' });
  } catch (err) {
    console.error('Erreur suppression zone:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── Détecter zone depuis coordonnées ──
zoneRouter.get('/detect/:lat/:lng', async (req, res) => {
  try {
    const lat = parseFloat(req.params.lat);
    const lng = parseFloat(req.params.lng);
    const zones = await prisma.zone.findMany({ where: { actif: true } });

    // 1. Chercher dans polygon
    let detected = zones.find(z => z.polygon && pointInPolygon(lat, lng, z.polygon));

    // 2. Si pas de polygon, chercher la zone la plus proche
    if (!detected) {
      let minDist = Infinity;
      zones.forEach(z => {
        if (z.latitude && z.longitude) {
          const d = calcDist(lat, lng, z.latitude, z.longitude);
          if (d < minDist) { minDist = d; detected = z; }
        }
      });
    }

    res.json({ success: true, data: detected || null });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ══════════════════════════════════════════════
// COMMERÇANTS
// ══════════════════════════════════════════════
const commercantRouter = express.Router();
commercantRouter.use(authenticate);

commercantRouter.get('/', async (req, res) => {
  const { zoneId, typeActivite, search } = req.query;
  let where = {
    ...(zoneId && { zoneId }),
    ...(typeActivite && { typeActivite }),
    ...(search && {
      OR: [
        { nomCommercial: { contains: search, mode: 'insensitive' } },
        { nomGerant: { contains: search, mode: 'insensitive' } },
        { numRegistreCommerce: { contains: search, mode: 'insensitive' } },
        { adresse: { contains: search, mode: 'insensitive' } },
      ]
    })
  };

  if (req.user.role === 'CHEF_BUREAU') {
    const bureau = await prisma.bureau.findUnique({ where: { chefId: req.user.id } });
    if (!bureau) return res.json({ success: true, data: [] });
    // Fusionner le filtre zone si un zoneId est déjà présent
    const bureauZoneFilter = { 
      zone: { affectationsBrigade: { some: { brigade: { bureauId: bureau.id }, actif: true } } } 
    };
    where = { ...where, ...bureauZoneFilter };
  }

  const commercants = await prisma.commercant.findMany({
    where,
    include: {
      zone: { select: { nom: true } },
      fichesActivite: { select: { id: true, resultat: true, dateVisite: true }, orderBy: { dateVisite: 'desc' }, take: 5 },
      violations: { select: { id: true, statut: true, gravite: true } },
      _count: { select: { fichesActivite: true, violations: true } }
    },
    orderBy: { nomCommercial: 'asc' }
  });
  res.json({ success: true, data: commercants });
});

commercantRouter.get('/:id', async (req, res) => {
  const c = await prisma.commercant.findUnique({
    where: { id: req.params.id },
    include: {
      zone: true,
      fichesActivite: {
        orderBy: { dateVisite: 'desc' },
        take: 10,
        include: { agent: { include: { utilisateur: { select: { nom: true, prenom: true } } } } }
      },
      violations: { orderBy: { createdAt: 'desc' } }
    }
  });
  if (!c) return res.status(404).json({ success: false, message: 'Commerçant introuvable' });
  res.json({ success: true, data: c });
});

// Ajout depuis bureau (chef service) ou terrain (agent/chef brigade)
commercantRouter.post('/', async (req, res) => {
  try {
    const ajouteDepuisTerrain = req.user.role === 'AGENT' || req.user.role === 'CHEF_BRIGADE';
    // Si adresse vide, générer depuis coordonnées ou nom
    const adresse = req.body.adresse || (req.body.latitude && req.body.longitude
      ? `${parseFloat(req.body.latitude).toFixed(5)}, ${parseFloat(req.body.longitude).toFixed(5)}`
      : req.body.nomCommercial || 'Adresse non renseignée');
    const commercant = await prisma.commercant.create({
      data: { ...req.body, ajouteDepuisTerrain, adresse },
      include: { zone: { select: { nom: true } } }
    });
    res.status(201).json({ success: true, data: commercant });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

commercantRouter.put('/:id', async (req, res) => {
  try {
    const c = await prisma.commercant.update({ where: { id: req.params.id }, data: req.body });
    res.json({ success: true, data: c });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

commercantRouter.delete('/:id', isChefService, async (req, res) => {
  try {
    await prisma.commercant.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Commerçant supprimé' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = { zoneRouter, commercantRouter };