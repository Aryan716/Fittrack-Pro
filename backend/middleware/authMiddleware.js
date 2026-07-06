const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey123';

const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, JWT_SECRET);
      
      req.user = await User.findById(decoded.id).select('-password');
      if (!req.user) {
        return res.status(401).json({ message: 'Not authorized, user not found' });
      }
      next();
    } catch (error) {
      console.error('Auth verification error:', error.message);
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }
  } else {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (req.user && roles.includes(req.user.role)) {
      next();
    } else {
      return res.status(403).json({ message: 'Forbidden, insufficient permissions' });
    }
  };
};

const verifiedTrainerOnly = (req, res, next) => {
  if (req.user && req.user.role === 'trainer') {
    if (req.user.verificationStatus === 'approved') {
      next();
    } else {
      return res.status(403).json({ message: 'Access denied. Trainer verification is pending or rejected.' });
    }
  } else {
    return res.status(403).json({ message: 'Access denied. Only verified trainers can perform this action.' });
  }
};

const authMiddleware = protect;
const adminOnly = authorize('admin');
const trainerOnly = authorize('trainer');

module.exports = {
  protect,
  authorize,
  verifiedTrainerOnly,
  authMiddleware,
  adminOnly,
  trainerOnly
};
