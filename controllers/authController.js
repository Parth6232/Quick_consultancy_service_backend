const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const Staff = require('../models/Staff')
const { logActivity } = require('../utils/activityLogger')
const { superAdminActor, staffActor, loadActiveStaff } = require('../middleware/auth')

const signToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '7d' })

// Staff ka client-side user object (permissions yahin se frontend ko milte hain)
const staffUser = (staff) => ({
  id: String(staff._id),
  name: staff.name,
  email: staff.email,
  role: 'staff',
  permissions: staff.permissions,
})

// POST /api/auth/register
const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' })
    }
    const existing = await User.findOne({ email: email.toLowerCase() })
    if (existing) return res.status(400).json({ message: 'An account with this email already exists' })

    const hashed = await bcrypt.hash(password, 10)
    const user = await User.create({ name, email: email.toLowerCase(), password: hashed })

    const token = signToken({ id: user._id, name: user.name, role: 'user' })
    res.status(201).json({ token, user: { name: user.name, email: user.email, role: 'user' } })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
}

// POST /api/auth/login
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' })
    }
    const user = await User.findOne({ email: email.toLowerCase() })
    if (!user) return res.status(401).json({ message: 'Invalid email or password' })

    const match = await bcrypt.compare(password, user.password)
    if (!match) return res.status(401).json({ message: 'Invalid email or password' })

    const token = signToken({ id: user._id, name: user.name, role: 'user' })
    res.json({ token, user: { name: user.name, email: user.email, role: 'user' } })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
}

// POST /api/auth/admin/login
// Ek hi login page dono ke liye:
//   1) email == ADMIN_EMAIL  -> super admin (env password)
//   2) warna Staff collection me dhundo -> staff (admin ne banaya hua)
const loginAdmin = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase()
    const password = String(req.body.password || '')
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' })
    }

    // 1) Super admin
    const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase()
    if (adminEmail && email === adminEmail) {
      if (password !== process.env.ADMIN_PASSWORD) {
        return res.status(401).json({ message: 'Invalid admin credentials' })
      }
      const token = signToken({ role: 'admin', name: 'Admin' })
      return res.json({ token, user: { name: 'Admin', role: 'admin' } })
    }

    // 2) Staff
    const staff = await Staff.findOne({ email })
    if (!staff) return res.status(401).json({ message: 'Invalid admin credentials' })

    const match = await bcrypt.compare(password, staff.password)
    if (!match) return res.status(401).json({ message: 'Invalid admin credentials' })

    if (!staff.isActive) {
      return res.status(403).json({ message: 'Your account has been disabled. Contact the admin.' })
    }

    staff.lastLoginAt = new Date()
    await staff.save()

    req.actor = staffActor(staff)
    await logActivity(req, { module: 'auth', action: 'login', targetId: staff._id, targetTitle: staff.name })

    const token = signToken({ id: staff._id, name: staff.name, role: 'staff' })
    res.json({ token, user: staffUser(staff) })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
}

// GET /api/auth/me
// Staff ke liye hamesha DB se fresh permissions — frontend isse app load par call kare
// taaki admin ne permission badli ho to UI turant update ho.
const getMe = async (req, res) => {
  try {
    if (req.user?.role === 'staff') {
      const { staff, error } = await loadActiveStaff(req)
      if (error) return res.status(error.status).json({ message: error.message })
      return res.json(staffUser(staff))
    }
    res.json(req.user)
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
}

module.exports = { registerUser, loginUser, loginAdmin, getMe }