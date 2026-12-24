-- fleet_db schema — Deliverable 2, section 5.4
-- All foreign keys use ON DELETE RESTRICT (NFR-14).

CREATE TABLE IF NOT EXISTS roles (
  role_id   SERIAL PRIMARY KEY,
  role_name VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS users (
  user_id       SERIAL PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role_id       INTEGER      NOT NULL REFERENCES roles(role_id) ON DELETE RESTRICT,
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS drivers (
  driver_id           SERIAL PRIMARY KEY,
  user_id             INTEGER     NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE RESTRICT,
  phone               VARCHAR(20),
  licence_number      VARCHAR(30) NOT NULL UNIQUE,
  licence_expiry_date DATE        NOT NULL
);

CREATE TABLE IF NOT EXISTS vehicles (
  vehicle_id   SERIAL PRIMARY KEY,
  plate_number VARCHAR(20) NOT NULL UNIQUE,
  vehicle_type VARCHAR(10) NOT NULL CHECK (vehicle_type IN ('Bus', 'Taxi')),
  capacity     INTEGER     NOT NULL CHECK (capacity > 0),
  status       VARCHAR(20) NOT NULL DEFAULT 'Available'
               CHECK (status IN ('Available', 'In Service', 'Under Maintenance', 'Retired')),
  is_active    BOOLEAN     NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS routes (
  route_id    SERIAL PRIMARY KEY,
  route_name  VARCHAR(100) NOT NULL UNIQUE,
  start_point VARCHAR(100) NOT NULL,
  end_point   VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS schedules (
  schedule_id   SERIAL PRIMARY KEY,
  route_id      INTEGER NOT NULL REFERENCES routes(route_id) ON DELETE RESTRICT,
  schedule_date DATE    NOT NULL,
  start_time    TIME    NOT NULL,
  end_time      TIME    NOT NULL,
  CHECK (end_time > start_time)
);

CREATE TABLE IF NOT EXISTS vehicle_assignments (
  assignment_id SERIAL PRIMARY KEY,
  schedule_id   INTEGER   NOT NULL UNIQUE REFERENCES schedules(schedule_id) ON DELETE RESTRICT,
  vehicle_id    INTEGER   NOT NULL REFERENCES vehicles(vehicle_id) ON DELETE RESTRICT,
  assigned_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS driver_shifts (
  shift_id    SERIAL PRIMARY KEY,
  schedule_id INTEGER   NOT NULL REFERENCES schedules(schedule_id) ON DELETE RESTRICT,
  driver_id   INTEGER   NOT NULL REFERENCES drivers(driver_id) ON DELETE RESTRICT,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (schedule_id, driver_id)
);

CREATE TABLE IF NOT EXISTS maintenance_records (
  record_id        SERIAL PRIMARY KEY,
  vehicle_id       INTEGER       NOT NULL REFERENCES vehicles(vehicle_id) ON DELETE RESTRICT,
  maintenance_date DATE          NOT NULL,
  maintenance_type VARCHAR(50)   NOT NULL,
  cost             NUMERIC(10,2) NOT NULL CHECK (cost >= 0),
  notes            TEXT
);

CREATE TABLE IF NOT EXISTS routine_services (
  service_id   SERIAL PRIMARY KEY,
  vehicle_id   INTEGER     NOT NULL REFERENCES vehicles(vehicle_id) ON DELETE RESTRICT,
  service_type VARCHAR(50) NOT NULL,
  due_date     DATE        NOT NULL,
  status       VARCHAR(10) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Completed'))
);

CREATE TABLE IF NOT EXISTS fuel_records (
  fuel_id    SERIAL PRIMARY KEY,
  vehicle_id INTEGER       NOT NULL REFERENCES vehicles(vehicle_id) ON DELETE RESTRICT,
  driver_id  INTEGER       NOT NULL REFERENCES drivers(driver_id) ON DELETE RESTRICT,
  fuel_date  DATE          NOT NULL,
  litres     NUMERIC(8,2)  NOT NULL CHECK (litres > 0),
  total_cost NUMERIC(10,2) NOT NULL CHECK (total_cost >= 0)
);

CREATE INDEX IF NOT EXISTS idx_schedules_date     ON schedules(schedule_date);
CREATE INDEX IF NOT EXISTS idx_va_vehicle         ON vehicle_assignments(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_shifts_driver      ON driver_shifts(driver_id);
CREATE INDEX IF NOT EXISTS idx_maint_vehicle      ON maintenance_records(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_services_vehicle   ON routine_services(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_fuel_vehicle_date  ON fuel_records(vehicle_id, fuel_date);
