export const swaggerDocument = {
  openapi: '3.0.3',
  info: { title: 'ApproveIt API', version: '1.0.0', description: 'Milestone 1: health, authentication and role protected foundation.' },
  servers: [{ url: '/api/v1' }],
  paths: {
    '/health': { get: { summary: 'API health', responses: { 200: { description: 'Server and database state' } } } },
    '/auth/register': { post: { summary: 'Create an Employee account', responses: { 201: { description: 'Created' }, 400: { description: 'Validation error' }, 409: { description: 'Email already registered' } } } },
    '/auth/login': { post: { summary: 'Sign in', responses: { 200: { description: 'JWT and profile' }, 401: { description: 'Invalid credentials' } } } },
    '/auth/me': { get: { summary: 'Get the current profile', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Current profile' }, 401: { description: 'Not authenticated' } } } },
    '/auth/logout': { post: { summary: 'End the client session', security: [{ bearerAuth: [] }], responses: { 204: { description: 'Signed out' } } } },
    '/admin/health': { get: { summary: 'Example Admin protected route', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Admin access granted' }, 403: { description: 'Wrong role' } } } },
  },
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
};
