// FR-02 — Administrator only.
import { Router } from 'express';
import * as userService from '../services/userService.js';
import { requireRole } from '../middleware/auth.js';
import { validate, idParam } from '../middleware/validate.js';
import { ROLES } from '../config.js';

const router = Router();
router.use(requireRole(ROLES.ADMIN));

const schema = {
  full_name: { type: 'string', required: true, max: 100, label: 'Full name' },
  username: {
    type: 'string', required: true, min: 3, max: 50,
    pattern: /^[A-Za-z0-9._-]+$/, patternMsg: 'may only contain letters, numbers, dots, dashes and underscores',
  },
  password: { type: 'string', required: true, max: 200 },
  role_id: { type: 'int', required: true, label: 'Role' },
  is_active: { type: 'bool' },
};

router.get('/roles', async (req, res) => res.json(await userService.listRoles()));
router.get('/', async (req, res) => res.json(await userService.list()));
router.post('/', validate(schema), async (req, res) => res.status(201).json(await userService.create(req.body)));
router.put('/:id', idParam(), validate(schema, { partial: true }), async (req, res) =>
  res.json(await userService.update(req.params.id, req.body, req.user.user_id)),
);

export default router;
