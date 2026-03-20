/* ═══════════════════════════════════════════════
   LUMIERE — Opportunities Routes (Supabase)
   ═══════════════════════════════════════════════ */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { supabase } = require('../db');
const { authMiddleware } = require('./auth');

// ── GET /api/opportunities — List All Open Opportunities ──
router.get('/', async (req, res) => {
    try {
        let query = supabase
            .from('opportunities')
            .select('*, users!inner(name, role), applications(id)')
            .eq('status', 'open');

        // Filter by type
        if (req.query.type && req.query.type !== 'all') {
            query = query.eq('type', req.query.type);
        }

        // Filter by location
        if (req.query.location && req.query.location !== 'all') {
            query = query.eq('location', req.query.location);
        }

        // Gender preference filter
        if (req.query.gender && req.query.gender !== 'all') {
            query = query.in('gender_pref', [req.query.gender, 'any']);
        }

        // Search
        if (req.query.q) {
            const q = `%${req.query.q}%`;
            query = query.or(`title.ilike.${q},brand_name.ilike.${q},description.ilike.${q},category_pref.ilike.${q}`);
        }

        query = query.order('created_at', { ascending: false });

        const { data: opportunitiesRaw, error } = await query;
        if (error) throw error;

        const opportunities = opportunitiesRaw.map(o => {
            const out = {
                ...o,
                poster_name: o.users?.name,
                poster_role: o.users?.role,
                application_count: o.applications?.length || 0
            };
            delete out.users;
            delete out.applications;
            return out;
        });

        res.json({ opportunities });
    } catch (err) {
        console.error('Opportunities list error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// ── GET /api/opportunities/my/applications — My Applications (Talent) ──
router.get('/my/applications', authMiddleware, async (req, res) => {
    if (req.user.role !== 'talent') {
        return res.status(403).json({ error: 'Only talent can view applications' });
    }

    try {
        const { data: applicationsRaw, error } = await supabase
            .from('applications')
            .select('*, opportunities!inner(title, brand_name, type, location, compensation, status)')
            .eq('user_id', req.user.id)
            .order('created_at', { ascending: false });

        if (error) throw error;

        const applications = applicationsRaw.map(a => {
            const out = {
                ...a,
                opportunity_title: a.opportunities?.title,
                brand_name: a.opportunities?.brand_name,
                opportunity_type: a.opportunities?.type,
                opportunity_location: a.opportunities?.location,
                compensation: a.opportunities?.compensation,
                opportunity_status: a.opportunities?.status
            };
            delete out.opportunities;
            return out;
        });

        res.json({ applications });
    } catch (err) {
        console.error('My applications error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// ── GET /api/opportunities/my/posted — My Posted Opportunities (Client/Investor) ──
router.get('/my/posted', authMiddleware, async (req, res) => {
    if (req.user.role === 'talent') {
        return res.status(403).json({ error: 'Talent cannot post opportunities' });
    }

    try {
        const { data: opportunitiesRaw, error } = await supabase
            .from('opportunities')
            .select('*, applications(*, users!inner(name), profiles(avatar_url, category, location))')
            .eq('posted_by', req.user.id)
            .order('created_at', { ascending: false });

        if (error) throw error;

        const opportunities = opportunitiesRaw.map(o => {
            const applications = (o.applications || []).map(a => {
                const out = {
                    ...a,
                    applicant_name: a.users?.name,
                    avatar_url: a.profiles?.avatar_url || null,
                    category: a.profiles?.category || null,
                    model_location: a.profiles?.location || null
                };
                delete out.users;
                delete out.profiles;
                return out;
            });

            applications.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

            return {
                ...o,
                applications
            };
        });

        res.json({ opportunities });
    } catch (err) {
        console.error('My posted opportunities error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// ── GET /api/opportunities/:id — Single Opportunity ──
router.get('/:id', async (req, res) => {
    try {
        const { data: oppRaw, error } = await supabase
            .from('opportunities')
            .select('*, users!inner(name, role), applications(id)')
            .eq('id', req.params.id)
            .single();

        if (error || !oppRaw) {
            return res.status(404).json({ error: 'Opportunity not found' });
        }

        const opportunity = {
            ...oppRaw,
            poster_name: oppRaw.users?.name,
            poster_role: oppRaw.users?.role,
            application_count: oppRaw.applications?.length || 0
        };
        delete opportunity.users;
        delete opportunity.applications;

        res.json({ opportunity });
    } catch (err) {
        console.error('Opportunity get error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// ── POST /api/opportunities — Create Opportunity (Client/Investor only) ──
router.post('/', authMiddleware, [
    body('title').trim().notEmpty(),
    body('type').isIn(['campaign', 'casting', 'ad', 'investment', 'sponsorship', 'collaboration']),
    body('description').trim().notEmpty()
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    if (req.user.role === 'talent') {
        return res.status(403).json({ error: 'Only clients and investors can post opportunities' });
    }

    try {
        const { title, type, brand_name, description, requirements, location, compensation, deadline, gender_pref, category_pref } = req.body;

        const { data: oppRaw, error } = await supabase
            .from('opportunities')
            .insert({
                posted_by: req.user.id,
                title, type,
                brand_name: brand_name || req.user.name,
                description,
                requirements: requirements || '',
                location: location || '',
                compensation: compensation || '',
                deadline: deadline || null,
                gender_pref: gender_pref || 'any',
                category_pref: category_pref || ''
            })
            .select('*, users!inner(name)')
            .single();

        if (error) throw error;

        const opportunity = { ...oppRaw, poster_name: oppRaw.users?.name };
        delete opportunity.users;

        res.status(201).json({ opportunity });
    } catch (err) {
        console.error('Opportunity create error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// ── POST /api/opportunities/:id/apply — Apply to Opportunity (Talent only) ──
router.post('/:id/apply', authMiddleware, [
    body('cover_note').optional().trim()
], async (req, res) => {
    if (req.user.role !== 'talent') {
        return res.status(403).json({ error: 'Only talent can apply to opportunities' });
    }

    try {
        const { data: opp, error: oppErr } = await supabase
            .from('opportunities')
            .select('id, title, brand_name')
            .eq('id', req.params.id)
            .eq('status', 'open')
            .single();

        if (oppErr || !opp) {
            return res.status(404).json({ error: 'Opportunity not found or closed' });
        }

        // Check if already applied
        const { data: existing } = await supabase
            .from('applications')
            .select('id')
            .eq('opportunity_id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (existing) {
            return res.status(409).json({ error: 'You have already applied to this opportunity' });
        }

        const { data: newApp, error: appErr } = await supabase
            .from('applications')
            .insert({
                opportunity_id: req.params.id,
                user_id: req.user.id,
                cover_note: req.body.cover_note || ''
            })
            .select('id')
            .single();

        if (appErr) throw appErr;

        res.status(201).json({
            application: {
                id: newApp.id,
                opportunity_id: parseInt(req.params.id),
                opportunity_title: opp.title,
                brand_name: opp.brand_name,
                status: 'pending'
            }
        });
    } catch (err) {
        console.error('Application error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// ── PUT /api/opportunities/:oppId/applications/:appId — Update Application Status ──
router.put('/:oppId/applications/:appId', authMiddleware, [
    body('status').isIn(['shortlisted', 'accepted', 'declined'])
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    try {
        const { data: opp, error: oppErr } = await supabase
            .from('opportunities')
            .select('id')
            .eq('id', req.params.oppId)
            .eq('posted_by', req.user.id)
            .single();

        if (oppErr || !opp) {
            return res.status(403).json({ error: 'Not your opportunity' });
        }

        const { data: app, error: appErr } = await supabase
            .from('applications')
            .select('id')
            .eq('id', req.params.appId)
            .eq('opportunity_id', req.params.oppId)
            .single();

        if (appErr || !app) {
            return res.status(404).json({ error: 'Application not found' });
        }

        const { data: updated, error: updateErr } = await supabase
            .from('applications')
            .update({ status: req.body.status })
            .eq('id', req.params.appId)
            .select('*')
            .single();

        if (updateErr) throw updateErr;

        res.json({ application: updated });
    } catch (err) {
        console.error('Application update error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
