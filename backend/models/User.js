const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { 
    type: String, 
    enum: ['user', 'trainer', 'admin'], 
    default: 'user' 
  },
  profile: {
    age: Number,
    weight: Number, // in kg
    height: Number, // in cm
    goal: { 
      type: String, 
      enum: ['lose', 'gain', 'maintain'],
      default: 'maintain'
    },
    specialty: { type: String, default: 'General Fitness' },
    price: { type: Number, default: 50 },
    bio: { type: String, default: '' }
  },
  // Trainer verification attributes
  isVerified: { type: Boolean, default: false },
  verificationStatus: { 
    type: String, 
    enum: ['pending', 'approved', 'rejected'], 
    default: 'pending' 
  },
  certifications: [{ type: String }], // certification URLs or descriptions
  // Relationships
  hiredTrainer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  clientRequests: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  priorityRequests: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  clients: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  // Trainer Availability scheduling
  availability: [{
    day: { type: String }, // e.g., 'Monday'
    slots: [{ type: String }] // e.g., ['09:00 AM', '10:00 AM']
  }],
  // Trainer Subscription Pricing Tiers
  subscriptionPlans: {
    basic: {
      price: { type: Number, default: 50 },
      features: [{ type: String, default: 'Basic Chat Access' }]
    },
    premium: {
      price: { type: Number, default: 100 },
      features: [{ type: String, default: 'Priority Chat + Workout Plans' }]
    },
    elite: {
      price: { type: Number, default: 150 },
      features: [{ type: String, default: 'Daily Video Calls + Meal Plans' }]
    }
  },
  refreshTokens: [{
    token: { type: String },
    createdAt: { type: Date, default: Date.now }
  }],
  subscriptionStatus: {
    type: String,
    enum: ['inactive', 'active', 'past_due', 'cancelled'],
    default: 'inactive'
  },
  activeSubscription: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription' },
  // Admin user management status
  isBanned: { type: Boolean, default: false }
}, { timestamps: true });

UserSchema.index({ email: 1 }, { unique: true });

// Hash password before saving
UserSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

UserSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', UserSchema);
