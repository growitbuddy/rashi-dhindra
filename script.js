/* =========================================================
   Rashi Dhingra: Simple, Relatable & Warm Copy + Interactivity
   Zero en/em dashes; grounded in therashidhingra.com facts
   ========================================================= */

const PROGRAMS = {
  transformation: {
    badge: "12-Week Plan",
    title: "Life Transformation",
    summary:
      "Made for people who are ready for a real, lasting reset: clear long-term goals, stronger self-confidence, and easy daily habits that stick.",
    features: [
      "12 private 1-on-1 coaching sessions",
      "Clear long-term life and goal planning",
      "Building self-belief and a calmer mindset",
      "Simple daily routines that fit your schedule",
      "Step-by-step goal planning and reviews",
      "Practical tools for handling tough or stressful days",
      "A personal growth plan made just for you",
      "Full progress check-ins along the way",
      "Steady weekly support and accountability",
    ],
  },
  alignment: {
    badge: "8-Week Plan • Most Popular",
    title: "Life Alignment",
    summary:
      "An eight-week plan to let go of self-doubt, handle emotions calmly, set healthy boundaries, and build routines you can actually keep.",
    features: [
      "8 private 1-on-1 coaching sessions",
      "Understanding patterns that keep holding you back",
      "Letting go of self-doubt and negative self-talk",
      "Growing confidence and self-awareness",
      "Simple habits to stay emotionally steady",
      "Habit tracking and gentle progress check-ins",
      "Support with saying no and setting boundaries",
      "Personal tips for staying consistent each week",
      "Ongoing guidance between sessions",
    ],
  },
  clarity: {
    badge: "4-Week Plan",
    title: "Inner Clarity",
    summary:
      "A gentle four-week reset when stress and overthinking feel too loud. You get quick relief, clear priorities, and simple daily habits.",
    features: [
      "4 private 1-on-1 sessions (60 minutes each)",
      "Personal check-in and clear goal setting",
      "A safe, kind space with zero judgment",
      "Easy ways to reduce stress and overthinking",
      "Simple daily habit and routine planning",
      "Guided breathing and calming exercises (when helpful)",
      "Short reflection prompts and journaling ideas",
      "Check-ins between sessions to keep you going",
      "A clear, easy action plan for your next steps",
    ],
  },
};

const MIRROR_DATA = {
  stuck: {
    title: "When days keep passing, yet life feels stuck...",
    desc: "You stay busy from morning till night, yet feel trapped in the same routine or situation and do not know what to change first.",
    shiftLabel: "How Simple Systems Help",
    shiftTitle: "Clear Priorities & Easy Forward Steps",
    ctaPkg: "Clarity Call",
  },
  anxiety: {
    title: "When your mind will not slow down, even late at night...",
    desc: "Constant worry and unanswered questions drain your energy and make even small everyday choices feel heavy.",
    shiftLabel: "How Simple Systems Help",
    shiftTitle: "A Calmer Mind & Easier Decisions",
    ctaPkg: "Inner Clarity (4 Weeks)",
  },
  clutter: {
    title: "When stress inside starts showing up as mess around you...",
    desc: "Outer clutter is rarely about being lazy. When your mind feels overloaded and unsure, your desk, room, and calendar start piling up too.",
    shiftLabel: "How Simple Systems Help",
    shiftTitle: "Clear Your Mind & Organise Your Space",
    ctaPkg: "Life Alignment (8 Weeks)",
  },
  balance: {
    title: "When taking care of everyone else leaves you exhausted...",
    desc: "Without clear personal limits and simple routines, work and family duties start feeling tiring and frustrating instead of joyful.",
    shiftLabel: "How Simple Systems Help",
    shiftTitle: "Healthy Boundaries & More Time for You",
    ctaPkg: "Life Alignment (8 Weeks)",
  },
  meaning: {
    title: "When everything looks fine outside, yet feels empty inside...",
    desc: "Feeling restless does not mean you are ungrateful. It often means you are ready for daily habits and goals that truly feel meaningful to you.",
    shiftLabel: "How Simple Systems Help",
    shiftTitle: "Clear Direction & Real Peace of Mind",
    ctaPkg: "Life Transformation (12 Weeks)",
  },
};

