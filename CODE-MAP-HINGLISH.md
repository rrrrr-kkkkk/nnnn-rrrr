# ApproveIt Code Guide (Hinglish)

Yeh guide aapke liye hai: har important folder aur file ka kaam simple Hinglish mein batata hai. Isse padhne ke liye coding expert hona zaroori nahi. README mein setup aur commands English mein hain; yahan project ke andar kya rakha hai aur feature kaise chalta hai, woh samjhaya hai.

## Pehle project ko ek nazar mein samjhein

ApproveIt mein employee request bhejta hai. Server us request ke liye sahi approval steps nikalta hai aur MongoDB mein save karta hai. Manager, HR ya Admin apne assigned step par action lete hain. Har action ka time aur actor record hota hai. Browser mein React screen dikhata hai; Express API rules check karke database ka kaam karti hai.

```text
User ka click
    ↓
React page → RTK Query API call → Express route
                              ↓
                     Controller → Service
                                   ↓
                              Mongoose model
                                   ↓
                               MongoDB
```

## Main folders

| Folder/file | Iska kaam |
| --- | --- |
| `client/` | Browser mein chalne wala React app. |
| `client/src/app/` | App start, routes, Redux store aur server API connection. |
| `client/src/components/` | Baar-baar use hone wale visual parts. Atomic Design ke hisaab se arranged. |
| `client/src/features/` | Login, dashboard, requests, approvals, audit jaise actual screens aur unki logic. |
| `client/src/styles/` | Common colors, spacing aur global SCSS styles. |
| `server/` | Node.js/Express API aur database logic. |
| `server/src/routes/` | URL, HTTP method, validation aur kis role ko access milega. |
| `server/src/controllers/` | Request se data lena aur API response bhejna. |
| `server/src/services/` | Business rules: approval, deadline, delegation, permissions, etc. |
| `server/src/models/` | MongoDB documents ka structure. |
| `server/src/middleware/` | Har request par chalne wali common security/validation checks. |
| `server/src/scripts/seedDemo.js` | Local practice ke liye repeatable demo accounts aur example requests banata hai. |
| `test/`, `client/src/**/__tests__/`, `server/src/**/__tests__/` | Automated checks; feature ke hisaab se tests rakhe gaye hain. |

## Browser app: kaun si file kya karti hai?

### App start aur navigation

- `client/src/main.tsx` browser page par React app ko start karta hai aur Redux store provide karta hai.
- `client/src/app/App.tsx` URL routes banata hai. Login ke bina private page kholne par login dikhata hai; galat role par Access restricted page dikhata hai.
- `client/src/app/store.ts` Redux ka central store banata hai. Session, toasts aur API cache yahan register hote hain.
- `client/src/app/services/api.ts` server se baat karne wale RTK Query endpoints rakhta hai. Token attach karna aur data update hone par cache refresh karna isi layer ka kaam hai.
- `client/src/app/services/token.ts` browser session mein login token rakhne, padhne aur mitane ke helper deta hai.

### Atomic Design ko simple tarike se

Atomic Design ka matlab chhote UI parts ko jodkar bade parts aur phir page banana hai. Is project mein koi ready-made component/design library nahi hai; UI React aur SCSS se khud banaya gaya hai.

- `components/atoms/` — chhote basic parts, jaise `Button`, `Field`, `Brand`.
- `components/molecules/` — kuch atoms milkar ek chhota kaam karte hain, jaise `FilterBar`, `NotificationBell`, `ToastViewport`.
- `components/organisms/` — bade reusable blocks, jaise `AppShell` (top navigation aur page frame) aur `LoadingPage`.
- `features/` — user ke kaam wali complete screen. Jaise login, dashboard, approvals aur audit.

Example: `Field` ek atom hai; label, input aur error text ko form mein jodna molecule jaisa kaam hai; poora login layout `LoginPage` feature hai.

### Feature screens

