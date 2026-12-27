const mongoose = require('mongoose');

const menuItemSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    category: { type: String, required: true, trim: true, enum: ['coffee','tea','Cold Brew','Scatters', 'Main Course', 'Dessert', 'Breakfast','Other'] },
    isavailable: { type: Boolean, default: true },
    imageURL: { type: String, default: '' },
},
{ timestamps: true }
);

module.exports = mongoose.model('MenuItem', menuItemSchema);