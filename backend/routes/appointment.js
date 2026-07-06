const express = require('express');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const { protect, authorize, verifiedTrainerOnly } = require('../middleware/authMiddleware');

const router = express.Router();

// @route POST /api/appointment
// @desc Client books a trainer session
router.post('/', protect, authorize('user'), async (req, res) => {
  try {
    const userId = req.user.id;
    const { trainerId, title, description, startTime, endTime } = req.body;

    const trainer = await User.findById(trainerId);
    if (!trainer || trainer.role !== 'trainer') {
      return res.status(404).json({ message: 'Trainer not found' });
    }

    const appointment = new Appointment({
      trainerId,
      userId,
      title,
      description,
      startTime,
      endTime,
      status: 'pending',
      createdBy: 'client'
    });
    await appointment.save();

    res.status(201).json(appointment);
  } catch (error) {
    console.error('Create appointment error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route GET /api/appointment/trainer
// @desc Trainer views their appointments
router.get('/trainer', protect, verifiedTrainerOnly, async (req, res) => {
  try {
    const appointments = await Appointment.find({ trainerId: req.user.id }).sort({ startTime: 1 });
    res.json(appointments);
  } catch (error) {
    console.error('Fetch trainer appointments error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route GET /api/appointment/client
// @desc Client views their appointments
router.get('/client', protect, authorize('user'), async (req, res) => {
  try {
    const appointments = await Appointment.find({ userId: req.user.id }).sort({ startTime: 1 });
    res.json(appointments);
  } catch (error) {
    console.error('Fetch client appointments error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route PUT /api/appointment/:id/status
// @desc Trainer or admin updates appointment status
router.put('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (req.user.role === 'trainer' && appointment.trainerId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to update this appointment' });
    }

    if (req.user.role === 'user' && appointment.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to update this appointment' });
    }

    appointment.status = status;
    await appointment.save();
    res.json(appointment);
  } catch (error) {
    console.error('Update appointment status error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

module.exports = router;
