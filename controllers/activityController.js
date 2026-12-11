const ActivityLog = require('../models/ActivityLog')

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// GET /api/admin/activity
// Filters (sab optional): ?module=blog&action=delete&actor=<staffId|admin>&from=2026-12-01&to=2026-12-11&q=gst&page=1&limit=20
// Response: { logs, total, page, pages }
const getActivityLogs = async (req, res) => {
    try {
        const { module: mod, action, actor, from, to, q } = req.query
        const page = Math.max(parseInt(req.query.page) || 1, 1)
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100)

        const filter = {}
        if (mod) filter.module = mod
        if (action) filter.action = action
        if (actor) filter['actor.id'] = actor

        if (from || to) {
            filter.createdAt = {}
            if (from) {
                const d = new Date(from)
                if (!isNaN(d)) filter.createdAt.$gte = d
            }
            if (to) {
                const d = new Date(to)
                if (!isNaN(d)) {
                    // "to" sirf date ho (2026-12-11) to us poore din tak include karo
                    if (/^\d{4}-\d{2}-\d{2}$/.test(String(to))) d.setUTCHours(23, 59, 59, 999)
                    filter.createdAt.$lte = d
                }
            }
            if (!Object.keys(filter.createdAt).length) delete filter.createdAt
        }

        if (q && String(q).trim()) {
            const rx = new RegExp(escapeRegex(String(q).trim()), 'i')
            filter.$or = [{ targetTitle: rx }, { 'actor.name': rx }, { 'actor.email': rx }]
        }

        const [logs, total] = await Promise.all([
            ActivityLog.find(filter)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            ActivityLog.countDocuments(filter),
        ])

        res.json({ logs, total, page, pages: Math.ceil(total / limit) || 1 })
    } catch (err) {
        res.status(500).json({ message: err.message })
    }
}

// GET /api/admin/activity/summary?days=30&tzOffset=-330
// Dashboard cards ke liye. (login events count me nahi gine jaate)
// tzOffset = browser ka new Date().getTimezoneOffset() (India = -330), taaki "aaj" sahi din se gine.
// Response: {
//   totals: { today, last7Days, last30Days },
//   byModule: [{ module, action, count }],
//   byActor: [{ id, name, email, role, total, lastActionAt, modules: { blog: 3, jobs: 1 } }]
// }
const getActivitySummary = async (req, res) => {
    try {
        const days = Math.min(Math.max(parseInt(req.query.days) || 30, 1), 365)
        const tzOffset = Number.isFinite(Number(req.query.tzOffset)) ? Number(req.query.tzOffset) : 0

        const DAY = 24 * 60 * 60 * 1000
        const now = Date.now()
        const localNow = now - tzOffset * 60 * 1000
        const startOfTodayUtc = Math.floor(localNow / DAY) * DAY + tzOffset * 60 * 1000

        const since = new Date(now - days * DAY)
        const base = { action: { $ne: 'login' } }

        const [today, last7, last30, byModule, byActorRaw] = await Promise.all([
            ActivityLog.countDocuments({ ...base, createdAt: { $gte: new Date(startOfTodayUtc) } }),
            ActivityLog.countDocuments({ ...base, createdAt: { $gte: new Date(now - 7 * DAY) } }),
            ActivityLog.countDocuments({ ...base, createdAt: { $gte: new Date(now - 30 * DAY) } }),
            ActivityLog.aggregate([
                { $match: { ...base, createdAt: { $gte: since } } },
                { $group: { _id: { module: '$module', action: '$action' }, count: { $sum: 1 } } },
                { $sort: { '_id.module': 1, '_id.action': 1 } },
            ]),
            ActivityLog.aggregate([
                { $match: { ...base, createdAt: { $gte: since } } },
                { $sort: { createdAt: -1 } },
                {
                    $group: {
                        _id: { id: '$actor.id', module: '$module' },
                        count: { $sum: 1 },
                        lastActionAt: { $max: '$createdAt' },
                        name: { $first: '$actor.name' },
                        email: { $first: '$actor.email' },
                        role: { $first: '$actor.role' },
                    },
                },
            ]),
        ])

        const actors = {}
        byActorRaw.forEach((r) => {
            const id = r._id.id
            if (!actors[id]) {
                actors[id] = { id, name: r.name, email: r.email, role: r.role, total: 0, lastActionAt: null, modules: {} }
            }
            actors[id].total += r.count
            actors[id].modules[r._id.module] = r.count
            if (!actors[id].lastActionAt || r.lastActionAt > actors[id].lastActionAt) {
                actors[id].lastActionAt = r.lastActionAt
            }
        })

        res.json({
            days,
            totals: { today, last7Days: last7, last30Days: last30 },
            byModule: byModule.map((r) => ({ module: r._id.module, action: r._id.action, count: r.count })),
            byActor: Object.values(actors).sort((a, b) => b.total - a.total),
        })
    } catch (err) {
        res.status(500).json({ message: err.message })
    }
}

module.exports = { getActivityLogs, getActivitySummary }