import mongoose from 'mongoose';
import { app } from './app.js';
import { env } from './config/env.js';

mongoose.set('strictQuery', true);
try {
  await mongoose.connect(env.mongoUri);
  console.log('MongoDB connected.');
} catch (error) {
  console.error('MongoDB connection failed:', error.message);
  process.exit(1);
}
app.listen(env.port, () => console.log(`ApproveIt API listening on http://localhost:${env.port}`));
