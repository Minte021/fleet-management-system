// User Service — FR-02.
import * as userRepo from '../repositories/userRepository.js';
import { hashPassword, checkPasswordStrength } from './authService.js';
import { badRequest, notFound } from '../middleware/errors.js';

export const list = () => userRepo.list();
export const listRoles = () => userRepo.listRoles();

async function assertRole(roleId) {
  if (!(await userRepo.findRole(roleId))) throw badRequest('Unknown role.');
}

export async function create({ full_name, username, password, role_id }) {
  await assertRole(role_id);
  const weak = checkPasswordStrength(password);
  if (weak) throw badRequest(weak);
  return userRepo.create({ full_name, username, role_id, password_hash: await hashPassword(password) });
}

export async function update(id, fields, actingUserId) {
  if (fields.role_id !== undefined) await assertRole(fields.role_id);
  if (id === actingUserId && (fields.is_active === false || fields.role_id !== undefined)) {
    const me = await userRepo.findById(id);
    if (fields.is_active === false || (fields.role_id !== undefined && fields.role_id !== me.role_id)) {
      throw badRequest('You cannot deactivate your own account or change your own role.');
    }
  }
  const changes = { ...fields };
  delete changes.password;
  if (fields.password) {
    const weak = checkPasswordStrength(fields.password);
    if (weak) throw badRequest(weak);
    changes.password_hash = await hashPassword(fields.password);
  }
  const user = await userRepo.update(id, changes);
  if (!user) throw notFound('User');
  return user;
}
