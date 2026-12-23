# ApproveIt

ApproveIt is a leave and approval workflow app. This delivery includes **Milestones 1–4**: authentication, request management, approvals, organisation oversight, role-aware dashboards and notifications.

## Milestone 1 status

The Milestone 1 foundation is implemented:

- A React 19, TypeScript and SCSS client. Custom components follow Atomic Design; there is no UI design library.
- A Node.js, Express and MongoDB API, with separate routes, controllers, services, middleware and models.
- A responsive app shell with role-specific navigation and placeholder pages for later milestones.
- A health endpoint that reports whether the API and MongoDB connection are up.
- Employee registration, login, logout and session restoration after a page refresh.
- JWT authentication, role checks, request validation and one shared API error/toast handler.
- Jest, React Testing Library and Supertest tests. Run the coverage command to see the current measured result.

Milestone 1 setup and authentication remain available. The following Milestone 2 features are implemented:

- Admin workflow builder for Leave, Work From Home and Expense Claim. Steps, conditions, timeout units and workflow versions are stored in MongoDB. A submitted request keeps a snapshot of the workflow version it used.
- Employee request forms, paginated request lists, request details and withdrawal of pending requests. The API rejects requests without a manager, Leave beyond the assigned balance, invalid dates and overlapping pending Leave/WFH dates.
- Managers and HR can submit and track their own requests too; the workflow resolves their Manager step to their own reporting manager.
- Admin user management for role, reporting manager and leave balance. The API rejects self-reporting, non-Manager reporting targets and reporting loops.
- Employee manager-change requests and Admin approve/reject decisions. A rejection needs a comment; decisions are saved to the audit collection and notify the employee and requested Manager.
- RTK Query data endpoints with cache invalidation, a shared `useDebounce` hook for user search, and server-backed sort controls for list screens.

Milestone 3 adds sequential approval decisions, send back and resubmit, request timelines, Manager delegation, notifications, role scoped approval inboxes and deadline processing. Timed-out approval steps are automatically approved and the next step's timer begins. Workflow edits affect new submissions; existing requests keep their saved workflow snapshot and deadlines.

Milestone 4 adds database-backed dashboards for Employees, Managers, HR and Admin; HR/Admin request oversight with filters; a cross-system audit explorer; central RTK Query state and typed toast methods. HR and Admin can open any organisation request and its complete history. Other request visibility remains owner/approver/delegate scoped.

## Requirements

- Node.js 24 or later
- npm
- MongoDB 8 running locally on port `27017`

## Start the app on Windows

Open PowerShell in this project folder.

1. Install the packages:

   ```powershell
   npm install
   npm --prefix client install
   npm --prefix server install
   ```

2. Make the server environment file:

   ```powershell
   Copy-Item server/.env.example server/.env
   ```

   Open `server/.env` and set `JWT_SECRET` to a private random value. Keep `server/.env` on your computer; it is ignored by Git.

3. Make sure MongoDB is running locally. The default connection is:

   ```text
   mongodb://127.0.0.1:27017/approveit
   ```

   The database name is `approveit`. MongoDB creates it when the first account is saved.

4. Start the API and client together:

   ```powershell
   npm run dev
   ```

5. Open the app:

   - Client: <http://localhost:5173>
   - API health: <http://localhost:4000/health>
   - API documentation: <http://localhost:4000/api-docs>

The health response should be:

```json
{ "server": "UP", "database": "UP" }
```

## Register, sign in and sign out

### Register

1. Open <http://localhost:5173/register>.
2. Enter your full name, email and password, then confirm the password.
3. The password must have at least 8 characters, one number and one symbol.
4. Submit the form. The app creates an **Employee** account with no manager assigned.

Registration accepts only `name`, `email` and `password`. The server ignores any `role`, `managerId` or leave balance fields sent by a client, including a direct API or Postman request. Passwords are stored as bcrypt hashes, never as plain text.

### Sign in

