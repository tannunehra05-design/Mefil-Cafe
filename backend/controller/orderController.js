const Order = require("../models/Order");
const MenuItem = require("../models/MenuItem");
const Table = require("../models/Table");
const {
  TAX_RATE,
  computeTotals,
  toQuantity,
  createOrderWithNumber,
} = require("../utils/orders");

const ORDER_STATUSES = ["pending", "preparing", "ready", "served", "paid", "cancelled"];
const ACTIVE_STATUSES = ["pending", "preparing", "ready", "served"];

const errorStatus = (err) => {
  if (err.name === "ValidationError" || err.name === "CastError") return 400;
  if (err.code === 11000) return 400;
  return 500;
};

const sendError = (res, err, message) => {
  console.error(err);
  res.status(errorStatus(err)).json({ message, error: err.message });
};

const normalizeStatus = (status) =>
  typeof status === "string" ? status.trim().toLowerCase() : "";

const parseDate = (value, endOfDay = false) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(String(value).trim())) {
    date.setHours(23, 59, 59, 999);
  }
  return date;
};

// Create Order
exports.createOrder = async (req, res) => {
  try {
    const { tableId, items, notes } = req.body;

    if (!tableId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: "A table and at least one item are required",
      });
    }

    const table = await Table.findById(tableId);

    if (!table) {
      return res.status(404).json({
        message: "Table not found",
      });
    }

    const menuIds = items.map((i) => i.menuItemId);
    const menuItems = await MenuItem.find({
      _id: { $in: menuIds },
    });

    const menuMap = new Map(menuItems.map((m) => [m._id.toString(), m]));

    const orderItems = [];

    for (const item of items) {
      const menuItem = menuMap.get(String(item.menuItemId));

      if (!menuItem) {
        return res.status(404).json({
          message: `Menu item not found ${item.menuItemId}`,
        });
      }

      if (!menuItem.isavailable) {
        return res.status(400).json({
          message: `${menuItem.name} is currently not available`,
        });
      }

      orderItems.push({
        menuItem: menuItem._id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: toQuantity(item.quantity),
        notes: item.notes || "",
      });
    }

    const { subtotal, tax, total } = computeTotals(orderItems);

    const newOrder = await createOrderWithNumber({
      table: table._id,
      tableNumber: table.tableNumber,
      items: orderItems,
      subtotal,
      taxRate: TAX_RATE,
      tax,
      total,
      notes: notes || "",
      orderSource: "staff",
      createdBy: req.user._id,
      createByName: req.user.name,
      history: [
        {
          status: "pending",
          changedBy: req.user.name,
        },
      ],
    });

    table.status = "occupied";
    await table.save();

    res.status(201).json(newOrder);
  } catch (err) {
    sendError(res, err, "Failed to create order");
  }
};

// Get All Orders
exports.getOrders = async (req, res) => {
  try {
    const { status, tableNumber, from, to } = req.query;
    const filter = {};

    if (status) filter.status = normalizeStatus(status);
    if (tableNumber) {
      const num = Number(tableNumber);
      if (!Number.isFinite(num)) {
        return res.status(400).json({ message: "tableNumber must be a number" });
      }
      filter.tableNumber = num;
    }

    if (from || to) {
      filter.createdAt = {};

      if (from) {
        const fromDate = parseDate(from);
        if (!fromDate) return res.status(400).json({ message: "Invalid 'from' date" });
        filter.createdAt.$gte = fromDate;
      }
      if (to) {
        const toDate = parseDate(to, true);
        if (!toDate) return res.status(400).json({ message: "Invalid 'to' date" });
        filter.createdAt.$lte = toDate;
      }
    }

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .populate("table")
      .populate("items.menuItem");

    res.status(200).json(orders);
  } catch (err) {
    sendError(res, err, "Failed to fetch orders");
  }
};

// Get Order By ID
exports.getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate("table")
      .populate("items.menuItem");

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    res.json({ order });
  } catch (err) {
    sendError(res, err, "Failed to fetch order");
  }
};

