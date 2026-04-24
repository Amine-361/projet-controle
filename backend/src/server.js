const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

const app = express();

// ─── Middleware ───────────────────────────────
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL, credentials: true }));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Routes ──────────────────────────────────
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/utilisateurs', require('./routes/utilisateur.routes'));
app.use('/api/bureaux', require('./routes/bureau.routes'));
app.use('/api/brigades', require('./routes/brigade.routes'));
app.use('/api/agents', require('./routes/agent.routes'));
app.use('/api/zones', require('./routes/zone.routes'));
app.use('/api/commercants', require('./routes/commercant.routes'));
app.use('/api/ordres-mission', require('./routes/ordreMission.routes'));
app.use('/api/fiches-activite', require('./routes/ficheActivite.routes'));
app.use('/api/violations', require('./routes/violation.routes'));
app.use('/api/plans-controle', require('./routes/planControle.routes'));
app.use('/api/recommandations', require('./routes/recommandation.routes'));
app.use('/api/statistiques', require('./routes/statistique.routes'));
app.use('/api/journal', require('./routes/journal.routes'));
app.use('/api/notifications', require('./routes/notification.routes'));

// ─── Health check ────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Système de contrôle commercial - Guelma' });
});

// ─── 404 handler ─────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route non trouvée' });
});

// ─── Error handler ───────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Erreur serveur interne',
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Serveur démarré sur http://localhost:${PORT}`);
  console.log(`🏛️  Système de contrôle commercial - Wilaya de Guelma`);
});