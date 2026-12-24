// Vehicle Service — FR-04, FR-05.
import * as vehicleRepo from '../repositories/vehicleRepository.js';
import * as scheduleRepo from '../repositories/scheduleRepository.js';
import { notFound } from '../middleware/errors.js';
import { today } from '../utils/dates.js';

export const list = (opts) => vehicleRepo.list(opts);
export const create = (data) => vehicleRepo.create(data);

export async function get(id) {
  const v = await vehicleRepo.findById(id);
  if (!v) throw notFound('Vehicle');
  return v;
}

export async function update(id, data) {
  const v = await vehicleRepo.update(id, data);
  if (!v) throw notFound('Vehicle');
  return v;
}

/** Change status; returns warnings for upcoming trips the vehicle can no longer serve. */
export async function setStatus(id, status) {
  const vehicle = await update(id, { status });
  const warnings = [];
  if (['Under Maintenance', 'Retired'].includes(status)) {
    const upcoming = await scheduleRepo.list({ from: today(), vehicle_id: id });
    if (upcoming.length) {
      warnings.push(
        `${vehicle.plate_number} is still assigned to ${upcoming.length} upcoming schedule(s). ` +
          'The dispatcher should reassign them.',
      );
    }
  }
  return { vehicle, warnings };
}

export const setActive = (id, is_active) =>
  update(id, is_active ? { is_active } : { is_active, status: 'Retired' });