const AUDIT_QUESTIONS = [
  {
    q: "What tires you out the most right now?",
    options: [
      { label: "Constant overthinking, stress, and an overworked mind", score: "clarity" },
      { label: "Messy routines, clutter, and saying yes when I want to say no", score: "alignment" },
      { label: "Feeling lost about my direction and wanting a fresh start", score: "transformation" },
    ],
  },
  {
    q: "What have you tried before that did not work for long?",
    options: [
      { label: "Waiting for motivation that fades away in a few days", score: "alignment" },
      { label: "Strict planners and schedules that felt way too hard to keep", score: "clarity" },
      { label: "Keeping everything inside without anyone safe to talk to", score: "transformation" },
    ],
  },
  {
    q: "What would help you feel best over the next 1 to 3 months?",
    options: [
      { label: "Quick calm, lighter mornings, and a simple routine I can follow", score: "clarity" },
      { label: "Emotional balance, clear boundaries, and better work-life time", score: "alignment" },
      { label: "A full life reset with stronger habits and clear long-term goals", score: "transformation" },
    ],
  },
];

const AUDIT_RESULTS = {
  clarity: {
    badge: "Your Result • Quick Relief & Calm",
    title: "Best Fit: Inner Clarity (4-Week Plan) or a 1:1 Clarity Call",
    summary:
      "Your mind is carrying too much stress and noise right now. You do not need complicated plans. You just need a safe place to talk, calm down, and put easy daily habits in place.",
    pkg: "Inner Clarity (4 Weeks)",
  },
  alignment: {
    badge: "Your Result • Balance & Boundaries",
    title: "Best Fit: Life Alignment (8-Week Plan)",
    summary:
      "You already know what is important, yet broken routines, self-doubt, and too many demands pull you off track. Eight weeks of 1-on-1 guidance will help you set boundaries and stay steady.",
    pkg: "Life Alignment (8 Weeks)",
  },
  transformation: {
    badge: "Your Result • Full Life Reset",
    title: "Best Fit: Life Transformation (12-Week Plan)",
    summary:
      "You are ready for more than a quick break. You want to rebuild your daily habits, mindset, and long-term direction so feeling calm becomes your normal everyday life.",
    pkg: "Life Transformation (12 Weeks)",
  },
};

const TESTIMONIALS = {
  ashwani: {
    name: "Ashwani Ahuja",
    role: "1:1 Coaching Client",
    quote:
      "I want to express my heartfelt gratitude for the time, patience, and wisdom you shared during our session. Your ability to truly listen and guide me with such compassion touched me deeply. Even as I found myself caught in the mindset of age being a limitation, your talking to me gently helped me look within and rediscover the potential that still shines inside me. Through your thoughtful tools and presence, I feel more optimistic and inspired to contribute meaningfully, especially in my efforts to contribute in uplifting both the youth and people of my generation. Your work is truly impactful, and I am so glad to be part of this space you have created. Keep spreading this light, you are making a real difference.",
  },
  yatika: {
    name: "Yatika Jain",
    role: "1:1 Coaching Client",
    quote:
      "I realised how I should let go of things, enjoy your present and if you can’t convey your feeling just don’t think about stuff that bothers you coz that will impact your own health.",
  },
  tshering: {
    name: "Tshering",
    role: "Peer Coaching Client",
    quote:
      "Working with Rashi as my peer coach has been truly eye-opening. In our first conversation, she created a safe and reflective space that helped me slow down and examine my own thought patterns more honestly. It wasn’t about advice; it was about being heard, without judgment. During our second session, a deeper realization surfaced: I had been pouring so much of myself into my work life that I was overlooking the balance I truly needed. This simple but powerful space reminded me of the importance of pausing, realigning, and giving attention to myself, not just my outcomes. Thank you, Rashi, for holding that mirror up with such grace.",
  },
  jinal: {
    name: "Jinal",
    role: "1:1 Coaching Client",
    quote:
      "The session went very well. I was a bit unclear when we started, but got a lot of clarity by the end and even planned out actionable steps I will take this week. Felt motivated and less overwhelmed.",
  },
};

