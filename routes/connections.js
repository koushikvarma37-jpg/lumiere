/* ═══════════════════════════════════════════════
   LUMIERE — Connection Routes (Supabase)
   ═══════════════════════════════════════════════ */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { supabase } = require('../db');
const { authMiddleware } = require('./auth');

// ── POST /api/connections — Send Connection Request ──
router.post('/', authMiddleware, [
    body('to_user_id').isInt(),
    body('type').isIn(['booking', 'message', 'backing', 'representation']),
    body('message').optional().trim()
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { to_user_id, type, message } = req.body;

    if (parseInt(to_user_id) === parseInt(req.user.id)) {
        return res.status(400).json({ error: 'Cannot connect with yourself' });
    }

    try {
        // Check target exists
        const { data: target, error: targetError } = await supabase
            .from('users')
            .select('id, name')
            .eq('id', to_user_id)
            .single();

        if (targetError || !target) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Check for duplicate pending request
        const { data: existing } = await supabase
            .from('connections')
            .select('id')
            .eq('from_user_id', req.user.id)
            .eq('to_user_id', to_user_id)
            .eq('type', type)
            .eq('status', 'pending')
            .single();

        if (existing) {
            return res.status(409).json({ error: 'You already have a pending request of this type' });
        }

        const { data: newConn, error: insertError } = await supabase
            .from('connections')
            .insert({
                from_user_id: req.user.id,
                to_user_id,
                type,
                message: message || ''
            })
            .select('id')
            .single();

        if (insertError) throw insertError;

        res.status(201).json({
            connection: {
                id: newConn.id,
                from_user_id: req.user.id,
                to_user_id: parseInt(to_user_id),
                type,
                message: message || '',
                status: 'pending',
                target_name: target.name
            }
        });
    } catch (err) {
        console.error('Connection create error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// ── GET /api/connections — List My Connections ──
router.get('/', authMiddleware, async (req, res) => {
    try {
        const direction = req.query.direction || 'all'; // incoming, outgoing, all

        let incoming = [];
        let outgoing = [];

        if (direction === 'all' || direction === 'incoming') {
            const { data: incData, error: incError } = await supabase
                .from('connections')
                .select('*, users!connections_from_user_id_fkey(name, email, role)')
                .eq('to_user_id', req.user.id)
                .order('created_at', { ascending: false });

            if (!incError && incData) {
                incoming = incData.map(c => {
                    const out = {
                        ...c,
                        from_name: c.users?.name,
                        from_email: c.users?.email,
                        from_role: c.users?.role
                    };
                    delete out.users;
                    return out;
                });
            }
        }

        if (direction === 'all' || direction === 'outgoing') {
            const { data: outData, error: outError } = await supabase
                .from('connections')
                .select('*, users!connections_to_user_id_fkey(name, email, role)')
                .eq('from_user_id', req.user.id)
                .order('created_at', { ascending: false });

            if (!outError && outData) {
                outgoing = outData.map(c => {
                    const out = {
                        ...c,
                        to_name: c.users?.name,
                        to_email: c.users?.email,
                        to_role: c.users?.role
                    };
                    delete out.users;
                    return out;
                });
            }
        }

        res.json({ incoming, outgoing });
    } catch (err) {
        console.error('Connection list error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// ── PUT /api/connections/:id — Accept/Decline ──
router.put('/:id', authMiddleware, [
    body('status').isIn(['accepted', 'declined'])
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    try {
        const { data: connection, error: connErr } = await supabase
            .from('connections')
            .select('*')
            .eq('id', req.params.id)
            .single();

        if (connErr || !connection) {
            return res.status(404).json({ error: 'Connection not found' });
        }

        // Only the receiving user can accept/decline
        if (connection.to_user_id !== req.user.id) {
            return res.status(403).json({ error: 'Only the receiver can accept or decline' });
        }

        if (connection.status !== 'pending') {
            return res.status(400).json({ error: 'Connection already ' + connection.status });
        }

        const { data: updated, error: updateErr } = await supabase
            .from('connections')
            .update({ status: req.body.status })
            .eq('id', req.params.id)
            .select('*')
            .single();

        if (updateErr) throw updateErr;

        res.json({ connection: updated });
    } catch (err) {
        console.error('Connection update error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
