# ApproveIt

ApproveIt is a role-based approval application for leave, work-from-home, and expense requests. It includes employee self-service, sequential approvals, manager delegation, notifications, audit history, dashboards, and administration.

## Technology

- **Frontend:** React 19, TypeScript, React Router, Redux Toolkit / RTK Query, and SCSS.
- **UI structure:** Atomic Design (atoms, molecules, organisms, and feature pages). No component or visual design library is used.
- **Backend:** Node.js, Express, Mongoose, and MongoDB.
- **Security:** bcrypt password hashing, JWT authentication, server-side role checks, request validation, Helmet, CORS, and rate limiting.
- **Verification:** Jest, React Testing Library, and Supertest.

## Requirements

- Node.js 24 or later and npm.
- MongoDB 8 or a compatible local MongoDB server.
- PowerShell on Windows for the commands below. The npm commands also work in other shells with equivalent path syntax.

## Quick start (Windows)

Run these commands from the project root:

```powershell
npm install
npm --prefix client install
npm --prefix server install
Copy-Item server/.env.example server/.env
```

Edit `server/.env`. Set `JWT_SECRET` to a long random value. The default database URL is:

```text
mongodb://127.0.0.1:27017/approveit
```

The final URL segment is the MongoDB database name (`approveit`). Start MongoDB, then start both application processes:

```powershell
npm run dev
```

Open the client at <http://localhost:5173>. The API is at <http://localhost:4000>; API documentation is at <http://localhost:4000/api-docs>. The health endpoint is <http://localhost:4000/health> and reports `database: "UP"` when MongoDB is connected.

To run each process separately, use `npm run dev:server` and `npm run dev:client` in separate terminals. To create a production client build, run `npm run build`. `npm start` starts the API server.

## Environment variables

The template is [server/.env.example](server/.env.example). Copy it to `server/.env` (ignored by Git).

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed browser origin for CORS |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/approveit` | MongoDB URL, including database name |
| `JWT_SECRET` | Development fallback only | Secret used to sign access tokens; set a private value locally |
| `JWT_EXPIRES_IN` | `8h` | Token lifetime |

## Register, sign in, and sign out

### Register an employee

Open <http://localhost:5173/register> and provide a name, email, and password. Registration creates an **Employee** with no reporting manager and a zero-day leave balance. The API accepts no role, manager, or balance from the registration request, so adding those fields through Postman cannot grant privileges. An Admin assigns the role and reporting manager later.

Passwords must contain at least eight characters, one number, and one symbol. The server stores a bcrypt hash, not the original password.

### Sign in and restore the session

Open <http://localhost:5173/login> and use the registered email and password. The token is stored in browser `sessionStorage`. On refresh, the client calls `/api/v1/auth/me` and restores the user. An invalid or expired token clears the session and returns the user to login.

### Sign out

Open the profile menu in the top-right corner and select **Sign out**. The client calls the logout endpoint, clears its local token, and returns to login. The local session is also cleared if the API cannot be reached.

## Demo accounts and sample records

Create repeatable local examples with:

```powershell
npm run seed:demo
```

This command upserts only the named demo accounts and sample records; it does not drop or clear collections. It creates the example workflows only when a workflow is missing, so it does not overwrite an Admin's existing workflow settings. All six accounts use the password `ApproveItDemo123!`:

| Role | Email | Notes |
| --- | --- | --- |
| Admin | `admin@approveit.demo` | Can edit workflow configuration and manage users |
| Manager | `senior.manager@approveit.demo` | Top-level Manager; active delegate target |
| Manager | `manager@approveit.demo` | Reports to the senior Manager; has a current delegation |
| HR | `hr@approveit.demo` | HR approval example |
| Employee | `employee@approveit.demo` | Reports to `manager@approveit.demo`; has 12 leave days |
| Employee | `unassigned@approveit.demo` | No Manager; useful for manager-required validation |

The seed script includes 2-, 5-, and 10-day Leave examples (Manager, Manager + HR, and Manager + HR + Admin); approved, rejected, sent-back, and withdrawn requests; a live Manager delegation; a pending manager-change request; and an already-overdue Manager step. The running server scheduler will process the overdue step and automatically approve it. Requests show their saved workflow snapshot and timestamps.

Seeded requests are visible only to their owner and involved approvers/delegates, except that HR and Admin have organization oversight access. The seeded data is for local development and is not intended for production.

## Approval rules

Only Admin can create or edit workflows. Other roles can read the approval progress for requests they own or are involved in. Each submitted request stores the workflow version and step snapshot that applied when it was created; later workflow edits affect new submissions, not requests already in progress.

The demo Leave workflow is:

| Leave duration | Sequential approval steps | Step deadline |
| --- | --- | --- |
| 1–2 weekdays | Requester’s Manager | Manager: 7 days |
| 3–9 weekdays | Requester’s Manager, then HR | Manager: 7 days; HR: 10 days after the HR step starts |
| 10 or more weekdays | Requester’s Manager, HR, then Admin | Manager: 7 days; HR: 10 days; Admin: 15 days, each measured from that step’s start timestamp |

If a pending approver does not act before their step deadline, the system automatically approves that step and moves the request to the next applicable step. If no step remains, the request is approved. A timed step records a system actor and timestamp. Leave duration counts weekdays inclusively; weekends are not counted.

Managers can submit their own requests. Their Manager step is routed to their own reporting Manager, so a Manager cannot approve their own request. A Manager can delegate approval to another Manager for a date range; the delegate receives a notification and can act on the delegated approval. HR can also submit requests and follows the configured workflow.

## Milestones delivered

1. **Application foundation and authentication:** responsive shell, role-aware navigation, employee-only registration, login/logout, session restoration, protected APIs, validation, and shared error handling.
2. **Requests and workflow administration:** Admin workflow editor, user and reporting-line management, employee requests, manager-change requests, balances, validation, and paginated data.
3. **Approvals and collaboration:** sequential approve/reject/send-back/resubmit, audit history, delegation, notifications, and deadline-based automatic approval.
4. **Dashboards and oversight:** role-based dashboards, HR/Admin organization request views, filters, audit explorer, and shared client data state.
5. **Quality and responsive behavior:** reusable search/filter/pagination behavior, loading/empty/error states, responsive list layouts, and improved authentication validation.

## API quick reference

All application endpoints use `/api/v1`. Except for registration, login, email availability, and health, send a JWT as `Authorization: Bearer <token>`. The API returns JSON errors in the form `{ "message": "...", "fields": {} }` when field-level details apply. Paginated lists return `items`, `page`, `size`, `total`, and `pages`.

| Method and path | Access | Description |
| --- | --- | --- |
| `GET /health` | Public | Server and MongoDB connection status |
| `POST /auth/register`, `POST /auth/login` | Public | Register an Employee or sign in |
| `GET /auth/email-availability?email=...` | Public | Check whether an email can be registered |
| `GET /auth/me`, `POST /auth/logout` | Signed in | Read the session user or sign out |
| `GET /workflows`, `POST /workflows`, `PUT /workflows/:id` | Admin | Read or version workflow rules |
| `GET /users`, `PUT /users/:id` | Signed in / Admin for updates | Search users; Admin updates roles, managers, and balances |
| `GET /leave-balance` | Signed in | Read own balance |
| `POST /requests`, `GET /requests`, `GET /requests/:id` | Employee, Manager, HR | Submit and view own requests or involved requests allowed by access checks |
| `POST /requests/:id/withdraw`, `POST /requests/:id/resubmit` | Request owner | Withdraw a pending request or resubmit a returned request |
| `GET /approvals/inbox`, `POST /approvals/:id/decision` | Manager, HR, Admin as assigned | Review and decide approval steps |
| `GET /delegations`, `POST /delegations`, `POST /delegations/:id/revoke` | Manager | Delegate or revoke approval coverage |
| `POST /manager-change-requests`, `GET /manager-change-requests` | Employee / Admin | Request a Manager or review requests |
| `POST /manager-change-requests/:id/decision` | Admin | Approve or reject a Manager change |
| `GET /notifications`, `POST /notifications/:id/read` | Signed in | Read own notifications |
| `GET /oversight/dashboard`, `GET /oversight/requests`, `GET /oversight/audit` | HR, Admin as protected by route | Organization-level oversight and audit search |

Example login request:

```http
POST http://localhost:4000/api/v1/auth/login
Content-Type: application/json

