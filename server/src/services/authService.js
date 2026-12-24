// Auth Service — FR-01, FR-03; NFR-03 (passwords stored only as salted bcrypt hashes).
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import * as userRepo from '../repositories/userRepository.js';
import { badRequest, unauthorized } from '../middleware/errors.js';

export const hashPassword = (plain) => bcrypt.hash(plain, 10);

export function checkPasswordStrength(pw) {
  if (typeof pw !== 'string' || pw.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Password must contain letters and numbers.';
  return null;
}

export async function login(username, password) {
  const user = await userRepo.findByUsernameWithHash(username);
  // Same message for unknown user and wrong password, so usernames cannot be probed.
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw unauthorized('Incorrect username or password.');
  if (!user.is_active) throw unauthorized('This account has been deactivated. Contact the administrator.');
  const token = jwt.sign({ sub: user.user_id, role: user.role_name }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  const { password_hash, ...safe } = user;
  return { token, user: safe };
}

export async function changePassword(userId, currentPassword, newPassword) {
  const hash = await userRepo.getPasswordHash(userId);
  if (!hash || !(await bcrypt.compare(currentPassword, hash))) throw badRequest('Current password is incorrect.');
  const weak = checkPasswordStrength(newPassword);
  if (weak) throw badRequest(weak);
  if (currentPassword === newPassword) throw badRequest('New password must be different from the current one.');
  await userRepo.update(userId, { password_hash: await hashPassword(newPassword) });
}
