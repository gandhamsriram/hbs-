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
      const hashedPass1 = await bcrypt.hash('Amarulu', 10);
      const newStudent = new User({
        userId: 'AP23110010083',
        name: 'John Amarulu',
        email: 'ap23110010083@srm.edu',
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

    // 2. Create Admin
    const adminExists = await User.findOne({ userId: 'admin' });
    if (!adminExists) {
      const hashedPass2 = await bcrypt.hash('admin', 10);
      const newAdmin = new User({
        userId: 'admin',
        name: 'System Admin',
        email: 'admin@hbs.local',
        password: hashedPass2,
        role: 'admin'
      });
      await newAdmin.save();
      console.log('Successfully created Admin (admin / admin)');
    } else {
      console.log('Admin already exists');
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
