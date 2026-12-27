const mongoose = require("mongoose");
const MenuItem = require("../models/MenuItem");
const Table = require("../models/Table");
const {
  TAX_RATE,
  computeTotals,
  toQuantity,
  createOrderWithNumber,
} = require("../utils/orders");

const errorStatus = (err) => {
  if (err.name === "ValidationError" || err.name === "CastError") return 400;
  if (err.code === 11000) return 400;
  return 500;
};

const sendError = (res, err, message) => {
  console.error(err);
  res.status(errorStatus(err)).json({ message });
};

const cleanText = (value, maxLength) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

// GET /api/public/menu — customer-facing menu (no login needed)
exports.getPublicMenu = async (req, res) => {
  try {
    const items = await MenuItem.find()
      .sort({ category: 1, name: 1 })
      .select("name description price category isavailable imageURL");

    res.json({ items });
  } catch (err) {
    sendError(res, err, "Failed to load menu");
  }
};

// GET /api/public/tables — tables customers can pick from
exports.getPublicTables = async (req, res) => {
  try {
    const tables = await Table.find()
      .sort({ tableNumber: 1 })
      .select("tableNumber capacity status");

    res.json({ tables });
  } catch (err) {
    sendError(res, err, "Failed to load tables");
  }
};

// POST /api/public/orders — customer places an order from their table (no login needed)
exports.createPublicOrder = async (req, res) => {
  try {
    const body = req.body || {};
    const { items, tableId, tableNumber } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Please add at least one item to your order" });
    }
    if (items.length > 50) {
      return res.status(400).json({ message: "Too many items in one order" });
    }

    let table = null;
    if (tableId) {
      if (!mongoose.isValidObjectId(tableId)) {
        return res.status(400).json({ message: "Please select a valid table" });
      }
      table = await Table.findById(tableId);
    } else if (tableNumber !== undefined && tableNumber !== null && tableNumber !== "") {
      const num = Number(tableNumber);
      if (!Number.isFinite(num)) {
        return res.status(400).json({ message: "Please select a valid table number" });
      }
      table = await Table.findOne({ tableNumber: num });
    } else {
      return res.status(400).json({ message: "Please select your table number" });
    }

    if (!table) {
      return res.status(404).json({ message: "Table not found" });
    }

    const menuIds = items.map((i) => i?.menuItemId).filter(Boolean);
    if (menuIds.some((id) => !mongoose.isValidObjectId(id))) {
      return res.status(400).json({
        message: "One of the selected items is no longer on the menu",
      });
    }
    const menuItems = await MenuItem.find({ _id: { $in: menuIds } });
    const menuMap = new Map(menuItems.map((m) => [m._id.toString(), m]));

    const orderItems = [];
    for (const item of items) {
      const menuItem = menuMap.get(String(item?.menuItemId));

      if (!menuItem) {
        return res.status(400).json({
          message: "One of the selected items is no longer on the menu",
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
        notes: cleanText(item.notes, 200),
      });
    }

    const { subtotal, tax, total } = computeTotals(orderItems);
    const customerName = cleanText(body.customerName, 60);
    const createdByName = customerName || "Customer";

    const order = await createOrderWithNumber({
      table: table._id,
      tableNumber: table.tableNumber,
      items: orderItems,
      subtotal,
      taxRate: TAX_RATE,
      tax,
      total,
      notes: cleanText(body.notes, 500),
      orderSource: "customer",
      createdBy: null,
      createByName: createdByName,
      customerName,
      history: [{ status: "pending", changedBy: createdByName }],
    });

    table.status = "occupied";
    await table.save();

    res.status(201).json({ order });
  } catch (err) {
    sendError(res, err, "Failed to place order");
  }
};
