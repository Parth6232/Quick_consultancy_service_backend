const User = require('../models/User')

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// GET /api/admin/users?search=&page=1&limit=20
// Normal login/register wale saare users (password kabhi response me nahi jaata)
const listUsers = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1)
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100)
        const search = String(req.query.search || '').trim()

        const filter = {}
        if (search) {
            const rx = new RegExp(escapeRegex(search), 'i')
            filter.$or = [{ name: rx }, { email: rx }]
        }

        const [users, total, totalAll] = await Promise.all([
            User.find(filter)
                .select('-password')
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            User.countDocuments(filter),
            User.countDocuments(),
        ])

        res.json({
            users,
            total,          // current search ke hisaab se
            totalAll,       // poore registered users
            page,
            pages: Math.max(Math.ceil(total / limit), 1),
        })
    } catch (err) {
        res.status(500).json({ message: err.message })
    }
}

module.exports = { listUsers }