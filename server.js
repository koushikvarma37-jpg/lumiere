/* ═══════════════════════════════════════════════
   LUMIERE — Express Server
   ═══════════════════════════════════════════════ */

const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./db');

const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profiles');
const uploadRoutes = require('./routes/upload');
const connectionRoutes = require('./routes/connections');
const opportunityRoutes = require('./routes/opportunities');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ──
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Static Files ──
app.use(express.static(path.join(__dirname, '.')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── API Routes ──
app.use('/api/auth', authRoutes);
app.use('/api/profiles', profileRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/connections', connectionRoutes);
app.use('/api/opportunities', opportunityRoutes);

// ── SPA Fallback ──
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// ── Start ──
async function start() {
    try {
        console.log('\n  ╔══════════════════════════════════════╗');
        console.log('  ║       L U M I È R E   S E R V E R    ║');
        console.log('  ╚══════════════════════════════════════╝\n');

        await initDatabase();
        console.log('  ✓ Database initialized\n');

        app.listen(PORT, () => {
            console.log('  ➜ Server running at http://localhost:' + PORT);
            console.log('  ➜ API available at  http://localhost:' + PORT + '/api\n');
            console.log('  Demo accounts (password: lumiere2026):');
            console.log('    Client:   client@lumiere.io');
            console.log('    Investor: investor@lumiere.io');
            console.log('    Talent:   valentina@lumiere.io\n');
        });
    } catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
}

start();
