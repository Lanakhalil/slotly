# Slotly

Slotly is a resource booking and scheduling application for shared workspaces. It provides a calendar, room management, booking validation, role-based access, and workspace reporting.

## Features

- Daily, weekly, and monthly calendar views with space filtering and date navigation.
- Create, edit, cancel, and drag bookings to a different time or space in Day view.
- Validate opening hours, 30-minute intervals, space capacity, and overlapping reservations on the server. Adjacent bookings are allowed.
- Manage spaces and team accounts as an administrator. Members can manage their own bookings.
- Same-origin API with cookie-based sessions, password hashing, server-side authorization, and a real-time change stream.
- Booking activity, statuses, reserved hours, and space utilization reports.
- SQLite persistence, lazy-loaded Angular routes, typed reactive forms, signals, and automated tests.

## Getting started

Node.js 24.15+ (24.x) or Node.js 26.x and npm are recommended.

```sh
npm ci
npm start
```

Open **http://localhost:4200**. This starts the Angular development server and API together. The local development proxy forwards API requests to port 3000. In development, the sign-in screen provides two demo accounts.

| Role          | Email              | Demo access                       |
| ------------- | ------------------ | --------------------------------- |
| Administrator | admin@slotly.test  | Use the Administrator demo button |
| Member        | member@slotly.test | Use the Member demo button        |

The demo database is created in `data/slotly-demo.sqlite` on first start. It contains fictional data based on the workspace's current date. Changes persist across restarts. These credentials are intentionally public demo credentials; do not expose a demo instance to the internet or use the demo database in production.

## Access rules

| Action                                | Administrator | Member |
| ------------------------------------- | ------------- | ------ |
| View schedule, spaces, and insights   | Yes           | Yes    |
| Create a personal booking             | Yes           | Yes    |
| Edit or cancel own booking            | Yes           | Yes    |
| Edit or cancel another user's booking | Yes           | No     |
| Create and update spaces              | Yes           | No     |
| Create workspace accounts             | Yes           | No     |

The server enforces permissions independently of the Angular navigation and controls.

## Architecture

```text
src/app/
  core/                 API client, authentication, and workspace state
  features/
    auth/               Sign-in
    schedule/           Calendar, booking editor, and date utilities
    resources/          Space management
    analytics/          Workspace reports
    team/               Administrator account management
server/
  app.mjs               API routes, sessions, and authorization
  db.mjs                SQLite schema and initialization
  validation.mjs        Request validation and API errors
  index.mjs             Server entry point
```

The Angular application uses standalone feature components and route-level lazy loading. Workspace state is scoped to the consuming page; RxJS `switchMap` replaces stale calendar requests and signals derive visible bookings. The API is built using Express and Node's SQLite API.

Dates represent calendar days in the fictional workspace's `Europe/London` time zone. Booking times are integer minutes from midnight and remain local wall-clock times. Reservations run from 09:00–17:00, seven days a week. The server uses a transaction with an overlap check before inserting or updating a booking. The overlap rule is `existing.start < requested.end && existing.end > requested.start`.

## Checks

```sh
npm run build
npm test -- --watch=false
npm run test:api
npx playwright install chromium
npm run test:e2e
```

CI runs these checks on pushes to main and pull requests. Browser tests launch an isolated demo database and do not change your local workspace data.

## Running a built application

Build the frontend, then start the API, which also serves the built Angular application.

```sh
npm ci
npm run build
npm run serve
```

Before running a new non-demo database, provide `SLOTLY_ADMIN_EMAIL` and `SLOTLY_ADMIN_PASSWORD` (at least 12 characters) as environment variables. Use a strong, unique password supplied by a secret manager or local environment. Do not commit credentials.

Configuration:

| Variable              | Default            | Purpose                                 |
| --------------------- | ------------------ | --------------------------------------- |
| SLOTLY_DB_PATH        | data/slotly.sqlite | Persistent SQLite file                  |
| SLOTLY_ADMIN_EMAIL    | None               | Initial administrator on a new database |
| SLOTLY_ADMIN_PASSWORD | None               | Initial administrator password          |
| SLOTLY_SECURE_COOKIES | false              | Set to true behind HTTPS                |
| HOST                  | 127.0.0.1          | Bind address                            |
| PORT                  | 3000               | HTTP port                               |

For container deployment, build the included Dockerfile and mount a persistent volume at `/app/data`. Supply the initial admin credentials through your deployment environment. Put the service behind an HTTPS reverse proxy, enable secure cookies, restrict network access, and configure regular database backups. Keep the demo database separate. The Dockerfile is provided for a single-instance deployment; a hosted environment has not been configured.

## Scope and limitations

This is a portfolio application for one workspace. It does not implement recurring bookings, external calendar integrations, password recovery, account deactivation, multi-tenant isolation, or distributed deployment. The workspace time zone is fixed; cross-workspace time-zone conversion is not included. Utilization uses a nominal eight-hour day including weekends, not a historical availability log. The application is intended as a reviewed demo and requires operational security and deployment review before handling real organizational data.
