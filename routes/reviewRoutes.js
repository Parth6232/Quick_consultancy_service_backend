const express = require('express')
const { getReviews, createReview, deleteReview } = require('../controllers/reviewController')
const { protect, requirePermission } = require('../middleware/auth')

const router = express.Router()

router.get('/', getReviews)
router.post('/', protect, createReview)
router.delete('/:id', protect, requirePermission('reviews', 'delete'), deleteReview)

module.exports = router