const mongoose = require('mongoose')
const { emptyPermissions } = require('../config/permissions')

// Staff = admin ke banaye hue sub-admins. Inhe sirf wahi kaam karne milte hain
// jinki permission admin ne di ho (portfolio/blog/jobs/applications/reviews).
const staffSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        password: { type: String, required: true }, // bcrypt hash
        // { blog: { create: true, edit: false, delete: false }, ... } — config/permissions.js dekho
        permissions: { type: Object, default: () => emptyPermissions() },
        isActive: { type: Boolean, default: true }, // false = login/kaam band (account delete kiye bina)
        createdBy: { type: String, default: 'Admin' },
        lastLoginAt: { type: Date, default: null },
    },
    { timestamps: true, minimize: false }
)

module.exports = mongoose.model('Staff', staffSchema)