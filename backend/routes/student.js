const express = require('express');
const router = express.Router();
const studentController = require('../controllers/student');
const { verifyToken, requireStudent } = require('../middleware/auth');

router.use(verifyToken, requireStudent); // Apply to all below

router.get('/rooms/available', studentController.getAvailableRooms);
router.post('/bookings/select', studentController.selectRoom);
router.post('/bookings/pay', studentController.payForRoom);
router.get('/bookings/my', studentController.getMyBookings);

module.exports = router;
