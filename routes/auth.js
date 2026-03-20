/* ═══════════════════════════════════════════════
   LUMIERE — Auth Routes
   ═══════════════════════════════════════════════ */

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { supabase } = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'lumiere_secret_key_2026';
const JWT_EXPIRY = '7d';

// ── Middleware: Verify JWT ──
function authMiddleware(req, res, next) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Authentication required' });
    }
    try {
        const token = header.split(' ')[1];
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
}

// ── POST /api/auth/register ──
router.post('/register', [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    body('name').trim().notEmpty(),
    body('role').isIn(['talent', 'client', 'investor'])
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { email, password, name, role } = req.body;

    // Check if email exists
    const { data: existing } = await supabase
        .from('users')
        .select('id')
        .eq('email', email)
        .single();
        
    if (existing) {
        return res.status(409).json({ error: 'Email already registered' });
    }

    try {
        const hash = await bcrypt.hash(password, 10);
        
        const { data: user, error } = await supabase
            .from('users')
            .insert({ email, password_hash: hash, role, name })
            .select('id').single();
            
        if (error) throw error;
        const userId = user.id;

        const token = jwt.sign({ id: userId, email, role, name }, JWT_SECRET, { expiresIn: JWT_EXPIRY });

        res.status(201).json({
            token,
            user: { id: userId, email, role, name }
        });
    } catch (err) {
        console.error('Register error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// ── POST /api/auth/login ──
router.post('/login', [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty()
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('email', email)
        .single();
        
    if (error || !user) {
        return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
        return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role, name: user.name },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRY }
    );

    res.json({
        token,
        user: { id: user.id, email: user.email, role: user.role, name: user.name }
    });
});

// ── GET /api/auth/me ──
router.get('/me', authMiddleware, async (req, res) => {
    const { data: user, error } = await supabase
        .from('users')
        .select('id, email, role, name, created_at')
        .eq('id', req.user.id)
        .single();
        
    if (error || !user) {
        return res.status(404).json({ error: 'User not found' });
    }
    res.json({ user });
});

module.exports = router;
module.exports.authMiddleware = authMiddleware;
module.exports.JWT_SECRET = JWT_SECRET;
