(function () {
  const STORAGE_KEY = 'rd_client_token';
  const state = {
    token: localStorage.getItem(STORAGE_KEY) || '',
    dashboard: null,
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

  function statusClass(status) {
    const s = (status || '').toLowerCase();
    if (s === 'approved' || s === 'paid') return 'pill-approved';
    if (s === 'completed') return 'pill-gold';
    if (s === 'rejected') return 'pill-rejected';
    return 'pill-pending';
  }

  function openModal(html) {
    document.getElementById('portalModalBody').innerHTML = html;
    document.getElementById('portalModalBackdrop').hidden = false;
  }

  function closeModal() {
    document.getElementById('portalModalBackdrop').hidden = true;
    document.getElementById('portalModalBody').innerHTML = '';
  }

  function renderAppointmentCard(a, isHistory = false) {
    const payBtn =
      a.paymentAmount > 0 && a.paymentStatus !== 'Paid' && a.status !== 'Rejected'
        ? `<button type="button" class="btn-gold btn-sm pay-appt-btn" data-id="${a.id}">Complete Payment (INR ${a.paymentAmount})</button>`
        : '';

    const meetingBox =
      a.status === 'Approved' && a.meetingLink
        ? `<div class="meeting-link-box">
             <span><strong>Consultation Link Ready:</strong> Your 1:1 session room is confirmed.</span>
             <a href="${esc(a.meetingLink)}" target="_blank" rel="noopener noreferrer" class="btn-gold btn-sm">Join Consultation Room</a>
           </div>`
        : a.status === 'Pending'
        ? `<div class="approval-callout">
             <strong>4-Day Confirmation Status:</strong> ${esc(a.approvalWindowLabel)}. ${esc(a.approvalNote || 'Meeting link appears here once approved.')}
           </div>`
        : '';

    const feedbackSection =
      a.status === 'Completed'
        ? a.clientFeedback
          ? `<div class="feedback-saved-box">
               <strong>Your Session Reflection (${a.clientRating}/5):</strong>
               <p>${esc(a.clientFeedback)}</p>
             </div>`
          : `<button type="button" class="btn-outline btn-sm feedback-appt-btn" data-id="${a.id}">Share Session Feedback</button>`
        : '';

    const progressBox = a.coachGoalsProgress
      ? `<div class="progress-notes-box">
           <strong>Coach Goals &amp; Action Points:</strong>
           <p>${esc(a.coachGoalsProgress)}</p>
         </div>`
      : '';

    return `
      <article class="appt-card">
        <div class="appt-card-top">
          <div>
            <span class="booking-code-tag">${esc(a.bookingCode)}</span>
            <h3>${esc(a.packageName)}</h3>
            <p class="appt-datetime">${esc(a.appointmentDate)} at ${esc(a.timeSlot)} &bull; ${esc(a.durationMins)} mins</p>
          </div>
          <div class="appt-pills">
            <span class="status-pill ${statusClass(a.status)}">${esc(a.status)}</span>
            <span class="status-pill ${a.paymentStatus === 'Paid' ? 'pill-approved' : 'pill-pending'}">
              ${a.paymentAmount === 0 ? 'Complimentary' : `Payment: ${esc(a.paymentStatus)}`}
            </span>
          </div>
        </div>

        ${meetingBox}
        ${progressBox}
        ${feedbackSection}

        <div class="appt-card-actions">
          ${!isHistory ? `<button type="button" class="btn-outline btn-sm quest-appt-btn" data-id="${a.id}">${a.questionnaireCompleted ? 'View / Edit Questionnaire' : 'Complete Pre-Session Form'}</button>` : ''}
          ${payBtn}
          <span class="small-muted">${a.paymentRef ? `Ref: ${esc(a.paymentRef)}` : ''}</span>
        </div>
      </article>`;
  }

  function renderDashboard() {
    const d = state.dashboard;
    if (!d) return;
    document.getElementById('portalAuthView').hidden = true;
    document.getElementById('portalDashboardView').hidden = false;

    const u = d.user;
    document.getElementById('dashCustomerId').textContent = `Customer ID: ${u.customer_id}`;
    document.getElementById('dashClientName').textContent = u.name;
    document.getElementById('dashClientMeta').textContent = `${u.email}${u.phone ? ` | ${u.phone}` : ''}${u.city ? ` | ${u.city}` : ''}`;
    document.getElementById('dashSupportWa').href = d.supportWhatsapp;

    document.getElementById('dashKpiStrip').innerHTML = `
      <div class="kpi-box"><span>Total Sessions</span><strong>${d.stats.totalBookings}</strong></div>
      <div class="kpi-box"><span>Upcoming / Pending</span><strong>${d.stats.upcomingCount}</strong></div>
      <div class="kpi-box"><span>Completed</span><strong>${d.stats.completedCount}</strong></div>
      <div class="kpi-box"><span>Pending Payments</span><strong>${d.stats.unpaidCount}</strong></div>
    `;

    const upList = document.getElementById('upcomingList');
    upList.innerHTML = d.upcoming.length
      ? d.upcoming.map((a) => renderAppointmentCard(a, false)).join('')
      : `<div class="portal-card empty-state"><p>You have no upcoming appointments right now.</p><a href="booking.html" class="btn-gold btn-sm">Reserve a Session</a></div>`;

    const histList = document.getElementById('historyList');
    histList.innerHTML = d.previous.length
      ? d.previous.map((a) => renderAppointmentCard(a, true)).join('')
      : '<div class="portal-card empty-state"><p>Your completed and past sessions will appear here.</p></div>';

    const progAppts = d.appointments.filter((a) => a.coachGoalsProgress || a.questionnaireCompleted);
    const progList = document.getElementById('progressList');
    progList.innerHTML = progAppts.length
      ? progAppts
          .map(
            (a) => `
          <article class="appt-card">
            <div class="appt-card-top">
              <div>
                <span class="booking-code-tag">${esc(a.bookingCode)} &bull; ${esc(a.appointmentDate)}</span>
                <h3>${esc(a.packageName)}</h3>
              </div>
              <span class="status-pill ${statusClass(a.status)}">${esc(a.status)}</span>
            </div>
            <div class="progress-notes-box">
              <strong>Goals &amp; Action Points:</strong>
              <p>${esc(a.coachGoalsProgress || 'Your coach will add personalized action points after your session.')}</p>
            </div>
          </article>`
          )
          .join('')
      : '<div class="portal-card empty-state"><p>Action points and progress notes from your sessions will appear here.</p></div>';

    // Fill Profile Form
    document.getElementById('profCustomerId').value = u.customer_id;
    document.getElementById('profEmail').value = u.email;
    document.getElementById('profName').value = u.name || '';
    document.getElementById('profPhone').value = u.phone || '';
    document.getElementById('profCity').value = u.city || '';
    document.getElementById('profGoals').value = u.goals_summary || '';

    bindAppointmentButtons();
  }

  function bindAppointmentButtons() {
    document.querySelectorAll('.quest-appt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const appt = state.dashboard.appointments.find((a) => String(a.id) === btn.dataset.id);
        if (!appt) return;
        const fieldsHtml = (state.dashboard.questionnaireFields || [])
          .map((f) => {
            const val = appt.questionnaire?.[f.key] || '';
            if (f.type === 'select') {
              return `<div class="field"><label>${esc(f.label)}</label><select data-pq-key="${esc(f.key)}">${(f.options || [])
                .map((o) => `<option value="${esc(o)}" ${val === o ? 'selected' : ''}>${esc(o)}</option>`)
                .join('')}</select></div>`;
            }
            return `<div class="field"><label>${esc(f.label)}</label><textarea rows="2" data-pq-key="${esc(f.key)}">${esc(val)}</textarea></div>`;
          })
          .join('');
        openModal(`
          <span class="eyebrow">PRE-SESSION QUESTIONNAIRE</span>
          <h2 id="portalModalTitle" class="portal-card-title">${esc(appt.packageName)} (${esc(appt.bookingCode)})</h2>
          <form id="portalQuestForm" class="form-stack">
            ${fieldsHtml}
            <div id="portalQuestErr" class="form-feedback error" hidden></div>
            <button type="submit" class="btn-gold">Save Questionnaire</button>
          </form>
        `);
        document.getElementById('portalQuestForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const payload = {};
          document.querySelectorAll('[data-pq-key]').forEach((el) => {
            payload[el.dataset.pqKey] = el.value.trim();
          });
          await api(`/api/client/appointments/${appt.id}/questionnaire`, {
            method: 'PUT',
            body: JSON.stringify({ questionnaire: payload }),
          });
          closeModal();
          await loadDashboard();
        });
      });
    });

    document.querySelectorAll('.pay-appt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const appt = state.dashboard.appointments.find((a) => String(a.id) === btn.dataset.id);
        if (!appt) return;
        openModal(`
          <span class="eyebrow">SESSION PAYMENT</span>
          <h2 id="portalModalTitle" class="portal-card-title">Settle INR ${esc(appt.paymentAmount)} for ${esc(appt.bookingCode)}</h2>
          <p class="small-muted">${esc(appt.packageName)} on ${esc(appt.appointmentDate)} at ${esc(appt.timeSlot)}</p>
          <form id="portalPayForm" class="form-stack">
            <div class="field">
              <label for="payMethodSelect">Payment Method</label>
              <select id="payMethodSelect">
                <option value="UPI Instant Transfer">UPI Instant Transfer (GPay / PhonePe)</option>
                <option value="Debit / Credit Card">Debit / Credit Card</option>
                <option value="NetBanking">NetBanking</option>
              </select>
            </div>
            <button type="submit" class="btn-gold btn-shimmer">Confirm Payment of INR ${esc(appt.paymentAmount)}</button>
          </form>
        `);
        document.getElementById('portalPayForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          await api(`/api/client/appointments/${appt.id}/pay`, {
            method: 'POST',
            body: JSON.stringify({ paymentMethod: document.getElementById('payMethodSelect').value }),
          });
          closeModal();
          await loadDashboard();
        });
      });
    });

    document.querySelectorAll('.feedback-appt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const appt = state.dashboard.appointments.find((a) => String(a.id) === btn.dataset.id);
        if (!appt) return;
        openModal(`
          <span class="eyebrow">SESSION FEEDBACK</span>
          <h2 id="portalModalTitle" class="portal-card-title">How did your session feel?</h2>
          <p class="small-muted">Your reflection helps Rashi track what worked best for you.</p>
          <form id="portalFeedbackForm" class="form-stack">
            <div class="field">
              <label for="fbRating">Session Rating (1 to 5)</label>
              <select id="fbRating">
                <option value="5">5 - Deeply Helpful &amp; Grounding</option>
                <option value="4">4 - Very Helpful</option>
                <option value="3">3 - Good</option>
                <option value="2">2 - Fair</option>
                <option value="1">1 - Needs Improvement</option>
              </select>
            </div>
            <div class="field">
              <label for="fbText">Your Reflection</label>
              <textarea id="fbText" rows="4" required placeholder="Share your biggest takeaway or feeling after this session..."></textarea>
            </div>
            <button type="submit" class="btn-gold">Submit Feedback</button>
          </form>
        `);
        document.getElementById('portalFeedbackForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          await api(`/api/client/appointments/${appt.id}/feedback`, {
            method: 'PUT',
            body: JSON.stringify({
              rating: Number(document.getElementById('fbRating').value),
              feedback: document.getElementById('fbText').value,
            }),
          });
          closeModal();
          await loadDashboard();
        });
      });
    });
  }

  async function loadDashboard() {
    try {
      state.dashboard = await api('/api/client/dashboard');
      renderDashboard();
    } catch {
      localStorage.removeItem(STORAGE_KEY);
      state.token = '';
      document.getElementById('portalAuthView').hidden = false;
      document.getElementById('portalDashboardView').hidden = true;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-auth-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const mode = tab.dataset.authTab;
        document.querySelectorAll('[data-auth-tab]').forEach((t) => t.classList.toggle('active', t === tab));
        document.getElementById('portalLoginForm').hidden = mode !== 'login';
        document.getElementById('portalRegisterForm').hidden = mode !== 'register';
      });
    });

    document.querySelectorAll('[data-dash-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const key = tab.dataset.dashTab;
        document.querySelectorAll('[data-dash-tab]').forEach((t) => t.classList.toggle('active', t === tab));
        document.getElementById('tabUpcoming').hidden = key !== 'upcoming';
        document.getElementById('tabHistory').hidden = key !== 'history';
        document.getElementById('tabProgress').hidden = key !== 'progress';
        document.getElementById('tabProfile').hidden = key !== 'profile';
      });
    });

    document.getElementById('fillDemoClientBtn').addEventListener('click', () => {
      document.querySelector('[data-auth-tab="login"]').click();
      document.getElementById('loginEmail').value = 'ananya.demo@client.com';
      document.getElementById('loginPassword').value = 'ClientDemo@2026';
    });

    document.getElementById('portalLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = document.getElementById('loginError');
      err.hidden = true;
      try {
        const res = await api('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: document.getElementById('loginEmail').value,
            password: document.getElementById('loginPassword').value,
          }),
        });
        state.token = res.token;
        localStorage.setItem(STORAGE_KEY, res.token);
        await loadDashboard();
      } catch (error) {
        err.textContent = error.message;
        err.hidden = false;
      }
    });

    document.getElementById('portalRegisterForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = document.getElementById('registerError');
      err.hidden = true;
      try {
        const res = await api('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: document.getElementById('regName').value,
            email: document.getElementById('regEmail').value,
            phone: document.getElementById('regPhone').value,
            city: document.getElementById('regCity').value,
            password: document.getElementById('regPassword').value,
          }),
        });
        state.token = res.token;
        localStorage.setItem(STORAGE_KEY, res.token);
        await loadDashboard();
      } catch (error) {
        err.textContent = error.message;
        err.hidden = false;
      }
    });

    document.getElementById('profileUpdateForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fb = document.getElementById('profileFeedback');
      fb.hidden = true;
      try {
        await api('/api/client/profile', {
          method: 'PUT',
          body: JSON.stringify({
            name: document.getElementById('profName').value,
            phone: document.getElementById('profPhone').value,
            city: document.getElementById('profCity').value,
            goalsSummary: document.getElementById('profGoals').value,
          }),
        });
        fb.textContent = 'Profile updated successfully.';
        fb.className = 'form-feedback success';
        fb.hidden = false;
        await loadDashboard();
      } catch (error) {
        fb.textContent = error.message;
        fb.className = 'form-feedback error';
        fb.hidden = false;
      }
    });

    document.getElementById('portalLogoutBtn').addEventListener('click', async () => {
      try {
        await api('/api/auth/logout', { method: 'POST' });
      } catch {}
      localStorage.removeItem(STORAGE_KEY);
      state.token = '';
      state.dashboard = null;
      document.getElementById('portalDashboardView').hidden = true;
      document.getElementById('portalAuthView').hidden = false;
    });

    document.getElementById('portalModalClose').addEventListener('click', closeModal);
    document.getElementById('portalModalBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'portalModalBackdrop') closeModal();
    });

    if (state.token) loadDashboard();
  });
})();
