// Role-based permission catalog.
// Naya module / action jodna ho to SIRF yahin add karo — validation, middleware aur
// frontend ka permission-checkbox grid (GET /api/admin/permissions-catalog) sab isi se chalte hain.

const PERMISSION_CATALOG = {
    portfolio: { label: 'Portfolio', actions: ['create', 'edit', 'delete'] },
    blog: { label: 'Blog', actions: ['create', 'edit', 'delete'] },
    jobs: { label: 'Careers (Jobs)', actions: ['create', 'edit', 'delete'] },
    applications: { label: 'Job Applications', actions: ['view', 'update', 'delete'] },
    reviews: { label: 'Reviews', actions: ['delete'] },
}

const ACTION_LABELS = {
    create: 'Add',
    edit: 'Edit',
    delete: 'Delete',
    view: 'View',
    update: 'Update status',
}

// Saari permissions false (naye staff ka default)
const emptyPermissions = () => {
    const out = {}
    for (const [mod, def] of Object.entries(PERMISSION_CATALOG)) {
        out[mod] = {}
        def.actions.forEach((a) => { out[mod][a] = false })
    }
    return out
}

// Kisi bhi input (galat/adhoora/extra keys) ko clean, poori permissions object me badalta hai.
// Sirf catalog me jo module/action hain wahi `true` ban sakte hain, baaki sab false.
const sanitizePermissions = (input) => {
    const clean = emptyPermissions()
    if (!input || typeof input !== 'object') return clean
    for (const [mod, def] of Object.entries(PERMISSION_CATALOG)) {
        const given = input[mod]
        if (!given || typeof given !== 'object') continue
        def.actions.forEach((a) => { clean[mod][a] = given[a] === true })
    }
    return clean
}

// { blog: { create: true, edit: false } } -> ['blog.create']
const flattenPermissions = (perms) => {
    const list = []
    for (const [mod, def] of Object.entries(PERMISSION_CATALOG)) {
        def.actions.forEach((a) => { if (perms?.[mod]?.[a] === true) list.push(`${mod}.${a}`) })
    }
    return list
}

const hasPermission = (perms, mod, action) => perms?.[mod]?.[action] === true

// Frontend ke liye catalog (checkbox grid banane ke kaam aata hai)
const getCatalogForClient = () => ({
    modules: Object.entries(PERMISSION_CATALOG).map(([key, def]) => ({
        key,
        label: def.label,
        actions: def.actions.map((a) => ({ key: a, label: ACTION_LABELS[a] || a })),
    })),
})

module.exports = {
    PERMISSION_CATALOG,
    emptyPermissions,
    sanitizePermissions,
    flattenPermissions,
    hasPermission,
    getCatalogForClient,
}