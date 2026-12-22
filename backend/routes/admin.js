const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin');
const laundryController = require('../controllers/laundry');
const supportController = require('../controllers/support');
const adminExtraController = require('../controllers/adminExtra');
const { verifyToken, requireAdmin } = require('../middleware/auth');
const { adminActionLogger } = require('../middleware/adminLog');

router.get('/slot', adminController.getSlotDetails); // Public-ish for countdown

router.use(verifyToken, requireAdmin); // Protect all routes

// Example of audit logging wrapped middleware
router.post('/rooms', adminActionLogger('CREATE_ROOM'), adminController.createRoom);
router.post('/rooms/bulk', adminActionLogger('BULK_CREATE_ROOMS'), adminController.bulkCreateRooms);
router.get('/rooms', adminController.getRooms);
router.put('/rooms/:id', adminActionLogger('UPDATE_ROOM'), adminController.updateRoom);
router.post('/rooms/:id/take-back', adminActionLogger('TAKE_BACK_ROOM'), adminController.takeBackRoom);
router.delete('/rooms/:id', adminActionLogger('DELETE_ROOM'), adminController.deleteRoom);

router.put('/bookings/:id/override', adminActionLogger('MANUAL_ROOM_ALLOTMENT'), adminController.manualAllotment);
router.get('/finance-logs', adminController.getFinanceLogs);
router.put('/finance-logs/:id/refund-status', adminActionLogger('UPDATE_REFUND_STATUS'), adminController.updateRefundStatus);
router.delete('/finance-logs/:id', adminActionLogger('DELETE_FINANCE_LOG'), adminController.deleteFinanceLog);
router.get('/pending-bookings', adminController.getPendingBookings);

router.put('/slot', adminActionLogger('UPDATE_BOOKING_SLOT'), adminController.updateSlot);


router.get('/audit-log', adminController.getAuditLogs);

router.get('/bookings', adminController.getAllBookings);
router.delete('/bookings/:id/revoke', adminActionLogger('REVOKE_BOOKING'), adminController.revokeBooking);
router.delete('/bookings/:id', adminActionLogger('DELETE_BOOKING'), adminController.deleteBooking);

// Laundry Management
router.get('/laundry/settings', laundryController.getLaundryConfig);
router.put('/laundry/settings', adminActionLogger('UPDATE_LAUNDRY_SETTINGS'), laundryController.updateLaundryConfig);
router.get('/laundry/subscribers', laundryController.getLaundrySubscribers);
router.post('/laundry/subscriptions/:id/record-wash', adminActionLogger('RECORD_LAUNDRY_WASH'), laundryController.recordWash);
router.post('/laundry/subscriptions/:id/undo-wash', adminActionLogger('UNDO_LAUNDRY_WASH'), laundryController.undoWash);
router.get('/laundry/subscriptions/:id/history', laundryController.getWashHistory);
router.get('/laundry/requests', laundryController.getAdminLaundryRequests);
router.put('/laundry/requests/:id/verify', adminActionLogger('VERIFY_LAUNDRY_COUNT_WEIGHT'), laundryController.verifyLaundryRequest);
router.post('/laundry/requests/:id/verify-collection', adminActionLogger('VERIFY_LAUNDRY_COLLECTION'), laundryController.verifyCollectionCode);
router.put('/laundry/requests/:id/status', adminActionLogger('UPDATE_LAUNDRY_STATUS'), laundryController.updateLaundryRequestStatus);

router.get('/notifications', adminExtraController.getAdminNotifications);
router.put('/notifications/read', adminExtraController.markAdminNotificationsRead);

// Complaints & Announcements
router.get('/complaints', supportController.getAllComplaints);
router.put('/complaints/:id', adminActionLogger('UPDATE_COMPLAINT'), supportController.updateComplaint);
router.post('/complaints/:id/unblock-decision', adminActionLogger('LAUNDRY_CODE_UNBLOCK_DECISION'), supportController.decideLaundryUnblockRequest);
router.get('/announcements', supportController.getAnnouncements);
router.post('/announcements', adminActionLogger('CREATE_ANNOUNCEMENT'), supportController.createAnnouncement);
router.put('/announcements/:id', adminActionLogger('UPDATE_ANNOUNCEMENT'), supportController.updateAnnouncement);
router.delete('/announcements/:id', adminActionLogger('DELETE_ANNOUNCEMENT'), supportController.deleteAnnouncement);

// Student Management, Analytics & Reports
router.get('/students', adminExtraController.getStudents);
router.get('/students/:id', adminExtraController.getStudentDetails);
router.put('/students/:id/status', adminActionLogger('TOGGLE_STUDENT_STATUS'), adminExtraController.toggleStudentStatus);
router.get('/analytics', adminExtraController.getAnalytics);
router.get('/reports/:type', adminExtraController.exportReport);

module.exports = router;
