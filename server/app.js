require('dotenv').config();
require('express-async-errors');

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { Server } = require('socket.io');

const connectDB = require('./db/connect');
const authenticateUser = require('./middleware/authentication');
const notFoundMiddleware = require('./middleware/not-found');
const errorHandlerMiddleware = require('./middleware/error-handler');
const ACTIONS = require('./Actions');

const app = express();

// Make sure the uploads folder exists (multer does not create it)
fs.mkdirSync(path.join(__dirname, 'uploads'), { recursive: true });

// ---------- CORS ----------
const allowedOrigins = [
  'http://localhost:5173',
  'https://zcoder-nu.vercel.app',
  'https://z-coder-one.vercel.app',
  process.env.FRONTEND_URL && process.env.FRONTEND_URL.replace(/\/$/, ''),
].filter(Boolean);

const isAllowedOrigin = (origin) => !origin || allowedOrigins.includes(origin);

const corsOptions = {
  origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// ---------- Body parsing & static files ----------
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ---------- Routes ----------
const authRouter = require('./routes/auth');
const questionsRouter = require('./routes/questions');
const userRouter = require('./routes/user');
const compileRouter = require('./routes/compile');

app.get('/', (req, res) => {
  res.status(200).json({ message: 'ZCoder backend is running 🚀' });
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/compile', compileRouter);
app.use('/api/v1/questions', authenticateUser, questionsRouter);
app.use('/api/v1/user', authenticateUser, userRouter);

app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);

// ---------- Socket.IO ----------
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
    credentials: true,
    methods: ['GET', 'POST'],
  },
});

const userSocketMap = {};

function getAllConnectedClients(roomId) {
  return Array.from(io.sockets.adapter.rooms.get(roomId) || []).map((socketId) => ({
    socketId,
    username: userSocketMap[socketId],
  }));
}

io.on('connection', (socket) => {
  console.log('Socket connected:', socket.id);

  socket.on(ACTIONS.JOIN, ({ roomId, username }) => {
    // Sockets already in the room BEFORE this user joins (used to sync code)
    const existingSockets = Array.from(io.sockets.adapter.rooms.get(roomId) || []);

    userSocketMap[socket.id] = username;
    socket.join(roomId);

    const clients = getAllConnectedClients(roomId);
    clients.forEach(({ socketId }) => {
      io.to(socketId).emit(ACTIONS.JOINED, {
        clients,
        username,
        socketId: socket.id,
      });
    });

    if (existingSockets.length > 0) {
      io.to(existingSockets[0]).emit(ACTIONS.REQUEST_SYNC, { targetSocketId: socket.id });
    }
  });

  socket.on(ACTIONS.CODE_CHANGE, ({ roomId, code }) => {
    socket.to(roomId).emit(ACTIONS.CODE_CHANGE, { code });
  });

  // Sends the room state (code, language, input, output) to a newly joined user
  socket.on(ACTIONS.SYNC_CODE, ({ socketId, ...state }) => {
    io.to(socketId).emit(ACTIONS.SYNC_CODE, state);
  });

  socket.on(ACTIONS.LANGUAGE_CHANGE, ({ roomId, language }) => {
    socket.to(roomId).emit(ACTIONS.LANGUAGE_CHANGE, { language });
  });

  socket.on(ACTIONS.INPUT_CHANGE, ({ roomId, input }) => {
    socket.to(roomId).emit(ACTIONS.INPUT_CHANGE, { input });
  });

  socket.on(ACTIONS.OUTPUT_CHANGE, ({ roomId, output, ranBy }) => {
    socket.to(roomId).emit(ACTIONS.OUTPUT_CHANGE, { output, ranBy });
  });

  socket.on('disconnecting', () => {
    [...socket.rooms].forEach((roomId) => {
      socket.to(roomId).emit(ACTIONS.DISCONNECTED, {
        socketId: socket.id,
        username: userSocketMap[socket.id],
      });
    });
    delete userSocketMap[socket.id];
  });
});

// ---------- Start ----------
const PORT = process.env.PORT || 5000;

const start = async () => {
  const missing = ['MONGO_URI', 'JWT_SECRET'].filter((k) => !process.env[k]);
  if (missing.length) {
    console.error(`❌ Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }

  try {
    await connectDB();
    console.log('✅ Connected to MongoDB');
    server.listen(PORT, () => console.log(`🚀 Server listening on port ${PORT}`));
  } catch (err) {
    console.error('❌ MongoDB connection failed:', err.message);
    process.exit(1);
  }
};

start();

module.exports = app;
