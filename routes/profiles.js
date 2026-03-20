/* ═══════════════════════════════════════════════
   LUMIERE — Profile Routes (Supabase)
   ═══════════════════════════════════════════════ */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { supabase } = require('../db');
const { authMiddleware } = require('./auth');

// ── GET /api/profiles — List & Search ──
router.get('/', async (req, res) => {
    try {
        let query = supabase.from('profiles').select('*, users!inner(name, email), portfolio_images(id, image_url, sort_order)', { count: 'exact' });

        // Gender filter
        if (req.query.gender && req.query.gender !== 'all') {
            query = query.eq('gender', req.query.gender);
        }

        // Category filter
        if (req.query.category && req.query.category !== 'all') {
            query = query.eq('category', req.query.category);
        }

        // Location filter
        if (req.query.location && req.query.location !== 'all') {
            query = query.eq('location', req.query.location);
        }

        // Min height filter
        if (req.query.minHeight && parseInt(req.query.minHeight) > 150) {
            query = query.gte('height', parseInt(req.query.minHeight));
        }

        // Keyword search
        if (req.query.q) {
            const q = `%${req.query.q}%`;
            query = query.or(`category.ilike.${q},location.ilike.${q},bio.ilike.${q},keywords.ilike.${q}`);
        }

        query = query.order('created_at', { ascending: false });

        // Pagination
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const offset = (page - 1) * limit;
        query = query.range(offset, offset + limit - 1);

        const { data: profilesRaw, count, error } = await query;
        if (error) throw error;

        // Flatten nested relations to match original API
        const profiles = profilesRaw.map(p => {
            const out = { ...p, name: p.users?.name, email: p.users?.email, portfolio: p.portfolio_images || [] };
            out.portfolio.sort((a, b) => a.sort_order - b.sort_order);
            delete out.users;
            delete out.portfolio_images;
            return out;
        });

        res.json({
            profiles,
            pagination: { page, limit, total: count || 0, pages: Math.ceil((count || 0) / limit) }
        });
    } catch (err) {
        console.error('Profile list error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// ── GET /api/profiles/:id — Single Profile ──
router.get('/:id', async (req, res) => {
    try {
        const { data: profileRaw, error } = await supabase
            .from('profiles')
            .select('*, users!inner(name, email), portfolio_images(id, image_url, sort_order)')
            .eq('id', req.params.id)
            .single();

        if (error || !profileRaw) {
            return res.status(404).json({ error: 'Profile not found' });
        }

        const profile = { 
            ...profileRaw, 
            name: profileRaw.users?.name, 
            email: profileRaw.users?.email,
            portfolio: profileRaw.portfolio_images || []
        };
        profile.portfolio.sort((a, b) => a.sort_order - b.sort_order);
        delete profile.users;
        delete profile.portfolio_images;

        res.json({ profile });
    } catch (err) {
        console.error('Profile get error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// ── POST /api/profiles — Create Profile ──
router.post('/', authMiddleware, [
    body('category').optional().trim(),
    body('location').optional().trim(),
    body('gender').optional().isIn(['male', 'female']),
    body('height').optional().isInt({ min: 100, max: 250 }),
    body('bio').optional().trim()
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    if (req.user.role !== 'talent') {
        return res.status(403).json({ error: 'Only talent accounts can create profiles' });
    }

    try {
        // Check if already has profile
        const { data: existing } = await supabase
            .from('profiles')
            .select('id')
            .eq('user_id', req.user.id)
            .single();

        if (existing) {
            return res.status(409).json({ error: 'Profile already exists', profileId: existing.id });
        }

        const { category, location, gender, height, bust, waist, hips, shoe, agency, agency_status, bio, avatar_url, keywords } = req.body;

        const { data: newProfile, error: insertError } = await supabase
            .from('profiles')
            .insert({
                user_id: req.user.id,
                category: category || 'Editorial',
                location: location || '',
                gender: gender || 'female',
                height: height || 170,
                bust: bust || 80,
                waist: waist || 60,
                hips: hips || 88,
                shoe: shoe || 39,
                agency: agency || null,
                agency_status: agency_status || 'freelance',
                bio: bio || '',
                avatar_url: avatar_url || '',
                keywords: keywords || ''
            })
            .select('*, users!inner(name, email)')
            .single();

        if (insertError) throw insertError;

        const profile = { 
            ...newProfile, 
            name: newProfile.users?.name, 
            email: newProfile.users?.email 
        };
        delete profile.users;

        res.status(201).json({ profile });
    } catch (err) {
        console.error('Profile create error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// ── PUT /api/profiles/:id — Update Profile ──
router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const { data: existing, error: findError } = await supabase
            .from('profiles')
            .select('user_id')
            .eq('id', req.params.id)
            .single();

        if (findError || !existing) {
            return res.status(404).json({ error: 'Profile not found' });
        }

        if (existing.user_id !== req.user.id) {
            return res.status(403).json({ error: 'Not your profile' });
        }

        const fields = ['category', 'location', 'gender', 'height', 'bust', 'waist', 'hips', 'shoe', 'agency', 'agency_status', 'bio', 'avatar_url', 'keywords'];
        const updates = { updated_at: new Date().toISOString() };
        let hasUpdates = false;

        fields.forEach(field => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
                hasUpdates = true;
            }
        });

        if (!hasUpdates) {
            return res.status(400).json({ error: 'No fields to update' });
        }

        const { data: updatedRaw, error: updateError } = await supabase
            .from('profiles')
            .update(updates)
            .eq('id', req.params.id)
            .select('*, users!inner(name, email)')
            .single();

        if (updateError) throw updateError;

        const updated = { 
            ...updatedRaw, 
            name: updatedRaw.users?.name, 
            email: updatedRaw.users?.email 
        };
        delete updated.users;

        res.json({ profile: updated });
    } catch (err) {
        console.error('Profile update error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
