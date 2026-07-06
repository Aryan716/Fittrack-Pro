const express = require('express');
const Subscription = require('../models/Subscription');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const { protect, authorize, verifiedTrainerOnly } = require('../middleware/authMiddleware');

const router = express.Router();

// @route POST /api/subscription/create
// @desc Trainer creates a subscription plan for a client
router.post('/create', protect, verifiedTrainerOnly, async (req, res) => {
  try {
    const trainerId = req.user.id;
    const { clientId, planType, amount, startDate, endDate, razorpayOrderId } = req.body;

    const client = await User.findById(clientId);
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    const subscription = new Subscription({
      trainerId,
      userId: clientId,
      planType,
      amount,
      startDate,
      endDate,
      razorpayOrderId,
      status: 'active',
      createdBy: 'trainer'
    });
    await subscription.save();

    client.activeSubscription = subscription._id;
    client.subscriptionStatus = 'active';
    await client.save();

    const transaction = new Transaction({
      userId: clientId,
      trainerId,
      amount,
      type: 'subscription',
      adminCommission: amount * 0.10,
      razorpayOrderId,
      status: 'completed'
    });
    await transaction.save();

    res.status(201).json(subscription);
  } catch (error) {
    console.error('Create subscription error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route GET /api/subscription/client
// @desc Get current subscription for authenticated client
router.get('/client', protect, authorize('user'), async (req, res) => {
  try {
    const subscription = await Subscription.findOne({ userId: req.user.id, status: 'active' }).populate('trainerId', 'name email profile');
    if (!subscription) {
      return res.status(404).json({ message: 'No active subscription found' });
    }
    res.json(subscription);
  } catch (error) {
    console.error('Fetch client subscription error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route GET /api/subscription/trainer/clients
// @desc Trainer sees subscriptions for their clients
router.get('/trainer/clients', protect, verifiedTrainerOnly, async (req, res) => {
  try {
    const subscriptions = await Subscription.find({ trainerId: req.user.id, status: 'active' })
      .populate('userId', 'name email profile');
    res.json(subscriptions);
  } catch (error) {
    console.error('Fetch trainer subscriptions error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route PUT /api/subscription/cancel/:subscriptionId
// @desc Client or admin cancels a subscription
router.put('/cancel/:subscriptionId', protect, async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.subscriptionId);
    if (!subscription) {
      return res.status(404).json({ message: 'Subscription not found' });
    }

    if (req.user.role === 'user' && subscription.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to cancel this subscription' });
    }

    subscription.status = 'cancelled';
    await subscription.save();

    const client = await User.findById(subscription.userId);
    if (client && client.activeSubscription?.toString() === subscription._id.toString()) {
      client.subscriptionStatus = 'cancelled';
      client.activeSubscription = undefined;
      await client.save();
    }

    res.json(subscription);
  } catch (error) {
    console.error('Cancel subscription error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

module.exports = router;
