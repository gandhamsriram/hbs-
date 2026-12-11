const jwt = require('jsonwebtoken');
const User = require('../models/User');

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication token missing or invalid' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.role === 'student') {
      const user = await User.findById(decoded.id).select('tokenVersion isActive').lean();
      if (!user) {
        return res.status(401).json({ message: 'Session is no longer valid.' });
      }
      if (user.isActive === false) {
        return res.status(403).json({ message: 'Your account has been deactivated.' });
      }
      if ((decoded.tokenVersion || 0) !== (user.tokenVersion || 0)) {
        return res.status(401).json({ message: 'Session expired. Please log in again.' });
      }
    }
    req.user = decoded; // Contains id, role, assignedBlock, etc.
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Token is invalid or expired' });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ message: 'Admin access required' });
  }
};

const requireStudent = (req, res, next) => {
  if (req.user && req.user.role === 'student') {
    next();
  } else {
    res.status(403).json({ message: 'Student access required' });
  }
};

module.exports = { verifyToken, requireAdmin, requireStudent };
