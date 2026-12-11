const express = require('express')
const {
    getActiveJobs, getAllJobsAdmin, getJobById, createJob, updateJob, deleteJob,
} = require('../controllers/jobController')
const { protect, requirePermission, requireAnyPermission } = require('../middleware/auth')
const { uploadJobImage } = require('../middleware/upload')

const router = express.Router()

// Admin (ye '/:id' se PEHLE rakhna zaroori hai, warna "admin" ko id samjhega)
// (jobs ya applications me se koi bhi permission ho to staff ko closed jobs ki list milegi — applications filter ke liye bhi chahiye)
router.get(
    '/admin/all',
    protect,
    requireAnyPermission(['jobs', 'create'], ['jobs', 'edit'], ['jobs', 'delete'], ['applications', 'view']),
    getAllJobsAdmin
)

// Public
router.get('/', getActiveJobs)
router.get('/:id', getJobById)

// Admin ya permission-wala staff (cover image: form field "coverImage")
router.post('/', protect, requirePermission('jobs', 'create'), uploadJobImage, createJob)
router.patch('/:id', protect, requirePermission('jobs', 'edit'), uploadJobImage, updateJob)
router.delete('/:id', protect, requirePermission('jobs', 'delete'), deleteJob)

module.exports = router