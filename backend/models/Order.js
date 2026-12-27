const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
    menuItem: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    notes: { type: String, default: '' },
},{
    _id: false}
)
    
const historySchema = new mongoose.Schema({
   status:{type: String, required: true},
   changedBy:{type:String, default: 'system'},
    changedAt:{type: Date, default: Date.now}
}, { _id: false });

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    table: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Table",
      required: true,
    },
    tableNumber: { type: Number, required: true },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: "Order must contain at least one item",
      },
    },
    status: {
      type: String,
      enum: ["pending", "preparing", "ready", "served", "paid", "cancelled"],
      default: "pending",
    },
    subtotal: { type: Number, required: true },
    taxRate: { type: Number, required: true },
    tax: { type: Number, default: 0 },
    total: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: ["Cash", "Card", "UPI", ""],
      default: "",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    createByName: { type: String, default: "Customer" },
    customerName: { type: String, default: "" },
    orderSource: {
      type: String,
      enum: ["staff", "customer"],
      default: "staff",
    },
    notes: { type: String, default: "" },
    history: [historySchema],
    paidAt: { type: Date, default: null },
  },
  { timestamps: true },
);   

orderSchema.index({ status: 1, createdAt: -1 }); 

module.exports = mongoose.model('Order', orderSchema);
