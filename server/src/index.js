import mongoose from 'mongoose';
import { config, paymentsLive } from './config.js';
import { createApp, bootstrap } from './app.js';
import { mailProvider } from './mail.js';

if (!config.mongoUri) { console.error('MONGO_URI is not set. Copy server/.env.example to server/.env and fill it in.'); process.exit(1); }

await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
await bootstrap();
const { server } = createApp();
server.listen(config.port, config.host, () => {
  console.log(`Casa Fornella API on :${config.port} · payments: ${paymentsLive() ? 'Razorpay' : config.demo ? 'test mode (simulated)' : 'OFF'} · Google sign-in: ${config.googleClientId ? 'on' : 'off'} · email: ${mailProvider}`);
});
const shutdown = async () => { server.close(); await mongoose.disconnect(); process.exit(0); };
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
