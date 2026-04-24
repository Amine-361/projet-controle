const express = require('express');
const prisma = require('../config/prisma');
const { authenticate } = require('../middleware/auth.middleware');

const notificationRouter = express.Router();
notificationRouter.use(authenticate);

// GET mes notifications
notificationRouter.get('/', async (req, res) => {
    try {
        const notifications = await prisma.notification.findMany({
            where: { utilisateurId: req.user.id },
            orderBy: { createdAt: 'desc' },
            take: 50
        });
        const nonLues = await prisma.notification.count({
            where: { utilisateurId: req.user.id, lu: false }
        });
        res.json({ success: true, data: notifications, nonLues });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// PUT marquer toutes comme lues  ← DOIT être AVANT /:id/lire
notificationRouter.put('/lire-tout', async (req, res) => {
    try {
        await prisma.notification.updateMany({
            where: { utilisateurId: req.user.id, lu: false },
            data: { lu: true }
        });
        res.json({ success: true });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// PUT marquer une notification comme lue
notificationRouter.put('/:id/lire', async (req, res) => {
    try {
        await prisma.notification.update({ where: { id: req.params.id }, data: { lu: true } });
        res.json({ success: true });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = notificationRouter;