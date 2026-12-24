// FR-06 — transportation routes.
import { Router } from 'express';
import * as routeService from '../services/routeService.js';
import { requireRole } from '../middleware/auth.js';
import { validate, idParam } from '../middleware/validate.js';
import { ROLES } from '../config.js';

const router = Router();

const schema = {
  route_name: { type: 'string', required: true, max: 100, label: 'Route name' },
  start_point: { type: 'string', required: true, max: 100, label: 'Start point' },
  end_point: { type: 'string', required: true, max: 100, label: 'End point' },
};

router.get('/', requireRole(ROLES.DISPATCHER, ROLES.MANAGER), async (req, res) => res.json(await routeService.list()));
router.post('/', requireRole(ROLES.DISPATCHER), validate(schema), async (req, res) =>
  res.status(201).json(await routeService.create(req.body)),
);
router.put('/:id', requireRole(ROLES.DISPATCHER), idParam(), validate(schema), async (req, res) =>
  res.json(await routeService.update(req.params.id, req.body)),
);

export default router;
