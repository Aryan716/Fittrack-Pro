const mongoose = require('mongoose');

const AppointmentSchema = new mongoose.Schema({
  trainerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, default: 'Training Session' },
  description: { type: String, default: '' },
  startTime: { type: Date, required: true },
  endTime: { type: Date, required: true },
  status: { type: String, enum: ['pending', 'confirmed', 'cancelled', 'completed'], default: 'pending' },
  createdBy: { type: String, enum: ['trainer', 'client'], required: true }
}, { timestamps: true });

AppointmentSchema.index({ trainerId: 1, userId: 1, startTime: 1 });
module.exports = mongoose.model('Appointment', AppointmentSchema);
