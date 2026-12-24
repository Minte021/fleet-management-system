# Build Plan — Public Transport Fleet Maintenance & Scheduling Management System (Group 07)

Source documents: Deliverable 1 (requirements: FR-01..FR-26, NFR-01..NFR-15, UC-01..UC-18)
and Deliverable 2 (layered architecture, component diagram, `fleet_db` schema, 15 wireframes).

## Stack (as chosen in Deliverable 1 §3.1)
| Layer | Technology |
|---|---|
| Presentation | HTML, CSS, vanilla JavaScript, built with **Vite** |
| Business logic | **Node.js + Express.js** REST API (JSON) |
| Data | **PostgreSQL** via **node-postgres (`pg`)** |

No PostgreSQL install on the dev machine, so `npm run db` starts an embedded PostgreSQL
(`embedded-postgres` package) on port 5433. Set `DATABASE_URL` to use any other server.

## Folder layout (Deliverable 2 §1.3 / §3)
```
server/
  src/
    app.js, server.js
    config.js
    db/          pool.js (connection pool + transaction helper), schema.sql, seed.js, embedded.js
    middleware/  auth.js (JWT authentication + RBAC), validate.js, errors.js
    repositories/ user, vehicle, route, schedule, driver, maintenance, fuel   ← only place with SQL
    services/    auth, user, vehicle, route, schedule, driver, conflictChecker, maintenance, fuel, report
    routes/      one Express router per module
client/
  index.html, vite.config.js
  src/ main.js, api.js, router.js, layout.js, style.css, pages/*.js (15 screens)
```
Rules enforced: each layer calls only the one below; business rules (FR-09/10/14/16) live only
in services; RBAC checked on the server for every request; multi-table writes in one transaction.

## Milestones
1. **Scaffold** — folders, package.json files, embedded Postgres running, schema + seed loaded.
2. **Auth & users** — login/logout, change password, bcrypt hashing, JWT, admin user CRUD (FR-01..03).
3. **Vehicles & routes** — CRUD, status, deactivate (FR-04..06).
4. **Schedules & vehicle assignment** — conflict checker for overlap + status (FR-07..11, UC-17).
5. **Drivers & shifts** — licence + overlap checks, My Shifts (FR-12..16, UC-18).
6. **Maintenance** — records, history, routine services, upcoming/overdue (FR-17..20).
7. **Fuel** — driver entry, per-vehicle records (FR-21, FR-22).
8. **Dashboard & reports** — status counts, today's schedules, upcoming services, fuel spend;
   fuel/maintenance/schedule reports with CSV + PDF export (FR-23..26).
9. **Frontend** — the 15 wireframe screens, role-filtered menu (NFR-10).
10. **Verify** — API smoke tests for every conflict rule + click through each role in the browser.

## Role → screens
| Role | Screens |
|---|---|
| Administrator | User Management, Vehicle Management |
| Transport Manager | Dashboard, Schedules & Availability, Maintenance Records (view), Reports |
| Dispatcher | Routes, Schedules & Vehicle Assignment, Drivers, Driver Shift Assignment |
| Maintenance Staff | Maintenance Records, Routine Services (+ vehicle status update) |
| Driver | My Shifts, Record Fuel Expense |
| All | Login, Change Password, Logout |

## Demo accounts (seed data, password `Password123!` for all)
admin, manager, dispatcher, mechanic, driver1, driver2, driver3
