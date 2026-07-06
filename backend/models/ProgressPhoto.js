const mongoose = require('mongoose');

const ProgressPhotoSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  month: { type: String, required: true }, // e.g. '2026-06'
  frontPhoto: { type: String, default: '' }, // base64 or URL
  sidePhoto: { type: String, default: '' },
  backPhoto: { type: String, default: '' },
  weight: { type: Number, default: 0 },
  notes: { type: String, default: '' },
  trainerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewStatus: {
    type: String,
    enum: ['not_sent', 'pending', 'verified', 'rejected'],
    default: 'not_sent'
  },
  sentAt: { type: Date, default: null },
  reviewedAt: { type: Date, default: null },
  trainerFeedback: { type: String, default: '' }
}, { timestamps: true });

// Compound index for efficient lookups
ProgressPhotoSchema.index({ userId: 1, month: -1 });
ProgressPhotoSchema.index({ trainerId: 1, reviewStatus: 1, sentAt: -1 });

module.exports = mongoose.model('ProgressPhoto', ProgressPhotoSchema);
