require('dotenv').config();
// require('express-async-errors');

// const express = require('express');
// const cors = require('cors');
// const path = require('path');
// const http = require('http');
// const { Server } = require('socket.io');

// const connectDB = require('./db/connect');
// const authenticateUser = require('./middleware/authentication');
// const notFoundMiddleware = require('./middleware/not-found');
// const errorHandlerMiddleware = require('./middleware/error-handler');
// const ACTIONS = require('./Actions');

// const app = express();

// // CORS Middleware
// app.use(cors({
//   origin: 'http://localhost:5173',
//   credentials: true,
//   methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
//   allowedHeaders: ['Content-Type', 'Authorization'],
// }));
// app.options('*', cors()); // Handle preflight requests

// JSON Body Parser
// app.use(express.json());

// // Serve static files (uploads)
// app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// // Routers
// const authRouter = require('./routes/auth');
// const questionsRouter = require('./routes/questions');
// const userRouter = require('./routes/user');
const compileRouter = require('./routes/compile');

// app.use('/api/v1/auth', authRouter);
// app.use('/api/v1/questions', authenticateUser, questionsRouter);
// app.use('/api/v1/user', authenticateUser, userRouter);
app.use('/api/v1/compile', compileRouter);

// // 404 Middleware
// app.use(notFoundMiddleware);

// // Global Error Handler
// app.use(errorHandlerMiddleware);

// // Create HTTP server from Express app
// const server = http.createServer(app);

// Setup Socket.IO server
// const io = new Server(server, {
//   cors: {
//     origin: 'http://localhost:5173',
//     methods: ['GET', 'POST'],
//   },
// });

// // To keep track of connected users by socketId
// const userSocketMap = {};

// function getAllConnectedClients(roomId) {
//   return Array.from(io.sockets.adapter.rooms.get(roomId) || []).map(socketId => ({
//     socketId,
//     username: userSocketMap[socketId],
//   }));
// }

// io.on('connection', (socket) => {
//   console.log('Socket connected:', socket.id);

//   socket.on(ACTIONS.JOIN, ({ roomId, username }) => {
    const existingSockets = Array.from(io.sockets.adapter.rooms.get(roomId) || []);
//     userSocketMap[socket.id] = username;
//     socket.join(roomId);
//     const clients = getAllConnectedClients(roomId);
//     clients.forEach(({ socketId }) => {
//       io.to(socketId).emit(ACTIONS.JOINED, {
//         clients,
//         username,
//         socketId: socket.id,
//       });
//     });
//   });

//   socket.on(ACTIONS.CODE_CHANGE, ({ roomId, code }) => {
//     socket.to(roomId).emit(ACTIONS.CODE_CHANGE, { code });
//   });

//   socket.on(ACTIONS.SYNC_CODE, ({ socketId, code }) => {
//     io.to(socketId).emit(ACTIONS.CODE_CHANGE, { code });
//   });

//   socket.on('disconnecting', () => {
//     const rooms = [...socket.rooms];
//     rooms.forEach(roomId => {
//       socket.to(roomId).emit(ACTIONS.DISCONNECTED, {
//         socketId: socket.id,
//         username: userSocketMap[socket.id],
//       });
//     });
//     delete userSocketMap[socket.id];
//   });
// });

// app.get('/', (req, res) => {
//   res.send('Socket.IO server is up!');
// });

// Start server and connect to MongoDB
// const PORT = process.env.PORT;

// const start = async () => {
//   try {
//     await connectDB(process.env.MONGO_URI);
//     console.log('✅ Connected to MongoDB');

//     server.listen(PORT, () => {
//       console.log(`🚀 Server listening on port ${PORT}`);
//     });
//   } catch (err) {
//     console.error('❌ MongoDB connection failed:', err);
//     process.exit(1);
//   }
// };

// start();

// module.exports = app;












require('dotenv').config();
require('express-async-errors');

const express = require('express');
const cors = require('cors');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');

const connectDB = require('./db/connect');
const authenticateUser = require('./middleware/authentication');
const notFoundMiddleware = require('./middleware/not-found');
const errorHandlerMiddleware = require('./middleware/error-handler');
const ACTIONS = require('./Actions');

const app = express();

// CORS Middleware
const allowedOrigins = [
  'http://localhost:5173',
  'https://zcoder-nu.vercel.app',
  process.env.FRONTEND_URL,
].filter(Boolean);

const isAllowedOrigin = (origin) => {
  if (!origin) return true; // Postman, server-to-server

  if (allowedOrigins.includes(origin)) return true;

  
  return false;
};

app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);


app.options(
  '*',
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  })
);



// JSON Body Parser
app.use(express.json());

// Serve static files (uploads)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routers
const authRouter = require('./routes/auth');
const questionsRouter = require('./routes/questions');
const userRouter = require('./routes/user');

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/questions', authenticateUser, questionsRouter);
app.use('/api/v1/user', authenticateUser, userRouter);

// ✅ Root route (must be placed **before** 404 handler)
app.get('/', (req, res) => {
  res.status(200).json({ message: 'ZCoder backend is running 🚀' });
});

// 404 Middleware (should be after all valid routes)
app.use(notFoundMiddleware);

// Global Error Handler
app.use(errorHandlerMiddleware);

// Create HTTP server from Express app
const server = http.createServer(app);

// Setup Socket.IO server
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      // Allow websocket upgrade without origin
      if (!origin) return callback(null, true);

      if (isAllowedOrigin(origin)) {
        return callback(null, origin);
      }

      // Always return an origin string, never false
      return callback(null, allowedOrigins[0]);
    },
    credentials: true,
    methods: ['GET', 'POST'],
  },
});



const userSocketMap = {};

function getAllConnectedClients(roomId) {
  return Array.from(io.sockets.adapter.rooms.get(roomId) || []).map(socketId => ({
    socketId,
    username: userSocketMap[socketId],
  }));
}

io.on('connection', (socket) => {
  console.log('Socket connected:', socket.id);

  socket.on(ACTIONS.JOIN, ({ roomId, username }) => {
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

  socket.on(ACTIONS.SYNC_CODE, ({ socketId, code }) => {
    io.to(socketId).emit(ACTIONS.SYNC_CODE, { code });
  });

  socket.on('disconnecting', () => {
    const rooms = [...socket.rooms];
    rooms.forEach(roomId => {
      socket.to(roomId).emit(ACTIONS.DISCONNECTED, {
        socketId: socket.id,
        username: userSocketMap[socket.id],
      });
    });
    delete userSocketMap[socket.id];
  });
});

// Start server and connect to MongoDB
const PORT = process.env.PORT || 5000;

const start = async () => {
  try {
    await connectDB(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB');

    server.listen(PORT, () => {
      console.log(`🚀 Server listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('❌ MongoDB connection failed:', err);
    process.exit(1);
  }
};

start();

module.exports = app;
