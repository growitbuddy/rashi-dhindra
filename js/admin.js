(function () {
  const ADMIN_KEY = 'rd_admin_token';
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const state = {
    token: localStorage.getItem(ADMIN_KEY) || '',
    overview: null,
    appointments: [],
    apptFilter: 'all',
    clients: [],
    availability: null,
    leads: [],
    blogs: [],
    pages: [],
    seo: { globalSeo: { siteIndexable: true }, pages: {} },
    media: [],
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function api(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    const res = await fetch(path, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  function showTab(tabKey) {
    document.querySelectorAll('[data-admin-tab]').forEach((b) => b.classList.toggle('active', b.dataset.adminTab === tabKey));
    const map = {
      overview: 'adminTabOverview',
      appointments: 'adminTabAppointments',
      clients: 'adminTabClients',
      schedule: 'adminTabSchedule',
      leads: 'adminTabLeads',
      blogs: 'adminTabBlogs',
      pages: 'adminTabPages',
      seo: 'adminTabSeo',
      media: 'adminTabMedia',
    };
    Object.entries(map).forEach(([k, id]) => {
      document.getElementById(id).hidden = k !== tabKey;
    });
  }

  function renderOverview() {
    const c = state.overview?.counts || {};
    document.getElementById('adminKpiStrip').innerHTML = `
      <div class="kpi-box"><span>Total Clients</span><strong>${c.clients || 0}</strong></div>
      <div class="kpi-box"><span>Pending Approvals</span><strong>${c.pendingApprovals || 0}</strong></div>
      <div class="kpi-box"><span>Urgent (Within 4-Day Window)</span><strong>${c.within4DaysPending || 0}</strong></div>
      <div class="kpi-box"><span>Upcoming Approved</span><strong>${c.approvedUpcoming || 0}</strong></div>
      <div class="kpi-box"><span>Completed Sessions</span><strong>${c.completedSessions || 0}</strong></div>
      <div class="kpi-box"><span>Paid Revenue (INR)</span><strong>${Number(c.paidRevenue || 0).toLocaleString('en-IN')}</strong></div>
      <div class="kpi-box"><span>Website Leads</span><strong>${c.leads || 0} (${c.newLeads || 0} new)</strong></div>
      <div class="kpi-box"><span>CMS Blogs / Pages</span><strong>${c.blogs || 0} / ${c.pages || 0}</strong></div>
    `;
  }

  function renderAppointments() {
    const wrap = document.getElementById('adminAppointmentsList');
    const filtered = state.appointments.filter((a) => {
      if (state.apptFilter === 'all') return true;
      if (state.apptFilter === 'window') return a.status === 'Pending' && a.approvalWindowOpen;
      return a.status === state.apptFilter;
    });

    if (!filtered.length) {
      wrap.innerHTML = '<div class="portal-card"><p>No appointments match this filter.</p></div>';
      return;
    }

    wrap.innerHTML = filtered
      .map(
        (a) => `
      <article class="portal-card admin-appt-card">
        <div class="appt-card-top">
          <div>
            <span class="booking-code-tag">${esc(a.bookingCode)} &bull; ${esc(a.customerId)}</span>
            <h3>${esc(a.clientName)} &bull; ${esc(a.packageName)}</h3>
            <p class="small-muted">${esc(a.appointmentDate)} at ${esc(a.timeSlot)} | ${esc(a.clientEmail)} ${a.clientPhone ? `| ${esc(a.clientPhone)}` : ''}</p>
          </div>
          <div class="appt-pills">
            <span class="status-pill">${esc(a.approvalWindowLabel)}</span>
            <span class="status-pill pill-info">Status: ${esc(a.status)}</span>
            <span class="status-pill ${a.paymentStatus === 'Paid' ? 'pill-approved' : 'pill-pending'}">Pay: ${esc(a.paymentStatus)}</span>
          </div>
        </div>

        <div class="admin-appt-grid">
          <div class="admin-appt-col">
            <strong>Pre-Session Questionnaire:</strong>
            <pre class="quest-preview">${esc(
              Object.keys(a.questionnaire || {}).length
                ? Object.entries(a.questionnaire)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join('\n')
                : 'Not filled yet.'
            )}</pre>
            ${
              a.clientFeedback
                ? `<div class="feedback-saved-box"><strong>Client Feedback (${a.clientRating}/5):</strong><p>${esc(a.clientFeedback)}</p></div>`
                : '<p class="small-muted">No client feedback submitted yet.</p>'
            }
          </div>

          <form class="form-stack admin-appt-edit-form" data-appt-id="${a.id}">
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
              <textarea name="coachGoalsProgress" rows="2">${esc(a.coachGoalsProgress)}</textarea>
            </div>
            <div class="field private-notes-field">
              <label>Private Coach Notes (Coach Only, Never Exposed to Client)</label>
              <textarea name="privateCoachNotes" rows="2">${esc(a.privateCoachNotes)}</textarea>
            </div>
            <div class="btn-group">
              <button type="submit" class="btn-gold btn-sm">Save Changes</button>
              <span class="save-inline-msg" hidden>Saved</span>
            </div>
          </form>
        </div>
      </article>`
      )
      .join('');

    wrap.querySelectorAll('.admin-appt-edit-form').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = form.dataset.apptId;
        const fd = new FormData(form);
        await api(`/api/admin/appointments/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: fd.get('status'),
            paymentStatus: fd.get('paymentStatus'),
            meetingLink: fd.get('meetingLink'),
            coachGoalsProgress: fd.get('coachGoalsProgress'),
            privateCoachNotes: fd.get('privateCoachNotes'),
          }),
        });
        await loadAll();
      });
    });
  }

  function renderClients() {
    const tbody = document.querySelector('#adminClientsTable tbody');
    tbody.innerHTML = state.clients
      .map(
        (c) => `
      <tr>
        <td><strong>${esc(c.customer_id)}</strong></td>
        <td>${esc(c.name)}</td>
        <td>${esc(c.email)}<br/><small>${esc(c.phone || '')}</small></td>
        <td>${esc(c.city || '--')}</td>
        <td>${esc(c.appointment_count)}</td>
        <td>${esc(c.goals_summary || '--')}</td>
      </tr>`
      )
      .join('');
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
      wrap.innerHTML = '<div class="portal-card"><p>No leads captured yet.</p></div>';
      return;
    }
    wrap.innerHTML = state.leads
      .map(
        (l) => `
      <div class="portal-card lead-row-card">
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
      document.getElementById('adminHeaderActions').hidden = false;

      renderOverview();
      renderAppointments();
      renderClients();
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
      document.getElementById('adminHeaderActions').hidden = true;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => showTab(btn.dataset.adminTab));
    });

    document.querySelectorAll('#apptFilterChips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.apptFilter = chip.dataset.filter;
        document.querySelectorAll('#apptFilterChips .chip').forEach((c) => c.classList.toggle('active', c === chip));
        renderAppointments();
      });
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

    document.getElementById('refreshAdminBtn').addEventListener('click', loadAll);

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
