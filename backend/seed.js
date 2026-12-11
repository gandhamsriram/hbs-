require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('./models/User');

const dbUri = process.env.MONGO_URI;

mongoose.connect(dbUri).then(async () => {
  console.log('Connected to DB for seeding...');

  try {
    // 1. Create Student
    const studentExists = await User.findOne({ userId: 'AP23110010083' });
    if (!studentExists) {
      const hashedPass1 = await bcrypt.hash('Hostel@123', 10);
      const newStudent = new User({
        userId: 'AP23110010083',
        name: 'John Amarulu',
        email: 'ap23110010083.hostelease@gmail.com',
        password: hashedPass1,
        role: 'student',
        dietaryPreference: 'Vegan',
        assignedBlock: 'Block B'
      });
      await newStudent.save();
      console.log('Successfully created Student AP23110010083');
    } else {
      console.log('Student AP23110010083 already exists');
    }

    // 2. Create Admin from environment variables
    const adminId = process.env.ADMIN_ID || 'hosteleaseadmin';
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) {
      console.warn('ADMIN_PASSWORD not set in environment; skipping admin seed');
    } else {
      const adminExists = await User.findOne({ userId: adminId, role: 'admin' });
      if (!adminExists) {
        const legacyAdmin = await User.findOne({ email: 'admin@hbs.local', role: 'admin' });
        const hashedPass2 = await bcrypt.hash(adminPassword, 10);
        if (legacyAdmin) {
          legacyAdmin.userId = adminId;
          legacyAdmin.password = hashedPass2;
          await legacyAdmin.save();
          console.log(`Successfully updated Admin (${adminId})`);
        } else {
          const newAdmin = new User({
            userId: adminId,
            name: 'System Admin',
            email: 'admin@hbs.local',
            password: hashedPass2,
            role: 'admin'
          });
          await newAdmin.save();
          console.log(`Successfully created Admin (${adminId})`);
        }
      } else {
        console.log('Admin already exists');
      }
    }

  } catch (err) {
    console.error('Error seeding data:', err);
  } finally {
    mongoose.connection.close();
    process.exit(0);
  }
}).catch(err => {
  console.error('Connection error:', err);
});
