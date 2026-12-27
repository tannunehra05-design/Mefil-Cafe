const express = require('express');
const router = express.Router();

const {
    getPublicMenu,
    getPublicTables,
    createPublicOrder,
} = require('../controller/publicController');

router.get('/menu', getPublicMenu);
router.get('/tables', getPublicTables);
router.post('/orders', createPublicOrder);

module.exports = router;