- `features/auth/LoginPage.tsx` sign-in form; `RegisterPage.tsx` employee registration form; `AuthLayout.tsx` dono ka shared layout; `sessionSlice.ts` login user ki browser state.
- `features/dashboard/DashboardPage.tsx` signed-in role ka dashboard.
- `features/approvalWorkspace/ApprovalWorkspacePage.tsx` request list/new request, workflow, users aur manager-change admin screens ke workspace ko chalata hai.
- `features/approvals/ApprovalInboxPage.tsx` approver ki assigned queue; `DelegationsPage.tsx` Manager ki delegation screen.
- `features/oversight/AllRequestsPage.tsx` HR/Admin request search; `AuditExplorerPage.tsx` recorded events ka search.
- `features/shared/` chhote shared helpers: error ko readable banana, debounce, toast state aur typed hooks.
- `client/src/assets/` logo, background aur illustration files.
- `client/src/styles/tokens.scss` design ke reusable color/spacing values; component SCSS files screen ya component ka visual style rakhti hain.

## Server: request ka safar

1. Route URL dekhta hai, login/role check lagata hai, aur input validate karta hai.
2. Controller validated input ko service tak pahunchata hai.
3. Service business rule check karke model se MongoDB read/write karwati hai.
4. Controller response bhejta hai. Error aaye to shared error handler safe JSON message deta hai.

Example: `POST /api/v1/requests` route → `requestController` → `approvalService.createRequest()` → `Request`, `Workflow`, `User`, `AuditEvent`, `Notification` models.

### Important server files

- `server/src/index.js` MongoDB connect karta hai, approval engine initialize karta hai, purane pending approval records ko current format mein migrate/reconcile karta hai, deadline scheduler start karta hai, aur API listen karata hai.
- `server/src/app.js` Express app, security middleware, health endpoint, API routes aur common error response jodta hai.
- `server/src/config/env.js` environment variables se port, MongoDB URL aur JWT settings leta hai.
- `server/src/config/swagger.js` API docs ka schema rakhta hai; browser mein `/api-docs` khulta hai.
- `server/src/routes/` mein har feature ke URL aur access rules hain. Jaise `workflowRoutes.js` workflow editing ko Admin role tak simit karta hai.
- `server/src/controllers/` HTTP request/response ko handle karta hai. Yahan business rule ka asli faisla rakhne ke bajay service call ki jati hai.
- `server/src/services/authService.js` registration/login aur user mapping; `approvalService.js` workflow, request, approval, delegation, deadline, notifications aur audit logic.
- `server/src/middleware/auth.js` bearer token check karke user pehchanta hai; role middleware protected routes ko gate karta hai.
- `server/src/middleware/validate.js` invalid input par API ko jaldi rokta hai.
- `server/src/utils/AppError.js` expected API errors ko ek consistent format mein rakhne mein madad karta hai.

## MongoDB mein kya store hota hai?

| Model/collection | Simple matlab |
| --- | --- |
| `User` / `users` | Naam, email, password hash, role, Manager link, leave balance. |
| `Workflow` / `workflows` | Request type ke approval steps, conditions, time limits, version. Workflow edit sirf Admin kar sakta hai. |
| `Request` / `requests` | Request ka owner, type, dates/amount, current status aur workflow snapshot. |
| `AuditEvent` / `auditevents` | Kisne kya action liya, kab liya, aur system ne auto-approval kiya ya nahi. |
| `Delegation` / `delegations` | Kaunsa Manager kis dusre Manager ko kis date range mein approval de sakta hai. |
| `Notification` / `notifications` | Kis user ko kaunsi request/update ki khabar dikhani hai aur woh padhi gayi ya nahi. |
| `ManagerChangeRequest` / `managerchangerequests` | Employee ka naya Manager request aur Admin ka decision. |

MongoDB mein model ek collection ka expected shape batata hai. Mongoose model data save/read karne ka typed-ish interface deta hai; actual data local MongoDB database mein rehta hai.

## Kuch concepts jo project mein use hue hain

