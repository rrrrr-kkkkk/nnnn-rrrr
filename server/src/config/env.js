import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/approveit',
  jwtSecret: process.env.JWT_SECRET ?? 'development-only-change-this-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
};
