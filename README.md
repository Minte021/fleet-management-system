# Public Transport Fleet Maintenance & Scheduling Management System

Group 07 · Fundamentals of Software Engineering (SEng 2206) · Adama Science and Technology University

A web application for one bus-and-taxi operator: vehicle scheduling, driver shifts, maintenance
records and fuel expenses in one place, with automatic conflict checks. Built to the requirements in
Deliverable 1 and the architecture in Deliverable 2. See [PLAN.md](PLAN.md) for the build plan.

## Stack
- **Frontend:** HTML, CSS, vanilla JavaScript, built with **Vite** (`client/`)
- **Backend:** **Node.js + Express.js** REST API (`server/`)
- **Database:** **PostgreSQL** through **node-postgres (`pg`)**

## Run it

You need Node.js 20+. PostgreSQL does **not** need to be installed: `npm run db` starts an embedded
PostgreSQL server (port 5433, data in `server/.pgdata`). To use your own server instead, set
`DATABASE_URL` (e.g. `postgres://user:pass@localhost:5432/fleet_db`) and skip `npm run db`.

```powershell
npm run install:all      # once
npm run db               # terminal 1 — leave running
npm run seed             # once: creates tables + demo data (npm run seed:reset to start over)
npm start                # terminal 2 — builds the frontend and serves everything on http://localhost:3000
```

For development with hot reload, run `npm run api` (port 3000) and `npm run web` (Vite on port 5173,
proxies `/api` to the API) in two terminals and open http://localhost:5173.

### Demo accounts — password `Password123!`
| Username | Role |
|---|---|
| admin | Administrator |
| manager | Transport Manager |
| dispatcher | Dispatcher |
| mechanic | Maintenance Staff |
| driver1, driver2 | Driver |
| driver3 | Driver — licence **expired** (shows FR-16) |
| driver4 | Driver account not yet registered as a driver (use Drivers → Register) |

Seed data is generated relative to today: schedules for yesterday through +3 days, one bus Under
Maintenance, two overdue routine services and 30 days of fuel purchases.

## Tests
```powershell
npm test
```
16 API tests against the running database cover login, password hashing, role restrictions,
input validation, vehicle overlap (FR-09), maintenance block (FR-10), driver overlap (FR-14),
expired licence (FR-16), availability (FR-11), a driver's own shifts (FR-15), fuel entry (FR-21),
overdue services (FR-20), the dashboard and CSV/PDF export (FR-24, FR-26).

## Structure (Deliverable 2 §1.3 layered architecture)
```
client/src/        presentation layer — main.js (router + role menu), api.js, ui.js, pages/ (15 screens)
server/src/
  routes/          REST endpoints, one router per module
  middleware/      auth.js (JWT + RBAC), validate.js, errors.js
  services/        business logic; conflictChecker.js implements UC-17 and UC-18
  repositories/    the only place SQL is written
  db/              pool.js (connection pool + transactions), schema.sql, seed.js, embedded.js
server/test/       API tests
```
Design rules followed: each layer calls only the one below; conflict and licence rules live only in
the service layer and run inside the same transaction that saves the assignment (with row locks, so
two dispatchers cannot double-book at the same moment); roles are checked on the server for every
request; users and vehicles are deactivated rather than deleted; overdue status and all report
figures are calculated by queries, not stored.

## Requirement coverage
| Area | Requirements | Where |
|---|---|---|
| Login, logout, change password | FR-01, FR-03, NFR-01, NFR-03 | `authRoutes`, `authService`, pages `login`, `password` |
| User accounts and roles | FR-02, NFR-02 | `userRoutes`, page `users` |
| Vehicles, status, routes | FR-04 – FR-06 | `vehicleRoutes`, `routeRoutes`, pages `vehicles`, `routes`, `maintenance` |
| Schedules and vehicle assignment | FR-07 – FR-11 | `scheduleService`, `conflictChecker`, pages `schedules`, `availability` |
| Drivers and shifts | FR-12 – FR-16 | `driverService`, `conflictChecker`, pages `drivers`, `shifts`, `myShifts` |
| Maintenance and routine services | FR-17 – FR-20 | `maintenanceService`, pages `maintenance`, `services` |
| Fuel | FR-21 – FR-23 | `fuelService`, `reportService`, pages `fuel`, `reports` |
| Dashboard, reports, export | FR-24 – FR-26 | `reportService`, pages `dashboard`, `reports` |
| Validation and integrity | NFR-06, NFR-07, NFR-13, NFR-14 | `validate.js`, `errors.js`, `withTransaction`, `schema.sql` |
| Role-based interface, tablet layout | NFR-10, NFR-15 | `main.js` page table, `style.css` breakpoints |

Not covered by the code itself: NFR-08 (daily backups — use `pg_dump` on a schedule), NFR-09
(availability — a deployment concern) and NFR-04/05 (performance targets — measure with a load test).
