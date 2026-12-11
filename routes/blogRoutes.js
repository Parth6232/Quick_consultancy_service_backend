const express = require('express')
const {
    getAllBlogs,
    getBlogById,
    createBlog,
    updateBlog,
    deleteBlog,
    likeBlog,
    addComment,
} = require('../controllers/blogController')

const { protect, optionalAuth, requirePermission } = require('../middleware/auth')
const { uploadBlogImage } = require('../middleware/upload')

const router = express.Router()

// Public (login ho to "likedByUser" bhi milta hai)
router.get('/', optionalAuth, getAllBlogs)
router.get('/:id', optionalAuth, getBlogById)

// Admin ya permission-wala staff
router.post('/', protect, requirePermission('blog', 'create'), uploadBlogImage, createBlog)
router.patch('/:id', protect, requirePermission('blog', 'edit'), uploadBlogImage, updateBlog)
router.delete('/:id', protect, requirePermission('blog', 'delete'), deleteBlog)

// Logged-in users (admin bhi)
router.post('/:id/like', protect, likeBlog) // toggle: like / unlike
router.post('/:id/comment', protect, addComment)

module.exports = router