const mongoose = require('mongoose');

const securityAuditLogSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  studentUserId: { type: String, default: null },
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  action: { type: String, required: true },
  details: { type: String, default: '' },
  ipAddress: { type: String, default: '' }
}, { timestamps: true });

securityAuditLogSchema.index({ studentId: 1, createdAt: -1 });
securityAuditLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('SecurityAuditLog', securityAuditLogSchema);
