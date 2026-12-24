export const config = {
  port: Number(process.env.PORT || 3000),
  databaseUrl: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5433/fleet_db',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-change-me',
  jwtExpiresIn: '8h',
};

export const ROLES = Object.freeze({
  ADMIN: 'Administrator',
  MANAGER: 'Transport Manager',
  DISPATCHER: 'Dispatcher',
  MAINTENANCE: 'Maintenance Staff',
  DRIVER: 'Driver',
});

export const VEHICLE_STATUSES = ['Available', 'In Service', 'Under Maintenance', 'Retired'];
export const VEHICLE_TYPES = ['Bus', 'Taxi'];
