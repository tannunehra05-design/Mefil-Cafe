const express = require("express");
const router = express.Router();
const { protect, adminOnly} = require("../middleware/auth");
const { getOrders, getStats, getOrderById, updateStatus, checkout, addItems, createOrder } = require("../controller/orderController");

router.use(protect);

router.route("/").get(getOrders).post(createOrder);
router.get("/stats/summary", getStats);
router.get("/:id", getOrderById);
router.post("/:id/items", addItems);
router.patch("/:id/status", updateStatus);
router.post("/:id/checkout", checkout);

module.exports = router;