// Add Items
exports.addItems = async (req, res) => {
  try {
    const { items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: "At least one item is required",
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    if (["paid", "cancelled"].includes(order.status)) {
      return res.status(400).json({
        message: `Cannot add items to a ${order.status} order`,
      });
    }

    const menuIds = items.map((i) => i.menuItemId);

    const menuItems = await MenuItem.find({
      _id: { $in: menuIds },
    });

    const menuMap = new Map(menuItems.map((m) => [m._id.toString(), m]));

    const newItems = [];

    for (const i of items) {
      const menuItem = menuMap.get(String(i.menuItemId));

      if (!menuItem) {
        return res.status(404).json({
          message: `Menu item not found: ${i.menuItemId}`,
        });
      }

      if (!menuItem.isavailable) {
        return res.status(400).json({
          message: `${menuItem.name} is currently not available`,
        });
      }

      newItems.push({
        menuItem: menuItem._id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: toQuantity(i.quantity),
        notes: i.notes || "",
      });
    }

    order.items.push(...newItems);

    const { subtotal, tax, total } = computeTotals(order.items);

    order.subtotal = subtotal;
    order.tax = tax;
    order.total = total;

    await order.save();

    res.json({ order });
  } catch (err) {
    sendError(res, err, "Failed to add items");
  }
};

// Update Order Status
exports.updateStatus = async (req, res) => {
  try {
    const status = normalizeStatus(req.body.status);

    if (!ORDER_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `Invalid status. Allowed values: ${ORDER_STATUSES.join(", ")}`,
      });
    }

    if (status === "paid") {
      return res.status(400).json({
        message: "Use POST /api/order/:id/checkout to mark an order as paid",
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    if (["paid", "cancelled"].includes(order.status)) {
      return res.status(400).json({
        message: `Cannot change status of a ${order.status} order`,
      });
    }

    if (order.status === status) {
      return res.json({ order });
    }

    order.status = status;

    order.history.push({
      status,
      changedBy: req.user.name,
    });

    if (status === "cancelled") {
      const table = await Table.findById(order.table);

      if (table) {
        table.status = "available";
        await table.save();
      }
    }

    await order.save();

    res.json({ order });
  } catch (err) {
    sendError(res, err, "Failed to update order status");
  }
};

// Checkout
exports.checkout = async (req, res) => {
  try {
    const { paymentMethod } = req.body;

    if (!["Cash", "Card", "UPI"].includes(paymentMethod)) {
      return res.status(400).json({
        message: "A valid payment method is required",
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    if (order.status === "paid") {
      return res.status(400).json({
        message: "Order is already paid",
      });
    }

    if (order.status === "cancelled") {
      return res.status(400).json({
        message: "Order is already cancelled",
      });
    }

    order.status = "paid";
    order.paymentMethod = paymentMethod;
    order.paidAt = new Date();

    order.history.push({
      status: "paid",
      changedBy: req.user.name,
    });

    await order.save();

    const table = await Table.findById(order.table);

    if (table) {
      table.status = "available";
      await table.save();
    }

    res.json({ order });
  } catch (err) {
    sendError(res, err, "Failed to checkout order");
  }
};

// Get Statistics
exports.getStats = async (req, res) => {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [activeCount, todayOrders, paidToday] = await Promise.all([
      Order.countDocuments({
        status: { $in: ACTIVE_STATUSES },
      }),

      Order.countDocuments({
        createdAt: { $gte: startOfDay },
      }),

      Order.find({
        status: "paid",
        paidAt: { $gte: startOfDay },
      }),
    ]);

    const revenueToday = paidToday.reduce((sum, o) => sum + o.total, 0);

    const topItemsAgg = await Order.aggregate([
      {
        $match: {
          status: "paid",
          paidAt: { $gte: startOfDay },
        },
      },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.name",
          quantity: { $sum: "$items.quantity" },
        },
      },
      { $sort: { quantity: -1 } },
      { $limit: 5 },
    ]);

    res.json({
      activeCount,
      todayOrders,
      revenueToday: Math.round(revenueToday * 100) / 100,
      paidTodayCount: paidToday.length,
      topItems: topItemsAgg,
    });
  } catch (err) {
    sendError(res, err, "Failed to fetch stats");
  }
};
