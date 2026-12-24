// Schedule Service — FR-07 to FR-11. Every write that touches several tables runs in one transaction (NFR-06).
import { withTransaction } from '../db/pool.js';
import * as scheduleRepo from '../repositories/scheduleRepository.js';
import * as routeRepo from '../repositories/routeRepository.js';
import * as vehicleRepo from '../repositories/vehicleRepository.js';
import * as driverRepo from '../repositories/driverRepository.js';
import * as conflictChecker from './conflictChecker.js';
import { badRequest, notFound } from '../middleware/errors.js';

function assertTimes({ start_time, end_time }) {
  if (end_time <= start_time) throw badRequest('End time must be later than start time.');
}

export const list = (filters) => scheduleRepo.list(filters);

export async function get(id) {
  const s = await scheduleRepo.findById(id);
  if (!s) throw notFound('Schedule');
  return s;
}

export async function create(data) {
  assertTimes(data);
  if (!(await routeRepo.findById(data.route_id))) throw badRequest('Selected route does not exist.');
  const id = await withTransaction(async (client) => {
    const scheduleId = await scheduleRepo.create(data, client);
    if (data.vehicle_id) {
      const schedule = await scheduleRepo.lockById(scheduleId, client);
      await conflictChecker.checkVehicle(data.vehicle_id, schedule, client);
      await scheduleRepo.upsertAssignment(scheduleId, data.vehicle_id, client);
    }
    return scheduleId;
  });
  return get(id);
}

/** Update date/time/route. If times change, the existing vehicle and drivers are re-checked. */
export async function update(id, data) {
  assertTimes(data);
  if (!(await routeRepo.findById(data.route_id))) throw badRequest('Selected route does not exist.');
  await withTransaction(async (client) => {
    const existing = await scheduleRepo.lockById(id, client);
    if (!existing) throw notFound('Schedule');
    await scheduleRepo.update(id, data, client);
    const updated = await scheduleRepo.lockById(id, client);
    const assignment = await scheduleRepo.getAssignment(id, client);
    const vehicleId = data.vehicle_id !== undefined ? data.vehicle_id : assignment?.vehicle_id;
    if (vehicleId) {
      await conflictChecker.checkVehicle(vehicleId, updated, client);
      await scheduleRepo.upsertAssignment(id, vehicleId, client);
    } else if (data.vehicle_id === null && assignment) {
      await scheduleRepo.removeAssignment(id, client);
    }
    for (const driverId of await driverRepo.shiftsForSchedule(id, client)) {
      await conflictChecker.checkDriver(driverId, updated, client);
    }
  });
  return get(id);
}

export async function remove(id) {
  const ok = await withTransaction((client) => scheduleRepo.remove(id, client));
  if (!ok) throw notFound('Schedule');
}

/** UC-06 Assign Vehicle (includes UC-17). */
export async function assignVehicle(scheduleId, vehicleId) {
  await withTransaction(async (client) => {
    const schedule = await scheduleRepo.lockById(scheduleId, client);
    if (!schedule) throw notFound('Schedule');
    await conflictChecker.checkVehicle(vehicleId, schedule, client);
    await scheduleRepo.upsertAssignment(scheduleId, vehicleId, client);
  });
  return get(scheduleId);
}

export async function unassignVehicle(scheduleId) {
  await scheduleRepo.removeAssignment(scheduleId);
  return get(scheduleId);
}

/** FR-11: which vehicles are free in a time window. */
export async function availability(date, start, end) {
  if (end <= start) throw badRequest('End time must be later than start time.');
  return vehicleRepo.availability(date, start, end);
}
