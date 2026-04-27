const mongoose = require('mongoose');

// A bed inside a room
const bedSchema = new mongoose.Schema({
  bedNumber: { type: Number, required: true },
  status: { type: String, enum: ['Available', 'Pending', 'Booked'], default: 'Available' },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { _id: false });

const roomSchema = new mongoose.Schema({
  roomNumber: { type: String, required: true },
  block: { type: String, required: true },
  gender: { type: String, enum: ['Male', 'Female'], required: true },
  type: { type: String, enum: ['AC', 'Non-AC'], required: true },
  sharing: { type: Number, enum: [2, 4], required: true }, // Capacity per room: 2 or 4
  beds: [bedSchema], // array of beds 1 to `sharing` capacity
  laundryService: { type: Boolean, default: true } // Auto-assigned by block
}, { timestamps: true });

// Ensure uniqueness of room per block
roomSchema.index({ roomNumber: 1, block: 1 }, { unique: true });

module.exports = mongoose.model('Room', roomSchema);
