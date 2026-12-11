const mongoose = require('mongoose');

const passwordResetTokenSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  ticketId: { type: mongoose.Schema.Types.ObjectId, ref: 'SupportTicket', default: null },
  tokenHash: { type: String, required: true, unique: true },
  purpose: { type: String, enum: ['SECURITY_QUESTION_RESET', 'ADMIN_AUTHORIZED_RESET'], required: true },
  authorizedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  expiresAt: { type: Date, required: true },
  usedAt: { type: Date, default: null },
  isInvalidated: { type: Boolean, default: false }
}, { timestamps: true });

passwordResetTokenSchema.index({ studentId: 1, createdAt: -1 });
passwordResetTokenSchema.index({ ticketId: 1 });

module.exports = mongoose.model('PasswordResetToken', passwordResetTokenSchema);
