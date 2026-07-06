const express = require('express');
const router = express.Router();

const USDA_API_KEY = process.env.USDA_API_KEY || 'hm1brGPu0wWDT49cc6tOV9v2drBQPU0ynyuMQK7K';

// Helper function to extract nutrient by name
const getNutrient = (nutrients, nutrientName) => {
  const nutrient = nutrients.find(n => n.nutrientName.toLowerCase().includes(nutrientName.toLowerCase()));
  return nutrient ? nutrient.value : 0;
};

const { protect } = require('../middleware/authMiddleware');

// @route   GET /api/nutrition/search?food=apple
router.get('/search', protect, async (req, res) => {
  const query = req.query.food?.toLowerCase().trim();
  
  if (!query) {
    return res.status(400).json({ message: 'Please provide a food name' });
  }

  try {
    const response = await fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(query)}&api_key=${USDA_API_KEY}&pageSize=1`);
    const data = await response.json();

    if (data.foods && data.foods.length > 0) {
      const food = data.foods[0];
      const nutrients = food.foodNutrients;

      const calories = getNutrient(nutrients, 'Energy');
      const protein = getNutrient(nutrients, 'Protein');
      const carbs = getNutrient(nutrients, 'Carbohydrate, by difference');
      const fats = getNutrient(nutrients, 'Total lipid (fat)');

      const match = {
        name: food.description.toLowerCase(),
        calories: calories || 0,
        protein: protein || 0,
        carbs: carbs || 0,
        fats: fats || 0
      };
      
      return res.json(match);
    } else {
      return res.status(404).json({ message: 'Food not found in database.' });
    }
  } catch (error) {
    console.error('USDA API Error:', error);
    return res.status(500).json({ message: 'Error fetching data from nutrition database' });
  }
});

module.exports = router;
