const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');

const {
getMenuItems, 
createMenuItem, 
updateMenuItem, 
deleteMenuItem} = require('../controller/menuController');

router.use(protect);
router.route("/").get(getMenuItems).post(adminOnly, createMenuItem);
router.route("/:id").put(adminOnly, updateMenuItem).delete(adminOnly, deleteMenuItem);


module.exports = router;