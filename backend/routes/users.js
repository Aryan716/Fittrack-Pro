const express = require('express');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const { protect, authorize, verifiedTrainerOnly } = require('../middleware/authMiddleware');

const router = express.Router();

// @route   GET /api/users/trainers
// @desc    Get all verified trainers (accessible by authenticated users)
router.get('/trainers', protect, async (req, res) => {
  try {
    // Only return approved/verified trainers to regular users
    const query = { role: 'trainer' };
    if (req.user.role !== 'admin') {
      query.verificationStatus = 'approved';
    }
    const trainers = await User.find(query).select('-password');
    res.json(trainers);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// @route   GET /api/users/admins
// @desc    Get all admins (for chat contact)
router.get('/admins', protect, async (req, res) => {
  try {
    const admins = await User.find({ role: 'admin' }).select('name email role');
    res.json(admins);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// @route   GET /api/users/admin/stats
// @desc    Get stats for admin dashboard
router.get('/admin/stats', protect, authorize('admin'), async (req, res) => {
  try {
    const users = await User.find({ role: 'user' }).select('-password');
    const trainers = await User.find({ role: 'trainer' }).select('-password');
    
    // Profit calculations (sum of all completed transaction admin commissions)
    const transactions = await Transaction.find({ status: 'completed' });
    const totalProfit = transactions.reduce((sum, tx) => sum + (tx.adminCommission || 0), 0);
    
    res.json({
      totalUsers: users.length,
      totalTrainers: trainers.length,
      totalProfit,
      users,
      trainers
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/users/priority-book/:trainerId
// @desc    User paid for a session → add to trainer's PRIORITY list, unlock chat immediately
router.post('/priority-book/:trainerId', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    const trainer = await User.findById(req.params.trainerId);
    if (!trainer) return res.status(404).json({ message: 'Trainer not found' });

    // Add to priorityRequests if not already there
    const alreadyPriority = trainer.priorityRequests.some(id => id.toString() === userId);
    if (!alreadyPriority) {
      trainer.priorityRequests.unshift(userId); // push to TOP
    }

    // Also add to clients immediately (payment = instant connection)
    const alreadyClient = trainer.clients.some(id => id.toString() === userId);
    if (!alreadyClient) {
      trainer.clients.push(userId);
    }

    await trainer.save();

    // Set hiredTrainer on user document
    const client = await User.findById(userId);
    if (client) {
      client.hiredTrainer = req.params.trainerId;
      await client.save();
    }

    res.json({ message: 'Priority booking successful. Chat enabled.' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/users/request-trainer/:trainerId
// @desc    User sends a FREE hire request (non-priority); trainer must accept first
router.post('/request-trainer/:trainerId', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    const trainer = await User.findById(req.params.trainerId);
    if (!trainer) return res.status(404).json({ message: 'Trainer not found' });

    if (trainer.verificationStatus !== 'approved') {
      return res.status(400).json({ message: 'This trainer is not verified yet and cannot accept clients.' });
    }

    const alreadyRequested = trainer.clientRequests.some(id => id.toString() === userId);
    const alreadyPriority = trainer.priorityRequests.some(id => id.toString() === userId);
    const alreadyClient = trainer.clients.some(id => id.toString() === userId);

    if (alreadyRequested || alreadyPriority || alreadyClient) {
      return res.status(400).json({ message: 'You already have a pending request or connection with this trainer.' });
    }

    trainer.clientRequests.push(userId);
    await trainer.save();
    res.json({ message: 'Hire request sent to trainer. You will be notified once accepted.' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// @route   GET /api/users/trainer-data/:trainerId
// @desc    Get trainer's priority requests, regular requests, and accepted clients
router.get('/trainer-data/:trainerId', protect, async (req, res) => {
  try {
    // Restrict access: only the trainer themselves or an admin can view this data
    if (req.user.role !== 'admin' && req.user.id !== req.params.trainerId) {
      return res.status(403).json({ message: 'Forbidden. Access restricted.' });
    }

    const trainer = await User.findById(req.params.trainerId)
      .populate('priorityRequests', 'name email profile')
      .populate('clientRequests', 'name email profile')
      .populate('clients', 'name email profile');

    if (!trainer) return res.status(404).json({ message: 'Trainer not found' });

    res.json({
      priorityRequests: trainer.priorityRequests,
      clientRequests: trainer.clientRequests,
      clients: trainer.clients
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/users/accept-client
// @desc    Trainer accepts a regular (non-priority) hire request
router.post('/accept-client', protect, verifiedTrainerOnly, async (req, res) => {
  try {
    const trainerId = req.user.id;
    const { clientId } = req.body;
    
    const trainer = await User.findById(trainerId);
    if (!trainer) return res.status(404).json({ message: 'Trainer not found' });

    // Remove from regular requests
    trainer.clientRequests = trainer.clientRequests.filter(id => id.toString() !== clientId);

    // Add to clients
    const alreadyClient = trainer.clients.some(id => id.toString() === clientId);
    if (!alreadyClient) {
      trainer.clients.push(clientId);
    }
    await trainer.save();

    // Set hiredTrainer on client
    const client = await User.findById(clientId);
    if (client) {
      client.hiredTrainer = trainerId;
      await client.save();
    }

    res.json({ message: 'Client accepted. They can now chat with you.' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// @route   GET /api/users/my-trainer/:userId
// @desc    Check if a user's hire request has been accepted (to unlock chat on user side)
router.get('/my-trainer/:userId', protect, async (req, res) => {
  try {
    // Only current user or admin can check
    if (req.user.role !== 'admin' && req.user.id !== req.params.userId) {
      return res.status(403).json({ message: 'Forbidden. Access restricted.' });
    }

    const user = await User.findById(req.params.userId).populate('hiredTrainer', 'name email profile');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ hiredTrainer: user.hiredTrainer || null });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// ==========================================
// PHASE 2 - TRAINER VERIFICATION ROUTE
// ==========================================

// @route   PUT /api/users/trainer/certifications
// @desc    Trainer uploads/submits their qualifications and certifications
router.put('/trainer/certifications', protect, authorize('trainer'), async (req, res) => {
  try {
    const { certifications, specialty, price, bio } = req.body;
    const trainer = await User.findById(req.user.id);
    
    if (!trainer) {
      return res.status(404).json({ message: 'Trainer not found' });
    }

    if (certifications) trainer.certifications = certifications;
    if (specialty) trainer.profile.specialty = specialty;
    if (price) trainer.profile.price = price;
    if (bio) trainer.profile.bio = bio;
    
    // Reset status to pending when certifications are updated
    trainer.verificationStatus = 'pending';
    trainer.isVerified = false;

    await trainer.save();
    res.json({ 
      message: 'Certifications updated. Verification request is pending review.', 
      user: {
        id: trainer._id,
        name: trainer.name,
        email: trainer.email,
        role: trainer.role,
        isVerified: trainer.isVerified,
        verificationStatus: trainer.verificationStatus,
        certifications: trainer.certifications,
        profile: trainer.profile
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// ==========================================
// PHASE 11 - ADMIN ACTIONS (Ban, Verification)
// ==========================================

// @route   GET /api/users/admin/pending-trainers
// @desc    Get all trainers awaiting verification
router.get('/admin/pending-trainers', protect, authorize('admin'), async (req, res) => {
  try {
    const pendingTrainers = await User.find({ role: 'trainer', verificationStatus: 'pending' }).select('-password');
    res.json(pendingTrainers);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// @route   PUT /api/users/admin/approve-trainer/:trainerId
// @desc    Approve trainer qualifications
router.put('/admin/approve-trainer/:trainerId', protect, authorize('admin'), async (req, res) => {
  try {
    const trainer = await User.findById(req.params.trainerId);
    if (!trainer || trainer.role !== 'trainer') {
      return res.status(404).json({ message: 'Trainer not found' });
    }

    trainer.verificationStatus = 'approved';
    trainer.isVerified = true;
    await trainer.save();
    
    res.json({ message: `Trainer ${trainer.name} has been approved successfully.`, trainer });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// @route   PUT /api/users/admin/reject-trainer/:trainerId
// @desc    Reject trainer qualifications
router.put('/admin/reject-trainer/:trainerId', protect, authorize('admin'), async (req, res) => {
  try {
    const trainer = await User.findById(req.params.trainerId);
    if (!trainer || trainer.role !== 'trainer') {
      return res.status(404).json({ message: 'Trainer not found' });
    }

    trainer.verificationStatus = 'rejected';
    trainer.isVerified = false;
    await trainer.save();
    
    res.json({ message: `Trainer ${trainer.name} has been rejected.`, trainer });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// @route   PUT /api/users/admin/ban/:userId
// @desc    Ban user or trainer
router.put('/admin/ban/:userId', protect, authorize('admin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role === 'admin') return res.status(400).json({ message: 'Cannot ban admin accounts' });

    user.isBanned = true;
    await user.save();
    
    res.json({ message: `${user.name} has been banned successfully.` });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// @route   PUT /api/users/admin/unban/:userId
// @desc    Unban user or trainer
router.put('/admin/unban/:userId', protect, authorize('admin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.isBanned = false;
    await user.save();
    
    res.json({ message: `${user.name} has been unbanned successfully.` });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
