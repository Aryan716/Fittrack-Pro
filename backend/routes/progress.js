const express = require('express');
const ProgressPhoto = require('../models/ProgressPhoto');
const User = require('../models/User');
const { protect, verifiedTrainerOnly } = require('../middleware/authMiddleware');

const router = express.Router();

const canViewPhotos = async (viewer, targetUserId) => {
  if (viewer.role === 'admin') return true;
  if (viewer.role === 'user') return viewer.id === targetUserId;

  if (viewer.role === 'trainer') {
    const trainer = await User.findById(viewer.id).select('clients priorityRequests');
    return trainer?.clients.some(id => id.toString() === targetUserId) ||
           trainer?.priorityRequests.some(id => id.toString() === targetUserId);
  }

  return false;
};

// Get all progress photos for a user
router.get('/user/:userId', protect, async (req, res) => {
  try {
    const targetUserId = req.params.userId;
    if (!await canViewPhotos(req.user, targetUserId)) {
      return res.status(403).json({ message: 'Not authorized to view these photos.' });
    }

    const photos = await ProgressPhoto.find({ userId: targetUserId }).sort({ month: -1 });
    res.json(photos);
  } catch (error) {
    console.error('Fetch progress photos error:', error);
    res.status(500).json({ message: 'Server error fetching photos' });
  }
});

// Get progress photos sent to the logged-in trainer for review
router.get('/trainer/reviews', protect, verifiedTrainerOnly, async (req, res) => {
  try {
    const photos = await ProgressPhoto.find({
      trainerId: req.user.id,
      reviewStatus: { $in: ['pending', 'verified', 'rejected'] }
    })
      .populate('userId', 'name email profile')
      .sort({ reviewStatus: 1, sentAt: -1 });

    res.json(photos);
  } catch (error) {
    console.error('Fetch trainer photo reviews error:', error);
    res.status(500).json({ message: 'Server error fetching photo reviews' });
  }
});

// Add or update progress photos for a month
router.post('/', protect, async (req, res) => {
  try {
    const { month, frontPhoto, sidePhoto, backPhoto, weight, notes } = req.body;

    let photoEntry = await ProgressPhoto.findOne({ userId: req.user.id, month });

    if (photoEntry) {
      photoEntry.frontPhoto = frontPhoto || photoEntry.frontPhoto;
      photoEntry.sidePhoto = sidePhoto || photoEntry.sidePhoto;
      photoEntry.backPhoto = backPhoto || photoEntry.backPhoto;
      photoEntry.weight = weight || photoEntry.weight;
      photoEntry.notes = notes || photoEntry.notes;
      await photoEntry.save();
    } else {
      photoEntry = new ProgressPhoto({
        userId: req.user.id,
        month,
        frontPhoto,
        sidePhoto,
        backPhoto,
        weight,
        notes
      });
      await photoEntry.save();
    }

    res.json(photoEntry);
  } catch (error) {
    console.error('Save progress photo entry error:', error);
    res.status(500).json({ message: 'Server error saving photo entry' });
  }
});

// Send an existing progress entry to the user's hired trainer
router.post('/:photoId/send-to-trainer', protect, async (req, res) => {
  try {
    if (req.user.role !== 'user') {
      return res.status(403).json({ message: 'Only clients can send progress photos to a trainer.' });
    }

    const client = await User.findById(req.user.id).select('hiredTrainer');
    if (!client?.hiredTrainer) {
      return res.status(400).json({ message: 'Hire or book a trainer before sending progress photos.' });
    }

    const photoEntry = await ProgressPhoto.findOne({ _id: req.params.photoId, userId: req.user.id });
    if (!photoEntry) {
      return res.status(404).json({ message: 'Progress photo entry not found.' });
    }

    photoEntry.trainerId = client.hiredTrainer;
    photoEntry.reviewStatus = 'pending';
    photoEntry.sentAt = new Date();
    photoEntry.reviewedAt = null;
    photoEntry.trainerFeedback = '';
    await photoEntry.save();

    res.json({ message: 'Progress photos sent to your trainer for review.', photoEntry });
  } catch (error) {
    console.error('Send progress photos to trainer error:', error);
    res.status(500).json({ message: 'Server error sending photos to trainer' });
  }
});

// Trainer verifies or rejects a submitted progress entry
router.put('/:photoId/review', protect, verifiedTrainerOnly, async (req, res) => {
  try {
    const { reviewStatus, trainerFeedback } = req.body;
    if (!['verified', 'rejected'].includes(reviewStatus)) {
      return res.status(400).json({ message: 'Review status must be verified or rejected.' });
    }

    const photoEntry = await ProgressPhoto.findOne({
      _id: req.params.photoId,
      trainerId: req.user.id
    });

    if (!photoEntry) {
      return res.status(404).json({ message: 'Progress photo review not found.' });
    }

    photoEntry.reviewStatus = reviewStatus;
    photoEntry.trainerFeedback = trainerFeedback || '';
    photoEntry.reviewedAt = new Date();
    await photoEntry.save();

    res.json({ message: `Progress photo ${reviewStatus}.`, photoEntry });
  } catch (error) {
    console.error('Review progress photos error:', error);
    res.status(500).json({ message: 'Server error reviewing photos' });
  }
});

module.exports = router;