1. Open <http://localhost:5173/login>.
2. Enter the email and password used during registration.
3. After a successful sign-in, the app opens the dashboard.

The signed-in token is saved in browser `sessionStorage` through one token helper. On refresh, the client checks the token with the API and restores the current user. A missing or expired token clears the session.

### Sign out

1. Select your initials at the top-right of the app.
2. Select **Sign out**.

The client calls the logout endpoint, clears the local token and returns to the login page. It also clears the local session if the API is unavailable.

## Role access

The app filters navigation links by the signed-in user’s role. The client also redirects users away from restricted pages. The API enforces role checks independently: `GET /api/v1/admin/health` returns `403` for an authenticated non-Admin, and protected endpoints return `401` without a valid token.

Public registration cannot create a Manager, HR or Admin account. For local guard testing only, an account can be changed directly in the `approveit` database using MongoDB Compass or mongosh. Sign in again after changing a role so the API issues a token with the updated role.

## Tests and coverage

Run all tests:

```powershell
npm test
```

Run tests and print the Jest coverage report:

```powershell
npm run test:coverage
```

The current suite has **75 passing tests**. The generated coverage summary is **89.48% statements, 80.75% branches, 81.88% functions and 96.21% lines**, above the 75% requirement. Jest also writes the detailed HTML report to `coverage/lcov-report/index.html` after you run the command.

## Manual Milestone 1 acceptance checks

Use a new email address for the registration checks. Keep the API and client running with `npm run dev`.

### 1.1 Project setup and app shell

1. Open <http://localhost:4000/health>. Expect HTTP `200` and `{"server":"UP","database":"UP"}`.
2. Open <http://localhost:5173/login>, sign in, and confirm the app shell shows the links for that account’s role.
3. Confirm the top navigation shows the links allowed for the signed-in role. Milestone 2 links now open request, workflow and user screens backed by the API.

### 1.2 API layer, authentication and errors

In Postman, send `GET http://localhost:4000/api/v1/auth/me` with **No Auth**. Expect HTTP `401` with a JSON body containing `message`.

Sign in at `/login`, copy the returned `token`, and repeat the request with:

```text
Authorization: Bearer <token>
```

Expect HTTP `200` and the signed-in user. Change one character in the token and retry; expect HTTP `401` with the same error response shape. The client API layer attaches tokens centrally and routes API errors to the shared toast handler; automated tests cover the 401 toast and token clearing.

### 1.3 Registration, login and logout

1. Register from `/register` with valid details. Expect the new account to be an Employee with no manager, then expect the app to open the dashboard.
2. In MongoDB Compass, open the `approveit` database and `users` collection. Find the new email. Expect `role: "EMPLOYEE"`, `managerId: null`, `leaveBalance: 0`, and a `passwordHash` beginning with a bcrypt prefix. There should be no plain `password` field.
3. Sign out, then sign in with the same email and password. Expect the dashboard.
4. Refresh the dashboard. Expect the session to restore and the user to remain signed in.
5. Select the profile initials and **Sign out**. Expect the login page. Opening `/dashboard` afterward should redirect to login.
6. Try an invalid email or a password that misses the documented requirements. Expect inline validation and no account submission.

To verify that Postman cannot choose a role, send a valid `POST http://localhost:4000/api/v1/auth/register` body that includes extra fields:

```json
{
  "name": "Postman Employee",
  "email": "postman-employee@example.test",
  "password": "StrongPassword123!",
  "role": "ADMIN",
  "managerId": "507f1f77bcf86cd799439011",
  "leaveBalance": 99
}
```

Expect HTTP `201`. In MongoDB, verify the resulting account is still an Employee with no manager and a zero leave balance.

### 1.4 Protected pages and role access

