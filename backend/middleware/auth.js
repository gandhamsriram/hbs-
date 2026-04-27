const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication token missing or invalid' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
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
  console.log("REQUIRE STUDENT CALLED. REQ.USER:", req.user);
  if (req.user && req.user.role === 'student') {
    next();
  } else {
    res.status(403).json({ message: 'Student access required', debug: req.user });
  }
};

module.exports = { verifyToken, requireAdmin, requireStudent };
