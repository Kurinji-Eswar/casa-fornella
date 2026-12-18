// Try the full app without Atlas: starts a throwaway in-memory MongoDB, then the API (data is lost on exit).
import { MongoMemoryServer } from 'mongodb-memory-server';
const mongo = await MongoMemoryServer.create();
process.env.MONGO_URI = mongo.getUri('casafornella');
process.env.DEMO_MODE ??= 'true';
console.log('[dev:memory] in-memory MongoDB at', process.env.MONGO_URI);
await import('../src/index.js');
