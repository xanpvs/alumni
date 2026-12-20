/**
 * Announcement Service (Service / Business Layer)
 */

'use strict';

const { AnnouncementStore } = require('../models/announcement.model');

const getAllAnnouncements = async () => AnnouncementStore.getAll();
const getAnnouncementById = async (id) => AnnouncementStore.getById(id);
const createAnnouncement = async (data = {}) => AnnouncementStore.create(data);
const updateAnnouncement = async (id, data = {}) => AnnouncementStore.update(id, data);
const patchAnnouncement = async (id, data = {}) => AnnouncementStore.patch(id, data);
const deleteAnnouncement = async (id) => AnnouncementStore.delete(id);

module.exports = {
  getAllAnnouncements,
  getAnnouncementById,
  createAnnouncement,
  updateAnnouncement,
  patchAnnouncement,
  deleteAnnouncement,
};
