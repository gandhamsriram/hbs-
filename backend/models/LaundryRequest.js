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

const verificationHistorySchema = new mongoose.Schema({
  actualClothesCount: { type: Number, required: true, min: 0 },
  actualWeightKg: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ['VERIFIED', 'COUNT MISMATCH', 'WEIGHT EXCEEDED', 'COUNT & WEIGHT MISMATCH', 'RESOLVED'],
    required: true
  },
  note: { type: String, default: '' },
  verifiedByAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  verifiedByAdminUserId: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now }
}, { _id: false });

const collectionVerificationHistorySchema = new mongoose.Schema({
  result: {
    type: String,
    enum: ['VERIFIED', 'FAILED', 'LOCKED', 'UNBLOCKED'],
    required: true
  },
  attemptNumber: { type: Number, required: true, min: 1 },
  enteredByAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  enteredByAdminUserId: { type: String, default: '' },
  note: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now }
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
  submittedClothesCount: { type: Number, default: null, min: 1 },
  submittedWeightKg: { type: Number, default: null, min: 0.01 },
  actualClothesCount: { type: Number, default: null, min: 0 },
  actualWeightKg: { type: Number, default: null, min: 0 },
  verificationStatus: {
    type: String,
    enum: ['PENDING', 'VERIFIED', 'COUNT MISMATCH', 'WEIGHT EXCEEDED', 'COUNT & WEIGHT MISMATCH', 'RESOLVED'],
    default: 'PENDING'
  },
  verifiedByAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  verifiedByAdminUserId: { type: String, default: null },
  verifiedAt: { type: Date, default: null },
  verificationNote: { type: String, default: '' },
  verificationHistory: [verificationHistorySchema],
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
  collectionPinHash: { type: String, default: null },
  collectionFailedAttempts: { type: Number, default: 0, min: 0 },
  collectionCodeLocked: { type: Boolean, default: false },
  collectionCodeLockedAt: { type: Date, default: null },
  collectionVerificationHistory: [collectionVerificationHistorySchema],
  collectedAt: { type: Date, default: null },
  collectedByAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  collectedByAdminUserId: { type: String, default: null }
}, { timestamps: true });

laundryRequestSchema.index({ studentId: 1, createdAt: -1 });
laundryRequestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('LaundryRequest', laundryRequestSchema);
