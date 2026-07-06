const express = require('express');
const WorkoutPlan = require('../models/WorkoutPlan');
const User = require('../models/User');
const { protect, verifiedTrainerOnly } = require('../middleware/authMiddleware');

const router = express.Router();

// @route   GET /api/workout/client/:clientId
// @desc    Get active workout plan for a client
router.get('/client/:clientId', protect, async (req, res) => {
  try {
    const { clientId } = req.params;

    // Check permissions (Admin, the Client themselves, or their Hired Trainer)
    if (req.user.role !== 'admin' && req.user.id !== clientId) {
      if (req.user.role === 'trainer') {
        const trainer = await User.findById(req.user.id);
        const isClient = trainer.clients.some(id => id.toString() === clientId) || 
                         trainer.priorityRequests.some(id => id.toString() === clientId);
        if (!isClient) {
          return res.status(403).json({ message: 'Access denied. You are not this user\'s trainer.' });
        }
      } else {
        return res.status(403).json({ message: 'Access denied.' });
      }
    }

    const plan = await WorkoutPlan.findOne({ clientId, status: 'active' });
    res.json(plan);
  } catch (error) {
    console.error('Fetch workout plan error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   POST /api/workout
// @desc    Create or overwrite workout plan for a client (Trainer only)
router.post('/', protect, verifiedTrainerOnly, async (req, res) => {
  try {
    const trainerId = req.user.id;
    const { clientId, title, description, days } = req.body;

    // Verify client is hired by this trainer
    const trainer = await User.findById(trainerId);
    const isClient = trainer.clients.some(id => id.toString() === clientId) || 
                     trainer.priorityRequests.some(id => id.toString() === clientId);
    if (!isClient) {
      return res.status(403).json({ message: 'You can only assign plans to your clients.' });
    }

    // Archive any existing active plans for this client
    await WorkoutPlan.updateMany({ clientId, status: 'active' }, { status: 'archived' });

    const newPlan = new WorkoutPlan({
      trainerId,
      clientId,
      title,
      description,
      days
    });
    
    await newPlan.save();
    res.status(201).json(newPlan);
  } catch (error) {
    console.error('Create workout plan error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   PUT /api/workout/complete-exercise
// @desc    Mark exercise completed/uncompleted (Client only)
router.put('/complete-exercise', protect, async (req, res) => {
  try {
    const { planId, dayId, exerciseId, completed } = req.body;

    const plan = await WorkoutPlan.findById(planId);
    if (!plan) return res.status(404).json({ message: 'Workout plan not found' });

    // Verify current user is the client assigned to this plan
    if (plan.clientId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Unauthorized. You are not assigned to this plan.' });
    }

    // Find exercise and toggle completion status
    const day = plan.days.id(dayId);
    if (!day) return res.status(404).json({ message: 'Workout day not found' });

    const exercise = day.exercises.id(exerciseId);
    if (!exercise) return res.status(404).json({ message: 'Exercise not found' });

    exercise.completed = completed;
    await plan.save();

    res.json(plan);
  } catch (error) {
    console.error('Complete exercise error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

module.exports = router;
