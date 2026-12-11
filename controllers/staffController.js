const bcrypt = require('bcryptjs')
const mongoose = require('mongoose')
const Staff = require('../models/Staff')
const ActivityLog = require('../models/ActivityLog')
const {
    sanitizePermissions,
    flattenPermissions,
    getCatalogForClient,
} = require('../config/permissions')
const { logActivity } = require('../utils/activityLogger')

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD = 8

// Response me password hash kabhi nahi jaata
const publicStaff = (staff, stats) => {
    const obj = typeof staff.toObject === 'function' ? staff.toObject() : { ...staff }
    delete obj.password
    obj.permissionList = flattenPermissions(obj.permissions) // ['blog.create', 'jobs.edit', ...]
    if (stats) obj.stats = stats
    return obj
}

// GET /api/admin/permissions-catalog
const getPermissionsCatalog = (req, res) => {
    res.json(getCatalogForClient())
}

// GET /api/admin/staff — saare staff + unke permissions + kitne kaam kiye / last kab
const listStaff = async (req, res) => {
    try {
        const [staffList, activity] = await Promise.all([
            Staff.find().select('-password').sort({ createdAt: -1 }),
            ActivityLog.aggregate([
                { $match: { 'actor.role': 'staff', action: { $ne: 'login' } } },
                { $group: { _id: '$actor.id', totalActions: { $sum: 1 }, lastActionAt: { $max: '$createdAt' } } },
            ]),
        ])
        const statsById = {}
        activity.forEach((a) => { statsById[a._id] = { totalActions: a.totalActions, lastActionAt: a.lastActionAt } })

        res.json(
            staffList.map((s) =>
                publicStaff(s, statsById[String(s._id)] || { totalActions: 0, lastActionAt: null })
            )
        )
    } catch (err) {
        res.status(500).json({ message: err.message })
    }
}

// POST /api/admin/staff
// body: { name, email, password, permissions: { blog: { create: true, ... }, ... } }
const createStaff = async (req, res) => {
    try {
        const name = String(req.body.name || '').trim()
        const email = String(req.body.email || '').trim().toLowerCase()
        const password = String(req.body.password || '')

        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Name, email and password are required' })
        }
        if (!EMAIL_RE.test(email)) return res.status(400).json({ message: 'Enter a valid email' })
        if (password.length < MIN_PASSWORD) {
            return res.status(400).json({ message: `Password must be at least ${MIN_PASSWORD} characters` })
        }
        if (email === String(process.env.ADMIN_EMAIL || '').trim().toLowerCase()) {
            return res.status(400).json({ message: 'This email is reserved for the super admin' })
        }
        if (await Staff.findOne({ email })) {
            return res.status(400).json({ message: 'A staff member with this email already exists' })
        }

        const permissions = sanitizePermissions(req.body.permissions)
        const staff = await Staff.create({
            name,
            email,
            password: await bcrypt.hash(password, 10),
            permissions,
            createdBy: req.actor.name,
        })

        await logActivity(req, {
            module: 'staff',
            action: 'create',
            targetId: staff._id,
            targetTitle: `${staff.name} (${staff.email})`,
            changes: { granted: flattenPermissions(permissions) },
        })

        res.status(201).json(publicStaff(staff))
    } catch (err) {
        if (err.code === 11000) {
            return res.status(400).json({ message: 'A staff member with this email already exists' })
        }
        res.status(500).json({ message: err.message })
    }
}

// PATCH /api/admin/staff/:id
// body (sab optional): { name, email, password (reset), isActive, permissions }
const updateStaff = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(404).json({ message: 'Staff not found' })
        }
        const staff = await Staff.findById(req.params.id)
        if (!staff) return res.status(404).json({ message: 'Staff not found' })

        const changes = {}
        const { name, email, password, isActive, permissions } = req.body

        if (name !== undefined) {
            const v = String(name).trim()
            if (!v) return res.status(400).json({ message: 'Name cannot be empty' })
            if (v !== staff.name) changes.name = { from: staff.name, to: v }
            staff.name = v
        }

        if (email !== undefined) {
            const v = String(email).trim().toLowerCase()
            if (!EMAIL_RE.test(v)) return res.status(400).json({ message: 'Enter a valid email' })
            if (v === String(process.env.ADMIN_EMAIL || '').trim().toLowerCase()) {
                return res.status(400).json({ message: 'This email is reserved for the super admin' })
            }
            if (v !== staff.email) {
                if (await Staff.findOne({ email: v, _id: { $ne: staff._id } })) {
                    return res.status(400).json({ message: 'A staff member with this email already exists' })
                }
                changes.email = { from: staff.email, to: v }
                staff.email = v
            }
        }

        if (password !== undefined && password !== '') {
            if (String(password).length < MIN_PASSWORD) {
                return res.status(400).json({ message: `Password must be at least ${MIN_PASSWORD} characters` })
            }
            staff.password = await bcrypt.hash(String(password), 10)
            changes.passwordReset = true // password kabhi log nahi hota, sirf ye ki reset hua
        }

        if (isActive !== undefined) {
            const v = isActive === true || isActive === 'true'
            if (v !== staff.isActive) changes.isActive = { from: staff.isActive, to: v }
            staff.isActive = v
        }

        let permissionsChanged = false
        if (permissions !== undefined) {
            const before = flattenPermissions(staff.permissions)
            const next = sanitizePermissions(permissions)
            const after = flattenPermissions(next)
            const granted = after.filter((p) => !before.includes(p))
            const revoked = before.filter((p) => !after.includes(p))
            if (granted.length || revoked.length) {
                permissionsChanged = true
                changes.granted = granted
                changes.revoked = revoked
            }
            staff.permissions = next
            staff.markModified('permissions')
        }

        await staff.save()

        if (Object.keys(changes).length) {
            await logActivity(req, {
                module: 'staff',
                action: permissionsChanged ? 'permission_change' : 'update',
                targetId: staff._id,
                targetTitle: `${staff.name} (${staff.email})`,
                changes,
            })
        }

        res.json(publicStaff(staff))
    } catch (err) {
        if (err.code === 11000) {
            return res.status(400).json({ message: 'A staff member with this email already exists' })
        }
        res.status(500).json({ message: err.message })
    }
}

// DELETE /api/admin/staff/:id — account hat jata hai, lekin uska activity history bacha rehta hai
const deleteStaff = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(404).json({ message: 'Staff not found' })
        }
        const staff = await Staff.findById(req.params.id)
        if (!staff) return res.status(404).json({ message: 'Staff not found' })

        const title = `${staff.name} (${staff.email})`
        await staff.deleteOne()

        await logActivity(req, { module: 'staff', action: 'delete', targetId: req.params.id, targetTitle: title })
        res.json({ message: 'Staff deleted' })
    } catch (err) {
        res.status(500).json({ message: err.message })
    }
}

module.exports = { getPermissionsCatalog, listStaff, createStaff, updateStaff, deleteStaff }