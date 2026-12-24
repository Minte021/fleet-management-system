import { Router } from 'express';
import * as authService from '../services/authService.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

// FR-01 log in
router.post(
  '/login',
  validate({ username: { type: 'string', required: true, max: 50 }, password: { type: 'string', required: true, max: 200 } }),
  async (req, res) => {
    res.json(await authService.login(req.body.username, req.body.password));
  },
);

// Logout is client-side (token discarded); endpoint exists so the client has one call to make.
router.post('/logout', authenticate, (req, res) => res.json({ ok: true }));

router.get('/me', authenticate, (req, res) => res.json(req.user));

// FR-03 change own password
router.put(
  '/password',
  authenticate,
  validate({
    current_password: { type: 'string', required: true, label: 'Current password' },
    new_password: { type: 'string', required: true, label: 'New password' },
  }),
  async (req, res) => {
    await authService.changePassword(req.user.user_id, req.body.current_password, req.body.new_password);
    res.json({ ok: true, message: 'Password changed.' });
  },
);

export default router;
