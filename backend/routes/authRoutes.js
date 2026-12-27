const express = require('express');
const router = express.Router();
const {register, login, getMe} = require('../controller/authController..js');
const {protect} = require('../middleware/auth.js');

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);

module.exports = router;