const FAQ_DATA = {
  coaching: [
    {
      q: "Q1. How is life coaching different from therapy or counseling?",
      a: "Coaching helps you look forward and build simple habits, routines, and action steps for the life you want today. Therapy or counseling focuses more on healing past pain or deep trauma. Coaching does not replace therapy, though both can work nicely side by side.",
    },
    {
      q: "Q2. How does coaching actually work?",
      a: "We meet for relaxed, guided talks where I ask helpful questions and share practical tools. Together we spot what is holding you back, build an easy plan that fits your life, and move forward step by step.",
    },
    {
      q: "Q3. What happens during a session?",
      a: "You get a safe, friendly space where someone truly listens without judging you. Each session includes clear questions and simple exercises so you walk away knowing your exact next steps.",
    },
    {
      q: "Q4. What areas do you help people with?",
      a: "I help with Personal Systems, Balanced Living, Healing & Resilience, Work-Life Balance, and Organised Living, combining practical daily tools with mindful wisdom rooted in Sanatan Dharma.",
    },
  ],
  reflection: [
    {
      q: "Q1. What if I feel stuck and nothing is moving forward?",
      a: "Feeling stuck usually means you need clearer priorities, not that something is wrong with you. Together we sort out what matters most and build gentle support to get you moving again.",
    },
    {
      q: "Q2. Can coaching help if I want a fresh start?",
      a: "Yes. Whether you are going through a big change or just want a clean slate, we set simple goals and build daily routines that fit the life you want.",
    },
    {
      q: "Q3. What if I just need a safe place to talk openly?",
      a: "Keeping worries and questions bottled up creates heavy stress. In our sessions you are heard with warmth and zero judgment, helping you hear your own thoughts clearly.",
    },
    {
      q: "Q4. Why do stress and anxiety keep coming back?",
      a: "When you are unsure about what matters inside, life starts feeling chaotic outside too. Getting clear on your values and goals naturally helps you feel calmer and lighter.",
    },
    {
      q: "Q5. Why does clutter keep building up in my room or home?",
      a: "A crowded, tired mind often shows up as physical mess, over-shopping, or holding onto too much. As we clear your thoughts and set easy home systems, your space clears up too.",
    },
    {
      q: "Q6. Why do daily duties leave me feeling tired and upset?",
      a: "Without clear personal routines and limits, every task feels like too much. Once your own day feels calm and organised, you can care for work and family happily without burning out.",
    },
    {
      q: "Q7. What if I have done well in life, yet still feel empty?",
      a: "Sometimes you reach your goals and still feel like running away or starting over. That feeling is often a gentle sign to bring real meaning and purpose back into your daily life.",
    },
  ],
  logistics: [
    {
      q: "Q1. Are sessions online or in person?",
      a: "Both are available. Online sessions happen on Zoom or Google Meet anywhere in the world, and offline sessions in New Delhi are available on request.",
    },
    {
      q: "Q2. Do you offer 1-on-1 sessions or group workshops?",
      a: "I mostly work 1-on-1 for deeper personal help, though I also run occasional group programs and workshops.",
    },
    {
      q: "Q3. How long is each session, and how often do we meet?",
      a: "Each session is 45 to 60 minutes. Most clients meet once a week, while others meet every two weeks. We pick the pace that works best for you during your Clarity Call.",
    },
    {
      q: "Q4. Can I try a Clarity Call before picking a 4, 8, or 12-week plan?",
      a: "Yes. Starting with a 1:1 Clarity Call lets you experience coaching, share your goals, and see which plan fits you best, with zero pressure to sign up.",
    },
  ],
};

const ARTICLES = {
  systems: {
    tag: "Daily Habits",
    title: "Why Willpower Runs Out, and How Simple Habits Help Instead",
    paragraphs: [
      "Most people blame themselves when a strict morning plan falls apart after three days. But motivation was never meant to carry all the stress of a busy life.",
      "Willpower drops whenever you are tired, stressed, or overwhelmed. Simple daily systems work better because they remove guesswork and keep your day steady even when energy is low.",
      "Good routines should never feel like a punishment. When built gently around your real life, they protect your peace and make healthy habits feel easy.",
    ],
  },
  declutter: {
    tag: "Clear Mind",
    title: "Why a Messy Room Often Means a Tired, Unsure Mind",
    paragraphs: [
      "Being organised is not about being perfect or having a picture-ready home. It is about making space for calm, focus, and ease.",
      "When your mind feels unsure about priorities or overloaded with worries, that inner mess often spills out onto your desk, wardrobe, and calendar.",
      "By clearing up mental fog alongside easy daily systems at home, you bring quiet peace to both your mind and your surroundings.",
    ],
  },
  purpose: {
    tag: "Life Balance",
    title: "How to Handle Daily Duties Without Burning Yourself Out",
    paragraphs: [
      "Stress rarely happens because you care too little. It happens when you try to do everything for everyone without clear limits or time to breathe.",
      "Inside a safe, non-judgmental talk, you do not have to pretend everything is fine or solve every worry on your own. You slow down enough to hear what you truly need.",
      "With clear priorities and healthy boundaries in place, caring for your work and loved ones feels lighter and much more peaceful.",
    ],
  },
};

