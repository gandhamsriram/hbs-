const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  bedNumber: { type: Number, required: true },
  status: { type: String, enum: ['Pending', 'Confirmed', 'Failed', 'Cancelled'], default: 'Pending' },
  paymentStatus: { type: String, enum: ['Pending', 'Success', 'Failed'], default: 'Pending' },
  expireAt: { type: Date } // Expiration for 'Pending' reservation (e.g., 5 mins TTL)
}, { timestamps: true });

// TTL index to automatically remove pending bookings that expired
bookingSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Booking', bookingSchema);
