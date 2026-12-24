// Route Service — FR-06.
import * as routeRepo from '../repositories/routeRepository.js';
import { badRequest, notFound } from '../middleware/errors.js';

export const list = () => routeRepo.list();

export async function create(data) {
  if (data.start_point.toLowerCase() === data.end_point.toLowerCase()) {
    throw badRequest('Start point and end point must be different.');
  }
  return routeRepo.create(data);
}

export async function update(id, data) {
  const r = await routeRepo.update(id, data);
  if (!r) throw notFound('Route');
  return r;
}
