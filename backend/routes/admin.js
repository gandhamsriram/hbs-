const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin');
const { verifyToken, requireAdmin } = require('../middleware/auth');
const { adminActionLogger } = require('../middleware/adminLog');

router.get('/slot', adminController.getSlotDetails); // Public-ish for countdown

router.use(verifyToken, requireAdmin); // Protect all routes

// Example of audit logging wrapped middleware
router.post('/rooms', adminActionLogger('CREATE_ROOM'), adminController.createRoom);
router.get('/rooms', adminController.getRooms);
router.put('/rooms/:id', adminActionLogger('UPDATE_ROOM'), adminController.updateRoom);
router.delete('/rooms/:id', adminActionLogger('DELETE_ROOM'), adminController.deleteRoom);

router.put('/bookings/:id/override', adminActionLogger('MANUAL_ROOM_ALLOTMENT'), adminController.manualAllotment);
router.get('/finance-logs', adminController.getFinanceLogs);
router.get('/pending-bookings', adminController.getPendingBookings);

router.put('/slot', adminActionLogger('UPDATE_BOOKING_SLOT'), adminController.updateSlot);


router.get('/audit-log', adminController.getAuditLogs);

router.get('/bookings', adminController.getAllBookings);
router.delete('/bookings/:id/revoke', adminActionLogger('REVOKE_BOOKING'), adminController.revokeBooking);

module.exports = router;
