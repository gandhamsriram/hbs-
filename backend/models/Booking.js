const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  bedNumber: { type: Number, required: true },
  status: { type: String, enum: ['Pending', 'Confirmed', 'Failed', 'Cancelled'], default: 'Pending' },
  paymentStatus: { type: String, enum: ['Pending', 'Success', 'Failed'], default: 'Pending' },
  laundryIncluded: { type: Boolean, default: false },
  laundrySelected: { type: Boolean, default: false },
  laundrySubscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'LaundrySubscription', default: null },
  roomPrice: { type: Number, default: 0 },
  laundryPrice: { type: Number, default: 0 },
  totalAmount: { type: Number, default: 0 },
  messIncluded: { type: Boolean, default: true },
  cancelledAt: { type: Date, default: null },
  cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  cancellationReason: { type: String, default: null },
  refundAmount: { type: Number, default: null },
  refundStatus: {
    type: String,
    enum: ['NONE', 'REFUND INITIATED', 'REFUND PROCESSING', 'REFUND CREDITED', 'REFUNDED', 'REFUND FAILED'],
    default: 'NONE'
  },
  refundTransactionId: { type: String, default: null },
  refundDate: { type: Date, default: null },
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date, default: null },
  deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  expireAt: { type: Date } // Expiration for 'Pending' reservation (e.g., 5 mins TTL)
}, { timestamps: true });

// TTL index to automatically remove pending bookings that expired
bookingSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Booking', bookingSchema);
