'use strict';

const applicationService = require('../services/application.service');

const statusFor = error =>
  error.includes('bulunamadı') ? 404
  : error.includes('zaten') || error.includes('DUPLICATE') ? 409
  : 400;

const sendResult = (res, result, successStatus = 200) => {
  if (!result.success) {
    return res.status(statusFor(result.error)).json({ success: false, error: result.error });
  }
  const payload = { success: true, application: result.application };
  if (result.mailResult !== undefined) payload.mail = result.mailResult;
  return res.status(successStatus).json(payload);
};

/**
 * GET /api/applications
 * GET /api/job-postings/:jobPostingId/applications
 * GET /api/users/:userId/applications  (applicant_id filtresi)
 */
const getAll = async (req, res) => {
  const filters = {};
  if (req.params.jobPostingId) filters.jobPostingId = Number(req.params.jobPostingId);
  if (req.params.userId)       filters.applicantId  = Number(req.params.userId);
  if (req.query.status)        filters.status       = req.query.status;
  res.json(await applicationService.getAllApplications(filters));
};

const getById = async (req, res) => {
  const result = await applicationService.getApplicationById(Number(req.params.id));
  return result.success
    ? res.json(result.application)
    : res.status(statusFor(result.error)).json({ success: false, error: result.error });
};

/**
 * POST /api/applications
 * POST /api/job-postings/:jobPostingId/applications
 * POST /api/users/:userId/applications
 */
const create = async (req, res) => {
  const body = { ...(req.body || {}) };
  if (req.params.jobPostingId) body.job_posting_id = Number(req.params.jobPostingId);
  if (req.params.userId)       body.applicant_id   = Number(req.params.userId);
  sendResult(res, await applicationService.createApplication(body), 201);
};

const update = async (req, res) =>
  sendResult(res, await applicationService.updateApplication(Number(req.params.id), req.body || {}));

const patch = async (req, res) =>
  sendResult(res, await applicationService.patchApplication(Number(req.params.id), req.body || {}));

const remove = async (req, res) => {
  const result = await applicationService.deleteApplication(Number(req.params.id));
  return result.success
    ? res.json({ success: true, application: result.application })
    : res.status(statusFor(result.error)).json({ success: false, error: result.error });
};

module.exports = { getAll, getById, create, update, patch, remove };
