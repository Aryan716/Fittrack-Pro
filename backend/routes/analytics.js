const express = require('express');
const DailyLog = require('../models/DailyLog');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const Transaction = require('../models/Transaction');
const { protect, authorize, verifiedTrainerOnly } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/dashboard', protect, async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      const totalUsers = await User.countDocuments({ role: 'user' });
      const totalTrainers = await User.countDocuments({ role: 'trainer' });
      const activeClients = await Subscription.countDocuments({ status: 'active' });
      const revenue = await Transaction.aggregate([
        { $match: { status: 'completed' } },
        { $group: { _id: null, totalRevenue: { $sum: '$amount' } } }
      ]);
      const monthlyGrowth = await Transaction.aggregate([
        { $match: { status: 'completed' } },
        { $group: { _id: { $month: '$createdAt' }, monthlyRevenue: { $sum: '$amount' } } },
        { $sort: { _id: 1 } }
      ]);

      return res.json({ totalUsers, totalTrainers, activeClients, revenue: revenue[0]?.totalRevenue || 0, monthlyGrowth });
    }

    if (req.user.role === 'trainer') {
      const activeClients = await Subscription.countDocuments({ trainerId: req.user.id, status: 'active' });
      const pendingRequests = await User.countDocuments({ hiredTrainer: req.user.id, role: 'user', 'profile.subscriptionStatus': 'pending' });
      const clientProgress = await DailyLog.aggregate([
        { $match: { userId: { $in: (await User.find({ hiredTrainer: req.user.id }).select('_id')).map(u => u._id) } } },
        { $group: { _id: '$userId', averageWeight: { $avg: '$weight' }, totalLogs: { $sum: 1 } } }
      ]);
      return res.json({ activeClients, pendingRequests, clientProgress });
    }

    if (req.user.role === 'user') {
      const logs = await DailyLog.find({ userId: req.user.id }).sort({ date: -1 }).limit(30);
      const weightTrend = logs.map(log => ({ date: log.date, weight: log.weight }));
      const caloriesTrend = logs.map(log => ({ date: log.date, calories: log.totals.calories }));
      const proteinTrend = logs.map(log => ({ date: log.date, protein: log.totals.protein }));
      const workoutConsistency = logs.filter(log => log.workoutCompleted).length;
      return res.json({ weightTrend, caloriesTrend, proteinTrend, workoutConsistency });
    }

    res.status(403).json({ message: 'Not authorized for analytics.' });
  } catch (error) {
    console.error('Analytics dashboard error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

module.exports = router;
