import dns from 'dns';
import mongoose from 'mongoose';

if (process.env.FORCE_PUBLIC_DNS === 'true') {
  dns.setServers(['1.1.1.1', '8.8.8.8']);
  console.log('[mongo] FORCE_PUBLIC_DNS=true — using 1.1.1.1 / 8.8.8.8 for DNS resolution');
}

async function connectDatabase() {
  mongoose.connection.on('connected', () => console.log('MongoDB connected'));
  mongoose.connection.on('error', err => console.error('MongoDB error:', err));
  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));

  await mongoose.connect(process.env.MONGODB_URI);
}

export default connectDatabase;
