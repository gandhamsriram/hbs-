const mongoose = require('mongoose');

const supportMessageSchema = new mongoose.Schema({
  senderRole: { type: String, enum: ['student', 'admin'], required: true },
  senderName: { type: String, required: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  message: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
}, { _id: false });

const supportTicketSchema = new mongoose.Schema({
  ticketId: { type: String, required: true, unique: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  studentName: { type: String, default: 'Student' },
  rollNumber: { type: String, required: true },
  registeredEmail: { type: String, required: true },
  category: {
    type: String,
    enum: ['Login Problem', 'Hostel Support', 'Other', 'Forgot Security Answers', 'Account Recovery'],
    required: true
  },
  status: {
    type: String,
    enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
    default: 'OPEN'
  },
  messages: [supportMessageSchema],
  passwordResetAuthorized: { type: Boolean, default: false },
  passwordResetAuthorizedAt: { type: Date, default: null },
  passwordResetAuthorizedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  passwordResetCompletedAt: { type: Date, default: null },
  lastUpdatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

supportTicketSchema.index({ studentId: 1, createdAt: -1 });
supportTicketSchema.index({ rollNumber: 1, createdAt: -1 });
supportTicketSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('SupportTicket', supportTicketSchema);
