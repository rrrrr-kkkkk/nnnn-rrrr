import * as authService from '../services/authService.js';

export const register = async (req, res) => res.status(201).json(await authService.register(req.body));
export const checkEmail = async (req, res) => res.status(200).json(await authService.checkEmail(req.query.email));
export const login = async (req, res) => res.status(200).json(await authService.login(req.body));
export const me = async (req, res) => res.status(200).json(authService.mapUser(req.user));
export const logout = async (_req, res) => res.status(204).end();
