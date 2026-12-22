export const swaggerDocument = {
  openapi: '3.0.3',
  info: { title: 'ApproveIt API', version: '2.0.0', description: 'Milestones 1 and 2: authentication, Admin workflow configuration, user management, requests and manager changes.' },
  servers: [{ url: '/api/v1' }],
  paths: {
    '/health': { get: { summary: 'API health', responses: { 200: { description: 'Server and database state' } } } },
    '/auth/register': { post: { summary: 'Create an Employee account', responses: { 201: { description: 'Created' }, 400: { description: 'Validation error' }, 409: { description: 'Email already registered' } } } },
    '/auth/login': { post: { summary: 'Sign in', responses: { 200: { description: 'JWT and profile' }, 401: { description: 'Invalid credentials' } } } },
    '/auth/me': { get: { summary: 'Get the current profile', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Current profile' }, 401: { description: 'Not authenticated' } } } },
    '/auth/logout': { post: { summary: 'End the client session', security: [{ bearerAuth: [] }], responses: { 204: { description: 'Signed out' } } } },
    '/workflows': {
      get: { summary: 'List approval workflows (Admin)', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Configured workflow definitions' }, 403: { description: 'Admin role required' } } },
      post: { summary: 'Create or replace a request-type workflow (Admin)', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Workflow saved' }, 400: { description: 'Invalid workflow steps' } } },
    },
    '/workflows/{id}': {
      get: { summary: 'Read a workflow (Admin)', security: [{ bearerAuth: [] }], parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Workflow details' }, 404: { description: 'Workflow not found' } } },
      put: { summary: 'Create a new workflow version (Admin)', security: [{ bearerAuth: [] }], parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'New workflow version saved' } } },
    },
    '/users': { get: { summary: 'Search and paginate users', security: [{ bearerAuth: [] }], parameters: [{ in: 'query', name: 'page', schema: { type: 'integer' } }, { in: 'query', name: 'size', schema: { type: 'integer' } }, { in: 'query', name: 'search', schema: { type: 'string' } }, { in: 'query', name: 'role', schema: { type: 'string' } }], responses: { 200: { description: 'Paginated public user profiles' } } } },
    '/users/{id}': { put: { summary: 'Change a user role, manager and leave balance (Admin)', security: [{ bearerAuth: [] }], parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated public profile' }, 400: { description: 'Invalid reporting line or balance' }, 403: { description: 'Admin role required' } } } },
    '/leave-balance': { get: { summary: 'Read own leave balance', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Available leave balance' } } } },
    '/requests': {
      get: { summary: 'List own requests', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Paginated request list' } } },
      post: { summary: 'Raise a Leave, Work From Home or Expense request (Employee)', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Request submitted with workflow snapshot' }, 400: { description: 'Invalid request fields' }, 409: { description: 'No manager, no workflow, overlapping dates or insufficient balance' } } },
    },
    '/requests/{id}': { get: { summary: 'Read an owned or involved request', security: [{ bearerAuth: [] }], parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Request detail' }, 403: { description: 'Not involved in the request' } } } },
    '/requests/{id}/withdraw': { post: { summary: 'Withdraw own pending request', security: [{ bearerAuth: [] }], parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Withdrawn request' }, 409: { description: 'Request is not pending or not owned by caller' } } } },
    '/manager-change-requests': {
      get: { summary: 'List own manager requests or all requests as Admin', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Manager-change requests' } } },
      post: { summary: 'Ask Admin to change reporting manager (Employee)', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Manager-change request created' }, 409: { description: 'One pending request already exists' } } },
    },
    '/manager-change-requests/{id}/decision': { post: { summary: 'Approve or reject a manager-change request (Admin)', security: [{ bearerAuth: [] }], parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Decision recorded' }, 400: { description: 'Reject requires a comment' }, 403: { description: 'Admin role required' } } } },
    '/notifications': { get: { summary: 'List own notifications and unread count', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Paginated notifications for the current user' } } } },
    '/notifications/{id}/read': { post: { summary: 'Mark own notification as read', security: [{ bearerAuth: [] }], parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Notification read timestamp saved' }, 404: { description: 'Notification not found for the current user' } } } },
    '/admin/health': { get: { summary: 'Example Admin protected route', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Admin access granted' }, 403: { description: 'Wrong role' } } } },
  },
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
};
