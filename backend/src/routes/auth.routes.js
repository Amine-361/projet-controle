const express = require('express');
const router = express.Router();
const { login, getMe, changerMotDePasse } = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.post('/login', login);
router.get('/me', authenticate, getMe);
router.put('/changer-mot-de-passe', authenticate, changerMotDePasse);

module.exports = router;
