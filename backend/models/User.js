const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true }, // Student ID or Admin ID
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['student', 'admin'], default: 'student' },
  // Dietary Preference only applies to students to route block initially (optional requirement left implicitly)
  dietaryPreference: { type: String, enum: ['Vegan', 'Non-Vegetarian'] },
  // We can track block assigned
  assignedBlock: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
