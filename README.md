# Public Transport Fleet Maintenance & Scheduling Management System

**Group 07** · Fundamentals of Software Engineering (SEng 2206) · Adama Science and Technology University

## Project Overview

The Public Transport Fleet Maintenance & Scheduling Management System is a web-based information system for one public transport operator operating buses and taxis from a single depot. It centralizes vehicle records, routes, schedules, vehicle assignments, driver shifts, maintenance, routine services, fuel purchases, and operational reporting.

The system reduces scheduling conflicts and makes it easier for operational staff to identify vehicle availability, track maintenance, record fuel expenditure, and view fleet status. It provides role-specific work areas for administrators, transport managers, dispatchers, maintenance staff, and drivers.

## Project Objectives

- Maintain accurate records for buses and taxis in a single fleet.
- Coordinate routes, schedules, vehicle assignments, and driver shifts.
- Prevent overlapping vehicle assignments and overlapping or invalid driver shifts.
- Support vehicle availability checks and maintenance/service planning.
- Record maintenance costs and fuel purchases.
- Provide operational dashboards and exportable reports.
- Enforce authentication and role-based authorization for fleet operations.

## System Scope

The implemented scope covers:

- Management of **buses and taxis** and their active, available, in-service, maintenance, and retired states.
- Fleet and vehicle information, routes, schedules, and vehicle assignments.
- Vehicle and driver conflict checking.
- Maintenance history and routine service scheduling.
- Fuel purchase recording and reporting.
- Operations for **one public transport operator and one depot**.
- A role-filtered web interface for five application roles.

The following features are outside the implemented scope:

- Passenger ticket booking.
- Real-time GPS or vehicle-location tracking.
- Online payment processing.

## Main Features

### Authentication and Accounts

- Log in and obtain a JSON Web Token.
- Change the current user's password.
- Log out by discarding the browser session token.
- Create, view, and update user accounts.
- Activate or deactivate accounts.
- Assign one of the five application roles.

### Vehicle and Route Management

- Create and update buses or taxis.
- Record plate number, vehicle type, capacity, status, and active state.
- Deactivate rather than delete vehicles that have historical records.
- Create and update routes with a route name, start point, and end point.

### Scheduling and Availability

- Create, update, list, and delete schedules.
- Filter schedules by date range, route, or vehicle.
- Assign or unassign a vehicle to a schedule.
- Check vehicle availability for a date and time window.
- Prevent overlapping vehicle bookings and assignments to vehicles under maintenance.

### Driver and Shift Management

- Register a user account as a driver.
- Record phone number, licence number, and licence expiry date.
- Update driver details.
- Assign or remove driver shifts.
- Prevent overlapping shifts.
- Reject shift assignments for expired licences.
- Allow drivers to view only their own shifts.

### Maintenance and Routine Services

- Record vehicle maintenance type, date, cost, and notes.
- View maintenance history and filter it by vehicle or date.
- Schedule routine services and set due dates.
- Mark routine services as completed.
- Identify overdue pending services.
- Allow maintenance staff to update a vehicle status.

### Fuel and Reporting

- Allow drivers to record fuel purchases for available vehicles.
- Restrict drivers to their own fuel records.
- Let transport managers view all fuel records.
- Show dashboard totals for vehicles, schedules, services, maintenance, and fuel.
- Generate fuel, maintenance, and schedule reports.
- Export reports as CSV or PDF.

## User Roles and Permissions

| Role | Implemented permissions |
|---|---|
| Administrator | Manage user accounts and roles; manage vehicles and vehicle activation; update vehicle status. |
| Transport Manager | View the dashboard, schedules and availability, maintenance records, and reports; view routes and all fuel records. |
| Dispatcher | Manage routes and schedules; assign and unassign vehicles; manage drivers and assign or remove shifts; view schedules and vehicle availability. |
| Maintenance Staff | View and record maintenance; schedule and complete routine services; update vehicle status. |
| Driver | View own shifts and record fuel purchases. |

The frontend hides unauthorized navigation items, and the backend independently enforces the roles with JWT authentication and server-side role middleware.

## Technologies Used

