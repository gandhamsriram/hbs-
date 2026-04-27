const mongoose = require('mongoose');

const bookingSlotSchema = new mongoose.Schema({
  isOpen: { type: Boolean, default: false },
  openTime: { type: Date },
  closeTime: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('BookingSlot', bookingSlotSchema);
