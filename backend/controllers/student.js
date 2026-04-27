const Room = require('../models/Room');
const Booking = require('../models/Booking');
const FinanceLog = require('../models/FinanceLog');
const mongoose = require('mongoose');

exports.getAvailableRooms = async (req, res) => {
  try {
    const { block, gender, type, sharing } = req.query;
    // Base filter by user's assigned block and selected filters
    const filter = { 
      gender,
      type,
      sharing: Number(sharing) 
    };
    let blockFilter = req.user.assignedBlock || block;
    if (blockFilter) {
      const blockName = blockFilter.replace(/^Block\s+/i, '').trim();
      filter.block = { $regex: new RegExp(`^(Block\\s+)?${blockName}$`, 'i') };
    }
    
    // Guard against IDOR if student tries to query a different block than assigned
    if (req.user.role === 'student' && req.user.assignedBlock && block) {
      const assignedBase = req.user.assignedBlock.replace(/^Block\s+/i, '').trim().toLowerCase();
      const queryBase = block.replace(/^Block\s+/i, '').trim().toLowerCase();
      if (assignedBase !== queryBase) {
        return res.status(403).json({ message: 'Cannot access rooms outside your assigned block.' });
      }
    }

    const rooms = await Room.find(filter);
    res.json(rooms);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.selectRoom = async (req, res) => {
  try {
    const { roomId, bedNumber } = req.body;
    
    // Check if user already booked
    const existingConfirmed = await Booking.findOne({ studentId: req.user.id, status: 'Confirmed' });
    if (existingConfirmed) {
      return res.status(400).json({ message: 'You already have a confirmed booking.' });
    }
    
    // Check if room and bed exist and is not booked
    const room = await Room.findById(roomId);
    if (!room) return res.status(404).json({ message: 'Room not found' });
    
    // Find bed
    const bed = room.beds.find(b => b.bedNumber === bedNumber);
    if (!bed) return res.status(404).json({ message: 'Bed not found' });
    if (bed.status === 'Booked') return res.status(400).json({ message: 'Bed is already booked' });

    res.json({ message: 'Room available, proceed to payment.' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.payForRoom = async (req, res) => {
  try {
    const { roomId, bedNumber } = req.body;
    
    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const bedIndex = room.beds.findIndex(b => b.bedNumber === Number(bedNumber));
    if (bedIndex === -1 || room.beds[bedIndex].status === 'Booked') {
      return res.status(400).json({ message: 'Room was already booked by another student.' });
    }

    let amount = 0;
    if (room.sharing === 2 && room.type === 'AC') amount = 130000;
    else if (room.sharing === 2 && room.type === 'Non-AC') amount = 100000;
    else if (room.sharing === 4 && room.type === 'AC') amount = 80000;
    else if (room.sharing === 4 && room.type === 'Non-AC') amount = 50000;

    // Mark as booked
    room.beds[bedIndex].status = 'Booked';
    room.beds[bedIndex].studentId = req.user.id;
    await room.save();

    const booking = new Booking({
      studentId: req.user.id,
      roomId,
      bedNumber,
      status: 'Confirmed',
      paymentStatus: 'Success'
    });
    await booking.save();

    const log = new FinanceLog({
      bookingId: booking._id,
      studentId: req.user.id,
      roomId: room._id,
      amount,
      status: 'Success'
    });
    await log.save();

    if (req.io) {
      req.io.emit('roomBooked', { roomId, bedNumber });
    }

    return res.json({ message: 'Payment successful, booking confirmed!', status: 'Success' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ studentId: req.user.id }).populate('roomId');
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
