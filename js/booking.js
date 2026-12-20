(function () {
  const STORAGE_KEY = 'rd_client_token';
  const state = {
    token: localStorage.getItem(STORAGE_KEY) || '',
    user: null,
    packages: [],
    questionnaireFields: [],
    calendar: [],
    selectedPackage: null,
    selectedDate: '',
    selectedSlot: '',
    authMode: 'register',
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

  function updateSummary() {
    const pkg = state.selectedPackage;
    document.getElementById('summaryPkgName').textContent = pkg ? pkg.name : 'Select a session';
    document.getElementById('summaryDuration').textContent = pkg ? `${pkg.durationMins} mins` : '--';
    document.getElementById('summaryFee').textContent = pkg ? pkg.priceLabel : '--';
    document.getElementById('summaryDate').textContent = state.selectedDate || 'Not selected';
    document.getElementById('summarySlot').textContent = state.selectedSlot || 'Not selected';
    document.getElementById('summaryClient').textContent = state.user
      ? `${state.user.name} (${state.user.customer_id})`
      : 'Sign in or quick register';

    const payWrap = document.getElementById('paymentChoiceWrap');
    if (pkg && Number(pkg.priceInr || 0) === 0) {
      payWrap.style.display = 'none';
    } else {
      payWrap.style.display = '';
    }
  }

  function renderPackages() {
    const grid = document.getElementById('bookingPackagesGrid');
    grid.innerHTML = state.packages
      .map((p) => {
        const active = state.selectedPackage?.id === p.id ? 'active' : '';
        return `
        <button type="button" class="package-choice-card ${active}" data-pkg-id="${esc(p.id)}">
          <div class="pkg-choice-top">
            <strong>${esc(p.name)}</strong>
            <span class="pkg-price-tag">${esc(p.priceLabel)}</span>
          </div>
          <span class="pkg-meta">${esc(p.durationMins)} mins &bull; 1:1 Online</span>
          <p>${esc(p.description)}</p>
        </button>`;
      })
      .join('');

    grid.querySelectorAll('[data-pkg-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedPackage = state.packages.find((p) => p.id === btn.dataset.pkgId);
        renderPackages();
        updateSummary();
      });
    });
  }

  function formatDateCard(ymd) {
    const [y, m, d] = ymd.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dayName = dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
    const monthDay = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    return { dayName, monthDay };
  }

  function renderCalendar() {
    const strip = document.getElementById('calendarStrip');
    strip.innerHTML = state.calendar
      .map((d) => {
        const { dayName, monthDay } = formatDateCard(d.date);
        const disabled = d.blocked || d.availableCount === 0;
        const active = state.selectedDate === d.date ? 'active' : '';
        return `
        <button type="button" class="cal-day-btn ${active}" data-date="${esc(d.date)}" ${disabled ? 'disabled' : ''}>
          <span class="cal-day-name">${esc(dayName)}</span>
          <strong class="cal-day-num">${esc(monthDay)}</strong>
          <span class="cal-slots-left">${disabled ? 'Closed' : `${d.availableCount} open`}</span>
        </button>`;
      })
      .join('');

    strip.querySelectorAll('[data-date]:not([disabled])').forEach((btn) => {
      btn.addEventListener('click', () => selectDate(btn.dataset.date));
    });
  }

  async function selectDate(ymd) {
    state.selectedDate = ymd;
    state.selectedSlot = '';
    renderCalendar();
    updateSummary();

    const panel = document.getElementById('slotsPanel');
    panel.innerHTML = '<p class="body-text">Checking open time slots...</p>';
    const data = await api(`/api/availability?date=${encodeURIComponent(ymd)}`);

    const callout = document.getElementById('approvalCallout');
    if (data.approvalWindow) {
      callout.hidden = false;
      callout.innerHTML = `<strong>${esc(data.approvalWindow.windowLabel)}:</strong> ${
        data.approvalWindow.windowOpen
          ? 'Your request enters coach review right away upon booking.'
          : `Because this session is ${data.approvalWindow.daysUntilAppt} days ahead, final review opens on <strong>${esc(
              data.approvalWindow.approvalOpensAt
            )}</strong> (4 days prior).`
      }`;
    }

    if (!data.slots.length) {
      panel.innerHTML = `<p class="body-text">${esc(data.reason || 'No slots on this day.')}</p>`;
      return;
    }

    panel.innerHTML = `
      <div class="slots-grid">
        ${data.slots
          .map(
            (s) => `
          <button type="button" class="slot-btn ${state.selectedSlot === s.time ? 'active' : ''}" data-slot="${esc(s.time)}" ${
              s.available ? '' : 'disabled'
            }>
            <span>${esc(s.time)}</span>
            <small>${s.available ? 'Available' : 'Reserved'}</small>
          </button>`
          )
          .join('')}
      </div>`;

    panel.querySelectorAll('[data-slot]:not([disabled])').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedSlot = btn.dataset.slot;
        panel.querySelectorAll('.slot-btn').forEach((b) => b.classList.toggle('active', b === btn));
        updateSummary();
      });
    });
  }

  function renderQuestionnaire() {
    const wrap = document.getElementById('bookingQuestionnaireFields');
    wrap.innerHTML = state.questionnaireFields
      .map((f) => {
        if (f.type === 'select') {
          return `
          <div class="field">
            <label for="q_${esc(f.key)}">${esc(f.label)}${f.required ? ' *' : ''}</label>
            <select id="q_${esc(f.key)}" data-q-key="${esc(f.key)}" ${f.required ? 'required' : ''}>
              ${(f.options || []).map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join('')}
            </select>
          </div>`;
        }
        return `
        <div class="field">
          <label for="q_${esc(f.key)}">${esc(f.label)}${f.required ? ' *' : ''}</label>
          <textarea id="q_${esc(f.key)}" data-q-key="${esc(f.key)}" rows="2" placeholder="${esc(f.placeholder || '')}" ${
          f.required ? 'required' : ''
        }></textarea>
        </div>`;
      })
      .join('');
  }

  function renderAuthBox() {
    const box = document.getElementById('bookingAuthBox');
    if (state.user) {
      box.innerHTML = `
      <div class="signed-in-banner">
        <div>
          <span class="customer-id-badge">${esc(state.user.customer_id)}</span>
          <strong>${esc(state.user.name)}</strong>
          <span class="small-muted">${esc(state.user.email)}</span>
        </div>
        <button type="button" class="btn-outline btn-sm" id="bookingSwitchAccountBtn">Switch Account</button>
      </div>`;
      document.getElementById('bookingSwitchAccountBtn').addEventListener('click', () => {
        localStorage.removeItem(STORAGE_KEY);
        state.token = '';
        state.user = null;
        renderAuthBox();
        updateSummary();
      });
      return;
    }

    box.innerHTML = `
      <div class="inline-auth-box">
        <div class="auth-tabs">
          <button type="button" class="auth-tab ${state.authMode === 'register' ? 'active' : ''}" data-bauth="register">New Client (Get Instant ID)</button>
          <button type="button" class="auth-tab ${state.authMode === 'login' ? 'active' : ''}" data-bauth="login">Existing Client Sign In</button>
        </div>
        <div id="bAuthFields" class="form-stack">
          ${
            state.authMode === 'register'
              ? `
            <div class="field-row-2">
              <div class="field"><label for="bRegName">Full Name *</label><input id="bRegName" type="text" placeholder="Your full name" /></div>
              <div class="field"><label for="bRegPhone">Phone / WhatsApp *</label><input id="bRegPhone" type="tel" placeholder="+91 98..." /></div>
            </div>
            <div class="field-row-2">
              <div class="field"><label for="bRegEmail">Email Address *</label><input id="bRegEmail" type="email" placeholder="you@example.com" /></div>
              <div class="field"><label for="bRegPass">Create Portal Password *</label><input id="bRegPass" type="password" placeholder="Min 6 characters" /></div>
            </div>`
              : `
            <div class="field-row-2">
              <div class="field"><label for="bLogEmail">Email Address</label><input id="bLogEmail" type="email" placeholder="you@example.com" /></div>
              <div class="field"><label for="bLogPass">Password</label><input id="bLogPass" type="password" placeholder="Your password" /></div>
            </div>`
          }
          <button type="button" class="btn-outline btn-sm" id="bAuthSubmitBtn">${
            state.authMode === 'register' ? 'Verify & Create Client ID' : 'Sign In & Link My Client ID'
          }</button>
          <div id="bAuthMsg" class="form-feedback" hidden></div>
        </div>
      </div>`;

    box.querySelectorAll('[data-bauth]').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.authMode = tab.dataset.bauth;
        renderAuthBox();
      });
    });

    document.getElementById('bAuthSubmitBtn').addEventListener('click', handleInlineAuth);
  }

  async function handleInlineAuth() {
    const msg = document.getElementById('bAuthMsg');
    msg.hidden = true;
    try {
      let data;
      if (state.authMode === 'register') {
        data = await api('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: document.getElementById('bRegName').value,
            phone: document.getElementById('bRegPhone').value,
            email: document.getElementById('bRegEmail').value,
            password: document.getElementById('bRegPass').value,
          }),
        });
      } else {
        data = await api('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: document.getElementById('bLogEmail').value,
            password: document.getElementById('bLogPass').value,
          }),
        });
      }
      state.token = data.token;
      state.user = data.user;
      localStorage.setItem(STORAGE_KEY, data.token);
      renderAuthBox();
      updateSummary();
      return true;
    } catch (err) {
      msg.textContent = err.message;
      msg.className = 'form-feedback error';
      msg.hidden = false;
      return false;
    }
  }

  async function handleBookingSubmit() {
    const errBox = document.getElementById('bookingError');
    errBox.hidden = true;
    const btn = document.getElementById('submitBookingBtn');

    try {
      if (!state.selectedPackage) throw new Error('Please choose a coaching session in Step 1.');
      if (!state.selectedDate || !state.selectedSlot) throw new Error('Please pick a date and open time slot in Step 2.');

      if (!state.user) {
        const ok = await handleInlineAuth();
        if (!ok) throw new Error('Please sign in or register your Client ID in Step 3 before booking.');
      }

      const questionnaire = {};
      for (const f of state.questionnaireFields) {
        const el = document.querySelector(`[data-q-key="${f.key}"]`);
        const val = el ? el.value.trim() : '';
        if (f.required && !val) throw new Error(`Please fill: "${f.label}"`);
        questionnaire[f.key] = val;
      }

      const payModeEl = document.querySelector('input[name="payMode"]:checked');
      const payNow = payModeEl ? payModeEl.value === 'now' : false;

      btn.disabled = true;
      btn.textContent = 'Saving Your Booking...';

      const res = await api('/api/client/appointments', {
        method: 'POST',
        body: JSON.stringify({
          packageId: state.selectedPackage.id,
          serviceType: state.selectedPackage.name,
          appointmentDate: state.selectedDate,
          timeSlot: state.selectedSlot,
          questionnaire,
          payNow,
        }),
      });

      const appt = res.appointment;
      document.getElementById('bookingLayout').hidden = true;
      const successPanel = document.getElementById('bookingSuccessPanel');
      successPanel.hidden = false;
      document.getElementById('bookingSuccessCopy').textContent =
        `Booking ${appt.bookingCode} is linked to your Customer ID ${appt.customerId}. Status is ${appt.status} (${appt.approvalWindowLabel}). Once Rashi approves your slot, your consultation link will appear inside your Client Portal.`;
      document.getElementById('bookingSuccessBadges').innerHTML = `
        <span class="status-pill pill-info">Booking: ${esc(appt.bookingCode)}</span>
        <span class="status-pill pill-gold">Customer ID: ${esc(appt.customerId)}</span>
        <span class="status-pill pill-pending">Status: ${esc(appt.status)}</span>
        <span class="status-pill ${appt.paymentStatus === 'Paid' ? 'pill-approved' : 'pill-pending'}">Payment: ${esc(appt.paymentStatus)}</span>
      `;
    } catch (err) {
      errBox.textContent = err.message;
      errBox.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Confirm & Submit Booking Request';
    }
  }

  async function init() {
    if (state.token) {
      try {
        const dash = await api('/api/client/dashboard');
        state.user = dash.user;
      } catch {
        localStorage.removeItem(STORAGE_KEY);
        state.token = '';
      }
    }

    const avail = await api('/api/availability?days=14');
    state.packages = avail.packages || [];
    state.questionnaireFields = avail.questionnaireFields || [];
    state.calendar = avail.calendar || [];
    document.getElementById('bookingTimezone').textContent = avail.timezone || 'IST';

    const params = new URLSearchParams(window.location.search);
    const prePkg = (params.get('package') || '').toLowerCase();
    state.selectedPackage =
      state.packages.find((p) => p.id === prePkg || p.name.toLowerCase().includes(prePkg)) || state.packages[0] || null;

    renderPackages();
    renderCalendar();
    renderAuthBox();
    renderQuestionnaire();
    updateSummary();

    const firstOpen = state.calendar.find((d) => !d.blocked && d.availableCount > 0);
    if (firstOpen) selectDate(firstOpen.date);

    document.getElementById('submitBookingBtn').addEventListener('click', handleBookingSubmit);
    document.getElementById('bookAnotherBtn').addEventListener('click', () => window.location.reload());

    document.querySelectorAll('input[name="payMode"]').forEach((r) => {
      r.addEventListener('change', () => {
        document.querySelectorAll('.radio-card').forEach((card) => {
          card.classList.toggle('active', card.querySelector('input').checked);
        });
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
