const Room = require('../models/Room');
const Booking = require('../models/Booking');
const FinanceLog = require('../models/FinanceLog');
const BookingSlot = require('../models/BookingSlot');
const AdminAuditLog = require('../models/AdminAuditLog');
const Notification = require('../models/Notification');
const LaundrySubscription = require('../models/LaundrySubscription');
const User = require('../models/User');
const { sendEmail } = require('../utils/mailer');

const ALLOWED_SHARING = [2, 3, 4, 5, 6];

const generateSequentialRoomNumbers = (block, startingRoomNumber, count) => {
  const cleanBlock = String(block || '').trim();
  const rawStart = String(startingRoomNumber || '').trim();
  if (!cleanBlock || !rawStart) return [];

  // Strip optional "BLOCK-" prefix if admin typed e.g. "B-101"
  const prefixRegex = new RegExp(`^${cleanBlock.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-`, 'i');
  const withoutPrefix = rawStart.replace(prefixRegex, '');

  if (/^\d+$/.test(withoutPrefix)) {
    const startNum = parseInt(withoutPrefix, 10);
    return Array.from({ length: count }, (_, i) => `${cleanBlock}-${startNum + i}`);
  }

  if (count === 1) {
    return [rawStart];
  }
  return [];
};

exports.createRoom = async (req, res) => {
  try {
    const { roomNumber, block, gender, type, sharing, price, laundryService } = req.body;
    const numericSharing = Number(sharing);
    if (!ALLOWED_SHARING.includes(numericSharing)) {
      return res.status(400).json({ message: 'Sharing capacity must be 2, 3, 4, 5, or 6.' });
    }
    const numericPrice = Number(price);
    if (price === undefined || price === null || price === '' || Number.isNaN(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ message: 'Valid room price (₹) is required.' });
    }
    const cleanBlock = String(block || '').trim();
    const cleanRoomNumber = String(roomNumber || '').trim();
    const existing = await Room.findOne({ block: cleanBlock, roomNumber: cleanRoomNumber });
    if (existing) {
      return res.status(409).json({
        message: `Room ${cleanRoomNumber} already exists in Block ${cleanBlock}.`,
        duplicates: [cleanRoomNumber]
      });
    }

    const beds = Array.from({ length: numericSharing }, (_, i) => ({ bedNumber: i + 1, status: 'Available' }));
    
    const room = new Room({
      roomNumber: cleanRoomNumber,
      block: cleanBlock,
      gender,
      type,
      sharing: numericSharing,
      price: numericPrice,
      beds,
      laundryService
    });
    
    await room.save();
    req.previousState = null;
    if (req.io) {
      req.io.emit('roomsChanged');
    }
    res.json({ message: 'Successfully created 1 room.', room });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.bulkCreateRooms = async (req, res) => {
  try {
    const { startingRoomNumber, numberOfRooms, block, gender, type, sharing, price, laundryService } = req.body;
    const count = Number(numberOfRooms);
    const numericSharing = Number(sharing);
    const numericPrice = Number(price);
    const cleanBlock = String(block || '').trim();

    if (!cleanBlock) {
      return res.status(400).json({ message: 'Block is required.' });
    }
    if (!Number.isInteger(count) || count < 1 || count > 200) {
      return res.status(400).json({ message: 'Number of Rooms must be a whole number between 1 and 200.' });
    }
    if (!ALLOWED_SHARING.includes(numericSharing)) {
      return res.status(400).json({ message: 'Sharing capacity must be 2, 3, 4, 5, or 6.' });
    }
    if (price === undefined || price === null || price === '' || Number.isNaN(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ message: 'Valid room price (₹) is required.' });
    }

    const generatedRoomNumbers = generateSequentialRoomNumbers(cleanBlock, startingRoomNumber, count);
    if (generatedRoomNumbers.length !== count) {
      return res.status(400).json({ message: 'Starting Room Number must be numeric (e.g. 101) for sequential room generation.' });
    }

    const existingRooms = await Room.find({
      block: cleanBlock,
      roomNumber: { $in: generatedRoomNumbers }
    }).select('roomNumber').lean();

    if (existingRooms.length > 0) {
      const duplicates = existingRooms.map(r => r.roomNumber);
      return res.status(409).json({
        message: `Duplicate room numbers already registered in Block ${cleanBlock}: ${duplicates.join(', ')}`,
        duplicates
      });
    }

    const docs = generatedRoomNumbers.map(roomNumber => ({
      roomNumber,
      block: cleanBlock,
      gender,
      type,
      sharing: numericSharing,
      price: numericPrice,
      beds: Array.from({ length: numericSharing }, (_, i) => ({ bedNumber: i + 1, status: 'Available' })),
      laundryService
    }));

    const createdRooms = await Room.insertMany(docs, { ordered: true });
    req.previousState = null;
    if (req.io) {
      req.io.emit('roomsChanged');
    }

    res.status(201).json({
      message: `Successfully created ${createdRooms.length} room${createdRooms.length === 1 ? '' : 's'}.`,
      count: createdRooms.length,
      rooms: createdRooms
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'One or more room numbers already exist in this block.' });
    }
    res.status(500).json({ message: error.message });
  }
};

