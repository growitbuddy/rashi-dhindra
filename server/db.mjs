import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { hashPassword } from './auth.mjs';

const DATA_DIR = path.resolve(process.cwd(), 'data');

let dbInstance = null;
let initPromise = null;

function toPgSql(sql) {
  let idx = 0;
  let inSingleQuote = false;
  let out = '';
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== '\\') {
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      idx += 1;
      out += `$${idx}`;
    } else {
      out += ch;
    }
  }
  return out;
}

export function isUniqueViolation(err) {
  return err?.code === '23505' || String(err?.message || '').includes('UNIQUE');
}

function createPgAdapter(connectionString) {
  const cleanUrl = connectionString.replace(/[?&]channel_binding=[^&]+/gi, (m, offset, str) => {
    const rest = str.slice(offset + m.length);
    return m.startsWith('?') && rest.startsWith('&') ? '?' : '';
  }).replace(/\?&/, '?').replace(/\?$/, '');

  const pool = new pg.Pool({
    connectionString: cleanUrl,
    ssl: cleanUrl.includes('localhost') || cleanUrl.includes('127.0.0.1') ? false : { rejectUnauthorized: false },
    max: 10,
  });

  return {
    isPg: true,
    async exec(sql) {
      await pool.query(sql);
    },
    async get(sql, params = []) {
      const res = await pool.query(toPgSql(sql), params);
      return res.rows[0] || null;
    },
    async all(sql, params = []) {
      const res = await pool.query(toPgSql(sql), params);
      return res.rows;
    },
    async run(sql, params = []) {
      return pool.query(toPgSql(sql), params);
    },
    async insert(sql, params = []) {
      const withReturning = /\bRETURNING\b/i.test(sql) ? sql : `${sql.trim().replace(/;$/, '')} RETURNING id`;
      const res = await pool.query(toPgSql(withReturning), params);
      return { lastInsertRowid: Number(res.rows[0]?.id || 0) };
    },
    async close() {
      await pool.end();
      dbInstance = null;
      initPromise = null;
    },
  };
}

async function createSqliteAdapter(dbPath) {
  const { DatabaseSync } = await import('node:sqlite');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA journal_mode = WAL;');
  sqlite.exec('PRAGMA foreign_keys = ON;');

  return {
    isPg: false,
    async exec(sql) {
      sqlite.exec(sql);
    },
    async get(sql, params = []) {
      return sqlite.prepare(sql).get(...params) || null;
    },
    async all(sql, params = []) {
      return sqlite.prepare(sql).all(...params);
    },
    async run(sql, params = []) {
      return sqlite.prepare(sql).run(...params);
    },
    async insert(sql, params = []) {
      const info = sqlite.prepare(sql).run(...params);
      return { lastInsertRowid: Number(info.lastInsertRowid) };
    },
    async close() {
      sqlite.close();
      dbInstance = null;
      initPromise = null;
    },
  };
}

export async function getDb() {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const databaseUrl = (process.env.DATABASE_URL || '').trim();
    const adapter = databaseUrl
      ? createPgAdapter(databaseUrl)
      : await createSqliteAdapter(process.env.DB_PATH || path.join(DATA_DIR, 'rashi.db'));
    await initSchema(adapter);
    await seedDefaults(adapter);
    dbInstance = adapter;
    return adapter;
  })();

  return initPromise;
}

