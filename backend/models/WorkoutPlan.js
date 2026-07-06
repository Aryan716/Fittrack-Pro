const mongoose = require('mongoose');

const ExerciseSchema = new mongoose.Schema({
  name: { type: String, required: true },
  sets: { type: Number, required: true },
  reps: { type: Number, required: true },
  weight: { type: Number, default: 0 }, // in kg
  notes: { type: String, default: '' },
  completed: { type: Boolean, default: false }
});

const WorkoutDaySchema = new mongoose.Schema({
  dayName: { type: String, required: true }, // e.g. 'Push Day', 'Pull Day'
  exercises: [ExerciseSchema]
});

const WorkoutPlanSchema = new mongoose.Schema({
  trainerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  days: [WorkoutDaySchema],
  status: { type: String, enum: ['active', 'archived'], default: 'active' }
}, { timestamps: true });

module.exports = mongoose.model('WorkoutPlan', WorkoutPlanSchema);
