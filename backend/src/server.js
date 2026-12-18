require('dotenv').config();
const http = require('http');
const app = require('./app');
const connectDB = require('./config/db');
const { closeDB } = require('./config/db');
const { Server } = require('socket.io');
const initSocketService = require('./services/socketService');

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';

function getSocketCorsOrigin() {
  if (process.env.NODE_ENV !== 'production') {
    return '*';
  }
  const raw = process.env.ALLOWED_ORIGINS || '';
  const list = raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  return list.length > 0 ? list : false;
}

async function startServer() {
  // Await required database connection before accepting traffic
  await connectDB();

  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: getSocketCorsOrigin(),
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  initSocketService(io);

  await new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(PORT, HOST, () => {
      httpServer.removeListener('error', reject);
      resolve();
    });
  });

  console.log(`[SERVER]    Sahyān Backend Server running on http://${HOST}:${PORT}`);
  console.log(`[HEALTH]    Health Check:  http://localhost:${PORT}/api/health`);
  console.log(`[READY]     Readiness:     http://localhost:${PORT}/api/health/ready`);
  console.log(`[Socket.IO] Real-time engine listening on port ${PORT}`);

  const shutdown = async (signal) => {
    console.log(`[SERVER]    Received ${signal}, shutting down cleanly...`);
    try {
      await new Promise((resolve) => io.close(() => resolve()));
      await new Promise((resolve) => httpServer.close(() => resolve()));
      await closeDB();
      process.exit(0);
    } catch (err) {
      console.error(`[SERVER]    Shutdown error: ${err.message}`);
      process.exit(1);
    }
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));

  return { httpServer, io };
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error(`[SERVER]    Fatal startup failure: ${err.message}`);
    process.exit(1);
  });
}

module.exports = { startServer };
