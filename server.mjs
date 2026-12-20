import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

function loadDotEnv() {
  if (process.env.NO_DOTENV === '1') return;
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    if (!Object.prototype.hasOwnProperty.call(process.env, key)) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

import {
  getDb,
  getSection,
  saveSection,
  generateNextCustomerId,
  computeApprovalWindow,
  isUniqueViolation,
} from './server/db.mjs';
import {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  extractBearerToken,
} from './server/auth.mjs';
import {
  scoreSeoContent,
  slugify,
  getPublicOrigin,
  buildSitemapIndexXml,
  buildPagesSitemapXml,
  buildBlogSitemapXml,
  buildRobotsTxt,
} from './server/seo.mjs';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const rateBuckets = new Map();
function checkRateLimit(key, maxCount, windowMs = 60_000) {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt < now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxCount) return false;
  entry.count += 1;
  return true;
}

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Access-Control-Allow-Origin', process.env.CORS_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  setSecurityHeaders(res);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function sendText(res, statusCode, text, contentType = 'text/plain; charset=utf-8') {
  setSecurityHeaders(res);
  res.writeHead(statusCode, { 'Content-Type': contentType, 'Cache-Control': 'no-cache' });
  res.end(text);
}

async function readJsonBody(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function isTokenRevoked(db, jti) {
  const row = await db.get('SELECT jti FROM revoked_tokens WHERE jti = ?', [jti]);
  return Boolean(row);
}

async function authenticate(req, db, requiredRole = null) {
  const token = extractBearerToken(req);
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  if (payload.jti && (await isTokenRevoked(db, payload.jti))) return null;
  const user = await db.get(
    'SELECT id, customer_id, name, email, phone, city, goals_summary, role, created_at FROM users WHERE id = ?',
    [payload.sub]
  );
  if (!user) return null;
  if (requiredRole && user.role !== requiredRole) return null;
  return { user, tokenPayload: payload };
}

function sanitizeClientAppointment(row, approvalWindowDays = 4) {
  const win = computeApprovalWindow(row.appointment_date, approvalWindowDays);
  let questionnaire = {};
  try {
    questionnaire = JSON.parse(row.questionnaire_json || '{}');
  } catch {
    questionnaire = {};
  }
  const showMeetingLink = row.status === 'Approved' && Boolean(row.meeting_link);
  return {
    id: Number(row.id),
    bookingCode: row.booking_code,
    customerId: row.customer_id,
    serviceType: row.service_type,
    packageName: row.package_name,
    appointmentDate: row.appointment_date,
    timeSlot: row.time_slot,
    durationMins: Number(row.duration_mins || 60),
    status: row.status,
    approvalOpensAt: row.approval_opens_at || win.approvalOpensAt,
    approvalWindowOpen: win.windowOpen,
    approvalWindowLabel: win.windowLabel,
    daysUntilAppt: win.daysUntilAppt,
    approvalNote: row.approval_note,
    paymentStatus: row.payment_status,
    paymentAmount: Number(row.payment_amount || 0),
    paymentCurrency: row.payment_currency,
    paymentMethod: row.payment_method,
    paymentRef: row.payment_ref,
    meetingLink: showMeetingLink ? row.meeting_link : '',
    questionnaire,
    questionnaireCompleted: Object.values(questionnaire).some((v) => String(v || '').trim().length > 0),
    clientFeedback: row.client_feedback,
    clientRating: Number(row.client_rating || 0),
    coachGoalsProgress: row.coach_goals_progress,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function adminFormatAppointment(row, approvalWindowDays = 4) {
  const base = sanitizeClientAppointment(row, approvalWindowDays);
  base.meetingLink = row.meeting_link || '';
  base.privateCoachNotes = row.private_coach_notes || '';
  base.clientName = row.client_name || '';
  base.clientEmail = row.client_email || '';
  base.clientPhone = row.client_phone || '';
  return base;
}

async function logAdminAction(db, adminEmail, action, targetType, targetId, details = {}) {
  await db.run(
    `INSERT INTO admin_action_logs (admin_email, action, target_type, target_id, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [adminEmail, action, targetType, String(targetId), JSON.stringify(details), new Date().toISOString()]
  );
}

async function getAvailabilityRow(db) {
  const row = await db.get('SELECT * FROM coach_availability WHERE id = 1');
  return {
    timezone: row.timezone,
    slotDurationMins: Number(row.slot_duration_mins),
    minNoticeHours: Number(row.min_notice_hours),
    approvalWindowDays: Number(row.approval_window_days),
    weeklySlots: JSON.parse(row.weekly_slots_json),
    blockedDates: JSON.parse(row.blocked_dates_json),
    packages: JSON.parse(row.packages_json),
    questionnaireFields: JSON.parse(row.questionnaire_fields_json),
    updatedAt: row.updated_at,
  };
}

async function getSlotsForDate(db, dateYmd) {
  const avail = await getAvailabilityRow(db);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) {
    return { date: dateYmd, available: false, reason: 'Invalid date', slots: [] };
  }
  const todayYmd = new Date().toISOString().slice(0, 10);
  if (dateYmd < todayYmd) {
    return { date: dateYmd, available: false, reason: 'Past date cannot be booked', slots: [] };
  }
  if ((avail.blockedDates || []).includes(dateYmd)) {
    return { date: dateYmd, available: false, reason: 'Coach unavailable on this date', slots: [] };
  }
  const [y, m, d] = dateYmd.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const baseSlots = avail.weeklySlots[String(weekday)] || avail.weeklySlots[weekday] || [];
  const takenRows = await db.all(
    `SELECT time_slot FROM appointments
     WHERE appointment_date = ? AND status IN ('Pending', 'Approved', 'Completed')`,
    [dateYmd]
  );
  const takenSet = new Set(takenRows.map((r) => r.time_slot));
  const slots = baseSlots.map((time) => ({
    time,
    available: !takenSet.has(time),
    status: takenSet.has(time) ? 'Booked' : 'Open',
  }));
  const win = computeApprovalWindow(dateYmd, avail.approvalWindowDays);
  return {
    date: dateYmd,
    weekday,
    available: slots.some((s) => s.available),
    approvalWindow: win,
    slots,
  };
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

function serveStaticFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';
  const noCache = ext === '.html' || ext === '.css' || ext === '.js' || ext === '.mjs';
  setSecurityHeaders(res);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': noCache ? 'no-cache, must-revalidate' : 'public, max-age=86400',
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const db = await getDb();
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);
  const method = (req.method || 'GET').toUpperCase();
  const ip = req.socket?.remoteAddress || 'local';

  try {
    if (method === 'OPTIONS') {
      setSecurityHeaders(res);
      res.writeHead(204);
      return res.end();
    }

    // ------------------------------------------------------------------
    // 1. LIVE SITEMAPS & ROBOTS.TXT (GrowitBuddy SEO engine)
    // ------------------------------------------------------------------
    const origin = getPublicOrigin(req);
    if (method === 'GET' && pathname === '/sitemap.xml') {
      return sendText(res, 200, buildSitemapIndexXml(origin), MIME['.xml']);
    }
    if (method === 'GET' && pathname === '/sitemap-pages.xml') {
      return sendText(res, 200, await buildPagesSitemapXml(db, origin), MIME['.xml']);
    }
    if (method === 'GET' && pathname === '/sitemap-blog.xml') {
      return sendText(res, 200, await buildBlogSitemapXml(db, origin), MIME['.xml']);
    }
    if (method === 'GET' && pathname === '/robots.txt') {
      return sendText(res, 200, await buildRobotsTxt(db, origin), MIME['.txt']);
    }

    // ------------------------------------------------------------------
    // 2. PUBLIC API ROUTES
    // ------------------------------------------------------------------
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, db: db.isPg ? 'neon-postgres' : 'sqlite', time: new Date().toISOString() });
    }

    if (method === 'GET' && pathname.startsWith('/api/media/') && pathname.length > '/api/media/'.length) {
      const id = pathname.slice('/api/media/'.length).replace(/[^a-zA-Z0-9._-]/g, '');
      const file = await db.get('SELECT filename, mimetype, data_base64 FROM media_files WHERE id = ?', [id]);
      if (!file) return sendJson(res, 404, { error: 'Media not found' });
      const buf = Buffer.from(file.data_base64, 'base64');
      setSecurityHeaders(res);
      res.writeHead(200, { 'Content-Type': file.mimetype, 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=86400' });
      return res.end(buf);
    }

    if (method === 'GET' && pathname === '/api/public/config') {
      const avail = await getAvailabilityRow(db);
      const cms = await getSection(db, 'cms-pages', { pages: [] });
      const navPages = (cms.pages || [])
        .filter((p) => p.status === 'published' && p.showInNav)
        .map((p) => ({ slug: p.slug, title: p.title }));
      return sendJson(res, 200, {
        timezone: avail.timezone,
        slotDurationMins: avail.slotDurationMins,
        approvalWindowDays: avail.approvalWindowDays,
        packages: avail.packages,
        questionnaireFields: avail.questionnaireFields,
        navPages,
      });
    }

    if (method === 'GET' && pathname === '/api/availability') {
      const dateParam = url.searchParams.get('date');
      const daysParam = Math.min(35, Math.max(1, Number(url.searchParams.get('days') || 14)));
      if (dateParam) {
        return sendJson(res, 200, await getSlotsForDate(db, dateParam));
      }
      const avail = await getAvailabilityRow(db);
      const calendar = [];
      const today = new Date();
      for (let i = 0; i < daysParam; i += 1) {
        const dt = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + i));
        const ymd = dt.toISOString().slice(0, 10);
        const dayInfo = await getSlotsForDate(db, ymd);
        calendar.push({
          date: ymd,
          availableCount: dayInfo.slots.filter((s) => s.available).length,
          totalCount: dayInfo.slots.length,
          blocked: (avail.blockedDates || []).includes(ymd),
          approvalWindow: dayInfo.approvalWindow,
        });
      }
      return sendJson(res, 200, {
        timezone: avail.timezone,
        approvalWindowDays: avail.approvalWindowDays,
        packages: avail.packages,
        questionnaireFields: avail.questionnaireFields,
        calendar,
      });
    }

    if (method === 'GET' && pathname === '/api/public/blogs') {
      const slug = url.searchParams.get('slug');
      const blog = await getSection(db, 'blog', { posts: [] });
      const published = (blog.posts || []).filter((p) => p.status === 'published');
      if (slug) {
        const found = published.find((p) => p.slug === slug);
        if (!found) return sendJson(res, 404, { error: 'Article not found' });
        return sendJson(res, 200, { post: found });
      }
      return sendJson(res, 200, { posts: published });
    }

    if (method === 'GET' && pathname === '/api/public/pages') {
      const slug = url.searchParams.get('slug');
      const cms = await getSection(db, 'cms-pages', { pages: [] });
      const published = (cms.pages || []).filter((p) => p.status === 'published');
      if (slug) {
        const found = published.find((p) => p.slug === slug);
        if (!found) return sendJson(res, 404, { error: 'Page not found' });
        return sendJson(res, 200, { page: found });
      }
      return sendJson(res, 200, { pages: published });
    }

    if (method === 'GET' && pathname === '/api/public/seo') {
      const slug = slugify(url.searchParams.get('slug') || 'home');
      const globalSeo = await getSection(db, 'seo-global', { siteIndexable: true });
      const pageSeo = await getSection(db, `seo:${slug}`, null);
      return sendJson(res, 200, { globalSeo, pageSeo });
    }

    // ------------------------------------------------------------------
    // 3. PUBLIC LEAD FORMS
    // ------------------------------------------------------------------
    if (method === 'POST' && pathname === '/api/forms/contact') {
      if (!checkRateLimit(`contact:${ip}`, 8)) return sendJson(res, 429, { error: 'Too many requests. Please wait a minute.' });
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const phone = String(body.phone || '').trim();
      const interest = String(body.topic || body.interest || 'General Inquiry').trim();
      const message = String(body.message || '').trim();
      if (!name || !isValidEmail(email) || !message) {
        return sendJson(res, 400, { error: 'Please provide your name, a valid email, and your message.' });
      }
      const info = await db.insert(
        `INSERT INTO leads (type, name, email, phone, interest, data_json, status, notes, created_at)
         VALUES ('contact', ?, ?, ?, ?, ?, 'new', '', ?)`,
        [name, email, phone, interest, JSON.stringify({ message }), new Date().toISOString()]
      );
      return sendJson(res, 201, { ok: true, id: Number(info.lastInsertRowid), message: 'Thank you. Your message has been saved for Rashi to review.' });
    }

    if (method === 'POST' && pathname === '/api/forms/newsletter') {
      if (!checkRateLimit(`newsletter:${ip}`, 20)) return sendJson(res, 429, { error: 'Too many requests. Please wait a minute.' });
      const body = await readJsonBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      if (!isValidEmail(email)) return sendJson(res, 400, { error: 'Please enter a valid email address.' });
      await db.run(
        `INSERT INTO leads (type, name, email, phone, interest, data_json, status, notes, created_at)
         VALUES ('newsletter', '', ?, '', 'Weekly Calm Notes', ?, 'new', '', ?)`,
        [email, JSON.stringify({ source: body.source || 'footer' }), new Date().toISOString()]
      );
      return sendJson(res, 201, { ok: true, message: 'You are subscribed to weekly clarity notes.' });
    }

    if (method === 'POST' && pathname === '/api/forms/clarity-check') {
      if (!checkRateLimit(`clarity:${ip}`, 10)) return sendJson(res, 429, { error: 'Too many requests.' });
      const body = await readJsonBody(req);
      const name = String(body.name || 'Clarity Check Visitor').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const focusArea = String(body.focusArea || 'Calm & Clarity').trim();
      await db.run(
        `INSERT INTO leads (type, name, email, phone, interest, data_json, status, notes, created_at)
         VALUES ('clarity_check', ?, ?, '', ?, ?, 'new', '', ?)`,
        [name, email, focusArea, JSON.stringify({ answers: body.answers || [], resultTitle: body.resultTitle || focusArea }), new Date().toISOString()]
      );
      return sendJson(res, 201, { ok: true });
    }

    // ------------------------------------------------------------------
    // 4. CLIENT AUTHENTICATION
    // ------------------------------------------------------------------
    if (method === 'POST' && pathname === '/api/auth/register') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const phone = String(body.phone || '').trim();
      const city = String(body.city || '').trim();
      const password = String(body.password || '');
      if (name.length < 2) return sendJson(res, 400, { error: 'Please enter your full name.' });
      if (!isValidEmail(email)) return sendJson(res, 400, { error: 'Please enter a valid email address.' });
      if (password.length < 6) return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });

      const existing = await db.get('SELECT id FROM users WHERE email = ?', [email]);
      if (existing) return sendJson(res, 409, { error: 'An account with this email already exists. Please sign in.' });

      const customerId = await generateNextCustomerId(db);
      const ts = new Date().toISOString();
      const info = await db.insert(
        `INSERT INTO users (customer_id, name, email, phone, city, goals_summary, password_hash, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, '', ?, 'client', ?, ?)`,
        [customerId, name, email, phone, city, hashPassword(password), ts, ts]
      );
      const userId = Number(info.lastInsertRowid);
      const user = await db.get(
        'SELECT id, customer_id, name, email, phone, city, goals_summary, role, created_at FROM users WHERE id = ?',
        [userId]
      );
      const token = signToken({ sub: userId, role: 'client', customerId });
      return sendJson(res, 201, { ok: true, token, user });
    }

    if (method === 'POST' && pathname === '/api/auth/login') {
      const body = await readJsonBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const user = await db.get('SELECT * FROM users WHERE email = ?', [email]);
      if (!user || !verifyPassword(password, user.password_hash)) {
        return sendJson(res, 401, { error: 'Incorrect email or password.' });
      }
      if (user.role === 'admin') {
        return sendJson(res, 403, { error: 'Please sign in via the Admin Portal login.' });
      }
      const token = signToken({ sub: Number(user.id), role: user.role, customerId: user.customer_id });
      const { password_hash, ...safeUser } = user;
      return sendJson(res, 200, { ok: true, token, user: safeUser });
    }

    if (method === 'POST' && pathname === '/api/auth/logout') {
      const auth = await authenticate(req, db);
      if (auth?.tokenPayload?.jti) {
        await db.run(
          'INSERT INTO revoked_tokens (jti, expires_at) VALUES (?, ?) ON CONFLICT (jti) DO NOTHING',
          [auth.tokenPayload.jti, auth.tokenPayload.exp]
        );
      }
      return sendJson(res, 200, { ok: true });
    }

    // ------------------------------------------------------------------
    // 5. CLIENT DASHBOARD & BOOKING APIS
    // ------------------------------------------------------------------
    if (method === 'GET' && pathname === '/api/client/dashboard') {
      const auth = await authenticate(req, db, 'client');
      if (!auth) return sendJson(res, 401, { error: 'Please sign in to view your Client Portal.' });
      const avail = await getAvailabilityRow(db);
      const rows = await db.all('SELECT * FROM appointments WHERE user_id = ? ORDER BY appointment_date DESC, id DESC', [
        auth.user.id,
      ]);
      const appointments = rows.map((r) => sanitizeClientAppointment(r, avail.approvalWindowDays));
      const todayYmd = new Date().toISOString().slice(0, 10);
      const upcoming = appointments.filter((a) => a.status !== 'Completed' && a.status !== 'Rejected' && a.appointmentDate >= todayYmd);
      const previous = appointments.filter((a) => a.status === 'Completed' || a.status === 'Rejected' || a.appointmentDate < todayYmd);
      return sendJson(res, 200, {
        user: auth.user,
        stats: {
          totalBookings: appointments.length,
          upcomingCount: upcoming.length,
          completedCount: appointments.filter((a) => a.status === 'Completed').length,
          unpaidCount: appointments.filter((a) => a.paymentAmount > 0 && a.paymentStatus !== 'Paid' && a.status !== 'Rejected').length,
        },
        appointments,
        upcoming,
        previous,
        questionnaireFields: avail.questionnaireFields,
        packages: avail.packages,
        supportWhatsapp: `https://wa.me/917065012125?text=${encodeURIComponent(
          `Hi Rashi Dhingra Support, my Customer ID is ${auth.user.customer_id} (${auth.user.name}). I need help with my coaching portal.`
        )}`,
      });
    }

    if (method === 'PUT' && pathname === '/api/client/profile') {
      const auth = await authenticate(req, db, 'client');
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await readJsonBody(req);
      const name = String(body.name || auth.user.name).trim();
      const phone = String(body.phone ?? auth.user.phone).trim();
      const city = String(body.city ?? auth.user.city).trim();
      const goalsSummary = String(body.goals_summary ?? body.goalsSummary ?? auth.user.goals_summary).trim();
      const ts = new Date().toISOString();
      await db.run('UPDATE users SET name = ?, phone = ?, city = ?, goals_summary = ?, updated_at = ? WHERE id = ?', [
        name,
        phone,
        city,
        goalsSummary,
        ts,
        auth.user.id,
      ]);
      const updated = await db.get(
        'SELECT id, customer_id, name, email, phone, city, goals_summary, role, created_at FROM users WHERE id = ?',
        [auth.user.id]
      );
      return sendJson(res, 200, { ok: true, user: updated });
    }

    if (method === 'POST' && pathname === '/api/client/appointments') {
      const auth = await authenticate(req, db, 'client');
      if (!auth) return sendJson(res, 401, { error: 'Please sign in or create your Client ID before booking.' });
      const body = await readJsonBody(req);
      const avail = await getAvailabilityRow(db);
      const dateYmd = String(body.appointmentDate || '').trim();
      const timeSlot = String(body.timeSlot || '').trim();
      const packageId = String(body.packageId || 'clarity-discovery').trim();
      const pkg = avail.packages.find((p) => p.id === packageId) || avail.packages[0];
      const serviceType = String(body.serviceType || pkg.name).trim();
      const questionnaire = body.questionnaire && typeof body.questionnaire === 'object' ? body.questionnaire : {};
      const payNow = Boolean(body.payNow);

      const daySlots = await getSlotsForDate(db, dateYmd);
      const matchedSlot = daySlots.slots.find((s) => s.time === timeSlot);
      if (!matchedSlot) {
        return sendJson(res, 400, { error: 'Selected date or time slot is outside coach availability.' });
      }
      if (!matchedSlot.available) {
        return sendJson(res, 409, { error: 'That time slot was just reserved. Please pick another open time.' });
      }

      const win = computeApprovalWindow(dateYmd, avail.approvalWindowDays);
      const ts = new Date().toISOString();
      const bookingCode = `BK-${new Date().getFullYear()}-${randomBytes(2).toString('hex').toUpperCase()}`;
      const paymentAmount = Number(pkg.priceInr || 0);
      const paymentStatus = paymentAmount === 0 ? 'Paid' : payNow ? 'Paid' : 'Unpaid';
      const paymentMethod = paymentAmount === 0 ? 'Complimentary' : payNow ? String(body.paymentMethod || 'Online Checkout') : '';
      const paymentRef = paymentAmount === 0 ? 'FREE-CALL' : payNow ? `PAY-RD-${randomBytes(3).toString('hex').toUpperCase()}` : '';
      const approvalNote = win.windowOpen
        ? 'Submitted inside the 4-day confirmation window. Ready for coach review.'
        : `Booked more than 4 days ahead. Final review opens on ${win.approvalOpensAt} (4 days before your session).`;

      try {
        const info = await db.insert(
          `INSERT INTO appointments
           (booking_code, user_id, customer_id, service_type, package_name, appointment_date, time_slot, duration_mins, status, approval_opens_at, approval_note, payment_status, payment_amount, payment_currency, payment_method, payment_ref, meeting_link, questionnaire_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?, ?, 'INR', ?, ?, '', ?, ?, ?)`,
          [
            bookingCode,
            auth.user.id,
            auth.user.customer_id,
            serviceType,
            pkg.name,
            dateYmd,
            timeSlot,
            pkg.durationMins || avail.slotDurationMins,
            win.approvalOpensAt,
            approvalNote,
            paymentStatus,
            paymentAmount,
            paymentMethod,
            paymentRef,
            JSON.stringify(questionnaire),
            ts,
            ts,
          ]
        );
        const created = await db.get('SELECT * FROM appointments WHERE id = ?', [Number(info.lastInsertRowid)]);
        return sendJson(res, 201, {
          ok: true,
          appointment: sanitizeClientAppointment(created, avail.approvalWindowDays),
        });
      } catch (err) {
        if (isUniqueViolation(err)) {
          return sendJson(res, 409, { error: 'This date and time slot is already booked. Please choose another slot.' });
        }
        throw err;
      }
    }

    const clientApptMatch = pathname.match(/^\/api\/client\/appointments\/(\d+)\/(questionnaire|pay|feedback)$/);
    if (clientApptMatch && (method === 'PUT' || method === 'POST')) {
      const auth = await authenticate(req, db, 'client');
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      const apptId = Number(clientApptMatch[1]);
      const action = clientApptMatch[2];
      const existing = await db.get('SELECT * FROM appointments WHERE id = ? AND user_id = ?', [apptId, auth.user.id]);
      if (!existing) return sendJson(res, 404, { error: 'Appointment not found for your account.' });
      const body = await readJsonBody(req);
      const ts = new Date().toISOString();
      const avail = await getAvailabilityRow(db);

      if (action === 'questionnaire') {
        const answers = body.questionnaire && typeof body.questionnaire === 'object' ? body.questionnaire : body;
        await db.run('UPDATE appointments SET questionnaire_json = ?, updated_at = ? WHERE id = ?', [
          JSON.stringify(answers),
          ts,
          apptId,
        ]);
      } else if (action === 'pay') {
        if (existing.status === 'Rejected') {
          return sendJson(res, 400, { error: 'Cannot pay for a rejected appointment.' });
        }
        const methodLabel = String(body.paymentMethod || 'UPI / Card Checkout').trim();
        const ref = `PAY-RD-${randomBytes(3).toString('hex').toUpperCase()}`;
        await db.run(
          'UPDATE appointments SET payment_status = ?, payment_method = ?, payment_ref = ?, updated_at = ? WHERE id = ?',
          ['Paid', methodLabel, ref, ts, apptId]
        );
      } else if (action === 'feedback') {
        const rating = Math.min(5, Math.max(1, Number(body.rating || 5)));
        const feedback = String(body.feedback || '').trim();
        if (!feedback) return sendJson(res, 400, { error: 'Please share your session reflection before submitting.' });
        await db.run('UPDATE appointments SET client_feedback = ?, client_rating = ?, updated_at = ? WHERE id = ?', [
          feedback,
          rating,
          ts,
          apptId,
        ]);
      }

      const updated = await db.get('SELECT * FROM appointments WHERE id = ?', [apptId]);
      return sendJson(res, 200, { ok: true, appointment: sanitizeClientAppointment(updated, avail.approvalWindowDays) });
    }

    // ------------------------------------------------------------------
    // 6. ADMIN AUTH & PANEL APIS
    // ------------------------------------------------------------------
    if (method === 'POST' && pathname === '/api/admin/login') {
      const body = await readJsonBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const user = await db.get("SELECT * FROM users WHERE email = ? AND role = 'admin'", [email]);
      if (!user || !verifyPassword(password, user.password_hash)) {
        return sendJson(res, 401, { error: 'Invalid coach/admin credentials.' });
      }
      const token = signToken({ sub: Number(user.id), role: 'admin', customerId: user.customer_id });
      const { password_hash, ...safeAdmin } = user;
      return sendJson(res, 200, { ok: true, token, user: safeAdmin });
    }

    if (pathname.startsWith('/api/admin/')) {
      const adminAuth = await authenticate(req, db, 'admin');
      if (!adminAuth) return sendJson(res, 401, { error: 'Coach/Admin sign-in required.' });
      const avail = await getAvailabilityRow(db);

      if (method === 'GET' && pathname === '/api/admin/overview') {
        const clientsCount = Number((await db.get("SELECT COUNT(*) as c FROM users WHERE role = 'client'")).c || 0);
        const appts = await db.all('SELECT status, payment_status, payment_amount, appointment_date FROM appointments');
        const leadsCount = Number((await db.get('SELECT COUNT(*) as c FROM leads')).c || 0);
        const newLeadsCount = Number((await db.get("SELECT COUNT(*) as c FROM leads WHERE status = 'new'")).c || 0);
        const blog = await getSection(db, 'blog', { posts: [] });
        const cms = await getSection(db, 'cms-pages', { pages: [] });
        const paidRevenue = appts
          .filter((a) => a.payment_status === 'Paid')
          .reduce((sum, a) => sum + Number(a.payment_amount || 0), 0);
        const within4DaysPending = appts.filter(
          (a) => a.status === 'Pending' && computeApprovalWindow(a.appointment_date, avail.approvalWindowDays).windowOpen
        ).length;
        return sendJson(res, 200, {
          admin: adminAuth.user,
          counts: {
            clients: clientsCount,
            appointmentsTotal: appts.length,
            pendingApprovals: appts.filter((a) => a.status === 'Pending').length,
            within4DaysPending,
            approvedUpcoming: appts.filter((a) => a.status === 'Approved').length,
            completedSessions: appts.filter((a) => a.status === 'Completed').length,
            leads: leadsCount,
            newLeads: newLeadsCount,
            blogs: (blog.posts || []).length,
            pages: (cms.pages || []).length,
            paidRevenue,
          },
        });
      }

      if (method === 'GET' && pathname === '/api/admin/clients') {
        const rows = await db.all(
          `SELECT u.id, u.customer_id, u.name, u.email, u.phone, u.city, u.goals_summary, u.created_at,
                  COUNT(a.id) as appointment_count
           FROM users u
           LEFT JOIN appointments a ON a.user_id = u.id
           WHERE u.role = 'client'
           GROUP BY u.id, u.customer_id, u.name, u.email, u.phone, u.city, u.goals_summary, u.created_at
           ORDER BY u.id DESC`
        );
        const clients = rows.map((r) => ({ ...r, appointment_count: Number(r.appointment_count || 0) }));
        return sendJson(res, 200, { clients });
      }

      if (method === 'GET' && pathname === '/api/admin/appointments') {
        const rows = await db.all(
          `SELECT a.*, u.name as client_name, u.email as client_email, u.phone as client_phone
           FROM appointments a
           JOIN users u ON u.id = a.user_id
           ORDER BY a.appointment_date ASC, a.id DESC`
        );
        return sendJson(res, 200, {
          approvalWindowDays: avail.approvalWindowDays,
          appointments: rows.map((r) => adminFormatAppointment(r, avail.approvalWindowDays)),
        });
      }

      const adminApptMatch = pathname.match(/^\/api\/admin\/appointments\/(\d+)$/);
      if (adminApptMatch && method === 'PATCH') {
        const apptId = Number(adminApptMatch[1]);
        const existing = await db.get('SELECT * FROM appointments WHERE id = ?', [apptId]);
        if (!existing) return sendJson(res, 404, { error: 'Appointment not found' });
        const body = await readJsonBody(req);
        const status = body.status ?? existing.status;
        const validStatuses = ['Pending', 'Approved', 'Rejected', 'Completed'];
        if (!validStatuses.includes(status)) return sendJson(res, 400, { error: 'Invalid status' });

        const paymentStatus = body.paymentStatus ?? existing.payment_status;
        const meetingLink = body.meetingLink !== undefined ? String(body.meetingLink).trim() : existing.meeting_link;
        const approvalNote = body.approvalNote !== undefined ? String(body.approvalNote).trim() : existing.approval_note;
        const coachGoalsProgress =
          body.coachGoalsProgress !== undefined ? String(body.coachGoalsProgress).trim() : existing.coach_goals_progress;
        const privateCoachNotes =
          body.privateCoachNotes !== undefined ? String(body.privateCoachNotes).trim() : existing.private_coach_notes;
        const ts = new Date().toISOString();

        await db.run(
          `UPDATE appointments
           SET status = ?, payment_status = ?, meeting_link = ?, approval_note = ?, coach_goals_progress = ?, private_coach_notes = ?, updated_at = ?
           WHERE id = ?`,
          [status, paymentStatus, meetingLink, approvalNote, coachGoalsProgress, privateCoachNotes, ts, apptId]
        );

        await logAdminAction(db, adminAuth.user.email, 'update_appointment', 'appointment', apptId, { status, paymentStatus });
        const updated = await db.get(
          `SELECT a.*, u.name as client_name, u.email as client_email, u.phone as client_phone
           FROM appointments a JOIN users u ON u.id = a.user_id WHERE a.id = ?`,
          [apptId]
        );
        return sendJson(res, 200, { ok: true, appointment: adminFormatAppointment(updated, avail.approvalWindowDays) });
      }

      if (method === 'GET' && pathname === '/api/admin/availability') {
        return sendJson(res, 200, avail);
      }

      if (method === 'PUT' && pathname === '/api/admin/availability') {
        const body = await readJsonBody(req);
        const ts = new Date().toISOString();
        const weeklySlots = body.weeklySlots || avail.weeklySlots;
        const blockedDates = Array.isArray(body.blockedDates) ? body.blockedDates : avail.blockedDates;
        const approvalWindowDays = Number(body.approvalWindowDays || avail.approvalWindowDays);
        const questionnaireFields = Array.isArray(body.questionnaireFields)
          ? body.questionnaireFields
          : avail.questionnaireFields;
        const packages = Array.isArray(body.packages) ? body.packages : avail.packages;
        await db.run(
          `UPDATE coach_availability
           SET approval_window_days = ?, weekly_slots_json = ?, blocked_dates_json = ?, packages_json = ?, questionnaire_fields_json = ?, updated_at = ?
           WHERE id = 1`,
          [
            approvalWindowDays,
            JSON.stringify(weeklySlots),
            JSON.stringify(blockedDates),
            JSON.stringify(packages),
            JSON.stringify(questionnaireFields),
            ts,
          ]
        );
        await logAdminAction(db, adminAuth.user.email, 'update_availability', 'coach_availability', '1');
        return sendJson(res, 200, { ok: true, availability: await getAvailabilityRow(db) });
      }

      // Leads CRM
      if (method === 'GET' && pathname === '/api/admin/leads') {
        const rows = await db.all('SELECT * FROM leads ORDER BY id DESC');
        const leads = rows.map((r) => ({ ...r, id: Number(r.id), data: JSON.parse(r.data_json || '{}') }));
        return sendJson(res, 200, { leads });
      }

      const leadMatch = pathname.match(/^\/api\/admin\/leads\/(\d+)$/);
      if (leadMatch && method === 'PATCH') {
        const leadId = Number(leadMatch[1]);
        const body = await readJsonBody(req);
        const row = await db.get('SELECT * FROM leads WHERE id = ?', [leadId]);
        if (!row) return sendJson(res, 404, { error: 'Lead not found' });
        await db.run('UPDATE leads SET status = ?, notes = ? WHERE id = ?', [
          body.status ?? row.status,
          body.notes ?? row.notes,
          leadId,
        ]);
        return sendJson(res, 200, { ok: true });
      }
      if (leadMatch && method === 'DELETE') {
        await db.run('DELETE FROM leads WHERE id = ?', [Number(leadMatch[1])]);
        return sendJson(res, 200, { ok: true });
      }

      // Blog CMS CRUD
      if (method === 'GET' && pathname === '/api/admin/blogs') {
        return sendJson(res, 200, await getSection(db, 'blog', { posts: [] }));
      }
      if (method === 'POST' && pathname === '/api/admin/blogs') {
        const body = await readJsonBody(req);
        const data = await getSection(db, 'blog', { posts: [] });
        const posts = [...(data.posts || [])];
        const title = String(body.title || '').trim();
        if (!title) return sendJson(res, 400, { error: 'Post title is required.' });
        const slug = slugify(body.slug || title) || `post-${Date.now()}`;
        const analysis = scoreSeoContent({
          title,
          seoTitle: body.seoTitle || title,
          seoDescription: body.seoDescription || body.excerpt || '',
          content: body.content || '',
          focusKeyword: body.focusKeyword || '',
          ogImage: body.ogImage || '',
        });
        const post = {
          id: String(body.id || Date.now()),
          slug,
          title,
          category: String(body.category || 'Life Clarity').trim(),
          excerpt: String(body.excerpt || '').trim(),
          content: String(body.content || '').trim(),
          author: String(body.author || 'Rashi Dhingra').trim(),
          publishedAt: String(body.publishedAt || new Date().toISOString().slice(0, 10)),
          status: body.status === 'draft' ? 'draft' : 'published',
          focusKeyword: String(body.focusKeyword || '').trim(),
          seoTitle: String(body.seoTitle || title).trim(),
          seoDescription: String(body.seoDescription || body.excerpt || '').trim(),
          ogImage: String(body.ogImage || 'assets/4673.webp').trim(),
          readTime: analysis.readTime,
        };
        const idx = posts.findIndex((p) => p.id === post.id);
        if (idx >= 0) posts[idx] = post;
        else posts.unshift(post);
        await saveSection(db, 'blog', { posts });
        await logAdminAction(db, adminAuth.user.email, 'save_blog', 'blog', post.id, { slug: post.slug });
        return sendJson(res, 200, { ok: true, post, seoScore: analysis });
      }
      const blogDelMatch = pathname.match(/^\/api\/admin\/blogs\/([^/]+)$/);
      if (blogDelMatch && method === 'DELETE') {
        const data = await getSection(db, 'blog', { posts: [] });
        const posts = (data.posts || []).filter((p) => p.id !== blogDelMatch[1]);
        await saveSection(db, 'blog', { posts });
        return sendJson(res, 200, { ok: true });
      }

      // Dynamic Pages CMS Builder
      if (method === 'GET' && pathname === '/api/admin/pages') {
        return sendJson(res, 200, await getSection(db, 'cms-pages', { pages: [] }));
      }
      if (method === 'POST' && pathname === '/api/admin/pages') {
        const body = await readJsonBody(req);
        const data = await getSection(db, 'cms-pages', { pages: [] });
        const pages = [...(data.pages || [])];
        const title = String(body.title || '').trim();
        if (!title) return sendJson(res, 400, { error: 'Page title is required.' });
        const slug = slugify(body.slug || title);
        if (!slug) return sendJson(res, 400, { error: 'Valid page slug is required.' });
        const ts = new Date().toISOString();
        const page = {
          id: String(body.id || `pg-${Date.now()}`),
          slug,
          title,
          subtitle: String(body.subtitle || '').trim(),
          category: String(body.category || 'Coaching Resource').trim(),
          status: body.status === 'draft' ? 'draft' : 'published',
          showInNav: Boolean(body.showInNav),
          content: String(body.content || '').trim(),
          seoTitle: String(body.seoTitle || `${title} | Rashi Dhingra`).trim(),
          seoDescription: String(body.seoDescription || body.subtitle || '').trim(),
          updatedAt: ts,
        };
        const idx = pages.findIndex((p) => p.id === page.id || p.slug === page.slug);
        if (idx >= 0) pages[idx] = page;
        else pages.push(page);
        await saveSection(db, 'cms-pages', { pages });
        await saveSection(db, `seo:${slug}`, {
          slug,
          title: page.seoTitle,
          description: page.seoDescription,
          index: page.status === 'published',
          follow: true,
          sitemap: page.status === 'published',
          canonical: '',
          ogImage: 'assets/2802.webp',
          updatedAt: ts,
        });
        await logAdminAction(db, adminAuth.user.email, 'save_page', 'cms_page', slug);
        return sendJson(res, 200, { ok: true, page });
      }
      const pageDelMatch = pathname.match(/^\/api\/admin\/pages\/([^/]+)$/);
      if (pageDelMatch && method === 'DELETE') {
        const data = await getSection(db, 'cms-pages', { pages: [] });
        const pages = (data.pages || []).filter((p) => p.id !== pageDelMatch[1]);
        await saveSection(db, 'cms-pages', { pages });
        return sendJson(res, 200, { ok: true });
      }

      // SEO Manager + Analyzer
      if (method === 'GET' && pathname === '/api/admin/seo') {
        const rows = await db.all("SELECT section, data_json FROM site_content WHERE section LIKE 'seo:%'");
        const pages = {};
        for (const r of rows) pages[r.section.slice(4)] = JSON.parse(r.data_json);
        return sendJson(res, 200, {
          globalSeo: await getSection(db, 'seo-global', { siteIndexable: true }),
          pages,
        });
      }
      if (method === 'PUT' && pathname === '/api/admin/seo/global') {
        const body = await readJsonBody(req);
        const current = await getSection(db, 'seo-global', {});
        const updated = { ...current, ...body, updatedAt: new Date().toISOString() };
        await saveSection(db, 'seo-global', updated);
        return sendJson(res, 200, { ok: true, globalSeo: updated });
      }
      const seoSlugMatch = pathname.match(/^\/api\/admin\/seo\/page\/([^/]+)$/);
      if (seoSlugMatch && method === 'PUT') {
        const slug = slugify(seoSlugMatch[1]);
        const body = await readJsonBody(req);
        const updated = { ...body, slug, updatedAt: new Date().toISOString() };
        await saveSection(db, `seo:${slug}`, updated);
        return sendJson(res, 200, { ok: true, pageSeo: updated });
      }
      if (method === 'POST' && pathname === '/api/admin/seo/analyze') {
        const body = await readJsonBody(req);
        return sendJson(res, 200, scoreSeoContent(body));
      }

      // Media Uploads
      if (method === 'GET' && pathname === '/api/admin/media') {
        const files = await db.all(
          'SELECT id, filename, mimetype, size, alt_text, created_at FROM media_files ORDER BY created_at DESC'
        );
        return sendJson(res, 200, { files });
      }
      if (method === 'POST' && pathname === '/api/admin/media') {
        const body = await readJsonBody(req, 5 * 1024 * 1024);
        const filename = String(body.filename || 'upload.webp').replace(/[^a-zA-Z0-9._-]/g, '_');
        const mimetype = String(body.mimetype || 'image/webp');
        const b64 = String(body.dataBase64 || '').replace(/^data:[^;]+;base64,/, '');
        if (!b64) return sendJson(res, 400, { error: 'Image data is empty.' });
        const size = Buffer.from(b64, 'base64').length;
        const id = `med_${randomBytes(6).toString('hex')}`;
        const ts = new Date().toISOString();
        await db.run(
          'INSERT INTO media_files (id, filename, mimetype, size, data_base64, alt_text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [id, filename, mimetype, size, b64, String(body.altText || ''), ts]
        );
        return sendJson(res, 201, {
          ok: true,
          file: { id, filename, mimetype, size, url: `/api/media/${id}`, created_at: ts },
        });
      }
      const mediaDelMatch = pathname.match(/^\/api\/admin\/media\/([^/]+)$/);
      if (mediaDelMatch && method === 'DELETE') {
        await db.run('DELETE FROM media_files WHERE id = ?', [mediaDelMatch[1]]);
        return sendJson(res, 200, { ok: true });
      }

      // Full Backup Export
      if (method === 'GET' && pathname === '/api/admin/export-backup') {
        const sections = await db.all('SELECT * FROM site_content');
        const leads = await db.all('SELECT * FROM leads');
        const clients = await db.all(
          'SELECT id, customer_id, name, email, phone, city, goals_summary, role, created_at FROM users'
        );
        const appointments = await db.all('SELECT * FROM appointments');
        return sendJson(res, 200, {
          exportedAt: new Date().toISOString(),
          sections,
          leads,
          clients,
          appointments,
        });
      }
    }

    // ------------------------------------------------------------------
    // 7. CLEAN DYNAMIC PAGE ROUTES & STATIC FILES
    // ------------------------------------------------------------------
    if (method === 'GET' && pathname.startsWith('/p/')) {
      const target = path.join(ROOT, 'page.html');
      if (fs.existsSync(target)) return serveStaticFile(res, target);
    }
    if (method === 'GET' && pathname.startsWith('/blog/') && pathname !== '/blog/') {
      const target = path.join(ROOT, 'blog.html');
      if (fs.existsSync(target)) return serveStaticFile(res, target);
    }

    let relPath = pathname === '/' ? '/index.html' : pathname;
    if (!path.extname(relPath)) {
      const htmlCandidate = path.join(ROOT, `${relPath}.html`);
      if (fs.existsSync(htmlCandidate)) {
        return serveStaticFile(res, htmlCandidate);
      }
    }

    const safePath = path.normalize(path.join(ROOT, relPath));
    if (!safePath.startsWith(ROOT) || relPath.startsWith('/data') || relPath.startsWith('/server') || relPath === '/.env') {
      return sendJson(res, 403, { error: 'Forbidden' });
    }
    if (fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
      return serveStaticFile(res, safePath);
    }

    return sendText(res, 404, 'Not Found');
  } catch (err) {
    if (err?.message === 'PAYLOAD_TOO_LARGE') return sendJson(res, 413, { error: 'Payload too large' });
    if (err?.message === 'INVALID_JSON') return sendJson(res, 400, { error: 'Invalid JSON request body' });
    console.error('[server error]', err);
    return sendJson(res, 500, { error: 'Internal server error' });
  }
});

if (process.env.NO_LISTEN !== '1') {
  getDb()
    .then((db) => {
      server.listen(PORT, '0.0.0.0', () => {
        console.log(`Rashi Dhingra Platform listening on http://127.0.0.1:${PORT} (${db.isPg ? 'Neon Postgres' : 'SQLite'})`);
      });
    })
    .catch((err) => {
      console.error('Database initialization failed:', err);
      process.exit(1);
    });
}

export { server };
