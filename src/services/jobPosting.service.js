/**
 * JobPosting Service (Service / Business Layer)
 */

'use strict';

const { JobPostingStore } = require('../models/jobPosting.model');

const getAllJobPostings = async (filters = {}) => JobPostingStore.getAll(filters);
const getJobPostingById = async (id) => JobPostingStore.getById(id);
const createJobPosting = async (data = {}) => JobPostingStore.create(data);
const updateJobPosting = async (id, data = {}) => JobPostingStore.update(id, data);
const patchJobPosting = async (id, data = {}) => JobPostingStore.patch(id, data);
const deleteJobPosting = async (id) => JobPostingStore.delete(id);

const toggleJobPostingStatus = async (id) => {
  const current = await JobPostingStore.getById(id);
  if (!current.success) return current;

  const newStatus = current.jobPosting.status === 'Active' ? 'Closed' : 'Active';
  const updated = await JobPostingStore.patch(id, { status: newStatus });
  return updated.success ? { ...updated, newStatus } : updated;
};

module.exports = {
  getAllJobPostings,
  getJobPostingById,
  createJobPosting,
  updateJobPosting,
  patchJobPosting,
  deleteJobPosting,
  toggleJobPostingStatus,
};
