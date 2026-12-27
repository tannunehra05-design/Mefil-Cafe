require('dotenv').config();
const express = require('express');

const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const menuRoutes = require('./routes/menuRoutes');
const tableRoutes = require('./routes/tableRoutes');
const orderRoutes = require("./routes/orderRoutes");
const publicRoutes = require('./routes/publicRoutes');



const app = express();

const allowedOrigins = (process.env.CLIENT_URL || '*')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({ origin: allowedOrigins.includes('*') ? '*' : allowedOrigins }));
app.use(express.json({ limit: "2mb" }));
app.use('/api/health', (req, res) => res.status(200).json({ message: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/tables', tableRoutes);
app.use("/api/order", orderRoutes );
app.use('/api/public', publicRoutes);

//404 handler
app.use((req, res, next) => {
    res.status(404).json({ message: 'Route not found' });
});

//Global error handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ message: 'Something went wrong!!!!' });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await connectDB();
    } catch (error) {
        console.error(error.message);
        process.exit(1);
    }

    const server = app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });

    const shutdown = async () => {
        server.close(async () => {
            await mongoose.disconnect();
            process.exit(0);
        });
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
};

startServer();
