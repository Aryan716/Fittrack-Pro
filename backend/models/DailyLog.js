const mongoose = require('mongoose');

const FoodItemSchema = new mongoose.Schema({
  name: { type: String, required: true },
  calories: { type: Number, required: true },
  protein: { type: Number, required: true }, // in grams
  carbs: { type: Number, required: true },   // in grams
  fats: { type: Number, required: true }     // in grams
});

const DailyLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: Date, required: true },
  foods: [FoodItemSchema],
  totals: {
    calories: { type: Number, default: 0 },
    protein: { type: Number, default: 0 },
    carbs: { type: Number, default: 0 },
    fats: { type: Number, default: 0 }
  },
  // Additional health logging parameters
  weight: { type: Number, default: 0 }, // in kg
  water: { type: Number, default: 0 }, // in ml
  sleep: { type: Number, default: 0 }, // in hours
  steps: { type: Number, default: 0 },
  workoutCompleted: { type: Boolean, default: false }
}, { timestamps: true });

// Pre-save hook to calculate totals
DailyLogSchema.pre('save', function(next) {
  let calories = 0, protein = 0, carbs = 0, fats = 0;
  
  this.foods.forEach(food => {
    calories += food.calories;
    protein += food.protein;
    carbs += food.carbs;
    fats += food.fats;
  });

  this.totals = { calories, protein, carbs, fats };
  next();
});

module.exports = mongoose.model('DailyLog', DailyLogSchema);