const POLICIES = {
  agreement: {
    title: "Coaching Agreement Summary",
    html: `
      <p>This agreement is between <strong>Rashi Dhingra (ICF Trained Coach)</strong> and the Client for coaching via <strong>therashidhingra.com</strong>.</p>
      <h4>Coach &amp; Client Relationship &amp; ICF Ethics</h4>
      <ul>
        <li>The Coach follows the International Coaching Federation (ICF) Code of Ethics and privacy rules.</li>
        <li>Coaching is for personal growth and daily support; it is not therapy, medical, legal, or mental health treatment.</li>
        <li>Either person may end the coaching relationship in line with the notice rules.</li>
      </ul>
      <h4>Scheduling &amp; Cancellations</h4>
      <ul>
        <li>Sessions (45 to 60 minutes) are scheduled at agreed times on Zoom, Google Meet, or in person when available.</li>
        <li>Please give at least <strong>48 hours notice</strong> before cancelling; missed sessions without notice may be billed under Terms &amp; Conditions.</li>
      </ul>
    `,
  },
  terms: {
    title: "Terms & Conditions",
    html: `
      <p><strong>Effective Date:</strong> 23rd September 2025 &bull; <strong>Website:</strong> www.therashidhingra.com</p>
      <ul>
        <li><strong>Operator:</strong> Owned and run by Rashi Dhingra, Advocate &amp; ICF-trained coach based in Delhi, India.</li>
        <li><strong>Scope of Services:</strong> Coaching sessions are for personal support and growth, not medical, legal, or financial advice.</li>
        <li><strong>Age Policy:</strong> Not for children under 13. Clients aged 13 to 18 need written permission from a parent or legal guardian.</li>
        <li><strong>Booking &amp; Payments:</strong> Handled safely via Razorpay and PayPal; card details are never saved on our site.</li>
        <li><strong>Refund &amp; Rescheduling:</strong> Fees are non-refundable. Sessions can be moved once free of charge with at least 1 week advance email to <em>hello@therashidhingra.com</em>.</li>
      </ul>
    `,
  },
  privacy: {
    title: "Privacy Policy",
    html: `
      <p><strong>Effective Date:</strong> 23rd September 2025 &bull; Run by Rashi Dhingra (RD Living Solutions), Delhi, India.</p>
      <ul>
        <li><strong>What We Collect:</strong> Details you share when booking, sending messages, or joining our email list, plus private session notes.</li>
        <li><strong>Session Privacy:</strong> Everything shared in coaching stays strictly private under ICF ethics and is never sold or shared for ads.</li>
        <li><strong>Data Storage:</strong> Coaching records are kept up to 3 years after your last session unless you ask us to delete them sooner.</li>
        <li><strong>Your Rights:</strong> You can ask to view, update, or delete your details anytime at <em>hello@therashidhingra.com</em>.</li>
      </ul>
    `,
  },
};

// =========================================================
// Scroll Reveal Choreography
// =========================================================
const revealElements = document.querySelectorAll("[data-reveal]");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("revealed");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -30px 0px" }
  );
  revealElements.forEach((el) => observer.observe(el));
} else {
  revealElements.forEach((el) => el.classList.add("revealed"));
}

// =========================================================
// Interactive "You Are Here" Mirror
// =========================================================
const mirrorOutput = document.getElementById("mirrorOutput");
const mirrorChips = document.querySelectorAll(".mirror-chip");

function renderMirror(key) {
  if (!mirrorOutput) return;
  const item = MIRROR_DATA[key] || MIRROR_DATA.stuck;
  mirrorOutput.innerHTML = `
    <div>
      <h3>${item.title}</h3>
      <p>${item.desc}</p>
    </div>
    <div class="mirror-shift-box">
      <small>${item.shiftLabel}</small>
      <strong>${item.shiftTitle}</strong>
      <button type="button" class="btn-gold btn-sm btn-shimmer" onclick="openBookingDialog('${item.ctaPkg}')">
        See How This Works
      </button>
    </div>
  `;
}

if (mirrorOutput && mirrorChips.length) {
  mirrorChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      mirrorChips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      renderMirror(chip.dataset.mirror);
    });
  });

  renderMirror("stuck");
}

// =========================================================
// Interactive 2-Minute Clarity Check
// =========================================================
const auditCard = document.getElementById("auditCard");
const auditStepLabel = document.getElementById("auditStepLabel");
const auditPercent = document.getElementById("auditPercent");
const auditProgressBar = document.getElementById("auditProgressBar");

let auditStep = 0;
let auditScores = { clarity: 0, alignment: 0, transformation: 0 };

