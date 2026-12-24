// FR-07 to FR-11.
import { Router } from 'express';
import * as scheduleService from '../services/scheduleService.js';
import { requireRole } from '../middleware/auth.js';
import { validate, idParam, isDate } from '../middleware/validate.js';
import { badRequest } from '../middleware/errors.js';
import { ROLES } from '../config.js';

const router = Router();

const schema = {
  route_id: { type: 'int', required: true, label: 'Route' },
  schedule_date: { type: 'date', required: true, label: 'Date' },
  start_time: { type: 'time', required: true, label: 'Start time' },
  end_time: { type: 'time', required: true, label: 'End time' },
  vehicle_id: { type: 'int', label: 'Vehicle' },
};

function dateFilters(q) {
  const f = {};
  for (const k of ['from', 'to']) {
    if (q[k]) {
      if (!isDate(q[k])) throw badRequest(`"${k}" must be a date (YYYY-MM-DD).`);
      f[k] = q[k];
    }
  }
  if (q.route_id) f.route_id = Number(q.route_id);
  if (q.vehicle_id) f.vehicle_id = Number(q.vehicle_id);
  return f;
}

const viewers = requireRole(ROLES.DISPATCHER, ROLES.MANAGER);
const editors = requireRole(ROLES.DISPATCHER);

router.get('/', viewers, async (req, res) => res.json(await scheduleService.list(dateFilters(req.query))));

// FR-11 — vehicle availability for a time window.
router.get('/availability', viewers, async (req, res) => {
  const { date, start, end } = req.query;
  if (!isDate(date)) throw badRequest('date must be YYYY-MM-DD.');
  if (!/^\d{2}:\d{2}$/.test(start || '') || !/^\d{2}:\d{2}$/.test(end || '')) throw badRequest('start and end must be HH:MM.');
  res.json(await scheduleService.availability(date, start, end));
});

router.get('/:id', viewers, idParam(), async (req, res) => res.json(await scheduleService.get(req.params.id)));
router.post('/', editors, validate(schema), async (req, res) => res.status(201).json(await scheduleService.create(req.body)));
router.put('/:id', editors, idParam(), validate(schema), async (req, res) =>
  res.json(await scheduleService.update(req.params.id, req.body)),
);
router.delete('/:id', editors, idParam(), async (req, res) => {
  await scheduleService.remove(req.params.id);
  res.status(204).end();
});

// UC-06 Assign Vehicle.
router.put(
  '/:id/vehicle',
  editors,
  idParam(),
  validate({ vehicle_id: { type: 'int', required: true, label: 'Vehicle' } }),
  async (req, res) => res.json(await scheduleService.assignVehicle(req.params.id, req.body.vehicle_id)),
);
router.delete('/:id/vehicle', editors, idParam(), async (req, res) => res.json(await scheduleService.unassignVehicle(req.params.id)));

export default router;
