const MenuItem = require('../models/MenuItem');

const errorStatus = (err) => (err.name === 'ValidationError' || err.name === 'CastError' ? 400 : 500);

const CATEGORIES = MenuItem.schema.path('category').enumValues;
const normalizeCategory = (value) => {
    if (typeof value !== 'string') return null;
    return CATEGORIES.find((c) => c.toLowerCase() === value.trim().toLowerCase()) || null;
};

 exports.getMenuItems = async (req, res) =>{
    try{
        const{category, isavailable} = req.query;
        const filter = {};
        if(category) {
            const canonical = normalizeCategory(category);
            if (!canonical) return res.json({ items: [] });
            filter.category = canonical;
        }
        if(isavailable !== undefined) filter.isavailable = isavailable === 'true';
        const items = await MenuItem.find(filter).sort({ category: 1, name: 1 });
        res.json({items});
    }
    catch(err){
        res.status(errorStatus(err)).json({message: 'Error fetching menu items', error: err.message});
    }
 }

 exports.createMenuItem = async (req, res) => {
    try{
        const {name, description, price, category, isavailable, imageURL} = req.body;

        if (!name || !category || price === undefined || price === null || price === '') {
          return res
            .status(400)
            .json({ message: "Name, price, and category are required" });
        }
        const canonicalCategory = normalizeCategory(category);
        if (!canonicalCategory) {
          return res.status(400).json({
            message: `Invalid category. Allowed values: ${CATEGORIES.join(', ')}`,
          });
        }
        const item = await MenuItem.create ({
            name,
            description, 
            price, 
            category: canonicalCategory, 
            isavailable : isavailable !== undefined ? isavailable : true, 
            imageURL});
        
        res.status(201).json({message: 'Menu item created successfully', item: item});
    }
    catch(err){
        res.status(errorStatus(err)).json({message: 'Error creating menu item', error: err.message});
    }
 }

 exports.updateMenuItem = async (req, res) => {
    try{
        const {name, description, price, category, isavailable, imageURL} = req.body;
        const updates = {};
        if (name !== undefined) updates.name = name;
        if (description !== undefined) updates.description = description;
        if (price !== undefined) updates.price = price;
        if (category !== undefined) {
            const canonical = normalizeCategory(category);
            if (!canonical) {
                return res.status(400).json({
                    message: `Invalid category. Allowed values: ${CATEGORIES.join(', ')}`,
                });
            }
            updates.category = canonical;
        }
        if (isavailable !== undefined) updates.isavailable = isavailable;
        if (imageURL !== undefined) updates.imageURL = imageURL;

        const item = await MenuItem.findByIdAndUpdate(req.params.id, updates, {
            new: true, 
            runValidators: true,
        });
        if(!item){
            return res.status(404).json({message: 'Menu item not found'});
        }
        res.json({item});
    }
    catch(err){
        res.status(errorStatus(err)).json({message: 'Error updating menu item', error: err.message});
    }
 }

 exports.deleteMenuItem = async (req, res) => {
    try{
        const item = await MenuItem.findByIdAndDelete(req.params.id);   
        if(!item){
            return res.status(404).json({message: 'Menu item not found'}); 
        }
        res.json({message: 'Menu item deleted successfully'});
    }
    catch(err){
        res.status(errorStatus(err)).json({message: 'Error deleting menu item', error: err.message});
    }
 }