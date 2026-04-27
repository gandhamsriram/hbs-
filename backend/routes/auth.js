const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth');

router.post('/login', authController.studentLogin);
router.post('/admin/login', authController.adminLogin);
router.post('/register', authController.register); // For demo/setup purposes

module.exports = router;
