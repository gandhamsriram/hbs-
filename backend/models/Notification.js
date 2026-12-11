const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  recipientRole: { type: String, enum: ['student', 'admin'], default: 'student' },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
  link: { type: String, default: '' },
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: { type: String, enum: ['info', 'warning', 'success', 'error'], default: 'info' },
  isRead: { type: Boolean, default: false }
}, { timestamps: true });

notificationSchema.index({ studentId: 1, createdAt: -1 });
notificationSchema.index({ recipientRole: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
