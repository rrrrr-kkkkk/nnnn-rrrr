# ApproveIt: workflow and data design

This document records the supplied workflow requirements and the latest agreed rules for later implementation. Duration bands and timeout lengths will live in database workflow configuration, rather than constants buried in code.

> **Current delivery scope: Milestones 1–4.** Authentication, Admin workflow configuration, reporting-line and leave balance management, request submission/tracking, approval decisions, delegation, timeout execution, approval inboxes, request timeline, role-specific dashboards, HR/Admin request oversight and audit explorer are implemented. Requests snapshot the workflow version at submission, so later edits apply to new requests only.

## Stack and UI structure

- React 19, TypeScript, React Router and Redux Toolkit with RTK Query.
- SCSS modules and CSS custom properties for the design tokens and dark theme.
- No component or styling library. Buttons, fields, dialogs, tables, status badges, steppers and icons are built in the project.
- Atomic Design: `atoms` (Button, Input, Badge), `molecules` (RequestCard, FilterBar, TimelineEvent), `organisms` (AppHeader, RequestForm, WorkflowBuilder, ApprovalStepper), and role-aware `pages`.
- Node.js 24+, Express, MongoDB 8 and Mongoose. Routes call controllers; controllers call services; services own workflow rules.
- Workflow creation and editing are restricted to Admin in both the interface and the API. HR can review requests and history but cannot change routing rules.
- Approval progress shows named approvers, decisions and timestamps to the request owner and people involved in its approval chain. Other employees cannot browse it. HR and Admin retain organisation-wide oversight access.

## Implemented approval flow

Request duration selects the required steps. The requester's reporting manager is the first approver, including when the requester is a Manager or HR. This means a manager's leave goes to their own manager. HR and Admin steps are appended when the configured condition matches. The requester is never their own approver; an invalid or missing route blocks submission with a clear next step.

```mermaid
flowchart TD
  A[Employee, Manager or HR submits request] --> B{Reporting manager assigned?}
  B -- No --> C[Block request; offer manager-change request]
  B -- Yes --> D[Snapshot matching workflow version]
  D --> E[Resolve requester's manager as step 1]
  E --> F{Duration/amount condition adds HR?}
  F -- Yes --> G[Append HR step]
  F -- No --> H{Condition adds Admin?}
  G --> H
  H -- Yes --> I[Append Admin step]
  H -- No --> J[Notify current approver]
  I --> J
  J --> K{Approver responds before deadline?}
  K -- Approve --> L{More steps?}
  L -- Yes --> M[Advance and notify next approver]
  L -- No --> N[Approved; deduct leave balance once]
  K -- Reject with comment --> O[Rejected; notify requester]
  K -- Send back with comment --> P[Sent Back to requester]
  P --> Q[Edit and resubmit]
  Q --> D
  K -- Deadline expires --> R[Auto-approve this step at its deadline]
  R --> L
  R --> S[Record automatic approval; notify affected users]
```

## Delegation, timers and workflow edits

```mermaid
sequenceDiagram
  participant M as Current manager
  participant S as ApproveIt service
  participant D as Delegate manager
  participant N as Notification inbox
  M->>S: Create delegation (delegate + start/end)
  S->>S: Validate role, dates, self-delegation and cycles
  S->>N: Notify delegate and delegator
  S->>D: Show delegated pending approvals during active window
  D->>S: Approve, reject or send back
  S->>S: Enforce current-step and status checks
  S->>S: Audit actor and “on behalf of” manager
  S->>N: Notify requester, delegate and delegator
```

Each approval step stores its own timeout and start timestamp. If it expires without a human decision, that step is automatically approved, recorded as a system action, and the next step starts with a fresh timeout. A background scheduler processes overdue steps once. A user changing a workflow creates a new version. New requests snapshot the new version; already submitted requests retain their saved steps and timers. This prevents edits from silently changing work already in progress.

## Data model

```mermaid
erDiagram
  USER ||--o{ REQUEST : submits
  USER ||--o{ USER : manages
  USER ||--o{ DELEGATION : delegates
  USER ||--o{ DELEGATION : receives
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ MANAGER_CHANGE_REQUEST : requests
  WORKFLOW ||--o{ WORKFLOW_VERSION : versions
  WORKFLOW_VERSION ||--o{ WORKFLOW_STEP : defines
  REQUEST }o--|| WORKFLOW_VERSION : snapshots
  REQUEST ||--|{ REQUEST_STEP : follows
  REQUEST ||--o{ AUDIT_EVENT : records
  REQUEST }o--|| USER : owned_by
```

