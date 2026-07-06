const mongoose = require('mongoose');

const MealItemSchema = new mongoose.Schema({
  name: { type: String, required: true },
  calories: { type: Number, required: true },
  protein: { type: Number, required: true }, // in grams
  carbs: { type: Number, required: true },   // in grams
  fats: { type: Number, required: true },     // in grams
  completed: { type: Boolean, default: false }
});

const MealTypeSchema = new mongoose.Schema({
  mealType: { type: String, required: true }, // e.g., 'Breakfast', 'Lunch', 'Dinner', 'Snack'
  items: [MealItemSchema]
});

const MealDaySchema = new mongoose.Schema({
  dayName: { type: String, required: true }, // e.g., 'Monday', 'Low Carb Day'
  meals: [MealTypeSchema]
});

const MealPlanSchema = new mongoose.Schema({
  trainerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  days: [MealDaySchema],
  status: { type: String, enum: ['active', 'archived'], default: 'active' }
}, { timestamps: true });

module.exports = mongoose.model('MealPlan', MealPlanSchema);
