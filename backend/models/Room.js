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
  sharing: { type: Number, enum: [2, 3, 4, 5, 6], required: true }, // Capacity per room: 2 to 6
  price: { type: Number, min: 0, default: 0 },
  beds: [bedSchema], // array of beds 1 to `sharing` capacity
  laundryService: { type: Boolean, default: true }, // Auto-assigned by block
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date, default: null },
  deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

// Ensure uniqueness of room per block
roomSchema.index({ roomNumber: 1, block: 1 }, { unique: true });

module.exports = mongoose.model('Room', roomSchema);
