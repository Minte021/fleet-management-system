// Conflict Checker — UC-17 (Check Vehicle Availability and Conflict) and
// UC-18 (Check Driver Eligibility and Shift Conflict). FR-09, FR-10, FR-14, FR-16.
// Always called inside the transaction that saves the assignment (Deliverable 2 §5.5).
import * as vehicleRepo from '../repositories/vehicleRepository.js';
import * as driverRepo from '../repositories/driverRepository.js';
import * as scheduleRepo from '../repositories/scheduleRepository.js';
import { conflict, notFound } from '../middleware/errors.js';

const BLOCKED_STATUSES = ['Under Maintenance', 'Retired'];

function window(schedule) {
  return {
    date: schedule.schedule_date,
    start: schedule.start_time,
    end: schedule.end_time,
    excludeScheduleId: schedule.schedule_id,
  };
}

/** Throws a 409 explaining why the vehicle cannot take this schedule. Locks the vehicle row. */
export async function checkVehicle(vehicleId, schedule, client) {
  const vehicle = await vehicleRepo.lockById(vehicleId, client);
  if (!vehicle) throw notFound('Vehicle');
  if (!vehicle.is_active) {
    throw conflict(`Vehicle ${vehicle.plate_number} is deactivated and cannot be assigned.`, { rule: 'FR-10' });
  }
  if (BLOCKED_STATUSES.includes(vehicle.status)) {
    throw conflict(`Vehicle ${vehicle.plate_number} is ${vehicle.status} and cannot be assigned.`, { rule: 'FR-10' });
  }
  const overlaps = await scheduleRepo.findVehicleOverlaps(vehicleId, window(schedule), client);
  if (overlaps.length) {
    const o = overlaps[0];
    throw conflict(
      `Vehicle ${vehicle.plate_number} is already assigned to ${o.route_name} (${o.start_time}–${o.end_time}) on that day.`,
      { rule: 'FR-09', overlaps },
    );
  }
  return vehicle;
}

/** Throws a 409 explaining why the driver cannot take this shift. Locks the driver row. */
export async function checkDriver(driverId, schedule, client) {
  const locked = await driverRepo.lockById(driverId, client);
  if (!locked) throw notFound('Driver');
  const driver = await driverRepo.findById(driverId, client);
  if (!driver.is_active) {
    throw conflict(`${driver.full_name}'s account is deactivated and cannot be assigned.`, { rule: 'FR-02' });
  }
  if (driver.licence_expiry_date < schedule.schedule_date) {
    throw conflict(
      `${driver.full_name}'s licence expired on ${driver.licence_expiry_date}, before the shift date ${schedule.schedule_date}.`,
      { rule: 'FR-16' },
    );
  }
  const overlaps = await driverRepo.findShiftOverlaps(driverId, window(schedule), client);
  if (overlaps.length) {
    const o = overlaps[0];
    throw conflict(
      `${driver.full_name} already has a shift on ${o.route_name} (${o.start_time}–${o.end_time}) that overlaps.`,
      { rule: 'FR-14', overlaps },
    );
  }
  return driver;
}
