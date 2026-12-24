// Authentication & RBAC middleware (FR-01, FR-02; NFR-01, NFR-02).
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { unauthorized, forbidden } from './errors.js';
import * as userRepo from '../repositories/userRepository.js';

export async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(unauthorized());
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    return next(unauthorized('Your session has expired. Please log in again.'));
  }
  // Re-read the user so deactivated accounts and role changes take effect immediately.
  const user = await userRepo.findById(payload.sub);
  if (!user || !user.is_active) return next(unauthorized('This account is not active.'));
  req.user = user;
  next();
}

/** Allow only the listed roles. */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role_name)) return next(forbidden());
    next();
  };
}
