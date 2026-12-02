/**
 * Admin Panel Controller
 * Handles administration, data manipulation, role assignments, and platform oversight.
 */

'use strict';

const userService = require('../services/user.service');
const announcementService = require('../services/announcement.service');
const jobPostingService = require('../services/jobPosting.service');
const applicationService = require('../services/application.service');
const { VALID_ROLES } = userService;

/**
 * GET /admin - Admin ana paneli ve veri manipülasyon arayüzü
 */
const getDashboard = async (req, res) => {
  const [users, announcements, jobPostings, applications] = await Promise.all([
    userService.getAllUsers(),
    announcementService.getAllAnnouncements(),
    jobPostingService.getAllJobPostings(),
    applicationService.getAllApplications()
  ]);

  const roleCounts = users.reduce((acc, u) => {
    acc[u.role] = (acc[u.role] || 0) + 1;
    return acc;
  }, {});

  const activeJobs = jobPostings.filter(j => j.status === 'Active').length;

  res.render('admin', {
    title: 'Yönetici Paneli | Alumni Portal',
    currentUser: req.user,
    stats: {
      totalUsers: users.length,
      roleCounts,
      totalAnnouncements: announcements.length,
      totalJobPostings: jobPostings.length,
      activeJobs,
      totalApplications: applications.length
    },
    users,
    announcements,
    jobPostings,
    applications,
    validRoles: VALID_ROLES,
    message: req.query.message || null,
    error: req.query.error || null
  });
};

/**
 * POST /admin/users/:id/role - Kullanıcı rolünü güncelle (Örn: Admin yetkisi atama)
 */
const updateUserRole = async (req, res) => {
  const id = Number(req.params.id);
  const { role } = req.body || {};

  const result = await userService.updateUserRole(id, role);
  if (!result.success) {
    return res.redirect(`/admin?error=${encodeURIComponent(result.error)}`);
  }

  return res.redirect(`/admin?message=${encodeURIComponent(`${result.user.name} kullanıcısının rolü başarıyla ${role} olarak güncellendi.`)}`);
};

/**
 * POST /admin/users/:id/delete - Kullanıcı silme
 */
const deleteUser = async (req, res) => {
  const id = Number(req.params.id);
  if (req.user && req.user.userId === id) {
    return res.redirect(`/admin?error=${encodeURIComponent('Kendi yönetici hesabınızı silemezsiniz.')}`);
  }

  const result = await userService.deleteUser(id);
  if (!result.success) {
    return res.redirect(`/admin?error=${encodeURIComponent(result.error)}`);
  }

  return res.redirect(`/admin?message=${encodeURIComponent(`${result.user.name} kullanıcısı sistemden silindi.`)}`);
};

/**
 * POST /admin/announcements/:id/delete - Duyuru silme
 */
const deleteAnnouncement = async (req, res) => {
  const id = Number(req.params.id);
  const result = await announcementService.deleteAnnouncement(id);
  if (!result.success) {
    return res.redirect(`/admin?error=${encodeURIComponent(result.error)}`);
  }
  return res.redirect(`/admin?message=${encodeURIComponent('Duyuru başarıyla silindi.')}`);
};

/**
 * POST /admin/job-postings/:id/status - İlan durumunu değiştirme (Active <-> Closed)
 */
const toggleJobStatus = async (req, res) => {
  const id = Number(req.params.id);
  const result = await jobPostingService.toggleJobPostingStatus(id);
  if (!result.success) {
    return res.redirect(`/admin?error=${encodeURIComponent(result.error)}`);
  }

  return res.redirect(`/admin?message=${encodeURIComponent(`İlan durumu ${result.newStatus} olarak güncellendi.`)}`);
};

/**
 * POST /admin/job-postings/:id/delete - İş ilanını silme
 */
const deleteJobPosting = async (req, res) => {
  const id = Number(req.params.id);
  const result = await jobPostingService.deleteJobPosting(id);
  if (!result.success) {
    return res.redirect(`/admin?error=${encodeURIComponent(result.error)}`);
  }
  return res.redirect(`/admin?message=${encodeURIComponent('İlan başarıyla silindi.')}`);
};

// ─── API Uç Noktaları ────────────────────────────────────────────────────────

const apiGetStats = async (req, res) => {
  const [users, announcements, jobPostings, applications] = await Promise.all([
    userService.getAllUsers(),
    announcementService.getAllAnnouncements(),
    jobPostingService.getAllJobPostings(),
    applicationService.getAllApplications()
  ]);

  return res.status(200).json({
    success: true,
    data: {
      usersCount: users.length,
      announcementsCount: announcements.length,
      jobPostingsCount: jobPostings.length,
      applicationsCount: applications.length
    }
  });
};

const apiUpdateUserRole = async (req, res) => {
  const id = Number(req.params.id);
  const { role } = req.body || {};
  const result = await userService.updateUserRole(id, role);
  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error });
  }

  return res.status(200).json({
    success: true,
    message: 'Kullanıcı rolü güncellendi.',
    user: result.user.toJSON()
  });
};

module.exports = {
  getDashboard,
  updateUserRole,
  deleteUser,
  deleteAnnouncement,
  toggleJobStatus,
  deleteJobPosting,
  apiGetStats,
  apiUpdateUserRole
};
