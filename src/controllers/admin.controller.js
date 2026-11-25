/**
 * Admin Panel Controller
 * Handles administration, data manipulation, role assignments, and platform oversight.
 */

'use strict';

const { UserStore, VALID_ROLES } = require('../models/user.model');
const { AnnouncementStore } = require('../models/announcement.model');
const { JobPostingStore } = require('../models/jobPosting.model');
const { ApplicationStore } = require('../models/application.model');

/**
 * GET /admin - Admin ana paneli ve veri manipülasyon arayüzü
 */
const getDashboard = async (req, res) => {
  const [users, announcements, jobPostings, applications] = await Promise.all([
    UserStore.getAll(),
    AnnouncementStore.getAll(),
    JobPostingStore.getAll(),
    ApplicationStore.getAll()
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

  if (!VALID_ROLES.includes(role)) {
    return res.redirect(`/admin?error=${encodeURIComponent('Geçersiz rol seçildi.')}`);
  }

  const result = await UserStore.patch(id, { role });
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

  const result = await UserStore.delete(id);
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
  const result = await AnnouncementStore.delete(id);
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
  const current = await JobPostingStore.getById(id);
  if (!current.success) {
    return res.redirect(`/admin?error=${encodeURIComponent(current.error)}`);
  }

  const newStatus = current.jobPosting.status === 'Active' ? 'Closed' : 'Active';
  const result = await JobPostingStore.patch(id, { status: newStatus });
  if (!result.success) {
    return res.redirect(`/admin?error=${encodeURIComponent(result.error)}`);
  }

  return res.redirect(`/admin?message=${encodeURIComponent(`İlan durumu ${newStatus} olarak güncellendi.`)}`);
};

/**
 * POST /admin/job-postings/:id/delete - İş ilanını silme
 */
const deleteJobPosting = async (req, res) => {
  const id = Number(req.params.id);
  const result = await JobPostingStore.delete(id);
  if (!result.success) {
    return res.redirect(`/admin?error=${encodeURIComponent(result.error)}`);
  }
  return res.redirect(`/admin?message=${encodeURIComponent('İlan başarıyla silindi.')}`);
};

// ─── API Uç Noktaları ────────────────────────────────────────────────────────

const apiGetStats = async (req, res) => {
  const [users, announcements, jobPostings, applications] = await Promise.all([
    UserStore.getAll(),
    AnnouncementStore.getAll(),
    JobPostingStore.getAll(),
    ApplicationStore.getAll()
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
  if (!VALID_ROLES.includes(role)) {
    return res.status(400).json({ success: false, error: 'Geçersiz rol.' });
  }

  const result = await UserStore.patch(id, { role });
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
