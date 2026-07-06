const express = require('express');
const DailyLog = require('../models/DailyLog');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// Helper to normalize dates to UTC midnight
const getUTCMidnight = (dateString) => {
  const date = dateString ? new Date(dateString) : new Date();
  date.setUTCHours(0, 0, 0, 0);
  return date;
};

// @route   GET /api/logs/today
// @desc    Get user's daily log for a specific date (defaults to today)
router.get('/today', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    const targetDate = getUTCMidnight(req.query.date);

    let log = await DailyLog.findOne({ userId, date: targetDate });
    
    // If no log exists, return an empty template
    if (!log) {
      return res.json({
        userId,
        date: targetDate,
        foods: [],
        totals: { calories: 0, protein: 0, carbs: 0, fats: 0 },
        weight: 0,
        water: 0,
        sleep: 0,
        steps: 0,
        workoutCompleted: false
      });
    }

    res.json(log);
  } catch (error) {
    console.error('Fetch daily log error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   POST /api/logs
// @desc    Create or update user's daily log
router.post('/', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    const targetDate = getUTCMidnight(req.body.date);
    const { foods, weight, water, sleep, steps, workoutCompleted } = req.body;

    let log = await DailyLog.findOne({ userId, date: targetDate });

    if (log) {
      // Update existing log fields if provided in request
      if (foods !== undefined) log.foods = foods;
      if (weight !== undefined) log.weight = weight;
      if (water !== undefined) log.water = water;
      if (sleep !== undefined) log.sleep = sleep;
      if (steps !== undefined) log.steps = steps;
      if (workoutCompleted !== undefined) log.workoutCompleted = workoutCompleted;
      
      await log.save(); // pre-save hook will recalculate totals
    } else {
      // Create new daily log
      log = new DailyLog({
        userId,
        date: targetDate,
        foods: foods || [],
        weight: weight || 0,
        water: water || 0,
        sleep: sleep || 0,
        steps: steps || 0,
        workoutCompleted: workoutCompleted || false
      });
      await log.save();
    }

    res.json(log);
  } catch (error) {
    console.error('Save daily log error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   GET /api/logs/client/:clientId
// @desc    Trainer or Admin views a client's daily log
router.get('/client/:clientId', protect, async (req, res) => {
  try {
    const { clientId } = req.params;
    const targetDate = getUTCMidnight(req.query.date);

    // Permission check
    if (req.user.role !== 'admin') {
      const trainer = await User.findById(req.user.id);
      const isHired = trainer.clients.some(id => id.toString() === clientId) || 
                      trainer.priorityRequests.some(id => id.toString() === clientId);
      if (!isHired) {
        return res.status(403).json({ message: 'You can only review logs for your clients.' });
      }
    }

    const log = await DailyLog.findOne({ userId: clientId, date: targetDate });
    if (!log) {
      return res.status(404).json({ message: 'No logs recorded for this client on the selected date.' });
    }

    res.json(log);
  } catch (error) {
    console.error('Fetch client log error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   GET /api/logs/history/:userId
// @desc    Get log history for trends charts (User, Trainer, or Admin can retrieve)
router.get('/history/:userId', protect, async (req, res) => {
  try {
    const targetUserId = req.params.userId;
    const days = parseInt(req.query.days) || 7; // defaults to last 7 entries

    // Permission check
    if (req.user.role !== 'admin' && req.user.id !== targetUserId) {
      if (req.user.role === 'trainer') {
        const trainer = await User.findById(req.user.id);
        const isClient = trainer.clients.some(id => id.toString() === targetUserId) || 
                         trainer.priorityRequests.some(id => id.toString() === targetUserId);
        if (!isClient) {
          return res.status(403).json({ message: 'Access denied.' });
        }
      } else {
        return res.status(403).json({ message: 'Access denied.' });
      }
    }

    // Retrieve logs sorted by date ascending (for trends graphing)
    const logs = await DailyLog.find({ userId: targetUserId })
      .sort({ date: -1 })
      .limit(days);

    // Return in chronological order
    res.json(logs.reverse());
  } catch (error) {
    console.error('Fetch history logs error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

module.exports = router;
