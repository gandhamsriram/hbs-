const mongoose = require('mongoose');

const statusHistorySchema = new mongoose.Schema({
  status: {
    type: String,
    enum: ['SUBMITTED', 'WASHING', 'WASH COMPLETED', 'READY FOR COLLECTION', 'COLLECTED'],
    required: true
  },
  timestamp: { type: Date, default: Date.now },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  note: { type: String, default: '' }
}, { _id: false });

const laundryRequestSchema = new mongoose.Schema({
  requestId: { type: String, required: true, unique: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'LaundrySubscription', required: true },
  studentName: { type: String, required: true },
  rollNumber: { type: String, required: true },
  roomNumber: { type: String, default: 'N/A' },
  block: { type: String, default: 'N/A' },
  washCount: { type: Number, default: 1, min: 1, max: 1 },
  status: {
    type: String,
    enum: ['SUBMITTED', 'WASHING', 'WASH COMPLETED', 'READY FOR COLLECTION', 'COLLECTED'],
    default: 'SUBMITTED'
  },
  statusHistory: [statusHistorySchema],
  washDeducted: { type: Boolean, default: false },
  washCompletedAt: { type: Date, default: null },
  collectionReadyAt: { type: Date, default: null },
  collectionTokenHash: { type: String, default: null },
  collectionTokenRaw: { type: String, default: null },
  collectionPin: { type: String, default: null },
  collectedAt: { type: Date, default: null },
  collectedByAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  collectedByAdminUserId: { type: String, default: null }
}, { timestamps: true });

laundryRequestSchema.index({ studentId: 1, createdAt: -1 });
laundryRequestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('LaundryRequest', laundryRequestSchema);