### Collections and important fields

| Collection | Fields and purpose |
| --- | --- |
| `users` | Name, normalized email, password hash, role, `managerId`, leave balance, active flag. Registration always creates an Employee with no manager. |
| `workflows` | Request type, active version ID, Admin editor metadata. One active workflow per request type. Only Admin may edit. |
| `workflowVersions` | Workflow ID, monotonically increasing version, activation time, immutable ordered step definitions, duration/amount conditions and timeout policy. |
| `requests` | Owner, type, status, submitted form data, workflow-version snapshot, current-step index, created/updated timestamps, optimistic `revision`. |
| `requestSteps` | Request ID, step index, resolved approver, role/manager source, timeout duration, `startedAt`, one-time escalation marker and decision fields. |
| `delegations` | Delegator, delegate, date range, active/revoked state. Validate no self or circular delegation. |
| `auditEvents` | Append-only request ID, actor, on-behalf-of user, event, timestamp, comment and step transition. Visible to the owner, involved approvers, HR and Admin. |
| `notifications` | Recipient, request link, type, message, created/read timestamps. |
| `managerChangeRequests` | Employee, requested manager, reason, pending/approved/rejected state, decision comment and decider. |

### Atomic actions and consistency

Approval actions use a conditional update on request ID, expected status, expected current step and `revision`. Exactly one concurrent action can match; a losing action receives HTTP 409 and the client refreshes the detail. On final leave approval/cancellation, use a MongoDB transaction when the deployment supports a replica set. Otherwise use an idempotent balance-ledger entry and conditional request update so retries cannot deduct or restore twice. The audit trail is append-only from the application service.

## Implemented decisions

1. **Timeout action:** automatically approve the current step at its deadline, record it as a system action, then start the next step's timer. Defaults: Manager 7 days, HR 10 days, Admin 15 days. Admin-edited timeout values support minutes, hours or days.
2. **Duration bands (confirmed):** 1–2 days = manager, 3–9 = manager + HR, 10+ = manager + HR + Admin. Admin alone can edit workflow versions.
3. **HR/Admin requester routing:** manager and HR requests go first to their reporting manager. For an Admin requester, the organisation needs a configured alternate approver; otherwise their request should be rejected as unroutable rather than routed to themselves.
4. **Leave duration counting:** elapsed approval timeouts use timestamps. Leave duration counts weekdays; a company holiday calendar is not included yet.

5. **Request visibility:** request owners, approvers named in the request's workflow and active delegates can view the request and timeline. Users outside that group are denied.

6. **Deadline execution:** the server scheduler checks every five seconds. It processes only still-pending current steps and advances through the saved request snapshot; a conditional database update prevents a simultaneous manual action from being applied twice.

## Milestone 4 dashboard and oversight

The dashboard API returns a scope derived from the authenticated role. Employee data contains own request counts and recent requests plus leave balance. Manager data covers the Manager and direct active reports, and includes approvals currently assigned to the Manager or active delegate. HR/Admin see organisation-wide request counts; Admin additionally sees their own pending approval inbox. All aggregates are computed from MongoDB.

The oversight API is HR/Admin-only. Request filters combine type, status, owner and submitted timestamp bounds. Audit Explorer covers request, delegation and manager-change records; it filters by category, event, employee and timestamp. Employee filtering maps to request owners, manager-change employees and either side of a delegation. Invalid dates, reversed ranges, IDs and enum values return `400`. Requests and audit records use server pagination. HR/Admin detail access remains available so they can inspect any request's complete timeline; other roles retain owner/involved access.

Redux Toolkit holds the session, toasts and RTK Query cache for server-backed features. The shared typed toast service has success, error, warning and info methods. Error API responses dispatch a toast centrally. Toast items queue, can be dismissed and expire five seconds after each item is added. The notification bell uses RTK Query invalidation on approval decisions and polls as a fallback.

## Screens implemented

Login/register; role-aware dashboard; My Requests and dynamic request form; request detail with stepper and audit history; approval inbox; Manager delegation; Admin Workflow Builder, Users and Manager Requests; HR/Admin All Requests and Audit Explorer; notifications and reusable loading/empty/error states. Tables adapt for mobile. Dark mode uses the same semantic SCSS tokens.