{"email":"employee@approveit.demo","password":"ApproveItDemo123!"}
```

Example request creation (dates are inclusive; only weekdays count):

```http
POST http://localhost:4000/api/v1/requests
Authorization: Bearer <token>
Content-Type: application/json

{"type":"LEAVE","title":"Family event","reason":"Travel for a family event.","startDate":"2026-12-28","endDate":"2026-12-29"}
```

API route schemas and interactive requests are available at <http://localhost:4000/api-docs> while the server is running.

## Architecture and data

The client is organized into `components/atoms`, `components/molecules`, `components/organisms`, and `features`. Feature pages use RTK Query for server data and cache invalidation. SCSS tokens and shared styles live under `client/src/styles`.

The server separates Express routes, controllers, services, middleware, configuration, and Mongoose models under `server/src`. Routes validate and authorize requests; controllers translate HTTP input/output; services apply workflow rules; models define persisted records. Main collections include `users`, `workflows`, `requests`, `auditevents`, `delegations`, `notifications`, and `managerchangerequests`.

For a non-developer, file-by-file explanation in Hinglish, see [CODE-MAP-HINGLISH.md](CODE-MAP-HINGLISH.md). For the approval lifecycle and database diagrams, see [WORKFLOW-ARCHITECTURE.md](WORKFLOW-ARCHITECTURE.md).

## Tests and production build

```powershell
npm test
npm run test:coverage
npm run build
```

The latest recorded test run completed **108 tests across 22 suites**. Coverage was **84.18% statements, 75.78% branches, 77.37% functions, and 91.46% lines**. Re-run coverage to generate current results; the HTML report is written to `coverage/lcov-report/index.html`.

## Troubleshooting

- **MongoDB connection failed:** verify the MongoDB service is running and that `MONGODB_URI` includes the correct host, port, and database name. The default port is `27017`.
- **Port already in use:** change `PORT` in `server/.env` or stop the process using port `4000`; change Vite’s port if `5173` is occupied.
- **Client cannot reach the API:** check that `CLIENT_ORIGIN` is `http://localhost:5173`, then restart the API after changing `.env`.
- **Login returns 401:** verify the email/password and make sure the account is active. Demo credentials work only after running `npm run seed:demo`.
- **Employee cannot submit a request:** Admin must assign a valid Manager, configure the relevant workflow, and set an adequate Leave balance.
- **Admin screen is forbidden:** sign in again after changing a local account’s role; JWTs keep the role claims issued at login.
- **Seed data appears stale:** rerun `npm run seed:demo`. It updates the known demo records and never clears the database.

