// FR-21, FR-22.
import { Router } from 'express';
import * as fuelService from '../services/fuelService.js';
import * as driverService from '../services/driverService.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../config.js';

const router = Router();

// Drivers see their own purchases; the manager sees all.
router.get('/', requireRole(ROLES.DRIVER, ROLES.MANAGER), async (req, res) => {
  const f = {};
  if (req.query.vehicle_id) f.vehicle_id = Number(req.query.vehicle_id);
  if (req.user.role_name === ROLES.DRIVER) {
    f.driver_id = (await driverService.driverForUser(req.user.user_id)).driver_id;
  }
  res.json(await fuelService.list(f));
});

router.post(
  '/',
  requireRole(ROLES.DRIVER),
  validate({
    vehicle_id: { type: 'int', required: true, label: 'Vehicle' },
    fuel_date: { type: 'date', required: true, label: 'Date' },
    litres: { type: 'number', required: true, gt: 0, label: 'Litres' },
    total_cost: { type: 'number', required: true, minValue: 0, label: 'Total cost' },
  }),
  async (req, res) => {
    const driver = await driverService.driverForUser(req.user.user_id);
    res.status(201).json(await fuelService.record(driver.driver_id, req.body));
  },
);

export default router;
