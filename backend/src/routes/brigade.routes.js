const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/brigade.controller');
const { authenticate, isChefService, isChefBureau } = require('../middleware/auth.middleware');

router.use(authenticate);

router.get('/',       isChefBureau, ctrl.getToutesBrigades);
router.get('/:id',    isChefBureau, ctrl.getBrigade);
router.post('/',      isChefService, ctrl.creerBrigade);
router.put('/:id',    isChefService, ctrl.modifierBrigade);
router.delete('/:id', isChefService, ctrl.supprimerBrigade);

module.exports = router;
