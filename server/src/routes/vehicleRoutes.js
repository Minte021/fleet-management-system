// FR-04, FR-05.
import { Router } from 'express';
import * as vehicleService from '../services/vehicleService.js';
import { requireRole } from '../middleware/auth.js';
import { validate, idParam } from '../middleware/validate.js';
import { ROLES, VEHICLE_STATUSES, VEHICLE_TYPES } from '../config.js';

const router = Router();

const schema = {
  plate_number: {
    type: 'string', required: true, max: 20, label: 'Plate number',
    pattern: /^[A-Za-z0-9 -]+$/, patternMsg: 'may only contain letters, numbers, spaces and dashes',
  },
  vehicle_type: { type: 'enum', required: true, values: VEHICLE_TYPES, label: 'Vehicle type' },
  capacity: { type: 'int', required: true, minValue: 1 },
  status: { type: 'enum', values: VEHICLE_STATUSES },
};

// Everyone who works with vehicles may list them (drivers need it for the fuel form).
router.get('/', async (req, res) => {
  const includeInactive = req.query.all === '1' && req.user.role_name === ROLES.ADMIN;
  res.json(await vehicleService.list({ includeInactive }));
});
router.get('/:id', idParam(), async (req, res) => res.json(await vehicleService.get(req.params.id)));

router.post('/', requireRole(ROLES.ADMIN), validate(schema), async (req, res) =>
  res.status(201).json(await vehicleService.create(req.body)),
);
router.put('/:id', requireRole(ROLES.ADMIN), idParam(), validate(schema, { partial: true }), async (req, res) =>
  res.json(await vehicleService.update(req.params.id, req.body)),
);

// US-11: maintenance staff update a vehicle's status.
router.patch(
  '/:id/status',
  requireRole(ROLES.ADMIN, ROLES.MAINTENANCE),
  idParam(),
  validate({ status: { type: 'enum', required: true, values: VEHICLE_STATUSES } }),
  async (req, res) => res.json(await vehicleService.setStatus(req.params.id, req.body.status)),
);

// Deactivate / reactivate instead of delete (keeps history references).
router.patch(
  '/:id/active',
  requireRole(ROLES.ADMIN),
  idParam(),
  validate({ is_active: { type: 'bool', required: true } }),
  async (req, res) => res.json(await vehicleService.setActive(req.params.id, req.body.is_active)),
);

export default router;