function renderAudit() {
  if (!auditCard) return;
  if (auditStep >= AUDIT_QUESTIONS.length) {
    const winner = Object.entries(auditScores).sort((a, b) => b[1] - a[1])[0][0];
    const res = AUDIT_RESULTS[winner];
    fetch("/api/forms/clarity-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        focusArea: res.title,
        resultTitle: res.title,
        answers: auditScores,
      }),
    }).catch(() => {});
    auditStepLabel.textContent = "Your Result Is Ready";
    auditPercent.textContent = "100%";
    auditProgressBar.style.width = "100%";

    auditCard.innerHTML = `
      <div class="audit-result-box">
        <span class="eyebrow">${res.badge}</span>
        <h3>${res.title}</h3>
        <p class="body-text">${res.summary}</p>
        <div class="btn-group">
          <button type="button" class="btn-gold btn-shimmer" onclick="openBookingDialog('${res.pkg}')">
            Book Your Clarity Call
          </button>
          <button type="button" class="btn-outline btn-sm" id="retakeAuditBtn">
            Try Again
          </button>
        </div>
      </div>
    `;

    document.getElementById("retakeAuditBtn").addEventListener("click", () => {
      auditStep = 0;
      auditScores = { clarity: 0, alignment: 0, transformation: 0 };
      renderAudit();
    });
    return;
  }

  const current = AUDIT_QUESTIONS[auditStep];
  const pct = Math.round(((auditStep + 1) / AUDIT_QUESTIONS.length) * 100);
  auditStepLabel.textContent = `Question ${auditStep + 1} of ${AUDIT_QUESTIONS.length}`;
  auditPercent.textContent = `${pct}%`;
  auditProgressBar.style.width = `${pct}%`;

  auditCard.innerHTML = `
    <h3 class="audit-q">${current.q}</h3>
    <div class="audit-options">
      ${current.options
        .map(
          (opt) => `
        <button type="button" class="audit-option" data-score="${opt.score}">
          <span>${opt.label}</span>
          <span>&rarr;</span>
        </button>
      `
        )
        .join("")}
    </div>
  `;

  auditCard.querySelectorAll(".audit-option").forEach((btn) => {
    btn.addEventListener("click", () => {
      auditScores[btn.dataset.score] += 1;
      auditStep += 1;
      renderAudit();
    });
  });
}

if (auditCard) renderAudit();

// =========================================================
// Modal Utilities
// =========================================================
const modalBackdrop = document.getElementById("modalBackdrop");
const modalBody = document.getElementById("modalBody");
const modalClose = document.getElementById("modalClose");

function openModal(htmlContent) {
  modalBody.innerHTML = htmlContent;
  modalBackdrop.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeModal() {
  modalBackdrop.hidden = true;
  document.body.style.overflow = "";
}

if (modalClose && modalBackdrop) {
  modalClose.addEventListener("click", closeModal);
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modalBackdrop.hidden) closeModal();
  });
}

// =========================================================
// Header Scroll & Mobile Menu
// =========================================================
const siteHeader = document.getElementById("siteHeader");
const mobileToggle = document.getElementById("mobileToggle");
const mobileDrawer = document.getElementById("mobileDrawer");

if (siteHeader) {
  window.addEventListener("scroll", () => {
    siteHeader.classList.toggle("scrolled", window.scrollY > 12);
  });
}

if (mobileToggle && mobileDrawer) {
  mobileToggle.addEventListener("click", () => {
    const isOpen = mobileDrawer.classList.toggle("open");
    mobileToggle.setAttribute("aria-expanded", String(isOpen));
  });

  mobileDrawer.querySelectorAll("a, button").forEach((el) => {
    el.addEventListener("click", () => {
      mobileDrawer.classList.remove("open");
      mobileToggle.setAttribute("aria-expanded", "false");
    });
  });
}

// =========================================================
// FAQ Tabs, Live Search & Accordion
// =========================================================
const faqList = document.getElementById("faqList");
const faqTabs = document.querySelectorAll(".faq-tab");
const faqSearch = document.getElementById("faqSearch");
let activeFaqTab = faqTabs.length ? faqTabs[0].dataset.tab : "coaching";

function getFaqItems(tabKey, query) {
  let items =
    tabKey === "all"
      ? [...FAQ_DATA.coaching, ...FAQ_DATA.reflection, ...FAQ_DATA.logistics]
      : FAQ_DATA[tabKey] || [];
  if (query) {
    const q = query.toLowerCase();
    items = items.filter(
      (item) => item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q)
    );
  }
  return items;
}

