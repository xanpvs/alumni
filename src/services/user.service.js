/**
 * User Service (Service / Business Layer)
 *
 * Kullanıcı yönetimi iş mantığını ve ilgili e-posta bildirimlerini yürütür.
 */

'use strict';

const { UserStore, VALID_ROLES } = require('../models/user.model');
const mailService = require('../out-services/mail.service');

const getAllUsers = async () => UserStore.getAll();

const getUserById = async (id) => UserStore.getById(id);

const createUser = async (data = {}) => {
  const result = await UserStore.create(data);
  if (result.success) {
    await mailService.sendWelcomeEmail(result.user);
  }
  return result;
};

const updateUser = async (id, data = {}) => UserStore.update(id, data);

const patchUser = async (id, data = {}) => UserStore.patch(id, data);

const updateUserRole = async (id, role) => {
  if (!VALID_ROLES.includes(role)) {
    return { success: false, error: 'Geçersiz rol seçildi.' };
  }

  const result = await UserStore.patch(id, { role });
  if (result.success) {
    await mailService.sendRoleChangedEmail({ user: result.user, newRole: role });
  }
  return result;
};

const deleteUser = async (id) => UserStore.delete(id);

module.exports = {
  VALID_ROLES,
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  patchUser,
  updateUserRole,
  deleteUser,
};
