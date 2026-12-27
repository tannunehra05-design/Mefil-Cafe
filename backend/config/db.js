const mongoose = require('mongoose');

const connectDB = async () => {
    const uri = (process.env.MONGODB_URI || '').trim();
    if (!uri) {
        throw new Error('MONGODB_URI is not set. Add it to backend/.env.');
    }
    if (!/^mongodb(\+srv)?:\/\//.test(uri)) {
        throw new Error('MONGODB_URI must start with "mongodb://" or "mongodb+srv://".');
    }
    if (/[<>]/.test(uri)) {
        throw new Error('MONGODB_URI contains "<" or ">". Replace the <username>/<password> placeholders with your real Atlas credentials.');
    }

    try {
        const conn = await mongoose.connect(uri, {
            serverSelectionTimeoutMS: 10000,
        });
        console.log(`MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);

        mongoose.connection.on('error', (error) => {
            console.error(`MongoDB connection error: ${error.message}`);
        });
        mongoose.connection.on('disconnected', () => {
            console.warn('MongoDB disconnected');
        });
    } catch (error) {
        throw new Error(`MongoDB connection error: ${error.message}`);
    }
};

module.exports = connectDB;
