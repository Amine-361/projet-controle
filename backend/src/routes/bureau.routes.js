const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/bureau.controller');
const { authenticate, isChefService } = require('../middleware/auth.middleware');

router.use(authenticate);

router.get('/',           isChefService, ctrl.getTousBureaux);
router.get('/:id',        isChefService, ctrl.getBureau);
router.post('/',          isChefService, ctrl.creerBureau);
router.put('/:id',        isChefService, ctrl.modifierBureau);
router.delete('/:id',     isChefService, ctrl.supprimerBureau);
router.put('/:id/brigades', isChefService, ctrl.assignerBrigades);

module.exports = router;
