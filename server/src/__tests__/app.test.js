/** @jest-environment node */
import { beforeEach, afterEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import * as authService from '../services/authService.js';

jest.mock('../services/authService.js', () => ({ register: jest.fn(), login: jest.fn(), checkEmail: jest.fn(), mapUser: jest.fn() }));

const employee = { id: 'employee-1', name: 'Alex Smith', email: 'alex@example.test', role: 'EMPLOYEE', managerId: null, leaveBalance: 0, active: true };
const admin = { ...employee, id: 'admin-1', role: 'ADMIN' };
const tokenFor = (id) => jwt.sign({ sub: id }, env.jwtSecret, { expiresIn: '1h' });

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

describe('Milestone 1 HTTP surface', () => {
  it('reports server state and the MongoDB connection state', async () => {
    const original = mongoose.connection.readyState;
    mongoose.connection.readyState = 0;
    await request(app).get('/health').expect(200).expect({ server: 'UP', database: 'DOWN' });
    mongoose.connection.readyState = 1;
    await request(app).get('/api/v1/health').expect(200).expect({ server: 'UP', database: 'UP' });
    mongoose.connection.readyState = original;
  });

  it('validates registration fields using the shared error response shape', async () => {
    const response = await request(app).post('/api/v1/auth/register').send({ name: '', email: 'bad', password: 'short' }).expect(400);
    expect(response.body).toMatchObject({ message: expect.any(String), fields: { name: expect.any(String), email: expect.any(String), password: expect.any(String) } });
    expect(authService.register).not.toHaveBeenCalled();
  });

  it('routes valid registration and login through their controllers', async () => {
    authService.register.mockResolvedValue({ token: 'token', user: employee });
    authService.login.mockResolvedValue({ token: 'token', user: employee });
    await request(app).post('/api/v1/auth/register').send({ name: 'Alex Smith', email: 'alex@example.test', password: 'Pass123!' }).expect(201, { token: 'token', user: employee });
    await request(app).post('/api/v1/auth/login').send({ email: 'alex@example.test', password: 'Pass123!' }).expect(200, { token: 'token', user: employee });
  });

  it('validates and checks public email availability', async () => {
    await request(app).get('/api/v1/auth/email-availability?email=bad').expect(400);
    expect(authService.checkEmail).not.toHaveBeenCalled();
    authService.checkEmail.mockResolvedValue({ available: true });
    await request(app).get('/api/v1/auth/email-availability?email=alex%40example.test').expect(200, { available: true });
    expect(authService.checkEmail).toHaveBeenCalledWith('alex@example.test');
  });

  it('protects the current-user and logout endpoints and returns 401 without a token', async () => {
    await request(app).get('/api/v1/auth/me').expect(401, { message: 'Sign in to continue.' });
    await request(app).post('/api/v1/auth/logout').expect(401, { message: 'Sign in to continue.' });
    User.findById = jest.fn().mockReturnValue({ populate: () => Promise.resolve(employee) });
    authService.mapUser.mockReturnValue(employee);
    await request(app).get('/api/v1/auth/me').set('authorization', `Bearer ${tokenFor(employee.id)}`).expect(200, employee);
    await request(app).post('/api/v1/auth/logout').set('authorization', `Bearer ${tokenFor(employee.id)}`).expect(204);
  });

  it('rejects malformed tokens and users who are missing or inactive', async () => {
    await request(app).get('/api/v1/auth/me').set('authorization', 'Bearer not-a-jwt').expect(401, { message: 'Your session has expired. Sign in again.' });
    User.findById = jest.fn().mockReturnValue({ populate: () => Promise.resolve(null) });
    await request(app).get('/api/v1/auth/me').set('authorization', `Bearer ${tokenFor(employee.id)}`).expect(401, { message: 'Your account is unavailable. Sign in again.' });
    User.findById = jest.fn().mockReturnValue({ populate: () => Promise.resolve({ ...employee, active: false }) });
    await request(app).get('/api/v1/auth/me').set('authorization', `Bearer ${tokenFor(employee.id)}`).expect(401, { message: 'Your account is unavailable. Sign in again.' });
  });

  it('blocks employee access to admin APIs and allows an authenticated admin', async () => {
    User.findById = jest.fn().mockImplementation((id) => ({ populate: () => Promise.resolve(id === admin.id ? admin : employee) }));
    await request(app).get('/api/v1/admin/health').set('authorization', `Bearer ${tokenFor(employee.id)}`).expect(403, { message: 'You do not have access to this page.' });
    await request(app).get('/api/v1/admin/health').set('authorization', `Bearer ${tokenFor(admin.id)}`).expect(200, { message: 'Admin access granted.' });
  });

  it('keeps new workflow APIs behind authentication and Admin role checks', async () => {
    await request(app).get('/api/v1/workflows').expect(401);
    User.findById = jest.fn().mockReturnValue({ populate: () => Promise.resolve(employee) });
    await request(app).get('/api/v1/workflows').set('authorization', `Bearer ${tokenFor(employee.id)}`).expect(403);
  });

  it('validates new request forms before entering the request service', async () => {
    User.findById = jest.fn().mockReturnValue({ populate: () => Promise.resolve(employee) });
    const response = await request(app).post('/api/v1/requests').set('authorization', `Bearer ${tokenFor(employee.id)}`).send({ type: 'LEAVE', reason: '' }).expect(400);
    expect(response.body).toMatchObject({ message: expect.any(String), fields: { reason: expect.any(String) } });
  });

  it('returns the consistent 404 error shape for unknown routes', async () => {
    await request(app).get('/api/v1/not-here').expect(404, { message: 'This endpoint was not found.' });
  });

  it('normalizes duplicate key, model validation and unexpected server errors', async () => {
    authService.register.mockRejectedValueOnce({ code: 11000, message: 'duplicate key' });
    await request(app).post('/api/v1/auth/register').send({ name: 'Alex Smith', email: 'alex@example.test', password: 'Pass123!' }).expect(409, { message: 'An account with this email already exists.', fields: { email: 'This email is already registered.' } });

    const modelError = new mongoose.Error.ValidationError();
    authService.login.mockRejectedValueOnce(modelError);
    await request(app).post('/api/v1/auth/login').send({ email: 'alex@example.test', password: 'Pass123!' }).expect(400, { message: 'Please correct the highlighted fields.' });

    const logError = jest.spyOn(console, 'error').mockImplementation(() => {});
    authService.login.mockRejectedValueOnce(new Error('private server details'));
    await request(app).post('/api/v1/auth/login').send({ email: 'alex@example.test', password: 'Pass123!' }).expect(500, { message: 'Something went wrong. Please try again.' });
    expect(logError).toHaveBeenCalled();
  });
});