exports.getRooms = async (req, res) => {
  try {
    const rooms = await Room.find({ isDeleted: { $ne: true } });
    res.json(rooms);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateRoom = async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return res.status(404).json({ message: 'Room not found' });
    
    req.previousState = room.toObject(); // Store for audit log

    const updateData = { ...req.body };
    if (updateData.price !== undefined) {
      const numericPrice = Number(updateData.price);
      if (Number.isNaN(numericPrice) || numericPrice < 0) {
        return res.status(400).json({ message: 'Valid room price (₹) is required.' });
      }
      updateData.price = numericPrice;
    }

    const updated = await Room.findByIdAndUpdate(req.params.id, updateData, { new: true });
    if (req.io) {
      req.io.emit('roomUpdated', updated);
      req.io.emit('roomsChanged');
    }
    res.json({ message: 'Room updated', room: updated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.takeBackRoom = async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room || room.isDeleted) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const activeBookings = await Booking.find({
      roomId: room._id,
      status: { $in: ['Confirmed', 'Pending'] }
    });
    const hasOccupiedBed = room.beds.some((b) => b.status === 'Booked' || b.status === 'Pending');

    if (!hasOccupiedBed && activeBookings.length === 0) {
      return res.status(400).json({ message: 'Room is already available with no active allocation.' });
    }

    req.previousState = room.toObject();

    // Release all beds in the room
    room.beds = room.beds.map((b) => ({
      bedNumber: b.bedNumber,
      status: 'Available',
      studentId: null
    }));
    await room.save();

    // Update active bookings to Cancelled while preserving booking & financial history
    if (activeBookings.length > 0) {
      await Booking.updateMany(
        { _id: { $in: activeBookings.map((b) => b._id) } },
        { $set: { status: 'Cancelled' } }
      );
    }

    if (req.io) {
      activeBookings.forEach((b) => {
        req.io.emit('bookingRevoked', {
          bookingId: b._id,
          roomId: room._id,
          bedNumber: b.bedNumber,
          studentId: b.studentId
        });
      });
      req.io.emit('roomUpdated', room);
      req.io.emit('roomsChanged');
    }

    res.json({
      message: `Room ${room.roomNumber} taken back and made available.`,
      room,
      releasedBookingsCount: activeBookings.length
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteRoom = async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room || room.isDeleted) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const hasActiveBed = room.beds.some((b) => b.status === 'Booked');
    const hasActiveBooking = await Booking.exists({ roomId: room._id, status: 'Confirmed' });
    if (hasActiveBed || hasActiveBooking) {
      return res.status(400).json({
        message: 'Cannot delete a room with an active booking. Please take back the room first.'
      });
    }

    req.previousState = room.toObject();

    const hasBookingHistory = await Booking.exists({ roomId: room._id });
    const hasFinanceHistory = await FinanceLog.exists({ roomId: room._id });

    if (hasBookingHistory || hasFinanceHistory) {
      // Soft delete to preserve historical bookings and financial transactions
      room.isDeleted = true;
      room.deletedAt = new Date();
      room.deletedBy = req.user.id;
      await room.save();
    } else {
      await Room.findByIdAndDelete(req.params.id);
    }

    if (req.io) {
      req.io.emit('roomDeleted', { roomId: room._id });
      req.io.emit('roomsChanged');
    }
    res.json({ message: 'Room deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.manualAllotment = async (req, res) => {
  try {
    const { studentId, bedNumber } = req.body;
    const room = await Room.findById(req.params.id);
    if (!room) return res.status(404).json({ message: 'Room not found' });
    
    req.previousState = room.toObject();
    
    const bedIndex = room.beds.findIndex(b => b.bedNumber === bedNumber);
    if (bedIndex === -1) return res.status(404).json({ message: 'Bed not found' });

    room.beds[bedIndex].status = 'Booked';
    room.beds[bedIndex].studentId = studentId;

    await room.save();
    if (req.io) {
      req.io.emit('roomsChanged');
    }
    res.json({ message: 'Manual allotment successful', room });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getFinanceLogs = async (req, res) => {
  try {
    const logs = await FinanceLog.find({ isDeleted: { $ne: true } })
      .populate('studentId roomId bookingId')
      .sort({ createdAt: -1 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateRefundStatus = async (req, res) => {
  try {
    const { refundStatus, refundTransactionId } = req.body;
    const allowed = ['REFUND PROCESSING', 'REFUND CREDITED', 'REFUND FAILED'];
    if (!allowed.includes(refundStatus)) {
      return res.status(400).json({ message: 'Invalid refund status.' });
    }

    const log = await FinanceLog.findById(req.params.id);
    if (!log || log.isDeleted) {
      return res.status(404).json({ message: 'Transaction record not found.' });
    }
    if (log.refundStatus === 'NONE') {
      return res.status(400).json({ message: 'Refund has not been initiated for this transaction.' });
    }
    if (log.refundStatus === 'REFUND CREDITED' || log.refundStatus === 'REFUNDED') {
      return res.status(400).json({ message: 'Refund has already been credited for this transaction.' });
    }

    if (refundStatus === 'REFUND CREDITED' && (!refundTransactionId || !String(refundTransactionId).trim())) {
      return res.status(400).json({ message: 'Verified Refund Transaction ID is required to confirm refund.' });
    }

    req.previousState = log.toObject();

    log.refundStatus = refundStatus;
    if (refundTransactionId && String(refundTransactionId).trim()) {
      log.refundTransactionId = String(refundTransactionId).trim();
    }

    if (refundStatus === 'REFUND CREDITED') {
      log.refundDate = new Date();
      log.refundRequiresManual = false;
      log.activityMessage = 'Room taken back by Admin – Booking Cancelled – Amount Refunded Successfully.';
    } else if (refundStatus === 'REFUND PROCESSING') {
      log.activityMessage = 'Room taken back by Admin – Booking Cancelled – Refund Processing.';
    } else if (refundStatus === 'REFUND FAILED') {
      log.activityMessage = 'Room taken back by Admin – Booking Cancelled – Refund Failed.';
    }

    await log.save();

    const booking = await Booking.findById(log.bookingId);
    if (booking) {
      booking.refundStatus = refundStatus;
      if (log.refundTransactionId) booking.refundTransactionId = log.refundTransactionId;
      if (log.refundDate) booking.refundDate = log.refundDate;
      await booking.save();

    if (booking.laundrySubscriptionId) {
      await LaundrySubscription.findByIdAndUpdate(booking.laundrySubscriptionId, { status: 'Cancelled' });
    }
    }

    if (refundStatus === 'REFUND CREDITED') {
      await Notification.create({
        studentId: log.studentId,
        bookingId: log.bookingId,
        title: 'Refund Credited',
        message: 'Your refund has been credited to your original payment method.',
        type: 'success'
      });
    }

    const stu = await User.findById(log.studentId).select('name email userId').lean();
    if (stu?.email) {
      sendEmail({
        to: stu.email,
        subject: `HostelEase – Refund Status Update: ${refundStatus}`,
        text: `Hello ${stu.name || stu.userId},\n\nYour refund status for Transaction ${log._id} is now: ${refundStatus}.\nRefund Amount: ₹${(log.refundAmount || log.amount).toLocaleString('en-IN')}${log.refundTransactionId ? `\nRefund Reference ID: ${log.refundTransactionId}` : ''}\n\nHostelEase Administration`
      }).catch(() => {});
    }

    if (req.io) {
      req.io.emit('financeUpdated', { logId: log._id, bookingId: log.bookingId, refundStatus });
      req.io.emit('bookingRevoked', { bookingId: log.bookingId, studentId: log.studentId });
      req.io.emit('laundryUpdated', { studentId: log.studentId });
      req.io.emit('notificationCreated', { studentId: log.studentId });
    }

    res.json({ message: `Refund status updated to ${refundStatus}.`, log });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteFinanceLog = async (req, res) => {
  try {
    const log = await FinanceLog.findById(req.params.id);
    if (!log || log.isDeleted) {
      return res.status(404).json({ message: 'Transaction record not found.' });
    }

    req.previousState = log.toObject();

    log.isDeleted = true;
    log.deletedAt = new Date();
    log.deletedBy = req.user.id;
    await log.save();

    if (req.io) {
      req.io.emit('financeUpdated', { logId: log._id, deleted: true });
    }

    res.json({ message: 'Transaction record deleted from active view.', id: log._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getPendingBookings = async (req, res) => {
  try {
    const pending = await Booking.find({ status: 'Pending' }).populate('studentId roomId');
    res.json(pending);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateSlot = async (req, res) => {
  try {
    const { isOpen, openTime, closeTime } = req.body;
    let slot = await BookingSlot.findOne();
    if (!slot) slot = new BookingSlot();
    
    req.previousState = slot.toObject();
    
    slot.isOpen = isOpen;
    slot.openTime = openTime;
    slot.closeTime = closeTime;
    await slot.save();
    
    if (req.io) {
      req.io.emit('slotUpdated', slot);
    }

    res.json({ message: 'Slot updated', slot });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getSlotDetails = async (req, res) => {
  try {
    let slot = await BookingSlot.findOne();
    if (!slot) {
      slot = new BookingSlot({ isOpen: false });
      await slot.save();
    }
    res.json(slot);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAuditLogs = async (req, res) => {
  try {
    const logs = await AdminAuditLog.find().populate('adminId', 'name userId').sort({ createdAt: -1 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAllBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ status: 'Confirmed', isDeleted: { $ne: true } }).populate('studentId roomId');
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking || booking.isDeleted) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    req.previousState = booking.toObject();

    let room = null;
    if (booking.status === 'Confirmed' || booking.status === 'Pending') {
      room = await Room.findById(booking.roomId);
      if (room) {
        const bedIndex = room.beds.findIndex((b) => b.bedNumber === booking.bedNumber);
        if (bedIndex !== -1) {
          room.beds[bedIndex].status = 'Available';
          room.beds[bedIndex].studentId = null;
          await room.save();
        }
      }
    }

    if (booking.laundrySubscriptionId) {
      await LaundrySubscription.findByIdAndUpdate(booking.laundrySubscriptionId, { status: 'Cancelled' });
    }

    // Soft-delete to preserve historical booking & financial records
    booking.isDeleted = true;
    booking.deletedAt = new Date();
    booking.deletedBy = req.user.id;
    await booking.save();

    if (req.io) {
      req.io.emit('bookingRevoked', { bookingId: booking._id, roomId: booking.roomId, bedNumber: booking.bedNumber, studentId: booking.studentId });
      if (room) req.io.emit('roomUpdated', room);
      req.io.emit('roomsChanged');
      req.io.emit('financeUpdated', { bookingId: booking._id });
      if (booking.laundrySubscriptionId) req.io.emit('laundryUpdated', { studentId: booking.studentId });
    }

    res.json({ message: 'Booking deleted from active list.', id: booking._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.revokeBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (booking.status === 'Cancelled' || booking.refundStatus !== 'NONE') {
      return res.status(400).json({ message: 'This booking has already been taken back and refund initiated.' });
    }
    
    req.previousState = booking.toObject();

    const room = await Room.findById(booking.roomId);
    if (room) {
      const bedIndex = room.beds.findIndex(b => b.bedNumber === booking.bedNumber);
      if (bedIndex !== -1) {
        room.beds[bedIndex].status = 'Available';
        room.beds[bedIndex].studentId = null;
        await room.save();
      }
    }

    const financeLog = await FinanceLog.findOne({
      bookingId: booking._id,
      studentId: booking.studentId,
      status: 'Success'
    });

    const refundAmount = financeLog ? financeLog.amount : 0;
    const now = new Date();

    booking.status = 'Cancelled';
    booking.cancelledAt = now;
    booking.cancelledBy = req.user.id;
    booking.cancellationReason = 'Room taken back by administrator';
    if (financeLog) {
      booking.refundAmount = refundAmount;
      booking.refundStatus = 'REFUND INITIATED';
    }
    await booking.save();

    if (booking.laundrySubscriptionId) {
      await LaundrySubscription.findByIdAndUpdate(booking.laundrySubscriptionId, { status: 'Cancelled' });
    }

    if (financeLog) {
      financeLog.bookingStatus = 'Cancelled';
      financeLog.refundAmount = refundAmount;
      financeLog.refundStatus = 'REFUND INITIATED';
      financeLog.refundInitiatedAt = now;
      financeLog.refundInitiatedBy = req.user.id;
      financeLog.refundRequiresManual = true;
      financeLog.activityMessage = 'Room taken back by Admin – Booking Cancelled – Refund Initiated.';
      await financeLog.save();
    }

    await Notification.create({
      studentId: booking.studentId,
      bookingId: booking._id,
      title: 'Booking Cancelled',
      message: 'Your room booking has been cancelled by the administrator. Your refund process has been initiated.',
      type: 'warning'
    });

    const stu = await User.findById(booking.studentId).select('name email userId').lean();
    if (stu?.email) {
      sendEmail({
        to: stu.email,
        subject: 'HostelEase – Booking Cancelled & Refund Initiated',
        text: `Hello ${stu.name || stu.userId},\n\nYour hostel room booking has been cancelled by the administrator and your room allocation has been released.\nRefund Amount: ₹${refundAmount.toLocaleString('en-IN')}\nRefund Status: REFUND INITIATED\n\nHostelEase Administration`
      }).catch(() => {});
    }

    if (req.io) {
      req.io.emit('bookingRevoked', { bookingId: booking._id, roomId: booking.roomId, bedNumber: booking.bedNumber, studentId: booking.studentId });
      if (room) req.io.emit('roomUpdated', room);
      req.io.emit('roomsChanged');
      req.io.emit('financeUpdated', { bookingId: booking._id });
      if (booking.laundrySubscriptionId) req.io.emit('laundryUpdated', { studentId: booking.studentId });
      req.io.emit('notificationCreated', { studentId: booking.studentId });
    }

    res.json({
      message: 'Room taken back, booking cancelled, and refund initiated (manual gateway refund required).',
      booking,
      refundRequiresManual: Boolean(financeLog)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
