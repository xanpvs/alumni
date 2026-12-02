/**
 * User-Specific Dashboard Controller
 * Serves role-tailored workspaces for Students, Alumni, Faculty, and Admin.
 */

'use strict';

const userService = require('../services/user.service');
const jobPostingService = require('../services/jobPosting.service');
const applicationService = require('../services/application.service');
const announcementService = require('../services/announcement.service');

/**
 * GET /dashboard - Role-specific user workspace
 */
const showDashboard = async (req, res) => {
  const userId = req.user ? req.user.userId : null;
  const userRole = req.user ? req.user.role : 'Alumni';

  const [userResult, allJobs, allApps, allNews] = await Promise.all([
    userId ? userService.getUserById(userId) : Promise.resolve({ success: false }),
    jobPostingService.getAllJobPostings(),
    applicationService.getAllApplications(),
    announcementService.getAllAnnouncements()
  ]);

  const user = userResult.success ? userResult.user : (req.user || {});

  // Role-specific datasets
  let studentApplications = [];
  let studentInternships = [];
  let alumniPostings = [];
  let facultyAnnouncements = [];

  if (userRole === 'Student') {
    // Öğrencinin yaptığı başvurular
    const myApps = allApps.filter(a => a.applicantId === userId);
    studentApplications = myApps.map(a => {
      const job = allJobs.find(j => j.id === a.jobPostingId);
      return {
        ...a.toJSON(),
        jobTitle: job ? job.title : `İlan #${a.jobPostingId}`,
        company: job ? job.company : 'Belirtilmemiş',
        location: job ? (job.location || job.city) : '—'
      };
    });

    // Öğrenciler için önerilen staj ve açık ilanlar
    studentInternships = allJobs.filter(j => j.status === 'Active' && (j.type === 'Internship' || j.type === 'Part-time')).slice(0, 5);
  } else if (userRole === 'Alumni') {
    // Mezunun yayınladığı ilanlar
    alumniPostings = allJobs.filter(j => j.userId === userId || j.company.toLowerCase().includes(user.name?.toLowerCase() || ''));
  } else if (userRole === 'Faculty') {
    // Akademisyenin bölüm duyuruları
    facultyAnnouncements = allNews.filter(n => n.author?.toLowerCase().includes(user.name?.toLowerCase() || '') || n.category === 'Akademik');
  }

  res.render('dashboard', {
    title: `${user.name || 'Profilim'} | Çalışma Alanı`,
    user,
    currentUser: req.user,
    role: userRole,
    studentApplications,
    studentInternships,
    alumniPostings,
    facultyAnnouncements,
    allJobs: allJobs.slice(0, 4),
    allNews: allNews.slice(0, 3)
  });
};

/**
 * GET /api/user/dashboard - JSON API for role-specific dashboard
 */
const apiDashboard = async (req, res) => {
  const userId = req.user.userId;
  const userRole = req.user.role;

  const [allJobs, allApps, allNews] = await Promise.all([
    jobPostingService.getAllJobPostings(),
    applicationService.getAllApplications(),
    announcementService.getAllAnnouncements()
  ]);

  return res.status(200).json({
    success: true,
    user: req.user,
    role: userRole,
    data: {
      myApplicationsCount: allApps.filter(a => a.applicantId === userId).length,
      availableJobsCount: allJobs.filter(j => j.status === 'Active').length,
      announcementsCount: allNews.length
    }
  });
};

module.exports = {
  showDashboard,
  apiDashboard
};
