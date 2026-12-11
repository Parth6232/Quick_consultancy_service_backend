const mongoose = require('mongoose')

// Audit trail: kisne, kab, kis cheez par, kya kiya.
// Actor ki details yahin snapshot ho jaati hain, isliye staff delete ho jaye
// ya item delete ho jaye tab bhi purana record poora dikhega.
const activityLogSchema = new mongoose.Schema(
    {
        actor: {
            id: { type: String, required: true }, // staff ka _id, ya super admin ke liye "admin"
            name: { type: String, default: '' },
            email: { type: String, default: '' },
            role: { type: String, enum: ['admin', 'staff'], required: true },
        },
        module: {
            type: String,
            enum: ['portfolio', 'blog', 'jobs', 'applications', 'reviews', 'staff', 'auth'],
            required: true,
        },
        // create | update | delete | status_change | permission_change | login
        action: { type: String, required: true },
        targetId: { type: String, default: '' },
        targetTitle: { type: String, default: '' }, // snapshot: item delete ho jaye tab bhi naam dikhe
        // update me: { title: { from: 'old', to: 'new' } }, long text ke liye { changed: true }
        changes: { type: Object, default: {} },
        note: { type: String, default: '' },
        ip: { type: String, default: '' },
    },
    { timestamps: { createdAt: true, updatedAt: false }, minimize: false }
)

activityLogSchema.index({ createdAt: -1 })
activityLogSchema.index({ 'actor.id': 1, createdAt: -1 })
activityLogSchema.index({ module: 1, createdAt: -1 })

module.exports = mongoose.model('ActivityLog', activityLogSchema)