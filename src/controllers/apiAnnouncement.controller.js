const announcementService = require('../services/announcement.service');
const statusFor = error => error.includes('bulunamadı') ? 404 : 400;
const getAll = async (req, res) => res.json(await announcementService.getAllAnnouncements());
const getById = async (req, res) => {
  const result = await announcementService.getAnnouncementById(Number(req.params.id));
  return result.success ? res.json(result.announcement) : res.status(statusFor(result.error)).json({ success: false, error: result.error });
};
const sendResult = (res, result, successStatus = 200) => result.success
  ? res.status(successStatus).json({ success: true, announcement: result.announcement })
  : res.status(statusFor(result.error)).json({ success: false, error: result.error });
const create = async (req, res) => sendResult(res, await announcementService.createAnnouncement(req.body || {}), 201);
const update = async (req, res) => sendResult(res, await announcementService.updateAnnouncement(Number(req.params.id), req.body || {}));
const patch = async (req, res) => sendResult(res, await announcementService.patchAnnouncement(Number(req.params.id), req.body || {}));
const remove = async (req, res) => {
  const result = await announcementService.deleteAnnouncement(Number(req.params.id));
  return result.success ? res.json({ success: true, announcement: result.announcement }) : res.status(statusFor(result.error)).json({ success: false, error: result.error });
};
module.exports = { getAll, getById, create, update, patch, remove };
