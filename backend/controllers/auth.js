const User = require('../models/User');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

exports.register = async (req, res) => {
  try {
    const { userId, name, email, password, role, dietaryPreference, assignedBlock } = req.body;
    
    // Check if user exists
    const existing = await User.findOne({ userId });
    if (existing) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    
    const user = new User({
      userId,
      name,
      email,
      password: hashedPassword,
      role: role || 'student',
      dietaryPreference,
      assignedBlock
    });

    await user.save();
    res.status(201).json({ message: 'User created successfully', user: { id: user._id, userId: user.userId, role: user.role } });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.studentLogin = async (req, res) => {
  try {
    const { userId, password } = req.body;
    let user = await User.findOne({ userId, role: 'student' });
    
    // Auto-registration for specific pattern AP23110010XXX and 8-character password
    const isSpecialPattern = /^AP23110010\d{3}$/i.test(userId);
    const isEightChars = /^.{8}$/.test(password);

    if (!user && isSpecialPattern && isEightChars) {
      const hashedPassword = await bcrypt.hash(password, 10);
      user = await User.create({
        userId: userId.toUpperCase(),
        name: `Student ${userId.toUpperCase()}`,
        email: `${userId.toLowerCase()}@srm.edu`,
        password: hashedPassword,
        role: 'student'
      });
    }

    if (!user) return res.status(404).json({ message: 'Student not found. Or invalid ID/Password pattern.' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials.' });

    const token = jwt.sign(
      { id: user._id, userId: user.userId, role: user.role, assignedBlock: user.assignedBlock, gender: user.gender },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.json({ token, user: { id: user._id, userId: user.userId, name: user.name, assignedBlock: user.assignedBlock } });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.adminLogin = async (req, res) => {
  try {
    const { userId, password } = req.body;
    const user = await User.findOne({ userId, role: 'admin' });
    
    if (!user) return res.status(404).json({ message: 'Admin not found.' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials.' });

    const token = jwt.sign(
      { id: user._id, userId: user.userId, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.json({ token, user: { id: user._id, userId: user.userId, name: user.name, role: user.role } });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
