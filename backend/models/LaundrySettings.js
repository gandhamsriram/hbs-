const mongoose = require('mongoose');

const laundrySettingsSchema = new mongoose.Schema({
  enabled: { type: Boolean, default: true },
  price: { type: Number, default: 4800, min: 0 },
  totalWashes: { type: Number, default: 40, min: 1 },
  validityLabel: { type: String, default: 'One Academic Year' },
  validityDays: { type: Number, default: 365, min: 1 }
}, { timestamps: true });

module.exports = mongoose.model('LaundrySettings', laundrySettingsSchema);