function renderFaqs(tabKey, query = "") {
  if (!faqList) return;
  const items = getFaqItems(tabKey, query);
  if (!items.length) {
    faqList.innerHTML = `<div class="faq-item open"><div class="faq-answer" style="display:block;padding-top:16px;">No matching questions found. Try another keyword or message Rashi directly on WhatsApp (+91 7065012125).</div></div>`;
    return;
  }

  faqList.innerHTML = items
    .map(
      (item, idx) => `
      <div class="faq-item ${idx === 0 ? "open" : ""}">
        <button type="button" class="faq-trigger" aria-expanded="${idx === 0 ? "true" : "false"}">
          <span>${item.q}</span>
          <span class="faq-plus">${idx === 0 ? "−" : "+"}</span>
        </button>
        <div class="faq-answer">${item.a}</div>
      </div>
    `
    )
    .join("");

  faqList.querySelectorAll(".faq-trigger").forEach((btn) => {
    btn.addEventListener("click", () => {
      const parent = btn.closest(".faq-item");
      const wasOpen = parent.classList.contains("open");
      faqList.querySelectorAll(".faq-item").forEach((el) => {
        el.classList.remove("open");
        el.querySelector(".faq-trigger").setAttribute("aria-expanded", "false");
        el.querySelector(".faq-plus").textContent = "+";
      });
      if (!wasOpen) {
        parent.classList.add("open");
        btn.setAttribute("aria-expanded", "true");
        btn.querySelector(".faq-plus").textContent = "−";
      }
    });
  });
}

if (faqList && faqTabs.length) {
  faqTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      faqTabs.forEach((t) => {
        t.classList.remove("active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("active");
      tab.setAttribute("aria-selected", "true");
      activeFaqTab = tab.dataset.tab;
      renderFaqs(activeFaqTab, faqSearch ? faqSearch.value.trim() : "");
    });
  });

  if (faqSearch) {
    faqSearch.addEventListener("input", () => {
      renderFaqs(activeFaqTab, faqSearch.value.trim());
    });
  }

  renderFaqs(activeFaqTab);
}

// =========================================================
// Interactive Modals
// =========================================================
const openVideoModal = document.getElementById("openVideoModal");
if (openVideoModal) {
  openVideoModal.addEventListener("click", () => {
    openModal(`
      <span class="eyebrow">HOW A 1:1 SESSION HELPS</span>
      <h2 id="modalTitle">A Safe Space to Slow Down and Feel Clear Again</h2>
      <p>When work, family, and worries pull you in ten directions, willpower is not enough. My 1-on-1 sessions give you a quiet space to clear your head and build easy daily routines that actually work.</p>
      <h4>What We Work On Together</h4>
      <ul>
        <li>Reducing daily stress, anxiety, and overthinking</li>
        <li>Creating easy daily habits and healthy limits</li>
        <li>Handling big personal or work changes calmly</li>
        <li>Making time for what truly matters to you</li>
      </ul>
      <div class="btn-group">
        <a href="https://youtube.com/@advrashidhingra?si=cgLn-G-6gU-h328u" target="_blank" rel="noopener noreferrer" class="btn-outline">Watch YouTube Videos</a>
        <button type="button" class="btn-gold" onclick="openBookingDialog('Clarity Call')">Book Your Clarity Call</button>
      </div>
    `);
  });
}

const openStoryModal = document.getElementById("openStoryModal");
if (openStoryModal) {
  openStoryModal.addEventListener("click", () => {
    openModal(`
      <span class="eyebrow">MY VISION &amp; MISSION</span>
      <h2 id="modalTitle">Rashi Dhingra &bull; RD Living Solutions</h2>
      <h4>My Vision</h4>
      <p>A world where people live with clear minds, balance, and purpose using simple, everyday systems.</p>
      <h4>My Mission</h4>
      <p>Helping stressed people replace chaos with calm routines, steady habits, and a happy, meaningful life.</p>
      <h4>How Sessions Work</h4>
      <ul>
        <li><strong>Time:</strong> 45 to 60 minutes per 1-on-1 talk</li>
        <li><strong>Where:</strong> Online (Zoom or Google Meet) or in New Delhi on request</li>
        <li><strong>Goal:</strong> Not to &ldquo;fix&rdquo; you, but to help you understand yourself and build routines you can trust.</li>
      </ul>
      <div class="btn-group">
        <button type="button" class="btn-gold" onclick="openBookingDialog('Clarity Call')">Book Your Clarity Call</button>
      </div>
    `);
  });
}

document.querySelectorAll(".open-program").forEach((btn) => {
  btn.addEventListener("click", () => {
    const prog = PROGRAMS[btn.dataset.program];
    if (!prog) return;
    openModal(`
      <span class="eyebrow">${prog.badge}</span>
      <h2 id="modalTitle">${prog.title}</h2>
      <p>${prog.summary}</p>
      <h4>What Is Included</h4>
      <ul>${prog.features.map((f) => `<li>${f}</li>`).join("")}</ul>
      <div class="btn-group">
        <button type="button" class="btn-gold" onclick="openBookingDialog('${prog.title} (${prog.badge})')">Choose ${prog.title}</button>
        <button type="button" class="btn-outline" onclick="openBookingDialog('Clarity Call')">Start with a Clarity Call</button>
      </div>
    `);
  });
});

