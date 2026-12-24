// FR-12 to FR-16 — drivers and driver shifts.
import { Router } from 'express';
import * as driverService from '../services/driverService.js';
import { requireRole } from '../middleware/auth.js';
import { validate, idParam, isDate } from '../middleware/validate.js';
import { badRequest } from '../middleware/errors.js';
import { ROLES } from '../config.js';

export const driverRouter = Router();
export const shiftRouter = Router();

const driverSchema = {
  user_id: { type: 'int', required: true, label: 'User account' },
  phone: { type: 'string', max: 20, pattern: /^[0-9 +()-]*$/, patternMsg: 'may only contain digits, spaces and + ( ) -' },
  licence_number: { type: 'string', required: true, max: 30, label: 'Licence number' },
  licence_expiry_date: { type: 'date', required: true, label: 'Licence expiry date' },
};

const dispatcher = requireRole(ROLES.DISPATCHER);

driverRouter.get('/', requireRole(ROLES.DISPATCHER, ROLES.MANAGER), async (req, res) => res.json(await driverService.list()));
driverRouter.get('/unlinked-users', dispatcher, async (req, res) => res.json(await driverService.unlinkedUsers()));
driverRouter.post('/', dispatcher, validate(driverSchema), async (req, res) =>
  res.status(201).json(await driverService.create(req.body)),
);
driverRouter.put('/:id', dispatcher, idParam(), validate(driverSchema, { partial: true }), async (req, res) => {
  delete req.body.user_id;
  res.json(await driverService.update(req.params.id, req.body));
});

function range(q) {
  const f = {};
  for (const k of ['from', 'to']) {
    if (q[k]) {
      if (!isDate(q[k])) throw badRequest(`"${k}" must be a date (YYYY-MM-DD).`);
      f[k] = q[k];
    }
  }
  return f;
}

// FR-15 — driver's own shifts.
shiftRouter.get('/mine', requireRole(ROLES.DRIVER), async (req, res) =>
  res.json(await driverService.myShifts(req.user.user_id, range(req.query))),
);

shiftRouter.get('/', requireRole(ROLES.DISPATCHER, ROLES.MANAGER), async (req, res) => {
  const f = range(req.query);
  if (req.query.driver_id) f.driver_id = Number(req.query.driver_id);
  res.json(await driverService.listShifts(f));
});

// UC-08 Assign Driver Shift (FR-13, FR-14, FR-16).
shiftRouter.post(
  '/',
  dispatcher,
  validate({
    schedule_id: { type: 'int', required: true, label: 'Schedule' },
    driver_id: { type: 'int', required: true, label: 'Driver' },
  }),
  async (req, res) => res.status(201).json(await driverService.assignShift(req.body.schedule_id, req.body.driver_id)),
);

shiftRouter.delete('/:id', dispatcher, idParam(), async (req, res) => {
  await driverService.removeShift(req.params.id);
  res.status(204).end();
});
