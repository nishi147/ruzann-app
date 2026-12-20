// Vercel serverless entry point – no Socket.IO, no http.createServer, no server.listen.
import { createApp } from '../server/app.js';

const app = createApp();
export default app;
