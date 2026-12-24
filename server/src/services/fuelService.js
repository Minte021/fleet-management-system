// Fuel Service — FR-21, FR-22.
import * as fuelRepo from '../repositories/fuelRepository.js';
import * as vehicleRepo from '../repositories/vehicleRepository.js';
import { badRequest } from '../middleware/errors.js';
import { today } from '../utils/dates.js';

export const list = (filters) => fuelRepo.list(filters);

export async function record(driverId, data) {
  if (data.fuel_date > today()) throw badRequest('Fuel date cannot be in the future.');
  const vehicle = await vehicleRepo.findById(data.vehicle_id);
  if (!vehicle || !vehicle.is_active) throw badRequest('Selected vehicle does not exist or is deactivated.');
  return fuelRepo.create({ ...data, driver_id: driverId });
}
