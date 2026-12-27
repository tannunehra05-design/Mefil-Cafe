const jwt = require('jsonwebtoken');
const User = require('../models/User');

const signToken = (id) =>
    jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const errorStatus = (err) => {
    if (err.name === 'ValidationError' || err.name === 'CastError') return 400;
    if (err.code === 11000) return 400;
    return 500;
};

// @desc Register a new account
// @route POST /api/auth/register
exports.register = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Please provide name, email and password' });
        }
        if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
            return res.status(400).json({ message: 'Invalid input' });
        }

        const trimmedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        if (!trimmedName) {
            return res.status(400).json({ message: 'Please provide your name' });
        }
        if (!EMAIL_RE.test(normalizedEmail)) {
            return res.status(400).json({ message: 'Please provide a valid email address' });
        }
        if (password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters long' });
        }

        const existing = await User.findOne({ email: normalizedEmail });
        if (existing) {
            return res.status(400).json({ message: 'An account with this email already exists' });
        }

        // first ever registered account becomes admin automatically
        const userCount = await User.countDocuments();
        const role = userCount === 0 ? 'admin' : 'staff';

        const user = await User.create({
            name: trimmedName,
            email: normalizedEmail,
            password,
            role,
        });
        const token = signToken(user._id);
        res.status(201).json({ token, user: user.toSafeObject() });
    } catch (err) {
        res.status(errorStatus(err)).json({ message: 'Registration failed', error: err.message });
    }
};

// @desc Login
// @route POST /api/auth/login
exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: 'Please provide email and password' });
        }
        if (typeof email !== 'string' || typeof password !== 'string') {
            return res.status(400).json({ message: 'Invalid input' });
        }

        const user = await User.findOne({ email: email.trim().toLowerCase() });
        if (!user || !(await user.comparePassword(password))) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }
        const token = signToken(user._id);
        res.json({ token, user: user.toSafeObject() });
    } catch (err) {
        res.status(errorStatus(err)).json({ message: 'Login failed', error: err.message });
    }
};

// @desc Get current logged-in user
// @route GET /api/auth/me
exports.getMe = async (req, res) => {
    res.json({ user: req.user.toSafeObject ? req.user.toSafeObject() : req.user });
};
