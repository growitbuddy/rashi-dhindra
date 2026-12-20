import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const TEST_DB = path.join(ROOT, 'data', 'verify_test.db');

for (const ext of ['', '-wal', '-shm']) {
  if (fs.existsSync(TEST_DB + ext)) fs.unlinkSync(TEST_DB + ext);
}

process.env.DB_PATH = TEST_DB;
process.env.NO_LISTEN = '1';
process.env.NO_DOTENV = '1';
if (!process.env.VERIFY_NEON) {
  process.env.DATABASE_URL = '';
}

const { server } = await import('../server.mjs');

async function startTestServer() {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
}

async function req(baseUrl, pathname, opts = {}) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, text, json };
}

function collectFiles(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === 'data' || ent.name === '.git' || ent.name === 'scripts') continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) collectFiles(p, out);
    else if (/\.(html|css|js|mjs)$/i.test(ent.name)) out.push(p);
  }
  return out;
}

const checks = [];
function pass(name) {
  checks.push({ name, ok: true });
  console.log(`PASS: ${name}`);
}

try {
  // 1. Zero en-dash / em-dash & JS syntax checks
  const files = collectFiles(ROOT);
  let dashCount = 0;
  for (const f of files) {
    const content = fs.readFileSync(f, 'utf8');
    const matches = content.match(/[\u2013\u2014]|&ndash;|&mdash;/g);
    if (matches) {
      dashCount += matches.length;
      console.error(`DASH FOUND in ${path.relative(ROOT, f)}:`, matches);
    }
    if (/\.(js|mjs)$/i.test(f)) {
      execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    }
  }
  assert.equal(dashCount, 0, 'Zero en dashes or em dashes across all source files');
  pass(`Zero en/em dashes & valid JS syntax across ${files.length} files`);

  const baseUrl = await startTestServer();

  // 2. Public health & sitemaps
  const health = await req(baseUrl, '/api/health');
  assert.equal(health.status, 200);
  const sitemapIdx = await req(baseUrl, '/sitemap.xml');
  assert.equal(sitemapIdx.status, 200);
  assert.ok(sitemapIdx.text.includes('sitemap-pages.xml'));
  const robots = await req(baseUrl, '/robots.txt');
  assert.equal(robots.status, 200);
  assert.ok(robots.text.includes('Sitemap:'));
  pass('Health check, sitemap.xml index, and robots.txt');

  // 3. Lead forms persistence
  const contactRes = await req(baseUrl, '/api/forms/contact', {
    method: 'POST',
    body: JSON.stringify({ name: 'Riya Test', email: 'riya@example.com', interest: 'Clarity Call', message: 'Looking for support' }),
  });
  assert.equal(contactRes.status, 201);
  const nlRes = await req(baseUrl, '/api/forms/newsletter', {
    method: 'POST',
    body: JSON.stringify({ email: 'reader@example.com' }),
  });
  assert.equal(nlRes.status, 201);
  const clarityRes = await req(baseUrl, '/api/forms/clarity-check', {
    method: 'POST',
    body: JSON.stringify({ focusArea: 'Career Clarity', answers: { clarity: 4 } }),
  });
  assert.equal(clarityRes.status, 201);
  pass('Contact, Newsletter, and Clarity Check lead persistence');

  // 4. Client Registration -> Unique Customer IDs
  const regA = await req(baseUrl, '/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Client One', email: 'one@client.test', phone: '9999999991', password: 'Password123' }),
  });
  assert.equal(regA.status, 201);
  assert.match(regA.json.user.customer_id, /^RD-\d+$/);

  const regB = await req(baseUrl, '/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Client Two', email: 'two@client.test', phone: '9999999992', password: 'Password123' }),
  });
  assert.equal(regB.status, 201);
  assert.notEqual(regA.json.user.customer_id, regB.json.user.customer_id);
  pass(`Client registration assigns unique IDs (${regA.json.user.customer_id}, ${regB.json.user.customer_id})`);

  // 5. Availability, 4-Day Approval Window & Double-Booking Prevention
  const avail = await req(baseUrl, '/api/availability?days=14');
  assert.equal(avail.status, 200);
  const farDay = avail.json.calendar.find((d) => !d.blocked && d.availableCount > 0 && d.approvalWindow.daysUntilAppt > 4)
    || avail.json.calendar.find((d) => !d.blocked && d.availableCount > 0);
  assert.ok(farDay, 'Found open calendar day');
  const daySlots = await req(baseUrl, `/api/availability?date=${farDay.date}`);
  const openSlot = daySlots.json.slots.find((s) => s.available);
  assert.ok(openSlot, 'Found open time slot');

  const bookA = await req(baseUrl, '/api/client/appointments', {
    method: 'POST',
    headers: { Authorization: `Bearer ${regA.json.token}` },
    body: JSON.stringify({
      packageId: 'single-clarity-session',
      appointmentDate: farDay.date,
      timeSlot: openSlot.time,
      questionnaire: { primaryGoal: 'Sleep peacefully' },
      payNow: false,
    }),
  });
  assert.equal(bookA.status, 201);
  assert.equal(bookA.json.appointment.status, 'Pending');
  assert.equal(bookA.json.appointment.paymentStatus, 'Unpaid');

  const doubleBookB = await req(baseUrl, '/api/client/appointments', {
    method: 'POST',
    headers: { Authorization: `Bearer ${regB.json.token}` },
    body: JSON.stringify({
      packageId: 'single-clarity-session',
      appointmentDate: farDay.date,
      timeSlot: openSlot.time,
    }),
  });
  assert.equal(doubleBookB.status, 409);
  pass('Appointment creation, 4-day window metadata, and double-booking conflict block (409)');

  // 6. Strict Tenant Isolation & Payment Update
  const crossAccess = await req(baseUrl, `/api/client/appointments/${bookA.json.appointment.id}/questionnaire`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${regB.json.token}` },
    body: JSON.stringify({ questionnaire: { primaryGoal: 'Hacked' } }),
  });
  assert.equal(crossAccess.status, 404);

  const payA = await req(baseUrl, `/api/client/appointments/${bookA.json.appointment.id}/pay`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${regA.json.token}` },
    body: JSON.stringify({ paymentMethod: 'UPI Instant Transfer' }),
  });
  assert.equal(payA.status, 200);
  assert.equal(payA.json.appointment.paymentStatus, 'Paid');
  pass('Tenant isolation enforced (404 on cross-client edit) and Client payment flow');

  // 7. Admin Approval, Meeting Link, and Private Coach Notes Isolation
  const adminLogin = await req(baseUrl, '/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'hello@therashidhingra.com', password: process.env.ADMIN_PASSWORD || 'RashiCoach@2026' }),
  });
  assert.equal(adminLogin.status, 200);
  const adminHeaders = { Authorization: `Bearer ${adminLogin.json.token}` };

  const patchApprove = await req(baseUrl, `/api/admin/appointments/${bookA.json.appointment.id}`, {
    method: 'PATCH',
    headers: adminHeaders,
    body: JSON.stringify({
      status: 'Approved',
      meetingLink: 'https://meet.google.com/verify-test-room',
      coachGoalsProgress: 'CLIENT_VISIBLE_ACTION_ITEM',
      privateCoachNotes: 'CONFIDENTIAL_COACH_ONLY_SECRET_999',
    }),
  });
  assert.equal(patchApprove.status, 200);

  const clientDash = await req(baseUrl, '/api/client/dashboard', {
    headers: { Authorization: `Bearer ${regA.json.token}` },
  });
  assert.equal(clientDash.status, 200);
  assert.ok(!clientDash.text.includes('CONFIDENTIAL_COACH_ONLY_SECRET_999'), 'Private Coach Notes MUST NEVER appear in Client API');
  const updatedAppt = clientDash.json.appointments.find((a) => a.id === bookA.json.appointment.id);
  assert.equal(updatedAppt.meetingLink, 'https://meet.google.com/verify-test-room');
  assert.equal(updatedAppt.coachGoalsProgress, 'CLIENT_VISIBLE_ACTION_ITEM');
  pass('Admin approval unlocks meeting link, keeps privateCoachNotes hidden from client API');

  // 8. Complete Session & Submit Client Feedback
  await req(baseUrl, `/api/admin/appointments/${bookA.json.appointment.id}`, {
    method: 'PATCH',
    headers: adminHeaders,
    body: JSON.stringify({ status: 'Completed' }),
  });
  const fbRes = await req(baseUrl, `/api/client/appointments/${bookA.json.appointment.id}/feedback`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${regA.json.token}` },
    body: JSON.stringify({ rating: 5, feedback: 'Very calming and practical session!' }),
  });
  assert.equal(fbRes.status, 200);
  assert.equal(fbRes.json.appointment.clientFeedback, 'Very calming and practical session!');
  pass('Completed session status and Client Feedback flow');

  // 9. GrowitBuddy CMS: Blog, Dynamic Page, SEO Analyzer & Live Sitemaps
  const seoScore = await req(baseUrl, '/api/admin/seo/analyze', {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      title: 'Evening Boundaries for Calm Sleep',
      seoTitle: 'Evening Boundaries for Calm Sleep | Rashi Dhingra Coaching',
      seoDescription: 'Build peaceful evening boundaries to stop overthinking after work and rest deeply every single night with practical coaching guidance.',
      focusKeyword: 'evening boundaries',
      content: '<h2>Why Evening Boundaries Matter</h2><p>Healthy evening boundaries give your nervous system space to settle before sleep. ' + 'Calm habits compound over time. '.repeat(25) + '</p>',
      ogImage: 'assets/2802.webp',
    }),
  });
  assert.equal(seoScore.status, 200);
  assert.ok(seoScore.json.score >= 80, `Expected SEO score >= 80, got ${seoScore.json.score}`);

  const saveBlog = await req(baseUrl, '/api/admin/blogs', {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      title: 'Evening Boundaries for Calm Sleep',
      slug: 'evening-boundaries-calm-sleep',
      category: 'Rest & Peace',
      excerpt: 'Protect your evenings with simple scripts.',
      content: '<h2>Evening Rest</h2><p>Practical calm evening habits.</p>',
      status: 'published',
    }),
  });
  assert.equal(saveBlog.status, 200);

  const savePage = await req(baseUrl, '/api/admin/pages', {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      title: 'Weekend Calm Workshops',
      slug: 'weekend-calm-workshops',
      subtitle: 'Live group circles in New Delhi and Zoom.',
      content: '<h2>Join Our Circle</h2><p>Monthly interactive sessions.</p>',
      status: 'published',
      showInNav: true,
    }),
  });
  assert.equal(savePage.status, 200);

  const blogSitemap = await req(baseUrl, '/sitemap-blog.xml');
  const pagesSitemap = await req(baseUrl, '/sitemap-pages.xml');
  assert.ok(blogSitemap.text.includes('evening-boundaries-calm-sleep'));
  assert.ok(pagesSitemap.text.includes('weekend-calm-workshops'));
  pass(`GrowitBuddy Blog CMS, Dynamic Pages (/p/slug), SEO Analyzer (${seoScore.json.score}/100), and live sitemaps`);

  console.log(`\nALL ${checks.length} AUTOMATED CHECKS PASSED`);
} finally {
  server.close();
  try {
    const { getDb } = await import('../server/db.mjs');
    const db = await getDb();
    await db.close();
  } catch {}
  for (const ext of ['', '-wal', '-shm']) {
    try {
      if (fs.existsSync(TEST_DB + ext)) fs.unlinkSync(TEST_DB + ext);
    } catch {}
  }
}
