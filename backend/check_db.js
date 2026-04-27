const mongoose = require('mongoose');
const User = require('./models/User');
const Booking = require('./models/Booking');
const Room = require('./models/Room');
require('dotenv').config();

mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/hbs').then(async () => {
  try {
    const user = await User.findOne({ userId: 'AP23110010083' });
    if (!user) {
      console.log('User not found');
      process.exit(0);
    }
    
    const bookings = await Booking.find({ studentId: user._id, status: 'Confirmed' });
    
    if (bookings.length > 0) {
      for (const b of bookings) {
        b.status = 'Cancelled';
        await b.save();
        console.log(`Cancelled corrupted booking ${b._id}`);
      }
    } else {
      console.log('No confirmed bookings to fix.');
    }
    
  } catch (err) {
    console.error(err);
  } finally {
    mongoose.connection.close();
    process.exit(0);
  }
});
