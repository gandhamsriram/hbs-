const Room = require('../models/Room');
const Booking = require('../models/Booking');
const FinanceLog = require('../models/FinanceLog');
const BookingSlot = require('../models/BookingSlot');
const AdminAuditLog = require('../models/AdminAuditLog');

exports.createRoom = async (req, res) => {
  try {
    const { roomNumber, block, gender, type, sharing, laundryService } = req.body;
    const beds = Array.from({ length: sharing }, (_, i) => ({ bedNumber: i + 1, status: 'Available' }));
    
    const room = new Room({
      roomNumber, block, gender, type, sharing, beds, laundryService
    });
    
    await room.save();
    // Return action required for audit
    req.previousState = null;
    res.json({ message: 'Room created', room });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getRooms = async (req, res) => {
  try {
    const rooms = await Room.find();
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

    const updated = await Room.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ message: 'Room updated', room: updated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteRoom = async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return res.status(404).json({ message: 'Room not found' });
    
    req.previousState = room.toObject();

    await Room.findByIdAndDelete(req.params.id);
    res.json({ message: 'Room deleted' });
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
    res.json({ message: 'Manual allotment successful', room });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getFinanceLogs = async (req, res) => {
  try {
    const logs = await FinanceLog.find().populate('studentId roomId');
    res.json(logs);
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
    const bookings = await Booking.find({ status: 'Confirmed' }).populate('studentId roomId');
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.revokeBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    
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

    booking.status = 'Cancelled';
    await booking.save();

    if (req.io) {
      req.io.emit('bookingRevoked', { bookingId: booking._id, roomId: booking.roomId, bedNumber: booking.bedNumber, studentId: booking.studentId });
    }

    res.json({ message: 'Booking revoked successfully.', booking });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
