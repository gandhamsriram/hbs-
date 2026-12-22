const mongoose = require('mongoose');

const complaintSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  category: {
    type: String,
    enum: [
      'Room Maintenance',
      'Electrical Problems',
      'Water Problems',
      'Mess Services',
      'Laundry Services',
      'Other Hostel Issues'
    ],
    required: true
  },
  subject: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  imageAttachment: { type: String, default: null },
  priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
  status: {
    type: String,
    enum: ['Submitted', 'Under Review', 'In Progress', 'Resolved'],
    default: 'Submitted'
  },
  resolutionRemarks: { type: String, default: '' },
  resolvedAt: { type: Date, default: null },
  requestType: {
    type: String,
    enum: ['COMPLAINT', 'LAUNDRY_CODE_UNBLOCK'],
    default: 'COMPLAINT'
  },
  laundryRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'LaundryRequest', default: null },
  laundryRequestCode: { type: String, default: null },
  studentRollNumber: { type: String, default: null },
  unblockStatus: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'REJECTED', null],
    default: null
  },
  unblockDecisionBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  unblockDecisionByUserId: { type: String, default: null },
  unblockDecisionAt: { type: Date, default: null },
  unblockDecisionNote: { type: String, default: '' }
}, { timestamps: true });

complaintSchema.index({ laundryRequestId: 1, requestType: 1, unblockStatus: 1 });

module.exports = mongoose.model('Complaint', complaintSchema);
