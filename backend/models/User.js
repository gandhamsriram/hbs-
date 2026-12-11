const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true }, // Student ID or Admin ID
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['student', 'admin'], default: 'student' },
  // Dietary Preference only applies to students to route block initially (optional requirement left implicitly)
  dietaryPreference: { type: String, enum: ['Vegan', 'Non-Vegetarian'] },
  // Optional student profile fields
  mobileNumber: { type: String },
  mobileVerified: { type: Boolean, default: false },
  mobileVerifiedAt: { type: Date, default: null },
  tokenVersion: { type: Number, default: 0 },
  gender: { type: String },
  course: { type: String },
  branch: { type: String },
  yearOfStudy: { type: String },
  profilePhoto: { type: String, default: '' },
  emergencyContact: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
  securityQuestionsConfigured: { type: Boolean, default: false },
  mustResetSecurityQuestions: { type: Boolean, default: false },
  // We can track block assigned
  assignedBlock: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