1. Sign in as an Employee and open `http://localhost:5173/users` directly. Expect the **Access restricted** page.
2. In Postman, call `GET http://localhost:4000/api/v1/admin/health` with no token. Expect `401`.
3. Call the same Admin endpoint with an Employee token. Expect `403`.
4. For an Admin-path positive check, change a local test account’s role in MongoDB Compass, then refresh or sign in again. The user should now see Admin navigation. `GET /api/v1/admin/health` with that token should return `200`.

Mongo shell example (replace the email with your test account):

```javascript
use approveit
db.users.updateOne(
  { email: "postman-employee@example.test" },
  { $set: { role: "ADMIN" } }
)
```

Changing the role in MongoDB is only a local test setup step. Public registration still cannot assign an Admin role. Milestone 1 uses the Admin health endpoint as its protected API example; request and workflow features come later.

## Milestone 2 API and manual checks

All endpoints below use the `/api/v1` base path. Protected calls take the bearer token returned by `/auth/login`. Paginated lists return `{ "items": [], "page": 1, "size": 10, "total": 0, "pages": 0 }`. Errors return `{ "message": "...", "fields": {} }` when field errors apply.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /workflows`, `GET /workflows/:id` | Admin | Read workflow definitions |
| `POST /workflows`, `PUT /workflows/:id` | Admin | Create or version a workflow |
| `GET /users?page=1&size=10&search=alex&role=MANAGER&sort=name` | Signed in | Search, sort and paginate users and Manager options |
| `PUT /users/:id` | Admin | Update role, manager and leave balance |
| `GET /leave-balance` | Signed in | Read own leave balance |
| `POST /requests`, `GET /requests?page=1&size=10&sort=-createdAt`, `GET /requests/:id` | Employee, Manager or HR (own requests) | Raise and track requests |
| `POST /requests/:id/withdraw` | Employee, Manager or HR (owner) | Withdraw a pending request |
| `POST /manager-change-requests`, `GET /manager-change-requests` | Employee (own) / Admin (all) | Request or list manager changes |
| `POST /manager-change-requests/:id/decision` | Admin | Approve or reject with a required rejection comment |
| `GET /notifications`, `POST /notifications/:id/read` | Signed in (own notifications) | View notification inbox/unread count and mark an item read |

Example workflow body:

```json
{
  "type": "LEAVE",
  "steps": [
    { "approver": "MANAGER", "timeout": 7, "timeoutUnit": "HOURS", "condition": { "field": "ALWAYS", "operator": "GT", "value": 0 } },
    { "approver": "HR", "timeout": 10, "timeoutUnit": "DAYS", "condition": { "field": "DAYS", "operator": "GTE", "value": 3 } },
    { "approver": "ADMIN", "timeout": 15, "timeoutUnit": "DAYS", "condition": { "field": "DAYS", "operator": "GTE", "value": 10 } }
  ]
}
```

Example Leave request body (dates are inclusive; Saturday and Sunday are not counted as leave days):

```json
{ "type": "LEAVE", "title": "Family event", "reason": "Travel to attend a family event.", "startDate": "2026-12-28", "endDate": "2026-12-29" }
```

### Milestone 2 acceptance checks

1. Sign in as Admin and open **Workflows**. Save one workflow for each request type with at least one step. Change an HR condition or timeout, save again, and confirm the version number increases. An Employee calling `GET /api/v1/workflows` should get `403`; no token should get `401`.
2. In **Users**, make one test account a Manager and assign it as another user's manager. Set the Employee leave balance to 20. Try assigning the user to themselves, a non-Manager, or a circular reporting line; expect a validation error.
3. Sign in as the Employee and open **New Request**. Submit Leave, Work From Home and Expense requests. Open **My Requests** and confirm list, status and details. Withdraw a Pending request and confirm the row updates without a page reload.
4. Try a Leave longer than the account balance, a date range overlapping another pending Leave/WFH request, reversed dates, and a request while no reporting manager is assigned. Each should be rejected with a readable message.
5. In **My Manager**, request one of the configured Managers. Try a second request before the first is decided; expect a conflict. As Admin, approve one request and reject another with a comment. Confirm the Employee's manager changes on approval and that the Employee and chosen Manager see notification items in the top bar bell. They can open the item and mark it read.
6. Search users quickly by name or email and move between pages. Results should refresh after Admin edits. Only the Admin can save workflows or user role changes.

## Milestone 3: Approvals and delegation

The default Leave workflow routes 1–2 working days to the Manager, 3–9 to the Manager and HR, and 10 or more to the Manager, HR and Admin. Defaults are stored as editable workflow conditions. Timeout defaults are 7 days for Manager, 10 for HR and 15 for Admin. Timeouts use elapsed timestamps; when one expires, that step is automatically approved and recorded as a System event. Admin alone can edit workflows. A Manager or HR who submits a request must have their own reporting Manager, who becomes the first approver.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /approvals/inbox?page=1&size=10` | Manager, HR, Admin | List pending requests assigned to the current approver, including active Manager delegates |
| `POST /approvals/:id/decision` | Current assigned approver or active delegate | Approve, reject or send back the current step |
| `POST /approvals/:id/resubmit` | Request owner, after Send back | Update title/reason and restart the saved approval chain |
| `GET /delegations` | Manager | List delegations involving the current Manager |
| `POST /delegations` | Manager | Delegate coverage to another active Manager for a start/end period |
| `POST /delegations/:id/revoke` | Delegating Manager | Revoke a delegation |

