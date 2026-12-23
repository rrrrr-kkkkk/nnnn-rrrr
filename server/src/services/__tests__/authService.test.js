import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { User } from '../../models/User.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { checkEmail, login, mapUser, register } from '../authService.js';

jest.mock('../../models/User.js', () => ({ User: { exists: jest.fn(), create: jest.fn(), findOne: jest.fn() } }));
jest.mock('bcryptjs', () => ({ hash: jest.fn(), compare: jest.fn() }));
jest.mock('jsonwebtoken', () => ({ sign: jest.fn() }));

const savedEmployee = { _id: 'u-1', name: 'Alex Smith', email: 'alex@example.test', role: 'EMPLOYEE', managerId: null, leaveBalance: 0, active: true };

beforeEach(() => {
  jest.clearAllMocks();
  User.exists.mockResolvedValue(false);
  User.create.mockResolvedValue(savedEmployee);
  bcrypt.hash.mockResolvedValue('bcrypt-hash');
  jwt.sign.mockReturnValue('signed-jwt');
});

describe('registration service', () => {
  it('checks email availability with normalized case and whitespace', async () => {
    User.exists.mockResolvedValue(false);
    await expect(checkEmail('  ALEX@Example.Test ')).resolves.toEqual({ available: true });
    expect(User.exists).toHaveBeenCalledWith({ email: 'alex@example.test' });
    User.exists.mockResolvedValue(true);
    await expect(checkEmail('alex@example.test')).resolves.toEqual({ available: false });
  });

  it('returns a readable invalid email availability result without querying users', async () => {
    await expect(checkEmail('bad-email')).resolves.toMatchObject({ available: false, message: expect.any(String) });
    expect(User.exists).not.toHaveBeenCalled();
  });

  it('normalizes identity, hashes the password and always creates an unassigned Employee', async () => {
    const result = await register({ name: ' Alex Smith ', email: ' ALEX@Example.Test ', password: 'Pass123!' , role: 'ADMIN', managerId: 'manager-1' });
    expect(bcrypt.hash).toHaveBeenCalledWith('Pass123!', 12);
    expect(User.create).toHaveBeenCalledWith({ name: 'Alex Smith', email: 'alex@example.test', passwordHash: 'bcrypt-hash', role: 'EMPLOYEE', managerId: null, leaveBalance: 0 });
    expect(result).toMatchObject({ token: 'signed-jwt', user: { id: 'u-1', role: 'EMPLOYEE', managerId: undefined } });
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('returns a field-level conflict when an email is already registered', async () => {
    User.exists.mockResolvedValue(true);
    await expect(register({ name: 'Alex', email: 'alex@example.test', password: 'Pass123!' })).rejects.toMatchObject({ status: 409, fields: { email: expect.any(String) } });
    expect(User.create).not.toHaveBeenCalled();
  });
});

describe('login and user mapping', () => {
  it('verifies a hash and returns the populated manager name without exposing the hash', async () => {
    const user = { ...savedEmployee, managerId: { _id: 'm-1', name: 'Priya Nair' }, passwordHash: 'hash' };
    const query = { select: jest.fn().mockReturnThis(), populate: jest.fn().mockResolvedValue(user) };
    User.findOne.mockReturnValue(query);
    bcrypt.compare.mockResolvedValue(true);

    const result = await login({ email: 'ALEX@Example.Test', password: 'Pass123!' });
    expect(User.findOne).toHaveBeenCalledWith({ email: 'alex@example.test' });
    expect(query.select).toHaveBeenCalledWith('+passwordHash');
    expect(query.populate).toHaveBeenCalledWith('managerId', 'name');
    expect(bcrypt.compare).toHaveBeenCalledWith('Pass123!', 'hash');
    expect(result.user).toMatchObject({ managerId: 'm-1', managerName: 'Priya Nair' });
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('rejects missing users and bad passwords with the same unauthorized error', async () => {
    User.findOne.mockReturnValue({ select: () => ({ populate: async () => null }) });
    await expect(login({ email: 'missing@example.test', password: 'Pass123!' })).rejects.toMatchObject({ status: 401 });

    User.findOne.mockReturnValue({ select: () => ({ populate: async () => ({ ...savedEmployee, passwordHash: 'hash' }) }) });
    bcrypt.compare.mockResolvedValue(false);
    await expect(login({ email: 'alex@example.test', password: 'wrong' })).rejects.toMatchObject({ status: 401 });
  });

  it('maps a populated manager reference or leaves it absent when not populated', () => {
    expect(mapUser(savedEmployee)).toMatchObject({ id: 'u-1', name: 'Alex Smith', role: 'EMPLOYEE', leaveBalance: 0 });
    expect(mapUser({ ...savedEmployee, managerId: 'manager-id' })).toMatchObject({ managerId: 'manager-id' });
    expect(mapUser({ ...savedEmployee, managerId: { _id: 'm-1', name: 'Priya Nair' } })).toMatchObject({ managerId: 'm-1', managerName: 'Priya Nair' });
  });
});
