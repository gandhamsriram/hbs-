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
  resolvedAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Complaint', complaintSchema);
