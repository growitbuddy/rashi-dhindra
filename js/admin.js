(function () {
  const ADMIN_KEY = 'rd_admin_token';
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const state = {
    token: localStorage.getItem(ADMIN_KEY) || '',
    overview: null,
    appointments: [],
    clients: [],
    availability: null,
    leads: [],
    blogs: [],
    pages: [],
    seo: { globalSeo: { siteIndexable: true }, pages: {} },
    media: [],
    ovSnapshot: 'all',
    ovStatus: 'all',
    ovSearch: '',
    apptFilter: 'all',
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function initials(name) {
    const parts = String(name || 'CL').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (parts[0] || 'CL').slice(0, 2).toUpperCase();
  }

  async function api(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    const res = await fetch(path, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  function closeMobileSidebar() {
    document.getElementById('studioSidebar')?.classList.remove('open');
    const bd = document.getElementById('studioSidebarBackdrop');
    if (bd) bd.hidden = true;
  }

  function showTab(tabKey) {
    document.querySelectorAll('[data-admin-tab]').forEach((b) => b.classList.toggle('active', b.dataset.adminTab === tabKey));
    const map = {
      overview: 'adminTabOverview',
      appointments: 'adminTabAppointments',
      clients: 'adminTabClients',
      schedule: 'adminTabSchedule',
      leads: 'adminTabLeads',
      payments: 'adminTabPayments',
      blogs: 'adminTabBlogs',
      pages: 'adminTabPages',
      seo: 'adminTabSeo',
      media: 'adminTabMedia',
    };
    Object.entries(map).forEach(([k, id]) => {
      const el = document.getElementById(id);
      if (el) el.hidden = k !== tabKey;
    });
    closeMobileSidebar();
  }

  function statusPillClass(status) {
    const s = String(status || '').toLowerCase();
    if (s === 'approved' || s === 'paid') return 'pill-approved';
    if (s === 'completed') return 'pill-gold';
    if (s === 'rejected') return 'pill-rejected';
    return 'pill-pending';
  }

  function renderPulseAndHeader() {
    const c = state.overview?.counts || {};
    const admin = state.overview?.admin || {};
    document.getElementById('sidebarAdminName').textContent = admin.name || 'Rashi Dhingra';

    const today = new Date();
    document.getElementById('pulseDatePill').textContent = today.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
    });

    const avatars = state.clients.slice(0, 4).map((cl) => `<span title="${esc(cl.name)}">${esc(initials(cl.name))}</span>`).join('');
    document.getElementById('pulseAvatars').innerHTML = avatars || '<span>RD</span>';
    document.getElementById('pulseSummaryText').textContent = `${c.approvedUpcoming || 0} Approved & ${c.pendingApprovals || 0} Pending`;

    document.getElementById('statUpcomingNum').textContent = c.approvedUpcoming || 0;
    document.getElementById('statClientsSub').textContent = `/ ${c.clients || 0} clients`;
    document.getElementById('statRevenueNum').innerHTML = `&#8377;${Number(c.paidRevenue || 0).toLocaleString('en-IN')}`;

    const unpaidCount = state.appointments.filter((a) => a.paymentAmount > 0 && a.paymentStatus !== 'Paid' && a.status !== 'Rejected').length;
    document.getElementById('statUnpaidSub').textContent = `${unpaidCount} unpaid`;
    document.getElementById('statPendingNum').textContent = c.pendingApprovals || 0;
    document.getElementById('statWindowSub').textContent = `${c.within4DaysPending || 0} in 4-day window`;

    const pendingBadge = document.getElementById('navPendingBadge');
    const pendingTotal = Number(c.pendingApprovals || 0);
    pendingBadge.textContent = pendingTotal;
    pendingBadge.hidden = pendingTotal === 0;

    const leadsBadge = document.getElementById('navLeadsBadge');
    const newLeads = Number(c.newLeads || 0);
    leadsBadge.textContent = newLeads;
    leadsBadge.hidden = newLeads === 0;

    document.getElementById('ovCountAll').textContent = state.appointments.length;
    document.getElementById('ovCountWin').textContent = c.within4DaysPending || 0;
    document.getElementById('ovCountUnpaid').textContent = unpaidCount;

    document.getElementById('bentoApptsDesc').textContent = `${c.pendingApprovals || 0} awaiting review (${c.within4DaysPending || 0} inside 4-day window).`;
    document.getElementById('bentoBlogsDesc').textContent = `${c.blogs || 0} articles & ${c.pages || 0} CMS pages synced to sitemap.`;
    document.getElementById('bentoLeadsDesc').textContent = `${c.leads || 0} total inquiries (${c.newLeads || 0} new awaiting reply).`;
  }

  function renderSessionCard(a) {
    return `
      <button type="button" class="studio-member-card" data-open-appt="${a.id}">
        <div class="member-card-top">
          <span class="member-initials">${esc(initials(a.clientName))}</span>
          <span class="member-arrow">&rarr;</span>
        </div>
        <div class="member-card-body">
          <strong>${esc(a.clientName || a.customerId)}</strong>
          <span>${esc(a.customerId)} &bull; ${esc(a.packageName)}</span>
          <small class="member-time-line">${esc(a.appointmentDate)} at ${esc(a.timeSlot)}</small>
        </div>
        <div class="member-card-pills">
          <span class="mini-pill ${statusPillClass(a.status)}">${esc(a.status)}</span>
          <span class="mini-pill ${a.paymentStatus === 'Paid' ? 'pill-approved' : 'pill-pending'}">${
            a.paymentAmount === 0 ? 'Free' : esc(a.paymentStatus)
          }</span>
        </div>
      </button>`;
  }

  function renderOverviewGrid() {
    const q = state.ovSearch.trim().toLowerCase();
    const list = state.appointments.filter((a) => {
      if (state.ovSnapshot === 'window' && !(a.status === 'Pending' && a.approvalWindowOpen)) return false;
      if (state.ovSnapshot === 'unpaid' && !(a.paymentAmount > 0 && a.paymentStatus !== 'Paid' && a.status !== 'Rejected')) return false;
      if (state.ovStatus !== 'all' && a.status !== state.ovStatus) return false;
      if (q) {
        const hay = `${a.clientName} ${a.customerId} ${a.bookingCode} ${a.packageName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    document.getElementById('ovMembersLabel').textContent = `${list.length} sessions`;
    const grid = document.getElementById('ovSessionCardsGrid');
    grid.innerHTML = list.length
      ? list.map(renderSessionCard).join('')
      : '<div class="studio-surface-card"><p class="small-muted">No sessions match this filter.</p></div>';

    bindDrawerTriggers(grid);
  }

  function renderAppointments() {
    const wrap = document.getElementById('adminAppointmentsList');
    const filtered = state.appointments.filter((a) => {
      if (state.apptFilter === 'all') return true;
      if (state.apptFilter === 'window') return a.status === 'Pending' && a.approvalWindowOpen;
      return a.status === state.apptFilter;
    });

    wrap.innerHTML = filtered.length
      ? filtered.map(renderSessionCard).join('')
      : '<div class="studio-surface-card"><p class="small-muted">No appointments match this filter.</p></div>';

    bindDrawerTriggers(wrap);
  }

  function bindDrawerTriggers(container) {
    container.querySelectorAll('[data-open-appt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const appt = state.appointments.find((x) => String(x.id) === btn.dataset.openAppt);
        if (appt) openApptDrawer(appt);
      });
    });
  }

  function openApptDrawer(a) {
    document.getElementById('drawerBookingCode').textContent = `${a.bookingCode} | ${a.customerId}`;
    document.getElementById('drawerTitle').textContent = `${a.clientName || 'Client'} - ${a.packageName}`;
    document.getElementById('drawerClientSub').textContent = `${a.appointmentDate} at ${a.timeSlot} | ${a.clientEmail}${a.clientPhone ? ` | ${a.clientPhone}` : ''}`;

    const qText = Object.keys(a.questionnaire || {}).length
      ? Object.entries(a.questionnaire)
          .map(([k, v]) => `${k}: ${v}`)
          .join('\n')
      : 'Client has not completed the pre-session questionnaire yet.';

    const body = document.getElementById('drawerBody');
    body.innerHTML = `
      <div class="approval-callout">
        <strong>4-Day Workflow:</strong> ${esc(a.approvalWindowLabel)}. ${esc(a.approvalNote || '')}
      </div>

      <div class="drawer-block">
        <span class="eyebrow">CLIENT PRE-SESSION QUESTIONNAIRE</span>
        <pre class="quest-preview">${esc(qText)}</pre>
      </div>

      ${
        a.clientFeedback
          ? `<div class="feedback-saved-box"><strong>Client-Submitted Feedback (${a.clientRating}/5):</strong><p>${esc(a.clientFeedback)}</p></div>`
          : '<p class="small-muted">No client feedback submitted yet.</p>'
      }

      <form class="form-stack drawer-edit-form" id="drawerApptForm">
        <div class="field-row-2">
          <div class="field">
            <label>Approval Status</label>
            <select name="status">
              <option value="Pending" ${a.status === 'Pending' ? 'selected' : ''}>Pending</option>
              <option value="Approved" ${a.status === 'Approved' ? 'selected' : ''}>Approved</option>
              <option value="Completed" ${a.status === 'Completed' ? 'selected' : ''}>Completed</option>
              <option value="Rejected" ${a.status === 'Rejected' ? 'selected' : ''}>Rejected</option>
            </select>
          </div>
          <div class="field">
            <label>Payment Status</label>
            <select name="paymentStatus">
              <option value="Unpaid" ${a.paymentStatus === 'Unpaid' ? 'selected' : ''}>Unpaid</option>
              <option value="Pending" ${a.paymentStatus === 'Pending' ? 'selected' : ''}>Pending</option>
              <option value="Paid" ${a.paymentStatus === 'Paid' ? 'selected' : ''}>Paid</option>
            </select>
          </div>
        </div>

        <div class="field">
          <label>Consultation Meeting Link (Shown to Client when Approved)</label>
          <input type="url" name="meetingLink" value="${esc(a.meetingLink)}" placeholder="https://meet.google.com/..." />
        </div>

        <div class="field">
          <label>Client-Visible Goals &amp; Action Points (Visible on Client Dashboard)</label>
          <textarea name="coachGoalsProgress" rows="3" placeholder="Action points the client will see inside their portal...">${esc(a.coachGoalsProgress)}</textarea>
        </div>

        <div class="field private-notes-field">
          <label>Private Coach Notes (Coach Only, Never Exposed to Client)</label>
          <textarea name="privateCoachNotes" rows="3" placeholder="Confidential coach observation...">${esc(a.privateCoachNotes)}</textarea>
        </div>

        <div id="drawerSaveMsg" class="form-feedback success" hidden></div>
        <div class="btn-group">
          <button type="submit" class="btn-gold btn-shimmer">Save Session Updates</button>
        </div>
      </form>
    `;

    document.getElementById('apptDrawerBackdrop').hidden = false;

    document.getElementById('drawerApptForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await api(`/api/admin/appointments/${a.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: fd.get('status'),
          paymentStatus: fd.get('paymentStatus'),
          meetingLink: fd.get('meetingLink'),
          coachGoalsProgress: fd.get('coachGoalsProgress'),
          privateCoachNotes: fd.get('privateCoachNotes'),
        }),
      });
      const msg = document.getElementById('drawerSaveMsg');
      msg.textContent = 'Session updated and synced with Neon database.';
      msg.hidden = false;
      await loadAll();
    });
  }

  function closeApptDrawer() {
    document.getElementById('apptDrawerBackdrop').hidden = true;
  }

  function renderClients() {
    const tbody = document.querySelector('#adminClientsTable tbody');
    tbody.innerHTML = state.clients
      .map(
        (c) => `
      <tr>
        <td><span class="booking-code-tag">${esc(c.customer_id)}</span></td>
        <td><strong>${esc(c.name)}</strong></td>
        <td>${esc(c.email)}<br/><small>${esc(c.phone || '')}</small></td>
        <td>${esc(c.city || '--')}</td>
        <td>${esc(c.appointment_count)}</td>
        <td>${esc(c.goals_summary || '--')}</td>
      </tr>`
      )
      .join('');
  }

  function renderPayments() {
    const tbody = document.querySelector('#adminPaymentsTable tbody');
    tbody.innerHTML = state.appointments
      .map(
        (a) => `
      <tr>
        <td><strong>${esc(a.bookingCode)}</strong><br/><small>${esc(a.appointmentDate)}</small></td>
        <td>${esc(a.clientName)}<br/><small>${esc(a.customerId)}</small></td>
        <td>${esc(a.packageName)}</td>
        <td>${a.paymentAmount === 0 ? 'Complimentary' : `INR ${Number(a.paymentAmount).toLocaleString('en-IN')}`}</td>
        <td><span class="mini-pill ${a.paymentStatus === 'Paid' ? 'pill-approved' : 'pill-pending'}">${esc(a.paymentStatus)}</span></td>
        <td>
          ${a.paymentRef ? `<code>${esc(a.paymentRef)}</code> ` : ''}
          <button type="button" class="btn-outline btn-sm open-pay-inspector" data-id="${a.id}">Manage</button>
        </td>
      </tr>`
      )
      .join('');

    tbody.querySelectorAll('.open-pay-inspector').forEach((btn) => {
      btn.addEventListener('click', () => {
        const appt = state.appointments.find((x) => String(x.id) === btn.dataset.id);
        if (appt) openApptDrawer(appt);
      });
    });
  }

  function renderSchedule() {
    const av = state.availability;
    if (!av) return;
    document.getElementById('schedWindowDays').value = av.approvalWindowDays || 4;
    document.getElementById('schedBlockedDates').value = (av.blockedDates || []).join(', ');
    document.getElementById('weeklySlotsInputs').innerHTML = DAYS.map(
      (dayName, idx) => `
      <div class="field">
        <label>${dayName}</label>
        <input type="text" data-day-slot="${idx}" value="${esc((av.weeklySlots[String(idx)] || []).join(', '))}" placeholder="10:00 AM, 04:00 PM" />
      </div>`
    ).join('');
    document.getElementById('schedQuestionnaireLines').value = (av.questionnaireFields || []).map((f) => f.label).join('\n');
  }

  function renderLeads() {
    const wrap = document.getElementById('adminLeadsList');
    if (!state.leads.length) {
      wrap.innerHTML = '<div class="studio-surface-card"><p class="small-muted">No leads captured yet.</p></div>';
      return;
    }
    wrap.innerHTML = state.leads
      .map(
        (l) => `
      <div class="studio-surface-card lead-row-card">
        <div class="appt-card-top">
          <div>
            <span class="booking-code-tag">${esc(l.type.toUpperCase())}</span>
            <h3>${esc(l.name || l.email)}</h3>
            <p class="small-muted">${esc(l.email)} ${l.phone ? `| ${esc(l.phone)}` : ''} &bull; Interest: ${esc(l.interest)}</p>
          </div>
          <div class="btn-group">
            <select class="lead-status-sel" data-lead-id="${l.id}">
              <option value="new" ${l.status === 'new' ? 'selected' : ''}>New</option>
              <option value="contacted" ${l.status === 'contacted' ? 'selected' : ''}>Contacted</option>
              <option value="qualified" ${l.status === 'qualified' ? 'selected' : ''}>Qualified</option>
              <option value="archived" ${l.status === 'archived' ? 'selected' : ''}>Archived</option>
            </select>
            <button type="button" class="btn-outline btn-sm del-lead-btn" data-lead-id="${l.id}">Delete</button>
          </div>
        </div>
        ${l.data?.message || l.data?.summary ? `<p class="small-muted">${esc(l.data.message || l.data.summary)}</p>` : ''}
      </div>`
      )
      .join('');

    wrap.querySelectorAll('.lead-status-sel').forEach((sel) => {
      sel.addEventListener('change', async () => {
        await api(`/api/admin/leads/${sel.dataset.leadId}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: sel.value }),
        });
        await loadAll();
      });
    });
    wrap.querySelectorAll('.del-lead-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api(`/api/admin/leads/${btn.dataset.leadId}`, { method: 'DELETE' });
        await loadAll();
      });
    });
  }

  function renderBlogs() {
    const list = document.getElementById('adminBlogList');
    list.innerHTML = state.blogs
      .map(
        (p) => `
      <div class="compact-item">
        <div>
          <strong>${esc(p.title)}</strong>
          <small>${esc(p.status)} &bull; /blog.html?slug=${esc(p.slug)}</small>
        </div>
        <div class="btn-group">
          <button type="button" class="btn-outline btn-sm edit-blog-btn" data-id="${esc(p.id)}">Edit</button>
          <button type="button" class="btn-outline btn-sm del-blog-btn" data-id="${esc(p.id)}">Delete</button>
        </div>
      </div>`
      )
      .join('');

    list.querySelectorAll('.edit-blog-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = state.blogs.find((x) => x.id === btn.dataset.id);
        if (!p) return;
        document.getElementById('blogId').value = p.id;
        document.getElementById('blogTitle').value = p.title || '';
        document.getElementById('blogSlug').value = p.slug || '';
        document.getElementById('blogCategory').value = p.category || '';
        document.getElementById('blogStatus').value = p.status || 'published';
        document.getElementById('blogFocusKw').value = p.focusKeyword || '';
        document.getElementById('blogExcerpt').value = p.excerpt || '';
        document.getElementById('blogContent').value = p.content || '';
        document.getElementById('blogSeoTitle').value = p.seoTitle || '';
        document.getElementById('blogOgImage').value = p.ogImage || '';
        document.getElementById('blogSeoDesc').value = p.seoDescription || '';
        runLiveBlogSeoAnalysis();
      });
    });

    list.querySelectorAll('.del-blog-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api(`/api/admin/blogs/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        await loadAll();
      });
    });
  }

  async function runLiveBlogSeoAnalysis() {
    const res = await api('/api/admin/seo/analyze', {
      method: 'POST',
      body: JSON.stringify({
        title: document.getElementById('blogTitle').value,
        seoTitle: document.getElementById('blogSeoTitle').value,
        seoDescription: document.getElementById('blogSeoDesc').value,
        content: document.getElementById('blogContent').value,
        focusKeyword: document.getElementById('blogFocusKw').value,
        ogImage: document.getElementById('blogOgImage').value,
      }),
    });
    document.getElementById('seoScoreValue').textContent = res.score;
    document.getElementById('seoChecksList').innerHTML = (res.checks || [])
      .map(
        (c) => `
      <div class="seo-check-row ${c.ok ? 'ok' : 'warn'}">
        <span>${c.ok ? 'OK' : 'Fix'}: ${esc(c.label)}</span>
        <small>${esc(c.value)}</small>
      </div>`
      )
      .join('');
  }

  function renderPages() {
    const list = document.getElementById('adminPagesList');
    list.innerHTML = state.pages
      .map(
        (p) => `
      <div class="compact-item">
        <div>
          <strong>${esc(p.title)}</strong>
          <small>${esc(p.status)} &bull; <a href="/p/${esc(p.slug)}" target="_blank">/p/${esc(p.slug)}</a></small>
        </div>
        <div class="btn-group">
          <button type="button" class="btn-outline btn-sm edit-page-btn" data-id="${esc(p.id)}">Edit</button>
          <button type="button" class="btn-outline btn-sm del-page-btn" data-id="${esc(p.id)}">Delete</button>
        </div>
      </div>`
      )
      .join('');

    list.querySelectorAll('.edit-page-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = state.pages.find((x) => x.id === btn.dataset.id);
        if (!p) return;
        document.getElementById('cmsPageId').value = p.id;
        document.getElementById('cmsPageTitle').value = p.title || '';
        document.getElementById('cmsPageSlug').value = p.slug || '';
        document.getElementById('cmsPageStatus').value = p.status || 'published';
        document.getElementById('cmsPageSubtitle').value = p.subtitle || '';
        document.getElementById('cmsPageContent').value = p.content || '';
        document.getElementById('cmsPageSeoTitle').value = p.seoTitle || '';
        document.getElementById('cmsPageSeoDesc').value = p.seoDescription || '';
        document.getElementById('cmsPageShowNav').checked = Boolean(p.showInNav);
      });
    });

    list.querySelectorAll('.del-page-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api(`/api/admin/pages/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        await loadAll();
      });
    });
  }

  function renderSeoConsole() {
    document.getElementById('globalIndexableChk').checked = state.seo.globalSeo?.siteIndexable !== false;
    const sel = document.getElementById('seoPageSelect');
    const slugs = Object.keys(state.seo.pages || {});
    const prev = sel.value;
    sel.innerHTML = slugs.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
    if (prev && slugs.includes(prev)) sel.value = prev;
    populateSelectedSeo();
  }

  function populateSelectedSeo() {
    const slug = document.getElementById('seoPageSelect').value;
    const p = state.seo.pages?.[slug] || {};
    document.getElementById('seoEditTitle').value = p.title || '';
    document.getElementById('seoEditDesc').value = p.description || '';
    document.getElementById('seoEditIndex').checked = p.index !== false;
    document.getElementById('seoEditSitemap').checked = p.sitemap !== false;
    updateSerpPreview();
  }

  function updateSerpPreview() {
    const slug = document.getElementById('seoPageSelect').value || 'home';
    const title = document.getElementById('seoEditTitle').value;
    const desc = document.getElementById('seoEditDesc').value;
    document.getElementById('seoTitleCount').textContent = title.length;
    document.getElementById('seoDescCount').textContent = desc.length;
    document.getElementById('serpPreviewUrl').textContent = `https://therashidhingra.com/${slug === 'home' ? '' : slug}`;
    document.getElementById('serpPreviewTitle').textContent = title || 'Untitled Page';
    document.getElementById('serpPreviewDesc').textContent = desc || 'Add a meta description...';
  }

  function renderMedia() {
    const grid = document.getElementById('adminMediaGrid');
    if (!state.media.length) {
      grid.innerHTML = '<p class="small-muted">No uploaded images yet. Upload an image above to get a reusable URL.</p>';
      return;
    }
    grid.innerHTML = state.media
      .map(
        (m) => `
      <div class="media-card">
        <img src="/api/media/${esc(m.id)}" alt="${esc(m.alt_text || m.filename)}" />
        <div class="media-card-meta">
          <small>${esc(m.filename)}</small>
          <code>/api/media/${esc(m.id)}</code>
          <button type="button" class="btn-outline btn-sm del-media-btn" data-id="${esc(m.id)}">Remove</button>
        </div>
      </div>`
      )
      .join('');

    grid.querySelectorAll('.del-media-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api(`/api/admin/media/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        await loadAll();
      });
    });
  }

  async function loadAll() {
    try {
      const [ov, ap, cl, av, ld, bl, pg, se, md] = await Promise.all([
        api('/api/admin/overview'),
        api('/api/admin/appointments'),
        api('/api/admin/clients'),
        api('/api/admin/availability'),
        api('/api/admin/leads'),
        api('/api/admin/blogs'),
        api('/api/admin/pages'),
        api('/api/admin/seo'),
        api('/api/admin/media'),
      ]);
      state.overview = ov;
      state.appointments = ap.appointments || [];
      state.clients = cl.clients || [];
      state.availability = av;
      state.leads = ld.leads || [];
      state.blogs = bl.posts || [];
      state.pages = pg.pages || [];
      state.seo = se;
      state.media = md.files || [];

      document.getElementById('adminLoginView').hidden = true;
      document.getElementById('adminWorkspaceView').hidden = false;

      renderPulseAndHeader();
      renderOverviewGrid();
      renderAppointments();
      renderClients();
      renderPayments();
      renderSchedule();
      renderLeads();
      renderBlogs();
      renderPages();
      renderSeoConsole();
      renderMedia();
    } catch {
      localStorage.removeItem(ADMIN_KEY);
      state.token = '';
      document.getElementById('adminLoginView').hidden = false;
      document.getElementById('adminWorkspaceView').hidden = true;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => showTab(btn.dataset.adminTab));
    });

    document.querySelectorAll('[data-jump-tab]').forEach((btn) => {
      btn.addEventListener('click', () => showTab(btn.dataset.jumpTab));
    });

    document.getElementById('pulseJumpAppts')?.addEventListener('click', () => showTab('appointments'));

    // Quick Dropdown Menu
    const quickBtn = document.getElementById('studioQuickBtn');
    const quickMenu = document.getElementById('studioQuickMenu');
    if (quickBtn && quickMenu) {
      quickBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        quickMenu.hidden = !quickMenu.hidden;
      });
      quickMenu.querySelectorAll('[data-quick-tab]').forEach((b) => {
        b.addEventListener('click', () => {
          quickMenu.hidden = true;
          showTab(b.dataset.quickTab);
        });
      });
      document.addEventListener('click', () => {
        quickMenu.hidden = true;
      });
    }

    // Mobile Sidebar Drawer
    document.getElementById('studioMobileOpen')?.addEventListener('click', () => {
      document.getElementById('studioSidebar').classList.add('open');
      document.getElementById('studioSidebarBackdrop').hidden = false;
    });
    document.getElementById('studioMobileClose')?.addEventListener('click', closeMobileSidebar);
    document.getElementById('studioSidebarBackdrop')?.addEventListener('click', closeMobileSidebar);

    // Overview Snapshot & Status Filters
    document.querySelectorAll('[data-ov-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.ovSnapshot = btn.dataset.ovFilter;
        document.querySelectorAll('[data-ov-filter]').forEach((b) => b.classList.toggle('active', b === btn));
        renderOverviewGrid();
      });
    });

    document.querySelectorAll('#ovStatusChips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.ovStatus = chip.dataset.status;
        document.querySelectorAll('#ovStatusChips .chip').forEach((c) => c.classList.toggle('active', c === chip));
        renderOverviewGrid();
      });
    });

    document.getElementById('ovSearchInput')?.addEventListener('input', (e) => {
      state.ovSearch = e.target.value;
      renderOverviewGrid();
    });

    document.querySelectorAll('#apptFilterChips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.apptFilter = chip.dataset.filter;
        document.querySelectorAll('#apptFilterChips .chip').forEach((c) => c.classList.toggle('active', c === chip));
        renderAppointments();
      });
    });

    document.getElementById('drawerCloseBtn')?.addEventListener('click', closeApptDrawer);
    document.getElementById('apptDrawerBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'apptDrawerBackdrop') closeApptDrawer();
    });

    document.getElementById('fillDemoAdminBtn').addEventListener('click', () => {
      document.getElementById('adminEmail').value = 'hello@therashidhingra.com';
      document.getElementById('adminPassword').value = 'RashiCoach@2026';
    });

    document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = document.getElementById('adminLoginError');
      err.hidden = true;
      try {
        const res = await api('/api/admin/login', {
          method: 'POST',
          body: JSON.stringify({
            email: document.getElementById('adminEmail').value,
            password: document.getElementById('adminPassword').value,
          }),
        });
        state.token = res.token;
        localStorage.setItem(ADMIN_KEY, res.token);
        await loadAll();
      } catch (error) {
        err.textContent = error.message;
        err.hidden = false;
      }
    });

    document.getElementById('adminLogoutBtn').addEventListener('click', () => {
      localStorage.removeItem(ADMIN_KEY);
      window.location.reload();
    });

    document.getElementById('refreshAdminBtn')?.addEventListener('click', loadAll);
    document.getElementById('mobileSyncBtn')?.addEventListener('click', loadAll);

    document.getElementById('adminExportBtn').addEventListener('click', async () => {
      const data = await api('/api/admin/export-backup');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rashi-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('adminScheduleForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const weeklySlots = {};
      document.querySelectorAll('[data-day-slot]').forEach((input) => {
        weeklySlots[input.dataset.daySlot] = input.value
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      });
      const blockedDates = document
        .getElementById('schedBlockedDates')
        .value.split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const lines = document
        .getElementById('schedQuestionnaireLines')
        .value.split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const questionnaireFields = lines.map((label, idx) => ({
        key: `field_${idx + 1}`,
        label,
        type: 'textarea',
        required: idx < 2,
      }));
      await api('/api/admin/availability', {
        method: 'PUT',
        body: JSON.stringify({
          approvalWindowDays: Number(document.getElementById('schedWindowDays').value || 4),
          weeklySlots,
          blockedDates,
          questionnaireFields,
        }),
      });
      const st = document.getElementById('schedSaveStatus');
      st.textContent = 'Schedule & pre-session form fields updated.';
      st.className = 'form-feedback success';
      st.hidden = false;
      await loadAll();
    });

    document.getElementById('newBlogBtn').addEventListener('click', () => {
      document.getElementById('adminBlogForm').reset();
      document.getElementById('blogId').value = '';
    });

    document.getElementById('analyzeBlogSeoBtn').addEventListener('click', runLiveBlogSeoAnalysis);

    document.getElementById('adminBlogForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await api('/api/admin/blogs', {
        method: 'POST',
        body: JSON.stringify({
          id: document.getElementById('blogId').value || undefined,
          title: document.getElementById('blogTitle').value,
          slug: document.getElementById('blogSlug').value,
          category: document.getElementById('blogCategory').value,
          status: document.getElementById('blogStatus').value,
          focusKeyword: document.getElementById('blogFocusKw').value,
          excerpt: document.getElementById('blogExcerpt').value,
          content: document.getElementById('blogContent').value,
          seoTitle: document.getElementById('blogSeoTitle').value,
          ogImage: document.getElementById('blogOgImage').value,
          seoDescription: document.getElementById('blogSeoDesc').value,
        }),
      });
      const msg = document.getElementById('blogSaveStatus');
      msg.textContent = 'Blog article saved and synced to live sitemap.';
      msg.className = 'form-feedback success';
      msg.hidden = false;
      await loadAll();
      await runLiveBlogSeoAnalysis();
    });

    document.getElementById('newPageBtn').addEventListener('click', () => {
      document.getElementById('adminPageForm').reset();
      document.getElementById('cmsPageId').value = '';
    });

    document.getElementById('adminPageForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await api('/api/admin/pages', {
        method: 'POST',
        body: JSON.stringify({
          id: document.getElementById('cmsPageId').value || undefined,
          title: document.getElementById('cmsPageTitle').value,
          slug: document.getElementById('cmsPageSlug').value,
          status: document.getElementById('cmsPageStatus').value,
          subtitle: document.getElementById('cmsPageSubtitle').value,
          content: document.getElementById('cmsPageContent').value,
          seoTitle: document.getElementById('cmsPageSeoTitle').value,
          seoDescription: document.getElementById('cmsPageSeoDesc').value,
          showInNav: document.getElementById('cmsPageShowNav').checked,
        }),
      });
      const msg = document.getElementById('cmsPageStatusMsg');
      msg.textContent = 'Page saved and live at /p/slug.';
      msg.className = 'form-feedback success';
      msg.hidden = false;
      await loadAll();
    });

    document.getElementById('saveGlobalSeoBtn').addEventListener('click', async () => {
      await api('/api/admin/seo/global', {
        method: 'PUT',
        body: JSON.stringify({ siteIndexable: document.getElementById('globalIndexableChk').checked }),
      });
      await loadAll();
    });

    document.getElementById('seoPageSelect').addEventListener('change', populateSelectedSeo);
    document.getElementById('seoEditTitle').addEventListener('input', updateSerpPreview);
    document.getElementById('seoEditDesc').addEventListener('input', updateSerpPreview);

    document.getElementById('pageSeoEditForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const slug = document.getElementById('seoPageSelect').value;
      await api(`/api/admin/seo/page/${encodeURIComponent(slug)}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: document.getElementById('seoEditTitle').value,
          description: document.getElementById('seoEditDesc').value,
          index: document.getElementById('seoEditIndex').checked,
          sitemap: document.getElementById('seoEditSitemap').checked,
        }),
      });
      const msg = document.getElementById('pageSeoStatusMsg');
      msg.textContent = `SEO metadata saved for "${slug}".`;
      msg.className = 'form-feedback success';
      msg.hidden = false;
      await loadAll();
    });

    document.getElementById('mediaUploadForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const file = document.getElementById('mediaFileInput').files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        await api('/api/admin/media', {
          method: 'POST',
          body: JSON.stringify({
            filename: file.name,
            mimetype: file.type || 'image/png',
            altText: document.getElementById('mediaAltInput').value,
            dataBase64: reader.result,
          }),
        });
        document.getElementById('mediaUploadForm').reset();
        const st = document.getElementById('mediaUploadStatus');
        st.textContent = 'Image uploaded to library.';
        st.className = 'form-feedback success';
        st.hidden = false;
        await loadAll();
      };
      reader.readAsDataURL(file);
    });

    if (state.token) loadAll();
  });
})();
