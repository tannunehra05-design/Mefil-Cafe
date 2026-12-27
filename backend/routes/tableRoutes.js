const express = require('express');
const router = express.Router();
const {protect, adminOnly} = require('../middleware/auth');
const {
    getTables,
    createTable,
    updateTable,
    deleteTable
} = require('../controller/tableController');

router.use(protect);
router.route("/").get(getTables).post(adminOnly, createTable);
router.route("/:id").put(adminOnly, updateTable).delete(adminOnly, deleteTable );


module.exports = router;