- **React component:** UI ka ek hissa. Props se parent component usse data/settings deta hai. State badalne par React screen ko dobara draw karta hai.
- **TypeScript:** JavaScript ke saath data ke type likhne ka tareeka. Galat shape ka data pakadne mein help milti hai.
- **SCSS:** CSS ko organize karne ka format; variables/tokens aur nested styles se styling aasaan hoti hai.
- **Redux Toolkit:** Browser ke shared state ko manage karta hai, jaise login user aur messages.
- **RTK Query:** Server API call, loading/error state aur cached result ko manage karta hai. Isliye har screen ko fetch logic alag se likhna nahi padta.
- **Express middleware:** Route se pehle common gate/check. Is project mein login token, role, request body validation aur security headers ke liye use hota hai.
- **JWT:** Login ke baad milne wala signed token. Client har protected API call ke saath bhejta hai; server usse user identity/role validate karta hai.
- **bcrypt:** Password ko one-way hash karta hai, taaki database mein readable password save na ho.
- **Mongoose schema:** MongoDB document ke fields aur allowed values define karta hai.
- **Atomic update / revision:** Approval action ek hi request par do baar ya purani screen se overwrite na ho, iske liye server current status/revision check karta hai.

## Example: 5-day Leave request kaise aage badhti hai?

1. Employee form fill karke **Submit** karta hai. React, `POST /api/v1/requests` bhejta hai.
2. Route login, role aur body validate karta hai. `approvalService.createRequest()` check karta hai ki Employee ka active Manager, paryapt balance, sahi date range aur configured workflow maujood hai.
3. 5 weekdays hone par Manager aur HR steps select hote hain. Admin step select nahi hota kyunki woh 10 din se shuru hota hai.
4. `Request` document mein dono steps ka snapshot save hota hai: Manager `PENDING`, HR `WAITING`. Manager ka `dueAt` submit timestamp se 7 din baad hota hai.
5. Manager approve kare to pehla step timestamp/actor ke saath complete hota hai, HR `PENDING` hota hai aur HR ka 10 din ka timer us waqt se start hota hai. Notification aur audit record bhi bante hain.
6. Agar deadline tak action na aaye, server scheduler us pending step ko system ke naam se auto-approve karke aage badhata hai. End mein HR approve ya auto-approve kare to request `APPROVED` hoti hai.

```text
Employee submits 5 weekdays
    → Manager (7 days)
    → HR (10 days from HR step start)
    → Approved
```

Workflow badalne par purani request ka snapshot nahi badalta. Nayi request latest workflow version use karti hai. Isse beech mein chal rahi request ka rule chupke se nahi badalta.

## Demo data ko use kaise karein

README mein MongoDB start karne ke baad yeh command chalayein:

```powershell
npm run seed:demo
```

Seed accounts ka shared password `ApproveItDemo123!` hai. Employee, Manager, HR aur Admin emails [README ke Demo accounts section](README.md#demo-accounts-and-sample-records) mein diye gaye hain. `employee@approveit.demo` se request screens dekhein; `manager@approveit.demo` se apne approvals/delegations; `hr@approveit.demo` se HR step; aur `admin@approveit.demo` se workflows/users. `unassigned@approveit.demo` se Manager ke bina request submit karne ki validation dekhein.

Seed script same demo records ko update karta hai; database wipe nahi karta aur pehle se maujood Admin workflow settings ko overwrite nahi karta. Overdue example server chalu hone par scheduler se jaldi auto-approve ho jayega. Seed data sirf local practice ke liye hai.

## Agar code mein kuch badalna ho

- Screen ka text/layout badalna ho: us feature ke `client/src/features/...` page aur uski `.scss` file dekhein.
- Reusable button/field/navigation badalna ho: `client/src/components/` dekhein.
- API URL ya browser data refresh behavior badalna ho: `client/src/app/services/api.ts` dekhein.
- Naya endpoint/access rule badalna ho: us feature ki `server/src/routes/` file dekhein.
- Business rule badalna ho: pehle `server/src/services/approvalService.js` dekhein.
- MongoDB field/collection badalni ho: `server/src/models/` mein sambandhit model dekhein.
- API docs badalni ho: `server/src/config/swagger.js` dekhein.
- Ek small code change ke baad checks chalane ho: `npm test`; browser production build check karne ke liye `npm run build`.

## Shuru karne ka seedha raasta

1. [README setup](README.md#quick-start-windows) follow karke app chalao.
2. `seed:demo` se example users/requests banao.
3. Pehle Employee login se request submit ya list dekho.
4. Phir Manager aur HR login se sequential approval dekho.
5. Aakhir mein Admin login se user/workflow screens dekho.

