const announcementService = require('../services/announcement.service');
const view = async (res, options = {}) => res.status(options.status || 200).render('announcements', {
  announcements: await announcementService.getAllAnnouncements(), message: options.message || null,
  error: options.error || null, form: options.form || {}, selected: options.selected || null
});
const statusFor = error => error.includes('bulunamadı') ? 404 : 400;
const getAll = async (req, res) => view(res);
const getById = async (req, res) => {
  const result = await announcementService.getAnnouncementById(Number(req.params.id));
  return result.success ? view(res, { selected: result.announcement }) : view(res, { status: statusFor(result.error), error: result.error });
};
const create = async (req, res) => {
  const result = await announcementService.createAnnouncement(req.body || {});
  return result.success ? view(res, { status: 201, message: 'Duyuru oluşturuldu.' }) : view(res, { status: 400, error: result.error, form: req.body });
};
const update = async (req, res) => {
  const result = await announcementService.updateAnnouncement(Number(req.params.id), req.body || {});
  return result.success ? view(res, { message: 'Duyuru güncellendi.' }) : view(res, { status: statusFor(result.error), error: result.error });
};
const patch = async (req, res) => {
  const result = await announcementService.patchAnnouncement(Number(req.params.id), req.body || {});
  return result.success ? view(res, { message: 'Duyuru güncellendi.' }) : view(res, { status: statusFor(result.error), error: result.error });
};
const remove = async (req, res) => {
  const result = await announcementService.deleteAnnouncement(Number(req.params.id));
  return result.success ? view(res, { message: 'Duyuru silindi.' }) : view(res, { status: statusFor(result.error), error: result.error });
};
module.exports = { getAll, getById, create, update, patch, remove };
