# ApproveIt

ApproveIt is a leave and approval workflow app. This delivery is **Milestone 1: Project Foundation and Authentication**.

## Milestone 1 status

The Milestone 1 foundation is implemented:

- A React 19, TypeScript and SCSS client. Custom components follow Atomic Design; there is no UI design library.
- A Node.js, Express and MongoDB API, with separate routes, controllers, services, middleware and models.
- A responsive app shell with role-specific navigation and placeholder pages for later milestones.
- A health endpoint that reports whether the API and MongoDB connection are up.
- Employee registration, login, logout and session restoration after a page refresh.
- JWT authentication, role checks, request validation and one shared API error/toast handler.
- Jest, React Testing Library and Supertest tests. Run the coverage command to see the current measured result.

Milestone 1 does not include request creation, approval, delegation, workflow editing or request statistics. The related navigation items are placeholders for later milestones.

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

The current suite has 46 tests. Its measured coverage is **96.33% statements, 90.10% branches, 95.09% functions and 99.52% lines**, above the 75% threshold. The command prints the exact report.

## Manual Milestone 1 acceptance checks

Use a new email address for the registration checks. Keep the API and client running with `npm run dev`.

### 1.1 Project setup and app shell

1. Open <http://localhost:4000/health>. Expect HTTP `200` and `{"server":"UP","database":"UP"}`.
2. Open <http://localhost:5173/login>, sign in, and confirm the app shell shows the links for that account’s role.
3. Open a later-milestone link such as **My Requests**. It should show a clearly labelled placeholder rather than fabricated request data.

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
  styles/              SCSS tokens and global styles
server/src/
  config/              Environment and API documentation
  controllers/         HTTP request handlers
  middleware/          Authentication, validation and async errors
  models/              Mongoose user model
  routes/              Authentication and Admin access routes
  services/            Registration and login rules
test/                  Jest, Babel and shared test setup
```

The user-provided screenshots show the supplied brand and background asset names but do not include the original SVG asset pack. Current SVGs in `client/src/assets` are project-local stand-ins.

## Later workflow design

`WORKFLOW-ARCHITECTURE.md` records the proposed approval, delegation, timeout and visibility rules for later milestones. It is a design note, not a claim that those features are part of Milestone 1.