document.querySelectorAll(".open-testimonial").forEach((btn) => {
  btn.addEventListener("click", () => {
    const t = TESTIMONIALS[btn.dataset.id];
    if (!t) return;
    const others = Object.entries(TESTIMONIALS)
      .filter(([k]) => k !== btn.dataset.id)
      .map(
        ([, v]) => `
        <div style="padding:14px; border:1px solid rgba(182,138,62,0.25); border-radius:10px; margin-top:12px; background:#faf6ee;">
          <strong>${v.name}</strong> <span style="color:#857463;font-size:12px;">&bull; ${v.role}</span>
          <p style="margin:6px 0 0;font-size:14px;color:#5a4b3b;">&ldquo;${v.quote}&rdquo;</p>
        </div>
      `
      )
      .join("");

    openModal(`
      <span class="eyebrow">CLIENT STORY</span>
      <h2 id="modalTitle">${t.name}</h2>
      <p style="color:#857463;margin-top:-6px;">${t.role}</p>
      <blockquote style="margin:14px 0;padding:18px;background:#f5ecd9;border-left:3px solid #c59b4e;border-radius:8px;font-style:italic;color:#241b13;">
        &ldquo;${t.quote}&rdquo;
      </blockquote>
      <h4>More Client Stories</h4>
      ${others}
    `);
  });
});

document.querySelectorAll(".open-article").forEach((btn) => {
  btn.addEventListener("click", () => {
    const art = ARTICLES[btn.dataset.article];
    if (!art) return;
    openModal(`
      <span class="eyebrow">${art.tag}</span>
      <h2 id="modalTitle">${art.title}</h2>
      ${art.paragraphs.map((p) => `<p>${p}</p>`).join("")}
      <div class="btn-group">
        <button type="button" class="btn-gold" onclick="openBookingDialog('Clarity Call')">Book a 1:1 Clarity Call</button>
      </div>
    `);
  });
});

document.querySelectorAll(".open-policy").forEach((btn) => {
  btn.addEventListener("click", () => {
    const pol = POLICIES[btn.dataset.policy];
    if (!pol) return;
    openModal(`
      <span class="eyebrow">LEGAL &amp; PRIVACY</span>
      <h2 id="modalTitle">${pol.title}</h2>
      ${pol.html}
    `);
  });
});

function openBookingDialog(pkgName) {
  const encodedMsg = encodeURIComponent(
    `Hello Rashi, I would like to ask about booking: ${pkgName}.`
  );
  const bookingUrl = `/booking.html?package=${encodeURIComponent(pkgName)}`;
  openModal(`
    <span class="eyebrow">BOOK YOUR SESSION</span>
    <h2 id="modalTitle">${pkgName}</h2>
    <p>Take a calm pause, sort out what feels heavy, and pick your preferred date and time directly on Rashi's live calendar:</p>
    <h4>How Our 4-Day Booking Confirmation Works:</h4>
    <ul>
      <li>Choose an open date and time slot on the live calendar</li>
      <li>Complete your brief Pre-Session Questionnaire inside your Client ID</li>
      <li>Once Rashi approves your request (4-day confirmation window), your private meeting link appears inside your Client Portal</li>
    </ul>
    <div class="btn-group">
      <a href="${bookingUrl}" class="btn-gold btn-shimmer">
        Choose Date &amp; Time on Calendar
      </a>
      <a href="https://wa.me/7065012125?text=${encodedMsg}" target="_blank" rel="noopener noreferrer" class="btn-outline">
        Message on WhatsApp (+91 7065012125)
      </a>
      <button type="button" class="btn-outline" id="jumpToContactForm">
        Quick Contact Form
      </button>
    </div>
  `);

  document.getElementById("jumpToContactForm").addEventListener("click", () => {
    closeModal();
    const interest = document.getElementById("contactInterest");
    const contactEl = document.getElementById("contact");
    if (interest && contactEl) {
      for (const opt of interest.options) {
        if (opt.value.toLowerCase().includes(pkgName.toLowerCase().split(" ")[0])) {
          interest.value = opt.value;
          break;
        }
      }
      contactEl.scrollIntoView({ behavior: "smooth" });
      document.getElementById("contactName").focus();
    } else {
      window.location.href = `/contact.html?package=${encodeURIComponent(pkgName)}`;
    }
  });
}

window.openBookingDialog = openBookingDialog;

document.querySelectorAll(".open-booking").forEach((btn) => {
  btn.addEventListener("click", () => {
    openBookingDialog(btn.dataset.package || "Clarity Call");
  });
});

