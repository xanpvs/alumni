/**
 * Application Service (Service / Business Layer)
 *
 * İş başvurusu oluşturma/güncelleme akışlarını ve Mail Out Service
 * üzerinden başvuru bildirim e-postalarını yönetir.
 */

'use strict';

const { ApplicationStore } = require('../models/application.model');
const { UserStore } = require('../models/user.model');
const { JobPostingStore } = require('../models/jobPosting.model');
const mailService = require('../out-services/mail.service');

const getAllApplications = async (filters = {}) => ApplicationStore.getAll(filters);

const getApplicationById = async (id) => ApplicationStore.getById(id);

const notifyApplicationCreated = async (application) => {
  const [applicantRes, jobRes] = await Promise.all([
    application.applicantId ? UserStore.getById(application.applicantId) : Promise.resolve({ success: false }),
    application.jobPostingId ? JobPostingStore.getById(application.jobPostingId) : Promise.resolve({ success: false }),
  ]);

  const applicant = applicantRes.success ? applicantRes.user : null;
  const jobPosting = jobRes.success ? jobRes.jobPosting : null;

  let owner = null;
  if (jobPosting && jobPosting.postedBy) {
    const ownerRes = await UserStore.getById(jobPosting.postedBy);
    if (ownerRes.success) owner = ownerRes.user;
  }

  if (applicant || owner) {
    return mailService.sendApplicationReceivedEmail({ applicant, jobPosting, owner });
  }
  return [];
};

const notifyApplicationStatusUpdated = async (application) => {
  const [applicantRes, jobRes] = await Promise.all([
    application.applicantId ? UserStore.getById(application.applicantId) : Promise.resolve({ success: false }),
    application.jobPostingId ? JobPostingStore.getById(application.jobPostingId) : Promise.resolve({ success: false }),
  ]);

  if (applicantRes.success) {
    return mailService.sendApplicationStatusUpdatedEmail({
      applicant: applicantRes.user,
      jobPosting: jobRes.success ? jobRes.jobPosting : null,
      status: application.status,
    });
  }
  return null;
};

const createApplication = async (data = {}) => {
  const result = await ApplicationStore.create(data);
  if (result.success) {
    const mailResult = await notifyApplicationCreated(result.application);
    return { ...result, mailResult };
  }
  return result;
};

const updateApplication = async (id, data = {}) => {
  const existing = await ApplicationStore.getById(id);
  const result = await ApplicationStore.update(id, data);
  if (result.success && (!existing.success || existing.application.status !== result.application.status)) {
    const mailResult = await notifyApplicationStatusUpdated(result.application);
    return { ...result, mailResult };
  }
  return result;
};

const patchApplication = async (id, data = {}) => {
  const existing = await ApplicationStore.getById(id);
  const result = await ApplicationStore.patch(id, data);
  if (result.success && data.status && (!existing.success || existing.application.status !== result.application.status)) {
    const mailResult = await notifyApplicationStatusUpdated(result.application);
    return { ...result, mailResult };
  }
  return result;
};

const deleteApplication = async (id) => ApplicationStore.delete(id);

module.exports = {
  getAllApplications,
  getApplicationById,
  createApplication,
  updateApplication,
  patchApplication,
  deleteApplication,
};