| Area | Technology |
|---|---|
| Frontend | HTML5, CSS3, vanilla JavaScript, Vite |
| Backend | Node.js, Express.js 5 |
| Database | PostgreSQL, `pg` / node-postgres |
| Authentication | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` password hashing |
| Reporting/export | PDFKit, server-generated CSV |
| Testing | Node.js built-in test runner and `node:assert/strict` |
| Local database | `embedded-postgres` package |
| Version control | Git and GitHub |
| Deployment target | Render is the stated intended platform; no Render configuration is present in the repository |

## System Architecture

The project uses a layered architecture:

```mermaid
flowchart LR
    Browser["Browser UI<br/>HTML, CSS, JavaScript"]
    Vite["Vite development server<br/>/api proxy"]
    Routes["Express routes"]
    Middleware["Authentication, validation, RBAC"]
    Services["Business and conflict services"]
    Repositories["Repositories / SQL"]
    PostgreSQL[("PostgreSQL<br/>fleet_db")]

    Browser -->|HTTP / JSON, Bearer JWT| Vite
    Vite -->|Proxy /api| Routes
    Browser -->|Production: same Express origin| Routes
    Routes --> Middleware
    Middleware --> Services
    Services --> Repositories
    Repositories --> PostgreSQL
```

### Presentation layer

The Vite frontend is in `client/`. `client/src/main.js` provides hash-based navigation and role-filtered menus. Page modules under `client/src/pages/` render the screens and call the backend through `client/src/api.js`.

### Application and business logic layer

Express routes in `server/src/routes/` receive HTTP requests. Authentication and role checks are in `server/src/middleware/auth.js`; validation and error handling are in `server/src/middleware/validate.js` and `server/src/middleware/errors.js`. Services in `server/src/services/` implement business rules, including conflict and licence checks.

### Data access and database layer

Repositories in `server/src/repositories/` contain the SQL queries. `server/src/db/pool.js` creates the PostgreSQL connection pool and transaction helper. PostgreSQL is the persistent store.

In development, Vite serves the frontend on port 5173 and proxies `/api` to Express on port 3000. In production, Express serves the built Vite files from `client/dist`.

## Project Structure

```text
fleet-management-system/
├── package.json                 # Root scripts for install, database, run, build, and test
├── PLAN.md                      # Original implementation/build plan
├── README.md                    # Project documentation
├── client/
│   ├── index.html
│   ├── vite.config.js           # Vite server and /api proxy
│   └── src/
│       ├── api.js               # REST client and JWT session storage
│       ├── main.js              # Navigation and role-filtered screens
│       ├── ui.js                # Shared UI helpers
│       ├── style.css
│       └── pages/               # Feature screens
└── server/
    ├── package.json
    ├── test/
    │   └── api.test.js
    └── src/
        ├── app.js               # Express application and route mounting
        ├── server.js            # Database check and server startup
        ├── config.js            # Environment configuration
        ├── routes/              # REST route definitions
        ├── middleware/          # JWT, RBAC, validation, errors
        ├── services/            # Business logic and conflict rules
        ├── repositories/        # PostgreSQL queries
        └── db/
            ├── pool.js
            ├── schema.sql
            ├── seed.js
            └── embedded.js
