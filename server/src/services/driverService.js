// Driver Service — FR-12 to FR-16.
import { withTransaction } from '../db/pool.js';
import * as driverRepo from '../repositories/driverRepository.js';
import * as userRepo from '../repositories/userRepository.js';
import * as scheduleRepo from '../repositories/scheduleRepository.js';
import * as conflictChecker from './conflictChecker.js';
import { badRequest, notFound, forbidden } from '../middleware/errors.js';
import { ROLES } from '../config.js';

export const list = () => driverRepo.list();
export const unlinkedUsers = () => driverRepo.unlinkedDriverUsers();

export async function create(data) {
  const user = await userRepo.findById(data.user_id);
  if (!user) throw badRequest('Selected user account does not exist.');
  if (user.role_name !== ROLES.DRIVER) throw badRequest('Only accounts with the Driver role can be registered as drivers.');
  return driverRepo.create(data);
}

export async function update(id, data) {
  const d = await driverRepo.update(id, data);
  if (!d) throw notFound('Driver');
  return d;
}

export const listShifts = (filters) => driverRepo.listShifts(filters);

/** UC-08 Assign Driver Shift (includes UC-18). */
export async function assignShift(scheduleId, driverId) {
  const shiftId = await withTransaction(async (client) => {
    const schedule = await scheduleRepo.lockById(scheduleId, client);
    if (!schedule) throw notFound('Schedule');
    await conflictChecker.checkDriver(driverId, schedule, client);
    return driverRepo.createShift(scheduleId, driverId, client);
  });
  return driverRepo.findShift(shiftId);
}

export async function removeShift(id) {
  if (!(await driverRepo.deleteShift(id))) throw notFound('Shift');
}

/** FR-15: a driver sees only their own shifts. */
export async function myShifts(userId, { from, to }) {
  const driver = await driverRepo.findByUserId(userId);
  if (!driver) throw forbidden('Your account is not linked to a driver record. Ask the dispatcher to register you.');
  return { driver, shifts: await driverRepo.listShifts({ driver_id: driver.driver_id, from, to }) };
}

export async function driverForUser(userId) {
  const driver = await driverRepo.findByUserId(userId);
  if (!driver) throw forbidden('Your account is not linked to a driver record. Ask the dispatcher to register you.');
  return driver;
}
