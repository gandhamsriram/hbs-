const User = require('../models/User');
const SecurityQuestion = require('../models/SecurityQuestion');
const { hasValidNewQuestions } = require('./security');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const STUDENT_ID_REGEX = /^AP\d{11}$/;
const MIN_STUDENT_PASSWORD_LENGTH = 8;

const normalizeStudentId = (rawId) => {
  if (typeof rawId !== 'string') return '';
  return rawId.trim().replace(/^ap/i, 'AP');
};

const generateStudentEmail = (rollNumber) =>
  `${String(rollNumber || '').trim().toLowerCase()}.hostelease@gmail.com`;

const signStudentToken = (user) =>
  jwt.sign(
    {
      id: user._id,
      userId: user.userId,
      role: user.role,
      assignedBlock: user.assignedBlock,
      gender: user.gender,
      tokenVersion: user.tokenVersion || 0
    },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );

exports.register = async (req, res) => {
  try {
    const { userId, name, email, password, dietaryPreference, assignedBlock } = req.body;
    const normalizedId = normalizeStudentId(userId);

    if (!STUDENT_ID_REGEX.test(normalizedId)) {
      return res.status(400).json({ message: 'Enter a valid Student ID (AP followed by 11 digits).' });
    }

    if (typeof password !== 'string' || password.length < MIN_STUDENT_PASSWORD_LENGTH) {
      return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
    }

    const studentEmail = email && String(email).trim()
      ? String(email).trim().toLowerCase()
      : generateStudentEmail(normalizedId);

    // Check if user or email already exists
    const existing = await User.findOne({ $or: [{ userId: normalizedId }, { email: studentEmail }] });
    if (existing) {
      return res.status(400).json({ message: 'User or email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Public registration only creates student accounts
    const user = new User({
      userId: normalizedId,
      name: name || `Student ${normalizedId}`,
      email: studentEmail,
      password: hashedPassword,
      role: 'student',
      dietaryPreference,
      assignedBlock
    });

    await user.save();
    res.status(201).json({
      message: 'User created successfully',
      user: { id: user._id, userId: user.userId, role: user.role }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.studentLogin = async (req, res) => {
  try {
    const { userId, password } = req.body;
    const normalizedId = normalizeStudentId(userId);

    if (!STUDENT_ID_REGEX.test(normalizedId)) {
      return res.status(400).json({ message: 'Enter a valid Student ID (AP followed by 11 digits).' });
    }

    if (typeof password !== 'string' || password.length < MIN_STUDENT_PASSWORD_LENGTH) {
      return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
    }

    let user = await User.findOne({ userId: normalizedId });
    if (user && user.role !== 'student') {
      return res.status(401).json({ message: 'Invalid Student ID or password.' });
    }

    if (!user) {
      const hashedPassword = await bcrypt.hash(password, 10);
      const generatedEmail = generateStudentEmail(normalizedId);
      const emailTaken = await User.findOne({ email: generatedEmail }).lean();
      if (emailTaken) {
        return res.status(409).json({ message: 'Generated student email is already associated with another account.' });
      }
      user = await User.create({
        userId: normalizedId,
        name: `Student ${normalizedId}`,
        email: generatedEmail,
        password: hashedPassword,
        role: 'student'
      });
    } else {
      if (user.isActive === false) {
        return res.status(403).json({ message: 'Your account has been deactivated. Please contact the hostel administrator.' });
      }
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid Student ID or password.' });
      }
    }

    if (user.securityQuestionsConfigured) {
      const sqDoc = await SecurityQuestion.findOne({ studentId: user._id }).lean();
      if (!hasValidNewQuestions(sqDoc)) {
        await SecurityQuestion.deleteOne({ studentId: user._id });
        user.securityQuestionsConfigured = false;
        await user.save();
      }
    }

    const token = signStudentToken(user);

    res.json({
      token,
      user: {
        id: user._id,
        userId: user.userId,
        name: user.name,
        email: user.email,
        role: user.role,
        mobileNumber: user.mobileNumber,
        assignedBlock: user.assignedBlock,
        securityQuestionsConfigured: Boolean(user.securityQuestionsConfigured),
        mustResetSecurityQuestions: Boolean(user.mustResetSecurityQuestions)
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.adminLogin = async (req, res) => {
  try {
    const { userId, password } = req.body;
    const expectedAdminId = process.env.ADMIN_ID || 'hosteleaseadmin';

    if (typeof userId !== 'string' || !userId.trim()) {
      return res.status(400).json({ message: 'Admin ID is required.' });
    }

    if (typeof password !== 'string' || password.length < MIN_STUDENT_PASSWORD_LENGTH) {
      return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
    }

    const trimmedId = userId.trim();
    if (trimmedId !== expectedAdminId) {
      return res.status(401).json({ message: 'Invalid admin credentials.' });
    }

    const user = await User.findOne({ userId: trimmedId, role: 'admin' });
    if (!user) {
      return res.status(401).json({ message: 'Invalid admin credentials.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid admin credentials.' });
    }

    const token = jwt.sign(
      { id: user._id, userId: user.userId, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        userId: user.userId,
        name: user.name,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