async function initSchema(db) {
  const idCol = db.isPg ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id ${idCol},
      customer_id TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      goals_summary TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'client',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coach_availability (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      timezone TEXT NOT NULL,
      slot_duration_mins INTEGER NOT NULL,
      min_notice_hours INTEGER NOT NULL,
      approval_window_days INTEGER NOT NULL,
      weekly_slots_json TEXT NOT NULL,
      blocked_dates_json TEXT NOT NULL,
      packages_json TEXT NOT NULL,
      questionnaire_fields_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id ${idCol},
      booking_code TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      customer_id TEXT NOT NULL,
      service_type TEXT NOT NULL,
      package_name TEXT NOT NULL,
      appointment_date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      duration_mins INTEGER NOT NULL DEFAULT 60,
      status TEXT NOT NULL DEFAULT 'Pending',
      approval_opens_at TEXT NOT NULL,
      approval_note TEXT NOT NULL DEFAULT '',
      payment_status TEXT NOT NULL DEFAULT 'Unpaid',
      payment_amount INTEGER NOT NULL DEFAULT 0,
      payment_currency TEXT NOT NULL DEFAULT 'INR',
      payment_method TEXT NOT NULL DEFAULT '',
      payment_ref TEXT NOT NULL DEFAULT '',
      meeting_link TEXT NOT NULL DEFAULT '',
      questionnaire_json TEXT NOT NULL DEFAULT '{}',
      client_feedback TEXT NOT NULL DEFAULT '',
      client_rating INTEGER NOT NULL DEFAULT 0,
      coach_goals_progress TEXT NOT NULL DEFAULT '',
      private_coach_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_active_slot
      ON appointments(appointment_date, time_slot)
      WHERE status IN ('Pending', 'Approved', 'Completed');

    CREATE TABLE IF NOT EXISTS leads (
      id ${idCol},
      type TEXT NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      interest TEXT NOT NULL DEFAULT '',
      data_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'new',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_content (
      section TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_files (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      mimetype TEXT NOT NULL,
      size INTEGER NOT NULL,
      data_base64 TEXT NOT NULL,
      alt_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS revoked_tokens (
      jti TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_action_logs (
      id ${idCol},
      admin_email TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );
  `);
}

function nowIso() {
  return new Date().toISOString();
}

function addDaysYmd(days) {
  const dt = new Date();
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function computeApprovalWindow(appointmentDateYmd, windowDays = 4) {
  const [y, m, d] = appointmentDateYmd.split('-').map(Number);
  const apptUtc = new Date(Date.UTC(y, m - 1, d));
  const opensUtc = new Date(apptUtc);
  opensUtc.setUTCDate(opensUtc.getUTCDate() - windowDays);

  const todayYmd = new Date().toISOString().slice(0, 10);
  const [ty, tm, td] = todayYmd.split('-').map(Number);
  const todayUtc = new Date(Date.UTC(ty, tm - 1, td));

  const daysUntilAppt = Math.round((apptUtc - todayUtc) / 86400000);
  const approvalOpensAt = opensUtc.toISOString().slice(0, 10);
  const windowOpen = daysUntilAppt <= windowDays;
  return {
    approvalOpensAt,
    daysUntilAppt,
    windowOpen,
    windowLabel: windowOpen
      ? daysUntilAppt < 0
        ? 'Session Date Passed'
        : `Within ${windowDays}-Day Review Window`
      : `Review Opens ${approvalOpensAt} (T-${windowDays} Days)`,
  };
}

export async function generateNextCustomerId(db) {
  const row = await db.get("SELECT customer_id FROM users WHERE customer_id LIKE 'RD-%' ORDER BY id DESC LIMIT 1");
  if (!row || !row.customer_id) return 'RD-1001';
  const num = parseInt(row.customer_id.replace('RD-', ''), 10);
  const next = Number.isFinite(num) ? Math.max(num + 1, 1001) : 1001;
  return `RD-${next}`;
}

export async function seedDefaults(db) {
  const ts = nowIso();

  // 1. Seed Coach/Admin user & Demo Client user
  const adminEmail = (process.env.ADMIN_EMAIL || 'hello@therashidhingra.com').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'RashiCoach@2026';
  const existingAdmin = await db.get('SELECT id FROM users WHERE email = ?', [adminEmail]);
  if (!existingAdmin) {
    await db.run(
      `INSERT INTO users (customer_id, name, email, phone, city, goals_summary, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'admin', ?, ?)`,
      [
        'RD-ADMIN',
        'Rashi Dhingra',
        adminEmail,
        '+91 7065012125',
        'New Delhi',
        'Coach & Founder Account',
        hashPassword(adminPassword),
        ts,
        ts,
      ]
    );
  }

  const demoEmail = 'ananya.demo@client.com';
  let demoClient = await db.get('SELECT id, customer_id FROM users WHERE email = ?', [demoEmail]);
  if (!demoClient) {
    const cid = await generateNextCustomerId(db);
    const info = await db.insert(
      `INSERT INTO users (customer_id, name, email, phone, city, goals_summary, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'client', ?, ?)`,
      [
        cid,
        'Ananya Verma',
        demoEmail,
        '+91 9811011223',
        'Gurugram',
        'Build calm leadership boundaries and stop feeling guilty when saying no at work and home.',
        hashPassword('ClientDemo@2026'),
        ts,
        ts,
      ]
    );
    demoClient = { id: Number(info.lastInsertRowid), customer_id: cid };
  }

  // 2. Coach availability, packages, and configurable questionnaire schema
  const existingAvail = await db.get('SELECT id FROM coach_availability WHERE id = 1');
  if (!existingAvail) {
    const weeklySlots = {
      1: ['10:00 AM', '11:30 AM', '04:00 PM', '06:00 PM'],
      2: ['10:00 AM', '11:30 AM', '04:00 PM', '06:00 PM'],
      3: ['10:00 AM', '11:30 AM', '03:30 PM', '05:30 PM'],
      4: ['10:00 AM', '11:30 AM', '04:00 PM', '06:00 PM'],
      5: ['10:30 AM', '12:00 PM', '04:00 PM'],
      6: ['11:00 AM', '01:00 PM'],
      0: [],
    };
    const packages = [
      {
        id: 'clarity-discovery',
        name: 'First Clarity Call',
        durationMins: 30,
        priceInr: 0,
        priceLabel: 'Complimentary (Free)',
        description: 'A calm 30-minute conversation to understand where you feel stuck and choose the right path.',
      },
      {
        id: 'single-clarity-session',
        name: '1:1 Life Clarity Intensive',
        durationMins: 60,
        priceInr: 3500,
        priceLabel: 'INR 3,500',
        description: 'One deep 60-minute coaching session with an action plan and follow-up check-in notes.',
      },
      {
        id: 'career-growth-track',
        name: 'Career and Confidence Track (4 Sessions)',
        durationMins: 60,
        priceInr: 12000,
        priceLabel: 'INR 12,000',
        description: 'Four weekly private sessions focused on boundaries, leadership presence, and career transition.',
      },
      {
        id: 'inner-calm-reset',
        name: 'Inner Calm and Healing Journey (6 Sessions)',
        durationMins: 60,
        priceInr: 16500,
        priceLabel: 'INR 16,500',
        description: 'Six structured sessions for relationship patterns, emotional reset, and everyday peace.',
      },
    ];
    const questionnaireFields = [
      {
        key: 'primaryGoal',
        label: 'What would make this session feel truly valuable for you?',
        type: 'textarea',
        required: true,
        placeholder: 'Share the main outcome, decision, or feeling you want clarity on.',
      },
      {
        key: 'biggestChallenge',
        label: 'What feels heaviest or most confusing in your daily life right now?',
        type: 'textarea',
        required: true,
        placeholder: 'Work pressure, relationship boundaries, self-doubt, transition, or habits...',
      },
      {
        key: 'energyRating',
        label: 'How calm and grounded do you feel this week (1 to 10)?',
        type: 'select',
        options: ['1 - Very Overwhelmed', '3 - Struggling', '5 - Mixed', '7 - Fairly Calm', '9 - Grounded & Ready'],
        required: true,
      },
      {
        key: 'backgroundContext',
        label: 'Anything helpful Rashi should know before you meet?',
        type: 'textarea',
        required: false,
        placeholder: 'Optional context on past therapy/coaching or sensitive topics you want to pace gently.',
      },
    ];
    await db.run(
      `INSERT INTO coach_availability
       (id, timezone, slot_duration_mins, min_notice_hours, approval_window_days, weekly_slots_json, blocked_dates_json, packages_json, questionnaire_fields_json, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'Asia/Kolkata (IST)',
        60,
        12,
        4,
        JSON.stringify(weeklySlots),
        JSON.stringify([]),
        JSON.stringify(packages),
        JSON.stringify(questionnaireFields),
        ts,
      ]
    );
  }

  // 3. Seed Demo Appointments showcasing Completed, Approved (with Meeting Link), and Pending (4-day window)
  const apptCount = Number((await db.get('SELECT COUNT(*) as c FROM appointments')).c || 0);
  if (apptCount === 0 && demoClient) {
    const pastDate = addDaysYmd(-5);
    const soonDate = addDaysYmd(2);
    const futureDate = addDaysYmd(7);
    const pastWin = computeApprovalWindow(pastDate, 4);
    const soonWin = computeApprovalWindow(soonDate, 4);
    const futureWin = computeApprovalWindow(futureDate, 4);

    const apptSql = `INSERT INTO appointments
       (booking_code, user_id, customer_id, service_type, package_name, appointment_date, time_slot, duration_mins, status, approval_opens_at, approval_note, payment_status, payment_amount, payment_currency, payment_method, payment_ref, meeting_link, questionnaire_json, client_feedback, client_rating, coach_goals_progress, private_coach_notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    await db.run(apptSql, [
      'BK-2026-01',
      demoClient.id,
      demoClient.customer_id,
      '1:1 Coaching',
      '1:1 Life Clarity Intensive',
      pastDate,
      '10:00 AM',
      60,
      'Completed',
      pastWin.approvalOpensAt,
      'Completed initial clarity intensive.',
      'Paid',
      3500,
      'INR',
      'UPI / Card Checkout',
      'PAY-RD-88412',
      'https://meet.google.com/rd-calm-clarity',
      JSON.stringify({
        primaryGoal: 'Stop overthinking every work message after 8 PM.',
        biggestChallenge: 'Saying yes to extra projects out of guilt.',
        energyRating: '3 - Struggling',
        backgroundContext: 'First time trying life coaching.',
      }),
      'I felt genuinely heard without judgment. Leaving with two clear evening boundaries already lifted half the pressure.',
      5,
      'Action Points: 1) Keep a 2-sentence polite decline script ready. 2) 15-minute screen-free wind-down at 9:30 PM for 7 days.',
      'CONFIDENTIAL COACH NOTE: Client carries strong perfectionist conditioning from early career; keep pacing compassionate before introducing deeper family boundary exercises.',
      ts,
      ts,
    ]);

    await db.run(apptSql, [
      'BK-2026-02',
      demoClient.id,
      demoClient.customer_id,
      'Career Track',
      'Career and Confidence Track (4 Sessions)',
      soonDate,
      '04:00 PM',
      60,
      'Approved',
      soonWin.approvalOpensAt,
      'Approved inside 4-day confirmation window. Meeting link shared.',
      'Paid',
      12000,
      'INR',
      'UPI / Card Checkout',
      'PAY-RD-90125',
      'https://meet.google.com/rd-session-02',
      JSON.stringify({
        primaryGoal: 'Prepare calmly for quarterly leadership review conversation.',
        biggestChallenge: 'Speaking up in senior meetings without rushing.',
        energyRating: '7 - Fairly Calm',
        backgroundContext: 'Followed evening wind-down rule 5 out of 7 nights.',
      }),
      '',
      0,
      'Goal in focus: Practising grounded pause before answering tough stakeholder questions.',
      'CONFIDENTIAL COACH NOTE: Check how sleep boundary held before leadership role-play.',
      ts,
      ts,
    ]);

    await db.run(apptSql, [
      'BK-2026-03',
      demoClient.id,
      demoClient.customer_id,
      '1:1 Coaching',
      'Inner Calm and Healing Journey (6 Sessions)',
      futureDate,
      '11:30 AM',
      60,
      'Pending',
      futureWin.approvalOpensAt,
      'Scheduled more than 4 days ahead; final confirmation opens 4 days before session date.',
      'Unpaid',
      16500,
      'INR',
      '',
      '',
      '',
      JSON.stringify({}),
      '',
      0,
      '',
      '',
      ts,
      ts,
    ]);
  }

  // 4. Seed Blogs in site_content (adapted cleanly for Rashi Dhingra, zero en/em dashes)
  await upsertSectionIfMissing(db, 'blog', {
    posts: [
      {
        id: '101',
        slug: 'why-saying-no-feels-so-hard-and-how-to-start',
        title: 'Why Saying No Feels So Hard, and How to Start Gently',
        category: 'Boundaries & Peace',
        excerpt: 'Many thoughtful people confuse kindness with saying yes to everything. Here is how to protect your energy with warmth and honesty.',
        content: `<h2>Why We Say Yes When We Mean No</h2><p>When you care deeply about family and colleagues, saying no can trigger immediate guilt. You worry about looking selfish or letting someone down.</p><h2>Three Gentle Phrases That Work</h2><p>1. I want to give this proper attention, and my plate is full right now.<br/>2. Let me check my energy for the week and get back to you tomorrow.<br/>3. I cannot take this on, though here is what I can help with.</p><h2>Your First Small Step</h2><p>Start with one low-stakes boundary this week. Notice that genuine relationships respect clarity far more than silent resentment.</p>`,
        author: 'Rashi Dhingra',
        publishedAt: '2026-10-12',
        status: 'published',
        focusKeyword: 'saying no without guilt',
        seoTitle: 'Why Saying No Feels Hard, and How to Start | Rashi Dhingra',
        seoDescription: 'Learn simple, kind ways to set healthy boundaries at work and home without guilt. Practical life coaching insights by Rashi Dhingra.',
        ogImage: 'assets/4673.webp',
        readTime: '4 min read',
      },
      {
        id: '102',
        slug: 'quiet-reset-for-career-burnout',
        title: 'A Quiet 15-Minute Reset When Work Starts Feeling Heavy',
        category: 'Career Clarity',
        excerpt: 'Before making a big job move, calm the noise first. Use these four reflective questions to see what actually needs to change.',
        content: `<h2>Pause Before You Pivot</h2><p>Exhaustion makes every meeting feel urgent and every option feel wrong. Clarity rarely shows up when your nervous system is running on empty.</p><h2>Four Questions for Your Next Coffee Break</h2><p>Ask yourself: What drained me most today? Was it the work itself, unclear expectations, or lack of recovery time? What one conversation would remove half this friction?</p><h2>Building Sustainable Momentum</h2><p>Small structural shifts in your week often unlock more joy than starting over from scratch.</p>`,
        author: 'Rashi Dhingra',
        publishedAt: '2026-10-18',
        status: 'published',
        focusKeyword: 'career burnout reset',
        seoTitle: 'A Quiet 15-Minute Reset for Career Burnout | Rashi Dhingra',
        seoDescription: 'Feeling drained at work? Use these four calm coaching questions to tell burnout apart from needing a true career change.',
        ogImage: 'assets/3035.webp',
        readTime: '5 min read',
      },
      {
        id: '103',
        slug: 'letting-go-of-people-pleasing-habits',
        title: 'Letting Go of People-Pleasing Without Becoming Distant',
        category: 'Self-Trust',
        excerpt: 'True confidence is quiet and steady. Discover how to stay warm and empathetic while still honoring your own voice.',
        content: `<h2>Kindness vs. Over-Accommodation</h2><p>People-pleasing is often an old safety habit: keeping everyone happy so conflict stays away. Real warmth comes from choice, not fear.</p><h2>What Changes When You Slow Down</h2><p>Taking two slow breaths before replying helps you choose an honest answer instead of an automatic yes.</p>`,
        author: 'Rashi Dhingra',
        publishedAt: '2026-10-20',
        status: 'published',
        focusKeyword: 'letting go of people pleasing',
        seoTitle: 'Letting Go of People-Pleasing With Warmth | Rashi Dhingra',
        seoDescription: 'Move away from people-pleasing habits while keeping your warmth intact. Gentle coaching guidance from Rashi Dhingra.',
        ogImage: 'assets/2802.webp',
        readTime: '4 min read',
      },
    ],
  });

  // 5. Seed Dynamic CMS Pages (including Privacy Policy & Terms from PDF p.3!)
  await upsertSectionIfMissing(db, 'cms-pages', {
    pages: [
      {
        id: 'pg-privacy',
        slug: 'privacy-policy',
        title: 'Privacy Policy',
        subtitle: 'How your account, bookings, questionnaire answers, and private records are protected.',
        category: 'Trust & Legal',
        status: 'published',
        showInNav: false,
        content: `<h2>1. Your Privacy Comes First</h2><p>Every detail you share during registration, appointment booking, pre-session questionnaires, and coaching conversations is treated with strict confidentiality.</p><h2>2. What We Collect</h2><p>We store your name, contact email, phone number, generated Customer ID, selected session dates, payment status, and questionnaire responses solely to deliver your coaching experience.</p><h2>3. Separation of Coach Records</h2><p>Your feedback and shared action points appear in your Client Portal. Private coach preparation notes remain visible only to Rashi Dhingra and are never exposed to other clients or third parties.</p><h2>4. Contact for Data Requests</h2><p>For updates or deletion requests, email hello@therashidhingra.com or reach support via your portal.</p>`,
        seoTitle: 'Privacy Policy | Rashi Dhingra Life Coaching',
        seoDescription: 'Read how Rashi Dhingra protects your personal details, booking records, and confidential coaching data.',
        updatedAt: ts,
      },
      {
        id: 'pg-terms',
        slug: 'terms-and-conditions',
        title: 'Terms & Conditions',
        subtitle: 'Clear session booking, 4-day approval timeline, rescheduling, and coaching terms.',
        category: 'Trust & Legal',
        status: 'published',
        showInNav: false,
        content: `<h2>1. Coaching Scope</h2><p>Life coaching supports clarity, confidence, goal setting, and personal growth. It is not a substitute for emergency medical care or clinical psychiatric treatment.</p><h2>2. Four-Day Booking Approval Window</h2><p>All session requests are reviewed against live calendar availability. Bookings made more than 4 days in advance enter final review at the 4-day mark before the session date so schedule changes stay smooth for everyone.</p><h2>3. Rescheduling & Payments</h2><p>Approved consultation links appear directly inside your Client Portal once confirmed. Please request any schedule change at least 24 hours before your confirmed time.</p>`,
        seoTitle: 'Terms & Conditions | Rashi Dhingra Life Coaching',
        seoDescription: 'Session booking rules, 4-day confirmation window, rescheduling guidelines, and terms for Rashi Dhingra Life Coaching.',
        updatedAt: ts,
      },
    ],
  });

  // 6. Seed Global & Per-Page SEO metadata (matching GrowitBuddy schema)
  await upsertSectionIfMissing(db, 'seo-global', {
    siteIndexable: true,
    siteName: 'Rashi Dhingra Life Coaching',
    siteUrl: 'https://therashidhingra.com',
    defaultOgImage: 'assets/2802.webp',
    updatedAt: ts,
  });

  const defaultSeoPages = [
    ['home', 'Rashi Dhingra | Certified Life Coach for Clarity, Confidence & Calm', 'Work 1:1 with Rashi Dhingra to overcome overthinking, build healthy boundaries, and step into calm personal and career clarity.'],
    ['about', 'About Rashi Dhingra | Certified Life Coach & Mentor', 'Meet Rashi Dhingra, her approach to gentle clarity coaching, lived philosophy, and how she supports thoughtful professionals.'],
    ['coaching', 'Coaching Programs & 1:1 Sessions | Rashi Dhingra', 'Explore 1:1 coaching tracks for life clarity, career confidence, boundaries, and inner calm with Rashi Dhingra.'],
    ['booking', 'Book a Coaching Session | Live Calendar & 4-Day Confirmation', 'Choose an open calendar slot, share your pre-session reflections, and track your booking approval in your Client Portal.'],
    ['blog', 'Insights & Healing Articles | Rashi Dhingra', 'Simple, relatable essays on boundaries, burnout, relationships, and calm confidence by Life Coach Rashi Dhingra.'],
    ['portal', 'Client Portal | Rashi Dhingra Life Coaching', 'Sign in with your Customer ID to manage upcoming sessions, consultation links, questionnaires, feedback, and progress.'],
    ['clarity-check', 'Free 2-Minute Clarity Check | Rashi Dhingra', 'Take a gentle 5-question check-in to discover what area of life needs care and clarity first.'],
    ['stories', 'Client Stories & Transformation | Rashi Dhingra', 'Real reflections from clients who moved from overwhelm and self-doubt to calm, grounded confidence.'],
    ['faqs', 'Frequently Asked Questions | Rashi Dhingra Coaching', 'Answers on how life coaching works, 4-day booking approval, fees, confidentiality, and first sessions.'],
    ['contact', 'Contact & Support | Rashi Dhingra Life Coaching', 'Send a message, ask about coaching programs, or connect directly on WhatsApp support.'],
  ];

  for (const [slug, title, description] of defaultSeoPages) {
    await upsertSectionIfMissing(db, `seo:${slug}`, {
      slug,
      title,
      description,
      index: true,
      follow: true,
      sitemap: true,
      canonical: '',
      ogImage: 'assets/2802.webp',
      updatedAt: ts,
    });
  }

  // 7. Seed sample leads if empty
  const leadCount = Number((await db.get('SELECT COUNT(*) as c FROM leads')).c || 0);
  if (leadCount === 0) {
    await db.run(
      `INSERT INTO leads (type, name, email, phone, interest, data_json, status, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'clarity_check',
        'Meera Kapoor',
        'meera.kapoor@example.com',
        '+91 9820112233',
        'Calm & Clarity Focus',
        JSON.stringify({ summary: 'Feels torn between career pace and family expectations' }),
        'new',
        'Completed clarity check from homepage.',
        ts,
      ]
    );
  }
}

async function upsertSectionIfMissing(db, section, data) {
  const row = await db.get('SELECT section FROM site_content WHERE section = ?', [section]);
  if (!row) {
    await db.run('INSERT INTO site_content (section, data_json, updated_at) VALUES (?, ?, ?)', [
      section,
      JSON.stringify(data),
      nowIso(),
    ]);
  }
}

export async function getSection(db, section, fallback = {}) {
  const row = await db.get('SELECT data_json FROM site_content WHERE section = ?', [section]);
  if (!row) return fallback;
  try {
    return JSON.parse(row.data_json);
  } catch {
    return fallback;
  }
}

export async function saveSection(db, section, data) {
  const ts = nowIso();
  await db.run(
    `INSERT INTO site_content (section, data_json, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(section) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`,
    [section, JSON.stringify(data), ts]
  );
  return data;
}
