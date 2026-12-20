'use strict';

const applicationService = require('../services/application.service');

const statusFor = error => (error && error.includes('bulunamadı') ? 404 : 400);

const view = async (req, res, options = {}) => {
  const filters = {};
  let filterInfo = null;
  const jobId = req.query.jobPostingId || (options.form && options.form.job_posting_id);
  const applicantId = req.query.applicantId || (options.form && options.form.applicant_id);

  if (jobId) {
    filters.jobPostingId = Number(jobId);
    filterInfo = `İlan #${jobId} başvuruları`;
  }
  if (applicantId) {
    filters.applicantId = Number(applicantId);
    filterInfo = filterInfo ? `${filterInfo} ve Aday #${applicantId}` : `Aday #${applicantId} başvuruları`;
  }

  const applications = await applicationService.getAllApplications(filters);
  return res.status(options.status || 200).render('applications', {
    applications,
    message: options.message || null,
    error: options.error || null,
    form: options.form || {},
    defaultJobId: req.query.jobPostingId || '',
    defaultApplicantId: req.query.applicantId || '',
    filterInfo,
    selected: options.selected || null,
  });
};

const getAll = async (req, res) => view(req, res);

const getById = async (req, res) => {
  const result = await applicationService.getApplicationById(Number(req.params.id));
  return result.success
    ? view(req, res, { selected: result.application })
    : view(req, res, { status: statusFor(result.error), error: result.error });
};

const formatMailNote = (mailResult) => {
  const list = Array.isArray(mailResult) ? mailResult : (mailResult ? [mailResult] : []);
  const sentCount = list.filter(m => m && m.success && !m.simulated).length;
  if (sentCount > 0) return ` (${sentCount} bilgilendirme e-postası Mailtrap üzerinden iletildi.)`;
  if (list.some(m => m && m.simulated)) return ' (Bilgilendirme e-postası simülasyon modunda loglandı.)';
  return '';
};

const create = async (req, res) => {
  const result = await applicationService.createApplication(req.body || {});
  return result.success
    ? view(req, res, { status: 201, message: `Başvuru başarıyla iletildi.${formatMailNote(result.mailResult)}` })
    : view(req, res, { status: 400, error: result.error, form: req.body });
};

const update = async (req, res) => {
  const result = await applicationService.updateApplication(Number(req.params.id), req.body || {});
  return result.success
    ? view(req, res, { message: `Başvuru başarıyla güncellendi.${formatMailNote(result.mailResult)}` })
    : view(req, res, { status: statusFor(result.error), error: result.error });
};

const patch = async (req, res) => {
  const result = await applicationService.patchApplication(Number(req.params.id), req.body || {});
  return result.success
    ? view(req, res, { message: `Başvuru durumu başarıyla güncellendi.${formatMailNote(result.mailResult)}` })
    : view(req, res, { status: statusFor(result.error), error: result.error });
};

const remove = async (req, res) => {
  const result = await applicationService.deleteApplication(Number(req.params.id));
  return result.success
    ? view(req, res, { message: 'Başvuru başarıyla silindi.' })
    : view(req, res, { status: statusFor(result.error), error: result.error });
};

module.exports = { getAll, getById, create, update, patch, remove };
