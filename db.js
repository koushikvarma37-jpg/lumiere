/* ═══════════════════════════════════════════════
   LUMIERE — Database Module (Supabase)
   ═══════════════════════════════════════════════ */

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const bcrypt = require('bcryptjs');

// Init Supabase client
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error('Missing SUPABASE_URL or SUPABASE_KEY in environment variables.');
    process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function initDatabase() {
    console.log('Connecting to Supabase...');

    // Check if we need to seed
    const { count, error } = await supabase
        .from('users')
        .select('*', { count: 'exact', head: true });

    if (error) {
        console.error('Failed to connect to Supabase database:', error.message);
        return supabase;
    }

    if (count === 0) {
        console.log('Database empty. Seeding demo data...');
        await seedDemoData();
    }

    return supabase;
}

async function seedDemoData() {
    const demoPassword = await bcrypt.hash('lumiere2026', 10);

    const models = [
        {
            email: 'valentina@lumiere.io', name: 'Valentina Rossi', role: 'talent',
            category: 'High Fashion', location: 'Milan', gender: 'female',
            height: 178, bust: 82, waist: 60, hips: 88, shoe: 40,
            agency: 'Elite Model Management', agency_status: 'signed',
            bio: 'Valentina embodies the quiet elegance of Italian minimalism. With three seasons on the Milan runway circuit and a Vogue Italia editorial, she brings an effortless gravitas to every campaign she touches.',
            avatar_url: '/images/hero_model.png',
            keywords: 'editorial,runway,italian,brunette,elegant'
        },
        {
            email: 'oliver@lumiere.io', name: 'Oliver Strand', role: 'talent',
            category: 'Editorial', location: 'New York', gender: 'male',
            height: 188, bust: 99, waist: 78, hips: 92, shoe: 44,
            agency: 'Wilhelmina', agency_status: 'signed',
            bio: "Oliver's angular features and brooding intensity have made him a fixture in menswear campaigns. His portfolio includes collaborations with Dior Homme, Bottega Veneta, and a solo GQ cover.",
            avatar_url: '/images/model_1.png',
            keywords: 'menswear,editorial,angular,intense,tall'
        },
        {
            email: 'margaux@lumiere.io', name: 'Margaux Delacroix', role: 'talent',
            category: 'Editorial', location: 'Paris', gender: 'female',
            height: 175, bust: 80, waist: 58, hips: 86, shoe: 39,
            agency: 'Next Models', agency_status: 'signed',
            bio: "Margaux channels the spirit of French new wave cinema — mysterious, sharp, unapologetically feminine. Her editorial work for Numéro and AnOther have established her as one of Paris's most compelling new faces.",
            avatar_url: '/images/model_2.png',
            keywords: 'editorial,french,cheekbones,sharp,sleek'
        },
        {
            email: 'aria@lumiere.io', name: 'Aria Wilde', role: 'talent',
            category: 'Commercial', location: 'London', gender: 'female',
            height: 172, bust: 84, waist: 62, hips: 90, shoe: 38,
            agency: null, agency_status: 'freelance',
            bio: "Aria's freckle-dusted face and untamed curls make her instantly recognizable. She bridges the gap between editorial edge and commercial warmth, making her the face brands didn't know they needed.",
            avatar_url: '/images/model_3.png',
            keywords: 'freckles,curly,natural,commercial,warm,blonde'
        },
        {
            email: 'rafael@lumiere.io', name: 'Rafael Mendes', role: 'talent',
            category: 'Fitness', location: 'New York', gender: 'male',
            height: 185, bust: 102, waist: 82, hips: 94, shoe: 43,
            agency: 'Storm Models', agency_status: 'signed',
            bio: "Rafael's commanding presence and sculptural physique have made him the go-to face for athletic luxury. His work spans sportswear campaigns to high-fashion crossover editorials for L'Officiel Hommes.",
            avatar_url: '/images/model_4.png',
            keywords: 'fitness,athletic,beard,muscular,intense'
        },
        {
            email: 'yuki@lumiere.io', name: 'Yuki Tanaka', role: 'talent',
            category: 'High Fashion', location: 'Tokyo', gender: 'female',
            height: 174, bust: 78, waist: 58, hips: 85, shoe: 37,
            agency: 'IMG Models', agency_status: 'signed',
            bio: "Yuki possesses that rare ability to transform in front of the camera — from porcelain delicacy to fierce editorial power in one click. She has walked for Issey Miyake, Comme des Garçons, and Chanel.",
            avatar_url: '/images/model_5.png',
            keywords: 'high fashion,asian,elegant,straight hair,porcelain'
        },
        {
            email: 'amara@lumiere.io', name: 'Amara Osei', role: 'talent',
            category: 'Runway', location: 'London', gender: 'female',
            height: 180, bust: 82, waist: 60, hips: 89, shoe: 41,
            agency: null, agency_status: 'freelance',
            bio: "Amara's striking bone structure and commanding runway walk have turned heads from Lagos Fashion Week to London. She is the emerging face that investors are watching — raw, powerful, and undeniably next.",
            avatar_url: '/images/model_6.png',
            keywords: 'runway,striking,short hair,statement,emerging,earrings'
        },
        {
            email: 'luca@lumiere.io', name: 'Luca Moretti', role: 'talent',
            category: 'Editorial', location: 'Milan', gender: 'male',
            height: 183, bust: 96, waist: 76, hips: 90, shoe: 43,
            agency: 'The Society', agency_status: 'signed',
            bio: "Luca brings a rebellious, James Dean energy to Italian fashion. His leather-jacket-and-cigarette aesthetic has landed him campaigns for Saint Laurent and Celine, plus a feature in i-D magazine.",
            avatar_url: '/images/model_7.png',
            keywords: 'editorial,rebel,leather,messy hair,angular,young'
        }
    ];

    const extras = [
        { email: 'client@lumiere.io', name: 'Maison Noir Agency', role: 'client' },
        { email: 'investor@lumiere.io', name: 'Talent Capital Fund', role: 'investor' }
    ];

    for (const m of models) {
        // Insert user
        const { data: user, error: uErr } = await supabase
            .from('users')
            .insert({ email: m.email, password_hash: demoPassword, role: m.role, name: m.name })
            .select('id').single();
        
        if (uErr) { console.error(uErr); continue; }

        // Insert profile
        const { data: profile, error: pErr } = await supabase
            .from('profiles')
            .insert({
                user_id: user.id, category: m.category, location: m.location, gender: m.gender,
                height: m.height, bust: m.bust, waist: m.waist, hips: m.hips, shoe: m.shoe,
                agency: m.agency, agency_status: m.agency_status, bio: m.bio, avatar_url: m.avatar_url,
                keywords: m.keywords
            }).select('id').single();
            
        if (pErr) { console.error(pErr); continue; }

        // Insert portfolio image
        await supabase
            .from('portfolio_images')
            .insert({ profile_id: profile.id, image_url: m.avatar_url, sort_order: 0 });
    }

    let clientId, investorId;
    for (const e of extras) {
        const { data: user, error } = await supabase
            .from('users')
            .insert({ email: e.email, password_hash: demoPassword, role: e.role, name: e.name })
            .select('id').single();
            
        if (!error) {
            if (e.role === 'client') clientId = user.id;
            if (e.role === 'investor') investorId = user.id;
        }
    }

    if (clientId && investorId) {
        const opportunities = [
            {
                posted_by: clientId, title: 'Winter Campaign — Maison Noir',
                type: 'campaign', brand_name: 'Maison Noir',
                description: 'Seeking ethereal, editorial-ready faces for our FW26 campaign. Full-day shoot in a Parisian atelier with international distribution across print and digital.',
                requirements: 'Female, 5\'8"+, editorial experience preferred',
                location: 'Paris', compensation: '$3,500 — $8,000 / day',
                deadline: '2026-04-15T00:00:00Z', gender_pref: 'female', category_pref: 'Editorial,High Fashion'
            },
            {
                posted_by: clientId, title: 'Athleisure Brand Launch — NovaSport',
                type: 'ad', brand_name: 'NovaSport',
                description: 'Launching a premium athleisure line targeting urban professionals. Need dynamic talent for a 3-day shoot involving both studio and outdoor urban locations.',
                requirements: 'Athletic build, energetic presence, male or female',
                location: 'New York', compensation: '$2,000 — $5,000 / day',
                deadline: '2026-04-01T00:00:00Z', gender_pref: 'any', category_pref: 'Fitness,Commercial'
            },
            {
                posted_by: clientId, title: 'Spring Fragrance — Eau de Lumière',
                type: 'campaign', brand_name: 'Maison Noir',
                description: 'Intimate, close-up fragrance campaign shot in natural light. Looking for faces with strong bone structure and expressive eyes.',
                requirements: 'Striking facial features, comfortable with close-up work',
                location: 'Milan', compensation: '$5,000 — $12,000 total',
                deadline: '2026-05-01T00:00:00Z', gender_pref: 'any', category_pref: 'High Fashion,Editorial'
            },
            {
                posted_by: investorId, title: 'Emerging Talent Backing — $25K Grant',
                type: 'investment', brand_name: 'Talent Capital Fund',
                description: 'We are seeking the next generation of editorial faces to back with a dedicated $25,000 development grant. Includes portfolio funding, travel stipend, and industry introductions.',
                requirements: 'Under 25, less than 2 years professional experience, strong social presence',
                location: 'Global / Remote', compensation: '$25,000 grant + mentorship',
                deadline: '2026-06-30T00:00:00Z', gender_pref: 'any', category_pref: ''
            },
            {
                posted_by: investorId, title: 'Runway Season Sponsorship — SS27',
                type: 'sponsorship', brand_name: 'Talent Capital Fund',
                description: 'Full sponsorship for the Spring/Summer 2027 runway season covering travel, accommodation, and comp card production for up to 5 casting cities.',
                requirements: 'Runway experience, minimum 5\'9", agency representation or strong freelance portfolio',
                location: 'Multi-city', compensation: 'Full sponsorship package (~$15K value)',
                deadline: '2026-05-15T00:00:00Z', gender_pref: 'any', category_pref: 'Runway,High Fashion'
            },
            {
                posted_by: clientId, title: 'E-Commerce Shoot — Luxe Minimalism',
                type: 'casting', brand_name: 'Maison Noir',
                description: 'Casting male models for an e-commerce shoot focused on understated luxury menswear. Clean, minimal studio aesthetic.',
                requirements: 'Male, 6\'0"+, clean-cut or edgy looks welcome',
                location: 'London', compensation: '$1,500 / day',
                deadline: '2026-03-28T00:00:00Z', gender_pref: 'male', category_pref: 'Editorial,Commercial'
            }
        ];

        for (const opp of opportunities) {
            await supabase.from('opportunities').insert(opp);
        }
    }

    console.log('  ✓ Seeded remote Supabase DB with 8 models, 2 accounts, 6 ops');
}

module.exports = {
    initDatabase,
    supabase
};