```

## Database Design

The PostgreSQL schema is in `server/src/db/schema.sql`. It uses serial primary keys and `ON DELETE RESTRICT` foreign keys. Core relationships are:

- `users.role_id` belongs to `roles.role_id`.
- `drivers.user_id` belongs to `users.user_id`; each driver has one user account.
- `vehicle_assignments.schedule_id` belongs to `schedules.schedule_id` and is unique, allowing at most one assigned vehicle per schedule.
- `vehicle_assignments.vehicle_id` belongs to `vehicles.vehicle_id`.
- `driver_shifts.schedule_id` belongs to `schedules.schedule_id`, and `driver_shifts.driver_id` belongs to `drivers.driver_id`.
- `maintenance_records`, `routine_services`, and `fuel_records` reference a vehicle.
- `fuel_records` also references the driver who recorded the purchase.

```mermaid
erDiagram
    ROLES ||--o{ USERS : assigns
    USERS ||--o| DRIVERS : has
    VEHICLES ||--o{ VEHICLE_ASSIGNMENTS : assigned_to
    SCHEDULES ||--o| VEHICLE_ASSIGNMENTS : has
    ROUTES ||--o{ SCHEDULES : defines
    SCHEDULES ||--o{ DRIVER_SHIFTS : includes
    DRIVERS ||--o{ DRIVER_SHIFTS : works
    VEHICLES ||--o{ MAINTENANCE_RECORDS : receives
    VEHICLES ||--o{ ROUTINE_SERVICES : requires
    VEHICLES ||--o{ FUEL_RECORDS : consumes
    DRIVERS ||--o{ FUEL_RECORDS : records

    ROLES {
        serial role_id PK
        varchar role_name
    }
    USERS {
        serial user_id PK
        integer role_id FK
        varchar username
        varchar password_hash
        boolean is_active
    }
    DRIVERS {
        serial driver_id PK
        integer user_id FK
        varchar licence_number
        date licence_expiry_date
    }
    VEHICLES {
        serial vehicle_id PK
        varchar plate_number
        varchar vehicle_type
        integer capacity
        varchar status
        boolean is_active
    }
    ROUTES {
        serial route_id PK
        varchar route_name
    }
    SCHEDULES {
        serial schedule_id PK
        integer route_id FK
        date schedule_date
        time start_time
        time end_time
    }
    VEHICLE_ASSIGNMENTS {
        serial assignment_id PK
        integer schedule_id FK
        integer vehicle_id FK
    }
    DRIVER_SHIFTS {
        serial shift_id PK
        integer schedule_id FK
        integer driver_id FK
    }
    MAINTENANCE_RECORDS {
        serial record_id PK
        integer vehicle_id FK
        date maintenance_date
        numeric cost
    }
    ROUTINE_SERVICES {
        serial service_id PK
        integer vehicle_id FK
        date due_date
        varchar status
    }
    FUEL_RECORDS {
        serial fuel_id PK
        integer vehicle_id FK
        integer driver_id FK
        date fuel_date
        numeric litres
        numeric total_cost
    }
```

## Prerequisites

- Git.
- Node.js 20 or later and npm.
- PostgreSQL, if using an externally managed or local PostgreSQL server.
- Alternatively, use the bundled `embedded-postgres` setup; no separate PostgreSQL installation is required.
- A terminal for running the database and application processes.

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/Minte021/fleet-management-system.git
cd fleet-management-system
```

### 2. Install all dependencies

```bash
npm run install:all
```

This installs the server dependencies in `server/` and the frontend dependencies in `client/`.

### 3. Start the database

#### Option A: Embedded PostgreSQL

```bash
npm run db
```

Leave this terminal running. It creates `server/.pgdata` on first use and listens on port `5433`. It creates the `fleet_db` database if it is missing.

#### Option B: Existing PostgreSQL server

Create a PostgreSQL database, for example named `fleet_db`, and set `DATABASE_URL` to its connection string. Do not run `npm run db` for this option.

### 4. Initialize schema and demo data

In another terminal, from the repository root:

```bash
npm run seed
```

This runs `server/src/db/schema.sql` and adds demo data if the `roles` table is empty.

To drop the application tables and recreate them with fresh demo data:

```bash
npm run seed:reset
```

### 5. Start the application

#### Recommended integrated run

```bash
npm start
```

This builds `client/` and starts Express on `http://localhost:3000`. Express serves the API and the built frontend from the same origin.

#### Development run with separate processes

Terminal 1:

```bash
npm run api
```

Terminal 2:

```bash
npm run web
```

Open `http://localhost:5173`. Vite proxies `/api` to `http://localhost:3000`.

### Demo Accounts

The seed script uses the password `Password123!` for every demo account.

| Username | Role |
|---|---|
| `admin` | Administrator |
| `manager` | Transport Manager |
| `dispatcher` | Dispatcher |
| `mechanic` | Maintenance Staff |
| `driver1` | Driver |
| `driver2` | Driver |
| `driver3` | Driver with an expired licence |
| `driver4` | Driver-role account not yet registered as a driver |

## Environment Variables

There is currently no `.env` file or `.env.example` in the repository, and the application does not include a dotenv loader. Environment variables must therefore be supplied by the shell or hosting platform.

| Variable | Required | Default / example | Purpose |
|---|---|---:|---|
| `DATABASE_URL` | No for embedded PostgreSQL | `postgres://postgres:postgres@localhost:5433/fleet_db` | PostgreSQL connection string used by `pg`. |
| `JWT_SECRET` | Yes for deployed environments | `<long-random-secret>` | Secret used to sign and verify JWTs. The source fallback is development-only. |
| `PORT` | No | `3000` | Express listening port. |
| `PGPORT` | No; embedded database only | `5433` | Port used by `npm run db`. |

Example external database configuration:

```bash
export DATABASE_URL="postgres://<database-user>:<database-password>@<database-host>:5432/fleet_db"
export JWT_SECRET="<long-random-secret>"
export PORT=3000
```

Do not commit real passwords or production JWT secrets.

## API Documentation

The public API base is `/api`. `/api/health` is unauthenticated. All other resource endpoints require a bearer JWT unless otherwise stated below.

### Health and Authentication

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Health check; returns `{ "ok": true }`. |
| `POST` | `/api/auth/login` | Public | Authenticate a username and password; returns a JWT and user. |
| `POST` | `/api/auth/logout` | Authenticated | Explicit logout acknowledgement. The client discards the token. |
| `GET` | `/api/auth/me` | Authenticated | Return the current authenticated user. |
| `PUT` | `/api/auth/password` | Authenticated | Change the current user's password. |

### Users

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/users/roles` | Administrator | List available roles. |
| `GET` | `/api/users` | Administrator | List users. |
| `POST` | `/api/users` | Administrator | Create a user. |
| `PUT` | `/api/users/:id` | Administrator | Update a user. |

### Vehicles

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/vehicles` | Authenticated | List active vehicles; administrators may include inactive vehicles using `?all=1`. |
| `GET` | `/api/vehicles/:id` | Authenticated | Get a vehicle. |
| `POST` | `/api/vehicles` | Administrator | Create a vehicle. |
| `PUT` | `/api/vehicles/:id` | Administrator | Update a vehicle. |
| `PATCH` | `/api/vehicles/:id/status` | Administrator or Maintenance Staff | Change vehicle status. |
| `PATCH` | `/api/vehicles/:id/active` | Administrator | Activate or deactivate a vehicle. |

### Routes

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/routes` | Dispatcher or Transport Manager | List routes. |
| `POST` | `/api/routes` | Dispatcher | Create a route. |
| `PUT` | `/api/routes/:id` | Dispatcher | Update a route. |

### Schedules

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/schedules` | Dispatcher or Transport Manager | List schedules with optional date, route, or vehicle filters. |
| `GET` | `/api/schedules/availability?date=YYYY-MM-DD&start=HH:MM&end=HH:MM` | Dispatcher or Transport Manager | Check vehicle availability. |
| `GET` | `/api/schedules/:id` | Dispatcher or Transport Manager | Get a schedule. |
| `POST` | `/api/schedules` | Dispatcher | Create a schedule. |
| `PUT` | `/api/schedules/:id` | Dispatcher | Update a schedule. |
| `DELETE` | `/api/schedules/:id` | Dispatcher | Delete a schedule. |
| `PUT` | `/api/schedules/:id/vehicle` | Dispatcher | Assign a vehicle. |
| `DELETE` | `/api/schedules/:id/vehicle` | Dispatcher | Unassign a vehicle. |

### Drivers and Shifts

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/drivers` | Dispatcher or Transport Manager | List drivers. |
| `GET` | `/api/drivers/unlinked-users` | Dispatcher | List driver-role users not yet registered as drivers. |
| `POST` | `/api/drivers` | Dispatcher | Register a driver. |
| `PUT` | `/api/drivers/:id` | Dispatcher | Update driver details. |
| `GET` | `/api/shifts/mine` | Driver | List the authenticated driver's shifts. |
| `GET` | `/api/shifts` | Dispatcher or Transport Manager | List shifts, with optional date and driver filters. |
| `POST` | `/api/shifts` | Dispatcher | Assign a driver shift. |
| `DELETE` | `/api/shifts/:id` | Dispatcher | Remove a driver shift. |

### Maintenance and Services

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/maintenance` | Maintenance Staff or Transport Manager | List maintenance records with optional filters. |
| `POST` | `/api/maintenance` | Maintenance Staff | Record maintenance; may update routine-service and vehicle status fields. |
| `GET` | `/api/services` | Maintenance Staff or Transport Manager | List routine services with optional vehicle/status filters. |
| `POST` | `/api/services` | Maintenance Staff | Schedule a routine service. |
| `PATCH` | `/api/services/:id/complete` | Maintenance Staff | Mark a routine service completed. |

### Fuel

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/fuel` | Driver or Transport Manager | List own purchases for drivers or all purchases for managers. |
| `POST` | `/api/fuel` | Driver | Record a fuel purchase. |

### Dashboard and Reports

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/dashboard` | Transport Manager or Administrator | Return dashboard totals and operational summaries. |
| `GET` | `/api/reports/:type` | Transport Manager | Get report JSON. |
| `GET` | `/api/reports/:type?format=csv` | Transport Manager | Download report CSV. |
| `GET` | `/api/reports/:type?format=pdf` | Transport Manager | Download report PDF. |

Implemented report types are defined by `server/src/services/reportService.js`; use the report UI or inspect that service before constructing report requests.

## Deployment

Render is the intended deployment platform described in the project package and documentation, but this repository does not contain `render.yaml`, a Dockerfile, or other committed Render configuration.

- The Express server can serve the Vite production build after `npm run build` creates `client/dist`.
- `npm start` is the available root-level production command: it builds the frontend and starts `server/src/server.js`.
- A deployed instance requires a managed PostgreSQL database and `DATABASE_URL`.
- Set `JWT_SECRET` to a strong, private value on every deployed environment.
- Set `PORT` when required by the Render runtime.
- Initialize or seed the database before application use. The repository does not define an automatic migration or start-hook command.
- A live application URL could not be verified because none is configured or documented in the repository.

## Testing

The test suite is `server/test/api.test.js` and uses Node's built-in test runner. The database must be running and seeded before tests begin.

With embedded PostgreSQL running and demo data initialized:

```bash
npm run seed
npm test
```

The root `npm test` command delegates to `npm test --prefix server`. In this environment, the server script `node --test test/` currently fails to resolve the directory, reporting `Cannot find module '/.../server/test'`. The test file can be run directly:

```bash
cd server
node --test test/api.test.js
```

Verified result: all 16 API tests passed using the direct file command. The suite covers authentication, password hashing, RBAC, input validation, scheduling conflicts, maintenance status, licence expiry, availability, own-shift access, fuel entry, overdue services, dashboard data, and CSV/PDF exports.

## Known Limitations

- The `npm test` package script does not currently resolve `test/` on the verified Node.js environment; use the direct test-file command until the script is corrected.
- No `.env.example` or dotenv loader is included.
- No `render.yaml` or committed Render deployment configuration is included, and no live URL is verified.
- No screenshots are currently included in the repository.
- Real-time GPS tracking is not implemented.
- Passenger booking and online payment processing are not implemented.
- Backups, availability monitoring, and performance/load testing are operational tasks rather than implemented application features.
- Demo credentials are stored for development and should not be reused for a deployed environment.

## Screenshots

No application screenshots are currently stored in the repository. Add approved screenshots under a project directory such as `docs/screenshots/` and reference them here after they are available.

## Project Team

**Group 07**

| Member Name | Student ID |
|---|---|
| [Member 1 Name] | [Student ID] |
| [Member 2 Name] | [Student ID] |
| [Member 3 Name] | [Student ID] |
| [Member 4 Name] | [Student ID] |
| [Member 5 Name] | [Student ID] |

Add or remove team rows only to match the actual project team.

## Course Information

- **Course:** Fundamentals of Software Engineering
- **Course Code:** SEng 2206
- **Group:** 07
- **Section:** 1
- **Project:** Public Transport Fleet Maintenance & Scheduling Management System

## License

This is an academic project developed for educational purposes as part of SEng 2206. A formal open-source license has not been specified for the repository.
