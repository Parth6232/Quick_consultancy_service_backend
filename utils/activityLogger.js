const ActivityLog = require('../models/ActivityLog')

const MAX_TEXT = 120

const shrink = (value) => {
    if (Array.isArray(value)) value = value.join(', ')
    if (typeof value === 'string' && value.length > MAX_TEXT) return value.slice(0, MAX_TEXT) + '…'
    return value === undefined ? null : value
}

// before/after ke beech jo fields badli unka { from, to } banata hai.
// longFields (content/description jaise bade text) ke liye sirf { changed: true } — log halka rahe.
const diffFields = (before, after, fields, longFields = []) => {
    const changes = {}
    fields.forEach((f) => {
        const a = before?.[f]
        const b = after?.[f]
        if (JSON.stringify(a) === JSON.stringify(b)) return
        changes[f] = longFields.includes(f) ? { changed: true } : { from: shrink(a), to: shrink(b) }
    })
    return changes
}

// Activity save karta hai. KABHI throw nahi karta — log fail hone se asli kaam (blog save etc.) na ruke.
// req.actor middleware/auth.js (requirePermission / adminOnly) set karta hai.
const logActivity = async (req, { module, action, targetId = '', targetTitle = '', changes = {}, note = '' }) => {
    try {
        const actor = req.actor
        if (!actor) return
        await ActivityLog.create({
            actor: { id: actor.id, name: actor.name, email: actor.email, role: actor.role },
            module,
            action,
            targetId: targetId ? String(targetId) : '',
            targetTitle: String(targetTitle || '').slice(0, 200),
            changes,
            note,
            ip: req.ip || '',
        })
    } catch (err) {
        console.error('Activity log failed:', err.message)
    }
}

module.exports = { logActivity, diffFields }