const mongoose = require('mongoose');

const financeLogSchema = new mongoose.Schema({
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  amount: { type: Number, required: true },
  roomAmount: { type: Number, default: 0 },
  laundryAmount: { type: Number, default: 0 },
  status: { type: String, enum: ['Success', 'Failure'], required: true },
  paymentMethod: { type: String, default: 'Online Payment' },
  receiptNumber: { type: String },
  bookingStatus: { type: String, default: 'Confirmed' },
  refundAmount: { type: Number, default: null },
  refundStatus: {
    type: String,
    enum: ['NONE', 'REFUND INITIATED', 'REFUND PROCESSING', 'REFUND CREDITED', 'REFUNDED', 'REFUND FAILED'],
    default: 'NONE'
  },
  refundTransactionId: { type: String, default: null },
  refundDate: { type: Date, default: null },
  refundInitiatedAt: { type: Date, default: null },
  refundInitiatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  refundRequiresManual: { type: Boolean, default: false },
  activityMessage: { type: String, default: null },
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date, default: null },
  deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

module.exports = mongoose.model('FinanceLog', financeLogSchema);
