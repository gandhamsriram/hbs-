require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('./models/User');

const setupUsers = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const studentExists = await User.findOne({ userId: 'AP23110010083' });
    if (!studentExists) {
      await User.create({
        userId: 'AP23110010083',
        name: 'Student',
        email: 'ap23110010083.hostelease@gmail.com',
        password: await bcrypt.hash('Hostel@123', 10),
        role: 'student',
        dietaryPreference: 'Vegan',
        assignedBlock: 'Block B'
      });
      console.log('Student AP23110010083 created.');
    } else {
      console.log('Student AP23110010083 already exists.');
    }

    const adminId = process.env.ADMIN_ID || 'hosteleaseadmin';
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (adminPassword) {
      const adminExists = await User.findOne({ userId: adminId, role: 'admin' });
      if (!adminExists) {
        const legacyAdmin = await User.findOne({ email: 'admin@hbs.local', role: 'admin' });
        const hashedAdminPassword = await bcrypt.hash(adminPassword, 10);
        if (legacyAdmin) {
          legacyAdmin.userId = adminId;
          legacyAdmin.password = hashedAdminPassword;
          await legacyAdmin.save();
          console.log(`Admin updated to ${adminId}.`);
        } else {
          await User.create({
            userId: adminId,
            name: 'System Admin',
            email: 'admin@hbs.local',
            password: hashedAdminPassword,
            role: 'admin'
          });
          console.log(`Admin ${adminId} created.`);
        }
      } else {
        console.log(`Admin ${adminId} already exists.`);
      }
    }
  } catch (err) {
    console.error('Setup Error:', err);
  } finally {
    await mongoose.connection.close();
  }
};
setupUsers();
