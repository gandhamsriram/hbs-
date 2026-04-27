const mongoose = require('mongoose');

const adminAuditLogSchema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true }, // e.g., 'UPDATE_ROOM', 'MANUAL_ALLOTMENT'
  targetRecord: { type: mongoose.Schema.Types.Mixed }, // Reference info about what was altered
  previousState: { type: mongoose.Schema.Types.Mixed }, // Snapshot of the item before mutation
}, { timestamps: true });

module.exports = mongoose.model('AdminAuditLog', adminAuditLogSchema);
