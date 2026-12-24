// FR-17 to FR-20.
import { Router } from 'express';
import * as maintService from '../services/maintenanceService.js';
import { requireRole } from '../middleware/auth.js';
import { validate, idParam, isDate } from '../middleware/validate.js';
import { badRequest } from '../middleware/errors.js';
import { ROLES, VEHICLE_STATUSES } from '../config.js';

export const maintenanceRouter = Router();
export const serviceRouter = Router();

const staff = requireRole(ROLES.MAINTENANCE);
const viewers = requireRole(ROLES.MAINTENANCE, ROLES.MANAGER);

maintenanceRouter.get('/', viewers, async (req, res) => {
  const f = {};
  if (req.query.vehicle_id) f.vehicle_id = Number(req.query.vehicle_id);
  for (const k of ['from', 'to']) {
    if (req.query[k]) {
      if (!isDate(req.query[k])) throw badRequest(`"${k}" must be a date (YYYY-MM-DD).`);
      f[k] = req.query[k];
    }
  }
  res.json(await maintService.listRecords(f));
});

maintenanceRouter.post(
  '/',
  staff,
  validate({
    vehicle_id: { type: 'int', required: true, label: 'Vehicle' },
    maintenance_date: { type: 'date', required: true, label: 'Date' },
    maintenance_type: { type: 'string', required: true, max: 50, label: 'Maintenance type' },
    cost: { type: 'number', required: true, minValue: 0 },
    notes: { type: 'string', max: 2000 },
    service_id: { type: 'int', label: 'Routine service' },
    new_status: { type: 'enum', values: VEHICLE_STATUSES, label: 'New vehicle status' },
  }),
  async (req, res) => res.status(201).json(await maintService.recordMaintenance(req.body)),
);

serviceRouter.get('/', viewers, async (req, res) => {
  const f = {};
  if (req.query.vehicle_id) f.vehicle_id = Number(req.query.vehicle_id);
  if (['Pending', 'Completed'].includes(req.query.status)) f.status = req.query.status;
  res.json(await maintService.listServices(f));
});

serviceRouter.post(
  '/',
  staff,
  validate({
    vehicle_id: { type: 'int', required: true, label: 'Vehicle' },
    service_type: { type: 'string', required: true, max: 50, label: 'Service type' },
    due_date: { type: 'date', required: true, label: 'Due date' },
  }),
  async (req, res) => res.status(201).json(await maintService.scheduleService(req.body)),
);

serviceRouter.patch('/:id/complete', staff, idParam(), async (req, res) =>
  res.json(await maintService.completeService(req.params.id)),
);
