import mongoose from 'mongoose';
import { app } from './app.js';
import { env } from './config/env.js';
import { initializeApprovalEngine, migratePendingApprovalState, reconcileApprovedLeaveDebits, startApprovalScheduler } from './services/approvalService.js';

mongoose.set('strictQuery', true);
try {
  await mongoose.connect(env.mongoUri);
  await initializeApprovalEngine();
  await migratePendingApprovalState();
  await reconcileApprovedLeaveDebits();
  startApprovalScheduler();
  console.log('MongoDB connected.');
} catch (error) {
  console.error('MongoDB connection failed:', error.message);
  process.exit(1);
}
app.listen(env.port, () => console.log(`ApproveIt API listening on http://localhost:${env.port}`));
