const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')
const Staff = require('../models/Staff')
const { hasPermission } = require('../config/permissions')

const protect = (req, res, next) => {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Not authorized, please log in' })
  }
  try {
    const token = header.split(' ')[1]
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    req.user = decoded
    next()
  } catch (err) {
    res.status(401).json({ message: 'Invalid or expired session, please log in again' })
  }
}

// Login ho to user pehchan lo, na ho (ya token galat/expired ho) to bhi request ko rok'o mat.
// Public pages (jaise blog) me "is user ne like kiya hai ya nahi" batane ke liye use hota hai.
const optionalAuth = (req, res, next) => {
  const header = req.headers.authorization
  if (header && header.startsWith('Bearer ')) {
    try {
      req.user = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET)
    } catch (err) {
      // galat token => anonymous visitor ki tarah aage badho
    }
  }
  next()
}

// "actor" = jo banda abhi kaam kar raha hai. Activity log me yahi save hota hai.
const superAdminActor = () => ({
  id: 'admin',
  name: 'Admin',
  email: process.env.ADMIN_EMAIL || '',
  role: 'admin',
})

const staffActor = (staff) => ({
  id: String(staff._id),
  name: staff.name,
  email: staff.email,
  role: 'staff',
})

// Sirf SUPER ADMIN (env wala admin): staff management, activity dashboard
const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' })
  }
  req.actor = superAdminActor()
  next()
}

// Staff ko DB se fresh load karta hai (token me permissions nahi rakhte), isliye admin ne
// permission hata di ya account disable kiya to turant effect hota hai — token expire hone ka wait nahi.
// Return: { staff } ya { error: { status, message } }
const loadActiveStaff = async (req) => {
  const id = req.user?.id
  if (!id || !mongoose.isValidObjectId(id)) {
    return { error: { status: 401, message: 'Invalid session, please log in again' } }
  }
  const staff = await Staff.findById(id).select('-password')
  if (!staff) return { error: { status: 401, message: 'Staff account no longer exists' } }
  if (!staff.isActive) return { error: { status: 403, message: 'Your account has been disabled. Contact the admin.' } }
  return { staff }
}

// requirePermission('blog', 'create') — super admin ko hamesha allow, staff ko sirf agar permission di gayi ho.
// Hamesha `protect` ke BAAD lagana.
const requirePermission = (mod, action) => async (req, res, next) => {
  try {
    if (req.user?.role === 'admin') {
      req.actor = superAdminActor()
      return next()
    }
    if (req.user?.role === 'staff') {
      const { staff, error } = await loadActiveStaff(req)
      if (error) return res.status(error.status).json({ message: error.message })
      if (!hasPermission(staff.permissions, mod, action)) {
        return res.status(403).json({ message: `You don't have permission to ${action} ${mod}` })
      }
      req.actor = staffActor(staff)
      req.staff = staff
      return next()
    }
    return res.status(403).json({ message: 'Admin or staff access required' })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
}

// requireAnyPermission(['jobs','create'], ['applications','view']) — inme se KOI EK bhi ho to allow
// (jaise jobs ki "admin/all" list, jo jobs ya applications dono wale staff ko chahiye)
const requireAnyPermission = (...pairs) => async (req, res, next) => {
  try {
    if (req.user?.role === 'admin') {
      req.actor = superAdminActor()
      return next()
    }
    if (req.user?.role === 'staff') {
      const { staff, error } = await loadActiveStaff(req)
      if (error) return res.status(error.status).json({ message: error.message })
      if (!pairs.some(([mod, action]) => hasPermission(staff.permissions, mod, action))) {
        return res.status(403).json({ message: "You don't have permission to access this" })
      }
      req.actor = staffActor(staff)
      req.staff = staff
      return next()
    }
    return res.status(403).json({ message: 'Admin or staff access required' })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
}

module.exports = {
  protect,
  optionalAuth,
  adminOnly,
  requirePermission,
  requireAnyPermission,
  superAdminActor,
  staffActor,
  loadActiveStaff,
}