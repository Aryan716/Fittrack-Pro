const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey123';

// Helper function to extract cookie value
const getCookie = (req, name) => {
  if (!req.headers.cookie) return null;
  const value = `; ${req.headers.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(';').shift();
  return null;
};

// Helper to generate tokens
const generateTokens = (user) => {
  const accessToken = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  return { accessToken, refreshToken };
};

const saveRefreshToken = async (user, refreshToken) => {
  const tokens = user.refreshTokens || [];
  tokens.unshift({ token: refreshToken, createdAt: new Date() });
  user.refreshTokens = tokens.slice(0, 10);
  await user.save();
};

const removeRefreshToken = async (user, refreshToken) => {
  if (!user) return;
  user.refreshTokens = (user.refreshTokens || []).filter(rt => rt.token !== refreshToken);
  await user.save();
};

// @route   POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    let user = await User.findOne({ email });
    if (user) {
      return res.status(400).json({ message: 'User already exists' });
    }

    user = new User({ name, email, password, role });
    // Default verification fields for trainers
    if (role === 'trainer') {
      user.verificationStatus = 'pending';
      user.isVerified = false;
    } else if (role === 'admin') {
      user.isVerified = true;
    }
    
    await user.save();

    const { accessToken, refreshToken } = generateTokens(user);
    await saveRefreshToken(user, refreshToken);

    // Set refresh token in HTTP-only cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.json({ 
      token: accessToken, 
      user: { 
        id: user._id, 
        name: user.name, 
        email: user.email, 
        role: user.role,
        isVerified: user.isVerified,
        verificationStatus: user.verificationStatus
      } 
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    if (user.isBanned) {
      return res.status(403).json({ message: 'Your account has been banned by an administrator.' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const { accessToken, refreshToken } = generateTokens(user);
    await saveRefreshToken(user, refreshToken);

    // Set refresh token in HTTP-only cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.json({ 
      token: accessToken, 
      user: { 
        id: user._id, 
        name: user.name, 
        email: user.email, 
        role: user.role,
        isVerified: user.isVerified,
        verificationStatus: user.verificationStatus
      } 
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/auth/refresh
// @desc    Get new access token from refresh token
router.post('/refresh', async (req, res) => {
  try {
    const refreshToken = getCookie(req, 'refreshToken');
    if (!refreshToken) {
      return res.status(401).json({ message: 'Refresh token not found. Please log in again.' });
    }

    const decoded = jwt.verify(refreshToken, JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({ message: 'User not found. Please log in again.' });
    }

    if (!user.refreshTokens?.some(rt => rt.token === refreshToken)) {
      return res.status(401).json({ message: 'Refresh token invalid. Please log in again.' });
    }

    if (user.isBanned) {
      return res.status(403).json({ message: 'Your account has been banned by an administrator.' });
    }

    const accessToken = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '15m' });
    
    res.json({
      token: accessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        verificationStatus: user.verificationStatus
      }
    });
  } catch (err) {
    console.error('Refresh token validation error:', err.message);
    return res.status(401).json({ message: 'Invalid or expired refresh token. Please log in again.' });
  }
});

// @route   POST /api/auth/logout
// @desc    Clear refresh token cookie
router.post('/logout', async (req, res) => {
  try {
    const refreshToken = getCookie(req, 'refreshToken');
    if (refreshToken) {
      const decoded = jwt.verify(refreshToken, JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (user) {
        await removeRefreshToken(user, refreshToken);
      }
    }
  } catch (err) {
    console.error('Logout token cleanup failed:', err.message);
  }

  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax'
  });
  res.json({ message: 'Logged out successfully' });
});

module.exports = router;
