const mongoose = require('mongoose');

const financeLogSchema = new mongoose.Schema({
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  amount: { type: Number, required: true },
  status: { type: String, enum: ['Success', 'Failure'], required: true }
}, { timestamps: true }); // No update/delete possible via endpoints

module.exports = mongoose.model('FinanceLog', financeLogSchema);
