require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const http = require('http');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey123';

const corsOptions = {
  origin: ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
};
app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));

app.get('/', (req, res) => {
  res.send('Nutrition Tracker API is running.');
});

// Import and mount routes
const paymentRoutes = require('./routes/payment');
const authRoutes = require('./routes/auth');
const nutritionRoutes = require('./routes/nutrition');
const usersRoutes = require('./routes/users');
const chatRoutes = require('./routes/chat');
const logsRoutes = require('./routes/logs');
const workoutRoutes = require('./routes/workout');
const mealRoutes = require('./routes/meal');
const progressRoutes = require('./routes/progress');
const subscriptionRoutes = require('./routes/subscription');
const appointmentRoutes = require('./routes/appointment');
const analyticsRoutes = require('./routes/analytics');

app.use('/api/payment', paymentRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/nutrition', nutritionRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/logs', logsRoutes);
app.use('/api/workout', workoutRoutes);
app.use('/api/meal', mealRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/subscription', subscriptionRoutes);
app.use('/api/appointment', appointmentRoutes);
app.use('/api/analytics', analyticsRoutes);

// Socket.io for chat
const Message = require('./models/Message');
const onlineUsers = new Map(); // userId -> socket.id

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // Users join a specific room based on their authenticated ID to receive private messages
  socket.on('join', async (payload) => {
    try {
      const token = payload?.token || payload;
      if (!token) {
        socket.emit('unauthorized', { message: 'Authentication required to join chat.' });
        return;
      }

      const decoded = jwt.verify(token, JWT_SECRET);
      const userId = decoded.id;
      socket.join(userId);
      socket.userId = userId;
      onlineUsers.set(userId, socket.id);
      console.log(`User ${userId} joined room`);
      io.emit('userOnline', { userId });
    } catch (err) {
      console.error('Socket join auth failed:', err.message);
      socket.emit('unauthorized', { message: 'Invalid or expired chat authentication token.' });
    }
  });

  // Handle incoming messages
  socket.on('sendMessage', async (data) => {
    const senderId = socket.userId;
    const { receiverId, content } = data;

    if (!senderId) {
      socket.emit('unauthorized', { message: 'Authentication required to send messages.' });
      return;
    }

    if (!receiverId || !content) {
      return;
    }

    try {
      const newMessage = new Message({
        senderId,
        receiverId,
        content,
        read: false
      });
      await newMessage.save();

      const messagePayload = {
        ...newMessage.toObject(),
        _id: newMessage._id.toString(),
        senderId: newMessage.senderId.toString(),
        receiverId: newMessage.receiverId.toString()
      };

      io.to(receiverId).emit('receiveMessage', messagePayload);
      io.to(senderId).emit('receiveMessage', messagePayload);
    } catch (err) {
      console.error('Socket message save failed:', err);
    }
  });

  // Typing indicators
  socket.on('typing', (data) => {
    io.to(data.receiverId).emit('typing', data);
  });

  socket.on('stopTyping', (data) => {
    io.to(data.receiverId).emit('stopTyping', data);
  });

  // Read receipts
  socket.on('readReceipt', async (data) => {
    const readerId = socket.userId;
    const { senderId, receiverId } = data;
    if (!readerId || readerId !== senderId) {
      return;
    }

    try {
      await Message.updateMany(
        { senderId: receiverId, receiverId: senderId, read: false },
        { read: true }
      );
      io.to(receiverId).emit('messagesRead', { readerId: senderId });
    } catch (err) {
      console.error('Socket read receipts failed:', err);
    }
  });

  // Check online status of user
  socket.on('checkOnline', (userId, callback) => {
    if (typeof callback === 'function') {
      callback({ online: onlineUsers.has(userId) });
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    if (socket.userId) {
      onlineUsers.delete(socket.userId);
      io.emit('userOffline', { userId: socket.userId });
    }
  });
});

const PORT = process.env.PORT || 5001;

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Stop the old backend process or run "npm run dev:clean".`);
    process.exit(1);
  }

  console.error('Server error:', err);
  process.exit(1);
});

// To start the server, you need to connect to MongoDB first.
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch(err => console.log(err));
