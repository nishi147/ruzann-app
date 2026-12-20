// Local dev server – NOT imported by Vercel. Uses Socket.IO + http.createServer.
import http from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

dotenv.config();

// Create Express app and pass it to http.createServer(app) BEFORE attaching Socket.IO
// so Engine.IO intercepts /socket.io requests without Express sending a duplicate 404.
const app = createApp();
const httpServer = http.createServer(app);
// Prevent premature idle socket closure (ECONNRESET) behind Vite/reverse proxies
httpServer.keepAliveTimeout = 65000;
httpServer.headersTimeout = 66000;

const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  },
});

app.set('io', io);

io.on('connection', (socket) => {
  socket.on('join', ({ userId, role, batchIds = [] }) => {
    if (userId) socket.join(`user:${userId}`);
    if (role) socket.join(`role:${role}`);
    if (Array.isArray(batchIds)) {
      batchIds.forEach((bId) => socket.join(`batch:${bId}`));
    }
  });
});

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  httpServer.listen(PORT, () => {
    console.log(`RUZANN Server running on port ${PORT}`);
  });
});
