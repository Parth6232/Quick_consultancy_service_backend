const express = require('express')
const {
    getAllPortfolio,
    getPortfolioById,
    createPortfolio,
    updatePortfolio,
    deletePortfolio,
} = require('../controllers/portfolioController')

const { protect, requirePermission } = require('../middleware/auth')
const { uploadPortfolioMedia } = require('../middleware/upload')

const router = express.Router()

// Public
router.get('/', getAllPortfolio)
router.get('/:id', getPortfolioById)

// Admin ya permission-wala staff
router.post('/', protect, requirePermission('portfolio', 'create'), uploadPortfolioMedia, createPortfolio)
router.patch('/:id', protect, requirePermission('portfolio', 'edit'), uploadPortfolioMedia, updatePortfolio)
router.delete('/:id', protect, requirePermission('portfolio', 'delete'), deletePortfolio)

module.exports = router