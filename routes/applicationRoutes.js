const express = require('express')
const {
    applyToJob, getApplications, getApplicationById, updateApplicationStatus, deleteApplication,
} = require('../controllers/applicationController')
const { protect, requirePermission } = require('../middleware/auth')
const { uploadResume } = require('../middleware/upload')

const router = express.Router()

// Public: koi bhi apply kar sakta hai (login zaroori nahi)
router.post('/apply/:jobId', uploadResume, applyToJob)

// Admin ya permission-wala staff
router.get('/', protect, requirePermission('applications', 'view'), getApplications)
router.get('/:id', protect, requirePermission('applications', 'view'), getApplicationById)
router.patch('/:id/status', protect, requirePermission('applications', 'update'), updateApplicationStatus)
router.delete('/:id', protect, requirePermission('applications', 'delete'), deleteApplication)

module.exports = router