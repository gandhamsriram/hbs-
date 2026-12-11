const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const authController = require('../controllers/auth');
const securityController = require('../controllers/security');

const recoveryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: { message: 'Too many recovery requests from this IP. Please try again later.' }
});

router.post('/login', authController.studentLogin);
router.post('/admin/login', authController.adminLogin);
router.post('/register', authController.register); // For demo/setup purposes

// Security-question password recovery
router.post('/forgot-password/questions', recoveryLimiter, securityController.getForgotPasswordQuestions);
router.post('/forgot-password/verify', recoveryLimiter, securityController.verifyForgotPasswordAnswers);
router.post('/forgot-password/reset', recoveryLimiter, securityController.resetPasswordWithSecurityToken);

module.exports = router;
