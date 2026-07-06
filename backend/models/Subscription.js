const mongoose = require('mongoose');

const SubscriptionSchema = new mongoose.Schema({
  trainerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  planType: { type: String, enum: ['basic', 'premium', 'elite'], required: true },
  amount: { type: Number, required: true },
  status: { type: String, enum: ['active', 'cancelled', 'expired', 'past_due'], default: 'active' },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  razorpayOrderId: { type: String, required: true },
  razorpayPaymentId: { type: String },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

SubscriptionSchema.index({ trainerId: 1, userId: 1 });
SubscriptionSchema.index({ userId: 1 });
SubscriptionSchema.index({ status: 1 });

module.exports = mongoose.model('Subscription', SubscriptionSchema);
