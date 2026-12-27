const Order = require("../models/Order");

// 5% tax
const TAX_RATE = 0.05;

// Generate Order Number: ORD-YYYYMMDD-0001, sequential per day
const generateOrderNumber = async () => {
  const today = new Date();
  const stamp = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(
    2,
    "0",
  )}${String(today.getDate()).padStart(2, "0")}`;
  const prefix = `ORD-${stamp}-`;

  const last = await Order.findOne({ orderNumber: { $regex: `^${prefix}` } })
    .sort({ createdAt: -1 })
    .select("orderNumber");

  const lastSeq = last ? parseInt(last.orderNumber.slice(prefix.length), 10) || 0 : 0;

  return `${prefix}${String(lastSeq + 1).padStart(4, "0")}`;
};

// Calculate Totals
const computeTotals = (items) => {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
  const total = Math.round((subtotal + tax) * 100) / 100;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    tax,
    total,
  };
};

const toQuantity = (value) =>
  Math.min(99, Math.max(1, Math.floor(Number(value) || 1)));

// Create an order with a unique, sequential order number (retries on collisions)
const createOrderWithNumber = async (data) => {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await Order.create({ ...data, orderNumber: await generateOrderNumber() });
    } catch (err) {
      if (err.code === 11000 && err.keyPattern?.orderNumber && attempt < 2) continue;
      throw err;
    }
  }
};

module.exports = {
  TAX_RATE,
  computeTotals,
  toQuantity,
  createOrderWithNumber,
};