Decision body:

```json
{ "action": "APPROVE", "comment": "Reviewed" }
```

`action` can be `APPROVE`, `REJECT` or `SEND_BACK`. Reject and Send back require a comment. After final Leave approval, the balance is debited once. Request detail shows step statuses, due timestamps and event history. Owners, named approvers and active delegates can read a request; unrelated users receive `403`.

### Milestone 3 acceptance checks

1. As Admin, configure Leave with Manager (always, 7 days), HR (days at least 3, 10 days), Admin (days at least 10, 15 days). Save and confirm the workflow version increases. Submit a 2-day, 5-day and 10-day Leave as an Employee. Their step lists should be Manager; Manager + HR; Manager + HR + Admin.
2. Sign in as the Employee's Manager. Approve the 2-day request from Approval inbox. Confirm the owner sees the Manager event, the request is Approved and Leave balance falls once. Try deciding again; expect `409`.
3. On a 5-day request, Send back with a comment. Confirm the owner sees it and can update title/reason then resubmit. The Manager step restarts with a new due timestamp, and history retains both events. Send back or Reject without a comment should return `400`.
4. As Manager, create a future delegation to another active Manager. Confirm the delegate is notified, sees the pending approval during the active interval and can act. Audit history should show the actual actor and that they acted for the delegating Manager. Revoke and confirm the delegate no longer gets active approval access.
5. Verify deadline handling with a short timeout such as one minute. Leave the step untouched past its due timestamp. Within the scheduler interval, expect a System auto-approval event. If another step exists, it becomes Pending with a fresh due timestamp and its approver is notified. When all steps auto-approve, expect Approved and one Leave debit.
6. Edit a workflow after creating a pending request. Confirm that request keeps its old workflow version, steps and due timestamps. New requests use the new version.
7. Confirm the owner, a named step approver and an active delegate can open request details. An unrelated user should get `403`; a non-approver should get `403` from the decision route. Protected routes without a token return `401`, and non-Admins cannot edit workflows (`403`).
8. Sign in as a Manager or HR with a reporting Manager and submit a request. Its first approver should be their own reporting Manager. A request without an assigned reporting Manager should be blocked with a readable message.

## Milestone 4: Dashboard and organisation oversight

