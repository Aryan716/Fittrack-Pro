const express = require('express');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const Transaction = require('../models/Transaction');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

const hasRazorpayConfig = () => (
  Boolean(process.env.RAZORPAY_KEY_ID) && Boolean(process.env.RAZORPAY_KEY_SECRET)
);

const getRazorpayClient = () => new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// @route   POST /api/payment/create-order
// @desc    Create a Razorpay order
router.post('/create-order', protect, async (req, res) => {
  try {
    if (!hasRazorpayConfig()) {
      return res.status(500).json({
        message: 'Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.'
      });
    }

    const { amount, trainerId } = req.body;
    const paymentAmount = Number(amount);

    if (!paymentAmount || paymentAmount <= 0 || !trainerId) {
      return res.status(400).json({ message: 'Valid amount and trainerId are required.' });
    }
    
    // Admin takes 10% commission
    const adminCommission = paymentAmount * 0.10;
    
    const options = {
      amount: paymentAmount * 100, // amount in smallest currency unit (paise)
      currency: "INR", // Adjust based on user's region, INR is default for Razorpay
      receipt: `receipt_order_${Date.now()}_${Math.floor(Math.random() * 1000)}`
    };

    const razorpay = getRazorpayClient();
    const order = await razorpay.orders.create(options);

    if (!order) {
      return res.status(500).send("Some error occured while initiating order");
    }

    // Save the initial transaction to the DB
    const newTransaction = new Transaction({
      userId: req.user.id, // from auth middleware
      trainerId,
      amount: paymentAmount,
      adminCommission,
      razorpayOrderId: order.id,
      status: 'pending'
    });
    await newTransaction.save();

    res.json(order);
  } catch (error) {
    console.error('Create Order Error:', error);
    res.status(500).send("Server Error");
  }
});

// @route   POST /api/payment/verify
// @desc    Verify Razorpay payment signature
router.post('/verify', protect, async (req, res) => {
  try {
    if (!hasRazorpayConfig()) {
      return res.status(500).json({
        message: 'Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.'
      });
    }

    const {
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    } = req.body;

    const sign = razorpayOrderId + "|" + razorpayPaymentId;
    const expectedSign = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || 'secret1234567890')
      .update(sign.toString())
      .digest("hex");

    if (razorpaySignature === expectedSign) {
      // Payment is successful
      // Update transaction in DB
      await Transaction.findOneAndUpdate(
        { razorpayOrderId },
        { status: 'completed', razorpayPaymentId }
      );
      
      return res.status(200).json({ message: "Payment verified successfully" });
    } else {
      await Transaction.findOneAndUpdate(
        { razorpayOrderId },
        { status: 'failed' }
      );
      return res.status(400).json({ message: "Invalid signature sent!" });
    }
  } catch (error) {
    console.error('Payment Verification Error:', error);
    res.status(500).json({ message: "Internal Server Error!" });
  }
});

// @route   GET /api/payment/history
// @desc    Get all transactions (Admin sees all, Trainer sees their earnings, User sees their payments)
router.get('/history', protect, async (req, res) => {
  try {
    let query = {};
    if (req.user.role === 'trainer') {
      query = { trainerId: req.user.id };
    } else if (req.user.role === 'user') {
      query = { userId: req.user.id };
    }
    
    // Sort transactions by latest first
    const transactions = await Transaction.find(query)
      .populate('userId', 'name email')
      .populate('trainerId', 'name email')
      .sort({ createdAt: -1 });
      
    res.json(transactions);
  } catch (error) {
    console.error('Fetch transaction history error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

module.exports = router;
