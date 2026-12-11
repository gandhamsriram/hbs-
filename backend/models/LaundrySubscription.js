const mongoose = require('mongoose');

const washLogSchema = new mongoose.Schema({
  washId: { type: String, default: '' },
  washedAt: { type: Date, default: Date.now },
  notes: { type: String, default: 'Laundry wash completed' },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  recordedByUserId: { type: String, default: '' },
  action: { type: String, enum: ['WASH RECORDED', 'WASH REVERSED'], default: 'WASH RECORDED' },
  status: { type: String, enum: ['COMPLETED', 'REVERSED'], default: 'COMPLETED' },
  reversedAt: { type: Date, default: null },
  reversedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reversedByUserId: { type: String, default: '' },
  reversalReason: { type: String, default: '' }
}, { _id: false });

const laundrySubscriptionSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
  financeLogId: { type: mongoose.Schema.Types.ObjectId, ref: 'FinanceLog', default: null },
  pricePaid: { type: Number, required: true, min: 0 },
  totalWashes: { type: Number, required: true, min: 1 },
  usedWashes: { type: Number, default: 0, min: 0 },
  remainingWashes: { type: Number, required: true, min: 0 },
  validityLabel: { type: String, default: 'One Academic Year' },
  expiresAt: { type: Date, required: true },
  status: { type: String, enum: ['Active', 'Expired', 'Cancelled'], default: 'Active' },
  paymentStatus: { type: String, enum: ['Success', 'Pending', 'Failed'], default: 'Success' },
  washLogs: [washLogSchema]
}, { timestamps: true });

module.exports = mongoose.model('LaundrySubscription', laundrySubscriptionSchema);
