const express = require('express');
const Message = require('../models/Message');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// @route   GET /api/chat/history/:partnerId
// @desc    Get chat history between logged in user and another user
router.get('/history/:partnerId', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    const partnerId = req.params.partnerId;

    const partner = await User.findById(partnerId);
    if (!partner) {
      return res.status(404).json({ message: 'Chat partner not found' });
    }

    // Check relationship permissions (User <-> Trainer)
    // If either user or partner is admin, they are allowed to chat.
    if (req.user.role !== 'admin' && partner.role !== 'admin') {
      const user = await User.findById(userId);

      // If user is a regular user, partner must be their hired trainer
      if (req.user.role === 'user') {
        const isHired = user.hiredTrainer && user.hiredTrainer.toString() === partnerId;
        if (!isHired) {
          return res.status(403).json({ message: 'You can only chat with your hired trainer' });
        }
      }

      // If user is a trainer, partner must be one of their clients
      if (req.user.role === 'trainer') {
        const isClient = user.clients.some(id => id.toString() === partnerId) || 
                         user.priorityRequests.some(id => id.toString() === partnerId);
        if (!isClient) {
          return res.status(403).json({ message: 'You can only chat with your accepted or priority clients' });
        }
      }
    }

    // Retrieve messages (sorted by time)
    const messages = await Message.find({
      $or: [
        { senderId: userId, receiverId: partnerId },
        { senderId: partnerId, receiverId: userId }
      ]
    }).sort({ createdAt: 1 });

    res.json(messages);
  } catch (error) {
    console.error('Fetch chat history error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   GET /api/chat/admin/conversations
// @desc    Get all conversations on the platform for admin monitoring
router.get('/admin/conversations', protect, authorize('admin'), async (req, res) => {
  try {
    // Find all distinct pairs of senders and receivers
    const messages = await Message.find().sort({ createdAt: -1 });
    
    // Group messages by conversation (user <-> trainer)
    const conversationsMap = {};
    
    for (const msg of messages) {
      // Sort IDs to create a unique room/conversation key
      const key = [msg.senderId.toString(), msg.receiverId.toString()].sort().join('-');
      if (!conversationsMap[key]) {
        conversationsMap[key] = msg;
      }
    }
    
    const uniqueConversations = Object.values(conversationsMap);
    
    // Populate sender and receiver info
    const conversations = await Promise.all(uniqueConversations.map(async (msg) => {
      const user1 = await User.findById(msg.senderId).select('name email role');
      const user2 = await User.findById(msg.receiverId).select('name email role');
      
      // Determine client and trainer roles
      const client = user1?.role === 'user' ? user1 : user2;
      const trainer = user1?.role === 'trainer' ? user1 : user2;
      
      return {
        id: [msg.senderId, msg.receiverId].sort().join('-'),
        client,
        trainer,
        lastMessage: msg.content,
        updatedAt: msg.createdAt
      };
    }));

    // Filter out invalid/deleted user conversations
    res.json(conversations.filter(c => c.client && c.trainer));
  } catch (error) {
    console.error('Fetch admin conversations error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   GET /api/chat/admin/conversation/:clientUserId/:trainerUserId
// @desc    Admin opens and monitors specific chat transcript
router.get('/admin/conversation/:clientUserId/:trainerUserId', protect, authorize('admin'), async (req, res) => {
  try {
    const { clientUserId, trainerUserId } = req.params;
    
    const messages = await Message.find({
      $or: [
        { senderId: clientUserId, receiverId: trainerUserId },
        { senderId: trainerUserId, receiverId: clientUserId }
      ]
    }).sort({ createdAt: 1 });
    
    res.json(messages);
  } catch (error) {
    console.error('Fetch admin conversation transcript error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

module.exports = router;