The role-aware dashboard is loaded from `GET /api/v1/oversight/dashboard`. Employee totals are personal; Manager totals cover direct reports and the Manager's own requests; HR/Admin totals cover the organisation. Manager and Admin dashboards also show approvals assigned to them. HR/Admin use All Requests and Audit Explorer for organisation-wide oversight.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /oversight/dashboard` | Signed in | Live role-specific totals, recent requests and current approval tasks |
| `GET /oversight/requests?page=1&size=12&type=LEAVE&status=PENDING&employeeId=...&from=2026-12-01&to=2026-12-31` | HR, Admin | Filter and paginate organisation requests by type, status, employee and submitted date |
| `GET /oversight/audit?page=1&size=15&entityType=REQUEST&employeeId=...&event=REQUEST_STEP_APPROVED&from=...&to=...` | HR, Admin | Filter and paginate request, delegation and manager-change audit events |

### Milestone 4 acceptance checks

1. Sign in as Employee, Manager, HR and Admin. Confirm dashboard numbers come from the database and differ by role: Employee personal request status/balance; Manager direct team and assigned approvals; HR/Admin organisation request totals. Confirm recent request and inbox links open the right screens.
2. As HR or Admin, open All Requests. Filter by Leave/WFH/Expense, each status, employee and submitted date range. Check multiple filters combine, Clear filters resets them, pagination stays within result pages, and an empty result has a clear state. Try an invalid employee ID and reversed dates via Postman; expect `400`.
3. Open a request from All Requests and verify full workflow steps, actor names, comments, system auto-approval and timestamp history. An Employee or Manager outside that request should get `403`; HR and Admin can open it as oversight roles.
4. As HR/Admin, open Audit Explorer. Filter request, delegation and manager-change events by employee, category, event name and date range. Open request history from a request event. Confirm system events say System and display their comment and timestamp. Empty results should remain readable.
5. As Employee or Manager, call `GET /api/v1/oversight/requests` and `/oversight/audit`; expect `403`. Without a token, both return `401`. Dashboard endpoint requires authentication and returns only the current role's defined scope.
6. Trigger an API validation error. Confirm the global error toast appears. Dispatch several success/error/warning/info toasts; confirm they stack, can be dismissed, and each disappears five seconds after it was added.
7. Make an approval decision in one browser and verify the notification bell refreshes its unread count and latest items; open a notification and check it becomes read. Refresh any signed-in page and confirm auth profile restoration.

## Environment settings

Server variables are documented in `server/.env.example`:

- `PORT`: API port, default `4000`.
- `CLIENT_ORIGIN`: allowed browser origin, default `http://localhost:5173`.
- `MONGODB_URI`: MongoDB connection string, default `mongodb://127.0.0.1:27017/approveit`.
- `JWT_SECRET`: private signing secret. Set this in the ignored `server/.env` file.
- `JWT_EXPIRES_IN`: token lifetime, default `8h`.

The client API base defaults to `http://localhost:4000/api/v1`. Set `VITE_API_URL` in `client/.env` to use another API base.

## Project structure

```text
client/src/
  app/                 App routes, Redux store, RTK Query API and token helper
  components/atoms/    Button, Field and Brand
  components/molecules/ToastViewport
  components/organisms/AppShell and LoadingPage
  features/auth/       Login, registration and session state
  features/dashboard/  Signed-in Employee dashboard
  features/shell/      Later-milestone placeholders
  features/approvalWorkspace/ Workflow, request and people screens
  styles/              SCSS tokens and global styles
server/src/
  config/              Environment and API documentation
  controllers/         HTTP request handlers
  middleware/          Authentication, validation and async errors
  models/              Mongoose user, request, workflow and manager request models
  routes/              Authentication and Admin access routes
  services/            Authentication, user, request and workflow rules
test/                  Jest, Babel and shared test setup
```

The user-provided screenshots show the supplied brand and background asset names but do not include the original SVG asset pack. Current SVGs in `client/src/assets` are project-local stand-ins.

## Later workflow design

`WORKFLOW-ARCHITECTURE.md` records the proposed approval, delegation, timeout and visibility rules for later milestones. It is a design note, not a claim that those features are part of Milestone 1.
