/* ═══════════════════════════════════════════════
   LUMIERE — Upload Routes (Supabase)
   ═══════════════════════════════════════════════ */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { supabase } = require('../db');
const { authMiddleware } = require('./auth');

// ── Multer Config ──
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '..', 'uploads'));
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        const name = 'lumiere_' + Date.now() + '_' + Math.round(Math.random() * 1000) + ext;
        cb(null, name);
    }
});

const fileFilter = (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
    if (allowed.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Only JPEG, PNG, WebP, and AVIF images are allowed'), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

// ── POST /api/upload — Single Image Upload ──
router.post('/', authMiddleware, upload.single('image'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No image file provided' });
    }

    const url = '/uploads/' + req.file.filename;
    res.status(201).json({ url, filename: req.file.filename });
});

// ── POST /api/upload/portfolio/:profileId — Add to Portfolio ──
router.post('/portfolio/:profileId', authMiddleware, upload.single('image'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No image file provided' });
    }

    try {
        const { data: profile, error: profErr } = await supabase
            .from('profiles')
            .select('id')
            .eq('id', req.params.profileId)
            .eq('user_id', req.user.id)
            .single();

        if (profErr || !profile) {
            return res.status(403).json({ error: 'Not your profile' });
        }

        const url = '/uploads/' + req.file.filename;
        const sortOrder = req.body.sort_order || 0;

        const { data: image, error: imgErr } = await supabase
            .from('portfolio_images')
            .insert({ profile_id: req.params.profileId, image_url: url, sort_order: sortOrder })
            .select('id')
            .single();

        if (imgErr) throw imgErr;

        res.status(201).json({ id: image.id, image_url: url, sort_order: sortOrder });
    } catch (err) {
        console.error('Portfolio upload error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// Error handler for multer
router.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({ error: 'File too large. Maximum size is 10MB.' });
        }
        return res.status(400).json({ error: err.message });
    }
    if (err) {
        return res.status(400).json({ error: err.message });
    }
    next();
});

module.exports = router;
