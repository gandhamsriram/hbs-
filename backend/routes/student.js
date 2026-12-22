const express = require('express');
const router = express.Router();
const studentController = require('../controllers/student');
const laundryController = require('../controllers/laundry');
const supportController = require('../controllers/support');
const securityController = require('../controllers/security');
const { verifyToken, requireStudent } = require('../middleware/auth');

router.use(verifyToken, requireStudent); // Apply to all below

router.get('/profile', studentController.getMyProfile);
router.put('/profile', studentController.updateMyProfile);
router.get('/laundry/config', laundryController.getLaundryConfig);
router.get('/laundry/summary', laundryController.getStudentLaundrySummary);
router.post('/laundry/requests', laundryController.submitLaundryRequest);
router.get('/rooms/availability', studentController.getSharingAvailability);
router.get('/rooms/available', studentController.getAvailableRooms);
router.post('/bookings/select', studentController.selectRoom);
router.post('/bookings/pay', studentController.payForRoom);
router.get('/bookings/my', studentController.getMyBookings);
router.get('/bookings/:bookingId/receipt', studentController.downloadBookingReceipt);
router.get('/bookings/:bookingId/refund-receipt', studentController.downloadRefundReceipt);
router.get('/notifications', studentController.getMyNotifications);
router.put('/notifications/read', studentController.markNotificationsRead);
router.get('/complaints', supportController.getMyComplaints);
router.post('/complaints', supportController.createComplaint);
router.post('/complaints/unblock-request', supportController.createLaundryUnblockRequest);
router.get('/announcements', supportController.getAnnouncements);

// Security Questions
router.get('/security-questions/status', securityController.getSecurityQuestionStatus);
router.post('/security-questions/setup', securityController.setupOrUpdateSecurityQuestions);

module.exports = router;
