const Table = require('../models/Table');

const TABLE_STATUSES = ['available', 'occupied', 'reserved'];

const errorStatus = (err) => {
    if (err.name === 'ValidationError' || err.name === 'CastError') return 400;
    if (err.code === 11000) return 400;
    return 500;
};

const sendError = (res, err, message) => {
    console.error(err);
    res.status(errorStatus(err)).json({ message, error: err.message });
};

const parsePositiveInt = (value) => {
    const num = Number(value);
    return Number.isFinite(num) && num >= 1 ? num : null;
};

exports.getTables = async (req, res) => {
    try {
        const tables = await Table.find().sort({ tableNumber: 1 });
        res.json({ tables });
    } catch (err) {
        sendError(res, err, 'Failed to fetch tables');
    }
};

exports.createTable = async (req, res) => {
    try {
        const { tableNumber: rawNumber, capacity: rawCapacity } = req.body;
        const tableNumber = parsePositiveInt(rawNumber);
        if (!tableNumber) {
            return res.status(400).json({ message: 'A valid table number is required' });
        }

        const capacity = rawCapacity === undefined ? 2 : parsePositiveInt(rawCapacity);
        if (!capacity) {
            return res.status(400).json({ message: 'Capacity must be at least 1' });
        }

        const existing = await Table.findOne({ tableNumber });
        if (existing) {
            return res.status(400).json({ message: 'Table number already exists' });
        }

        const table = await Table.create({ tableNumber, capacity });
        res.status(201).json({ table });
    } catch (err) {
        sendError(res, err, 'Failed to create table');
    }
};

exports.updateTable = async (req, res) => {
    try {
        const { tableNumber, capacity, status } = req.body;
        const updates = {};

        if (tableNumber !== undefined) {
            const num = parsePositiveInt(tableNumber);
            if (!num) return res.status(400).json({ message: 'A valid table number is required' });
            updates.tableNumber = num;
        }
        if (capacity !== undefined) {
            const cap = parsePositiveInt(capacity);
            if (!cap) return res.status(400).json({ message: 'Capacity must be at least 1' });
            updates.capacity = cap;
        }
        if (status !== undefined) {
            if (!TABLE_STATUSES.includes(status)) {
                return res.status(400).json({
                    message: `Invalid status. Allowed values: ${TABLE_STATUSES.join(', ')}`,
                });
            }
            updates.status = status;
        }

        const table = await Table.findByIdAndUpdate(req.params.id, updates, {
            new: true,
            runValidators: true,
        });
        if (!table) return res.status(404).json({ message: 'Table not found' });
        res.json({ table });
    } catch (err) {
        sendError(res, err, 'Failed to update table');
    }
};

exports.deleteTable = async (req, res) => {
    try {
        const table = await Table.findByIdAndDelete(req.params.id);
        if (!table) return res.status(404).json({ message: 'Table not found' });
        res.json({ message: 'Table deleted successfully' });
    } catch (err) {
        sendError(res, err, 'Failed to delete table');
    }
};
