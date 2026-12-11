const express = require('express')
const {
    getPermissionsCatalog, listStaff, createStaff, updateStaff, deleteStaff,
} = require('../controllers/staffController')
const { getActivityLogs, getActivitySummary } = require('../controllers/activityController')
const { listUsers } = require('../controllers/userController')
const { protect, adminOnly } = require('../middleware/auth')

const router = express.Router()

// Ye poora dashboard SIRF super admin (env wala admin) ke liye hai — staff ko 403 milega
router.use(protect, adminOnly)

// Permissions catalog (frontend checkbox grid iske hisaab se banta hai)
router.get('/permissions-catalog', getPermissionsCatalog)

// Staff management
router.get('/staff', listStaff)
router.post('/staff', createStaff)
router.patch('/staff/:id', updateStaff)
router.delete('/staff/:id', deleteStaff)

// Registered users (normal login wale) ki list
router.get('/users', listUsers)

// Activity log (kisne kab kya kiya)
router.get('/activity', getActivityLogs)
router.get('/activity/summary', getActivitySummary)

module.exports = router