// =========================================================
// Forms: Contact & Weekly Calm Notes (Persisted to Backend DB)
// =========================================================
const contactForm = document.getElementById("contactForm");
const contactStatus = document.getElementById("contactStatus");

if (contactForm && contactStatus) {
  const params = new URLSearchParams(window.location.search);
  const pkgParam = params.get("package");
  const interestSelect = document.getElementById("contactInterest");
  if (pkgParam && interestSelect) {
    for (const opt of interestSelect.options) {
      if (opt.value.toLowerCase().includes(pkgParam.toLowerCase().split(" ")[0])) {
        interestSelect.value = opt.value;
        break;
      }
    }
  }

  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("contactName").value.trim();
    const email = document.getElementById("contactEmail").value.trim();
    const phoneEl = document.getElementById("contactPhone");
    const phone = phoneEl ? phoneEl.value.trim() : "";
    const message = document.getElementById("contactMessage").value.trim();
    const interest = document.getElementById("contactInterest").value;

    if (!name || !email || !email.includes("@") || !message) {
      contactStatus.textContent = "Please enter your name, a valid email, and a short message.";
      return;
    }

    contactStatus.textContent = "Saving your message...";
    try {
      const res = await fetch("/api/forms/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, interest, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send message.");
      contactStatus.textContent = `Thank you, ${name}. Your inquiry about "${interest}" has been saved for Rashi. Need urgent help? Message WhatsApp (+91 7065012125).`;
      contactForm.reset();
    } catch (err) {
      contactStatus.textContent = err.message || "Could not save right now. Please message WhatsApp (+91 7065012125).";
    }
  });
}

const newsletterForm = document.getElementById("newsletterForm");
const newsletterStatus = document.getElementById("newsletterStatus");

if (newsletterForm && newsletterStatus) {
  newsletterForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("newsletterEmail").value.trim();
    if (!email || !email.includes("@")) {
      newsletterStatus.textContent = "Please enter a valid email address.";
      return;
    }
    newsletterStatus.textContent = "Subscribing...";
    try {
      const res = await fetch("/api/forms/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source: window.location.pathname }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Subscription failed.");
      newsletterStatus.textContent = "You are subscribed! Watch your inbox for weekly calm notes.";
      newsletterForm.reset();
    } catch (err) {
      newsletterStatus.textContent = err.message || "Could not subscribe right now.";
    }
  });
}

// =========================================================
// Dynamic CMS Nav Links & SEO Metadata Hydration
// =========================================================
(async function syncCmsHeadAndNav() {
  try {
    const slugMap = {
      "/": "home",
      "/index.html": "home",
      "/about.html": "about",
      "/coaching.html": "coaching",
      "/booking.html": "booking",
      "/blog.html": "blog",
      "/clarity-check.html": "clarity-check",
      "/stories.html": "stories",
      "/faqs.html": "faqs",
      "/contact.html": "contact",
    };
    const bodySlug = document.body?.dataset?.seoSlug;
    const slug = bodySlug || slugMap[window.location.pathname];
    if (slug) {
      const seoRes = await fetch(`/api/public/seo?slug=${encodeURIComponent(slug)}`);
      if (seoRes.ok) {
        const { globalSeo, pageSeo } = await seoRes.json();
        if (pageSeo?.title) document.title = pageSeo.title;
        if (pageSeo?.description) {
          const md = document.querySelector('meta[name="description"]');
          if (md) md.setAttribute("content", pageSeo.description);
        }
        if (globalSeo?.siteIndexable === false || pageSeo?.index === false) {
          let robots = document.querySelector('meta[name="robots"]');
          if (!robots) {
            robots = document.createElement("meta");
            robots.name = "robots";
            document.head.appendChild(robots);
          }
          robots.content = "noindex, nofollow";
        }
      }
    }

    const cfgRes = await fetch("/api/public/config");
    if (cfgRes.ok) {
      const { navPages } = await cfgRes.json();
      const nav = document.querySelector(".main-nav");
      const drawer = document.querySelector(".mobile-drawer");
      if (nav && Array.isArray(navPages)) {
        navPages.forEach((p) => {
          const href = `/p/${encodeURIComponent(p.slug)}`;
          if (!nav.querySelector(`a[href="${href}"]`)) {
            const a = document.createElement("a");
            a.href = href;
            a.textContent = p.title;
            nav.appendChild(a);
          }
          if (drawer && !drawer.querySelector(`a[href="${href}"]`)) {
            const da = document.createElement("a");
            da.href = href;
            da.textContent = p.title;
            drawer.appendChild(da);
          }
        });
      }
    }
  } catch {
    // Non-blocking progressive enhancement
  }
})();
