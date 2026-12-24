// Maintenance Service — FR-17 to FR-20.
import { withTransaction } from '../db/pool.js';
import * as maintRepo from '../repositories/maintenanceRepository.js';
import * as vehicleRepo from '../repositories/vehicleRepository.js';
import { badRequest, notFound } from '../middleware/errors.js';

import { today } from '../utils/dates.js';

export const listRecords = (filters) => maintRepo.listRecords(filters);
export const listServices = (filters) => maintRepo.listServices(filters);

/**
 * Record a completed maintenance activity. Optionally, in the same transaction:
 * mark a routine service as completed and set the vehicle's new status.
 */
export async function recordMaintenance(data) {
  if (data.maintenance_date > today()) throw badRequest('Maintenance date cannot be in the future.');
  return withTransaction(async (client) => {
    const vehicle = await vehicleRepo.findById(data.vehicle_id, client);
    if (!vehicle) throw badRequest('Selected vehicle does not exist.');
    const record = await maintRepo.createRecord(data, client);
    if (data.service_id) {
      const svc = await maintRepo.findService(data.service_id, client);
      if (!svc || svc.vehicle_id !== data.vehicle_id) throw badRequest('That routine service does not belong to this vehicle.');
      await maintRepo.completeService(data.service_id, client);
    }
    if (data.new_status) {
      await vehicleRepo.update(data.vehicle_id, { status: data.new_status }, client);
    }
    return record;
  });
}

export async function scheduleService(data) {
  if (!(await vehicleRepo.findById(data.vehicle_id))) throw badRequest('Selected vehicle does not exist.');
  return maintRepo.createService(data);
}

export async function completeService(id) {
  const svc = await maintRepo.completeService(id);
  if (!svc) throw notFound('Routine service');
  return svc;
}
