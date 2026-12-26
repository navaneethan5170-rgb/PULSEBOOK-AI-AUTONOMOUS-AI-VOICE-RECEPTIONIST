(() => {
  'use strict';

  const INDUSTRIES = {
    clinic: {
      label: 'Medical & Dental Clinic',
      keywords: /\b(dental|tooth|teeth|root canal|cavity|pain|crown|braces|aligner|whitening|cleaning|clinic|doctor|checkup|scan|x-ray|gum)\b/i,
      greeting: 'Hi! I am your autonomous Clinic AI Receptionist connected live to MySQL. Tell me your symptom, ask pricing, request any date/time, or drop your Name, Phone & Email to book directly here.',
      prompts: ['Root canal pain, tomorrow morning', 'Dental checkup under ₹500', 'Book 11:30 AM for Arjun, 9840011223, arun@mail.com'],
      services: [
        { name: 'Dental Consultation & Scan', meta: '30 mins · ₹500', price: '₹500', kw: /\b(consult|scan|checkup|x-ray|eval|general)\b/i },
        { name: 'Root Canal & Pain Triage', meta: '45 mins · Priority', price: '₹3,800', kw: /\b(root canal|pain|ache|toothache|swelling|emergency|urgent)\b/i },
        { name: 'Teeth Whitening & Cleaning', meta: '40 mins · ₹2,500', price: '₹2,500', kw: /\b(whitening|clean|polish|stain|scale)\b/i },
        { name: 'Orthodontic Aligners Review', meta: '30 mins · Free eval', price: 'Free eval', kw: /\b(aligner|brace|orthodont|gap|straight)\b/i }
      ],
      replies: {
        fee: 'Consultation + digital checkup is ₹500, Whitening & Cleaning starts at ₹2,500, Root Canal triage is ₹3,800, and Orthodontic Aligner evaluation is Free.'
      }
    },
    realestate: {
      label: 'Real Estate',
      keywords: /\b(villa|apartment|flat|bhk|2bhk|3bhk|plot|land|property|house|home|real estate|site tour|walkthrough|dtcp|crore|lakhs?)\b/i,
      greeting: 'Welcome! I am connected to our live Real Estate calendar. Tell me if you want a villa, 2/3 BHK flat, plot, or video tour—plus your preferred day & time—and I can lock it directly.',
      prompts: ['Book villa tour tomorrow afternoon', 'Homes under ₹90 Lakhs', 'Video walkthrough 28th evening'],
      services: [
        { name: 'Private Villa Site Tour', meta: '45 mins · Guided', price: '₹85L–₹1.4Cr', kw: /\b(villa|luxury|gated|duplex|bungalow)\b/i },
        { name: '2/3 BHK Apartment Viewing', meta: '30 mins · On-site', price: '₹58L–₹90L', kw: /\b(apartment|flat|bhk|2bhk|3bhk|condo|home)\b/i },
        { name: 'Commercial Plot Assessment', meta: '45 mins · Advisory', price: '₹42L+', kw: /\b(plot|commercial|land|acre|sqft|retail)\b/i },
        { name: 'Live Video Walkthrough', meta: '20 mins · Remote', price: 'Free Remote', kw: /\b(video|remote|online|zoom|walkthrough|virtual)\b/i }
      ],
      replies: {
        fee: 'Verified 2/3 BHK apartments start from ₹58L–₹90L and gated DTCP-approved villas range from ₹85L–₹1.4Cr with zero brokerage fees.'
      }
    },
    consulting: {
      label: 'Business Consulting',
      keywords: /\b(website|web app|erp|payroll|inventory|software|automation|ai|chatbot|agency|redesign|audit|strategy|crm|refund|guarantee)\b/i,
      greeting: 'Hello! I can scope your web application, ERP/payroll automation, or AI integration—estimate your ROI, check real MySQL availability, and book your strategy call right here.',
      prompts: ['Custom ERP audit tomorrow 2pm', '50% satisfaction guarantee details', 'ROI if we miss 25 leads at ₹12000'],
      services: [
        { name: 'Automation Strategy Audit', meta: '30 mins · Free', price: 'Free', kw: /\b(audit|strategy|automation|workflow|whatsapp)\b/i },
        { name: 'Custom Web / ERP Scoping', meta: '45 mins · Roadmap', price: '₹25k–₹75k', kw: /\b(erp|payroll|inventory|custom|software|portal)\b/i },
        { name: 'AI Assistant Integration Call', meta: '30 mins · Live demo', price: '₹35k+', kw: /\b(ai|assistant|chatbot|agent|voice|nlu)\b/i },
        { name: 'Website Redesign Review', meta: '25 mins · Audit', price: '<₹25k', kw: /\b(redesign|website|ui|landing|speed|seo)\b/i }
      ],
      replies: {
        fee: 'Websites launch under ₹25,000 (1–3 weeks). Custom ERP & AI automation systems run ₹25,000–₹75,000, backed by our 50% satisfaction refund guarantee.'
      }
    }
  };

  const ALL_SLOTS = ['09:30 AM', '10:30 AM', '11:30 AM', '12:30 PM', '02:00 PM', '03:00 PM', '04:30 PM', '05:30 PM'];

  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  let state = {
    industry: 'clinic',
    service: INDUSTRIES.clinic.services[0].name,
    date: '',
    slot: '',
    score: 88,
    source: 'Scheduler',
    crmFilter: 'All',
    crmSearch: '',
    appointments: [],
    bookedByDate: {}
  };

  /* Persistent Multi-Turn AI Memory */
  let aiMemory = {
    name: '',
    phone: '',
    email: '',
    notes: '',
    pendingSlot: '',
    pendingDate: '',
    awaitingBookingDetails: false,
    lastIntent: 'GREETING',
    entities: {},
    scoreBreakdown: { base: 72, service: 8, schedule: 8, contact: 0, urgency: 0 }
  };

  /* Theme switcher */
  const themeBtn = $('#theme-switch');
  const setTheme = light => {
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
    themeBtn.setAttribute('aria-pressed', String(light));
    themeBtn.textContent = light ? 'Obsidian Dark' : 'Studio Light';
  };
  themeBtn.addEventListener('click', () => setTheme(document.documentElement.getAttribute('data-theme') !== 'light'));

  /* Preloader curtain & scroll progress */
  const preloader = $('#preloader');
  if (preloader) {
    setTimeout(() => preloader.classList.add('done'), 650);
  }
  const progressBar = $('#scroll-progress'), watermark = $('#hero-watermark');
  const updateScrollFX = () => {
    const y = window.scrollY, max = document.documentElement.scrollHeight - innerHeight;
    if (progressBar && max > 0) progressBar.style.transform = `scaleX(${Math.min(1, y / max)})`;
    if (watermark && y < innerHeight * 1.2) watermark.style.transform = `translate3d(-50%, ${(y * 0.18).toFixed(1)}px, 0) scale(${(1 + y * 0.00025).toFixed(3)})`;
  };
  window.addEventListener('scroll', updateScrollFX, { passive: true });
  updateScrollFX();

  /* @WebLoved 3D Rotating Fibonacci Neural Orb + Orbital Rings */
  let orbPulse = 0;
  function initParticles() {
    const canvas = $('#hero-particles'), hero = $('#top');
    if (!canvas || !hero) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let w = 0, h = 0, dpr = 1, raf = 0, visible = true;
    let mx = 0, my = 0, rotY = 0, rotX = 0.28;

    const N = 150;
    const golden = Math.PI * (3 - Math.sqrt(5));
    const sphere = Array.from({ length: N }, (_, i) => {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = golden * i;
      return { x: Math.cos(theta) * r, y, z: Math.sin(theta) * r, hot: i % 5 === 0 };
    });

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = hero.clientWidth; h = hero.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      raf = 0;
      if (!visible || document.hidden) return;
      ctx.clearRect(0, 0, w, h);

      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const cx = w > 900 ? w * 0.52 : w * 0.5;
      const cy = h * 0.48;
      const radius = Math.min(w, h) * (0.31 + orbPulse * 0.03);

      if (!reduced.matches) {
        rotY += 0.0045 + orbPulse * 0.02 + mx * 0.012;
        rotX += (0.28 + my * 0.35 - rotX) * 0.05;
        orbPulse *= 0.94;
      }

      const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX), sinX = Math.sin(rotX);

      // Ambient glow core
      const grad = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.45);
      grad.addColorStop(0, isLight ? 'rgba(236,72,153,0.16)' : 'rgba(236,72,153,0.22)');
      grad.addColorStop(0.45, isLight ? 'rgba(139,92,246,0.1)' : 'rgba(139,92,246,0.16)');
      grad.addColorStop(0.75, isLight ? 'rgba(34,211,238,0.08)' : 'rgba(34,211,238,0.12)');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(cx, cy, radius * 1.45, 0, Math.PI * 2); ctx.fill();

      // Project 3D points
      const projected = sphere.map((p, idx) => {
        const x1 = p.x * cosY - p.z * sinY;
        const z1 = p.x * sinY + p.z * cosY;
        const y2 = p.y * cosX - z1 * sinX;
        const z2 = p.y * sinX + z1 * cosX;
        const perspective = 2.6 / (2.6 - z2);
        return {
          sx: cx + x1 * radius * perspective,
          sy: cy + y2 * radius * perspective,
          z: z2,
          scale: perspective,
          band: idx % 4
        };
      });

      // Multi-color Orbital Ring Halos
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotY * 0.35);
      ctx.strokeStyle = isLight ? 'rgba(17,19,23,0.12)' : 'rgba(34,211,238,0.28)';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.ellipse(0, 0, radius * 1.24, radius * 0.36, 0.35, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = isLight ? 'rgba(236,72,153,0.22)' : 'rgba(236,72,153,0.32)';
      ctx.beginPath(); ctx.ellipse(0, 0, radius * 1.14, radius * 0.3, -0.5, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = isLight ? 'rgba(139,92,246,0.2)' : 'rgba(139,92,246,0.28)';
      ctx.beginPath(); ctx.ellipse(0, 0, radius * 1.05, radius * 0.24, 1.1, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      // Connect nearby front points & render colorful depth-sorted dots
      const PALETTE = isLight
        ? ['255,90,54', '139,92,246', '2,132,199', '16,185,129']
        : ['255,90,54', '236,72,153', '139,92,246', '34,211,238'];
      projected.sort((a, b) => a.z - b.z);
      for (let i = 0; i < projected.length; i++) {
        const a = projected[i];
        const rgb = PALETTE[a.band];
        if (a.z > -0.1) {
          for (let j = i + 1; j < projected.length; j++) {
            const b = projected[j];
            if (b.z > -0.1) {
              const d = Math.hypot(a.sx - b.sx, a.sy - b.sy);
              if (d < radius * 0.36) {
                ctx.strokeStyle = `rgba(${rgb},0.17)`;
                ctx.lineWidth = 0.85;
                ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
              }
            }
          }
        }
        const alpha = Math.max(0.18, Math.min(0.95, (a.z + 1.1) * 0.5));
        ctx.fillStyle = `rgba(${rgb},${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(a.sx, a.sy, (a.band === 0 ? 2.6 : 1.7) * a.scale, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduced.matches) raf = requestAnimationFrame(draw);
    };

    hero.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const box = hero.getBoundingClientRect();
      mx = (e.clientX - box.left) / box.width - 0.5;
      my = (e.clientY - box.top) / box.height - 0.5;
    });
    hero.addEventListener('pointerleave', () => { mx = 0; my = 0; });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        visible = entries[0].isIntersecting;
        if (visible && !raf) raf = requestAnimationFrame(draw);
      }).observe(hero);
    }
    window.addEventListener('resize', resize);
    resize();
    draw();
  }
  initParticles();

  /* Scroll reveals + spotlight hover glow */
  const revealTargets = $$('.ba-card, .roi-card, .cal-panel, .booking-form, .stat-tile, .bento');
  if ('IntersectionObserver' in window) {
    const revObs = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        revObs.unobserve(e.target);
      });
    }, { threshold: 0.08 });
    revealTargets.forEach((el, idx) => {
      el.classList.add('reveal-up');
      el.style.transitionDelay = `${(idx % 4) * 55}ms`;
      revObs.observe(el);
    });
  }
  $$('.bento, .roi-card, .ba-card').forEach(card => {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left).toFixed(1) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top).toFixed(1) + 'px');
    });
  });

  /* Magnetic CTA buttons */
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('.cta-btn').forEach(btn => {
      btn.addEventListener('pointermove', e => {
        const r = btn.getBoundingClientRect();
        const dx = ((e.clientX - r.left) / r.width - 0.5) * 8;
        const dy = ((e.clientY - r.top) / r.height - 0.5) * 6;
        btn.style.transform = `translate(${dx.toFixed(1)}px, ${(dy - 2).toFixed(1)}px)`;
      });
      btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
    });
  }

  function launchConfetti(anchorEl) {
    const r = anchorEl.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const colors = ['#FF5A36', '#EC4899', '#8B5CF6', '#22D3EE', '#10B981', '#F59E0B'];
    for (let i = 0; i < 24; i++) {
      const dot = document.createElement('span');
      dot.className = 'confetti-dot';
      const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.3;
      const dist = 55 + Math.random() * 90;
      dot.style.left = cx + 'px';
      dot.style.top = cy + 'px';
      dot.style.background = colors[i % colors.length];
      dot.style.setProperty('--tx', (Math.cos(angle) * dist).toFixed(1) + 'px');
      dot.style.setProperty('--ty', (Math.sin(angle) * dist - 20).toFixed(1) + 'px');
      dot.style.setProperty('--rot', Math.round((Math.random() - 0.5) * 360) + 'deg');
      document.body.append(dot);
      setTimeout(() => dot.remove(), 900);
    }
  }

  /* Right-edge chapter rail active indicator */
  const chapters = $$('.chapter-rail a');
  if (chapters.length && 'IntersectionObserver' in window) {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          chapters.forEach(a => a.classList.toggle('active', a.dataset.ch === e.target.id));
        }
      });
    }, { rootMargin: '-40% 0px -45% 0px' });
    ['top', 'roi', 'book', 'crm', 'architecture'].forEach(id => { const el = document.getElementById(id); if (el) obs.observe(el); });
  }

  /* Dates helper (next 7 days) */
  const getUpcomingDates = () => {
    const out = [];
    const now = new Date();
    for (let i = 1; i <= 7; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      out.push({
        iso: d.toISOString().slice(0, 10),
        day: d.toLocaleDateString('en-US', { weekday: 'short' }),
        num: d.getDate()
      });
    }
    return out;
  };
  const dates = getUpcomingDates();
  state.date = dates[0].iso;

  /* Render industry services & AI chat */
  function renderServiceOptions() {
    const cfg = INDUSTRIES[state.industry];
    const svcWrap = $('#service-options');
    svcWrap.innerHTML = cfg.services.map(s => `
      <button type="button" data-svc="${s.name}" aria-pressed="${s.name === state.service}">
        <strong>${s.name}</strong>
        <span>${s.meta}</span>
      </button>`).join('');
    $$('#service-options button').forEach(btn => btn.addEventListener('click', () => {
      state.service = btn.dataset.svc;
      $$('#service-options button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      updateSummary();
      updateSchemaPreview();
    }));
  }

  function applyIndustry(key) {
    state.industry = key;
    const cfg = INDUSTRIES[key];
    state.service = cfg.services[0].name;
    $$('#industry-pills button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ind === key)));
    $('#ai-title').textContent = `PulseBook Receptionist · ${cfg.label}`;
    $('#sum-industry').textContent = cfg.label;
    $('#sum-service').textContent = state.service;

    renderServiceOptions();

    const feed = $('#chat-feed');
    feed.innerHTML = '';
    appendMsg('ai', cfg.greeting);
    const qp = $('#quick-prompts');
    qp.innerHTML = cfg.prompts.map(p => `<button type="button">${p}</button>`).join('');
    $$('#quick-prompts button').forEach(b => b.addEventListener('click', () => handleUserMessage(b.textContent)));
    updateSummary();
    updateSchemaPreview();
  }

  function appendMsg(who, text, actions = {}) {
    const { quickSlots = [], icsAppt = null, bookBtnSlot = '' } = Array.isArray(actions) ? { quickSlots: actions } : actions;
    const feed = $('#chat-feed');
    const div = document.createElement('div');
    div.className = `msg ${who === 'ai' ? 'msg-ai' : 'msg-user'}`;
    const p = document.createElement('span');
    p.textContent = text;
    div.append(p);
    if (quickSlots.length || icsAppt || bookBtnSlot) {
      const row = document.createElement('div');
      row.className = 'msg-actions';
      quickSlots.forEach(sl => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'msg-slot-btn';
        b.textContent = `Hold ${sl}`;
        b.addEventListener('click', () => {
          state.source = 'AI Chat';
          selectSlot(sl);
          aiMemory.pendingSlot = sl;
          aiMemory.pendingDate = state.date;
          aiMemory.awaitingBookingDetails = true;
          updateSchemaPreview(`Selected ${sl}`, [sl]);
          const haveContact = aiMemory.name && aiMemory.phone && aiMemory.email;
          if (haveContact) {
            handleUserMessage(`confirm booking for ${sl}`);
          } else {
            appendMsg('ai', `Held ${sl} on ${state.date} for ${state.service}. Send your Name, Phone & Email here to confirm in MySQL—or jump to the Scheduler form below.`, {
              bookBtnSlot: sl
            });
          }
        });
        row.append(b);
      });
      if (bookBtnSlot) {
        const fb = document.createElement('button');
        fb.type = 'button';
        fb.className = 'msg-book-btn';
        fb.textContent = 'Open in Scheduler Form →';
        fb.addEventListener('click', () => {
          state.source = 'AI Chat';
          selectSlot(bookBtnSlot);
          $('#book').scrollIntoView({ behavior: 'smooth' });
          $('#bk-name').focus();
        });
        row.append(fb);
      }
      if (icsAppt) {
        const ib = document.createElement('button');
        ib.type = 'button';
        ib.className = 'msg-book-btn';
        ib.textContent = `Download ${icsAppt.ref}.ics`;
        ib.addEventListener('click', () => downloadICS(icsAppt));
        row.append(ib);
      }
      div.append(row);
    }
    feed.append(div);
    feed.scrollTop = feed.scrollHeight;
  }

  function setPipeline(stage) {
    const steps = $$('#ai-pipeline .step');
    const idx = { intent: 0, calendar: 1, crm: 2 }[stage] ?? 0;
    steps.forEach((s, i) => s.classList.toggle('on', i <= idx));
  }

  function updateSchemaPreview(lastMsg = 'Ready', slots = []) {
    const view = $('#schema-view');
    if (!view) return;
    const targetDt = aiMemory.pendingDate || state.date;
    const open = slots.length ? slots : getAvailableSlots(targetDt).slice(0, 4);
    const payload = {
      agent: 'PulseBook Agentic NLU v3.0',
      intent_detected: aiMemory.lastIntent,
      industry: state.industry,
      service_matched: state.service,
      user_query: lastMsg,
      entities: {
        date: targetDt,
        slot: aiMemory.pendingSlot || state.slot || null,
        name: aiMemory.name || null,
        phone: aiMemory.phone || null,
        email: aiMemory.email || null
      },
      intent_score: state.score,
      score_breakdown: aiMemory.scoreBreakdown,
      priority: state.score >= 90 ? 'HOT' : 'WARM',
      open_mysql_slots: open,
      mysql_conflict_lock: 'ACTIVE'
    };
    view.textContent = JSON.stringify(payload, null, 2);
  }

  const schemaBtn = $('#schema-toggle');
  if (schemaBtn) {
    schemaBtn.addEventListener('click', () => {
      const showSchema = schemaBtn.getAttribute('aria-pressed') !== 'true';
      schemaBtn.setAttribute('aria-pressed', String(showSchema));
      $('#chat-feed').hidden = showSchema;
      $('#schema-view').hidden = !showSchema;
      updateSchemaPreview();
    });
  }

  const resetBtn = $('#chat-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      aiMemory = { name: '', phone: '', email: '', notes: '', pendingSlot: '', pendingDate: state.date, awaitingBookingDetails: false, lastIntent: 'RESET', entities: {}, scoreBreakdown: { base: 72, service: 8, schedule: 8, contact: 0, urgency: 0 } };
      state.score = 88;
      $('#ai-intent').textContent = 'Score: 88 · Warm';
      setPipeline('intent');
      applyIndustry(state.industry);
      updateSchemaPreview('Conversation reset');
    });
  }

  /* Agentic NLU Helpers */
  const slotToMinutes = s => {
    const m = s.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!m) return 600;
    let h = Number(m[1]) % 12;
    if (m[3].toUpperCase() === 'PM') h += 12;
    return h * 60 + Number(m[2]);
  };

  function resolveDateFromText(lower) {
    if (/\btoday\b/.test(lower)) return dates[0].iso;
    if (/\btomorrow\b|\btmrw\b/.test(lower)) return dates[0].iso;
    if (/day after tomorrow/.test(lower)) return (dates[1] || dates[0]).iso;
    const isoM = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    if (isoM && dates.some(d => d.iso === isoM[1])) return isoM[1];
    for (const d of dates) {
      if (new RegExp(`\\b${d.day.toLowerCase()}(day)?\\b`).test(lower)) return d.iso;
      if (new RegExp(`\\b${d.num}(st|nd|rd|th)?\\b`).test(lower)) return d.iso;
    }
    return '';
  }

  function resolveSlotFromText(lower, avail) {
    for (const s of ALL_SLOTS) {
      const compact = s.toLowerCase().replace(/\s+/g, '');
      const shortH = s.replace(/:00\s*/, '').toLowerCase();
      const hourOnly = s.split(':')[0].replace(/^0/, '');
      const mer = s.slice(-2).toLowerCase();
      if (lower.replace(/\s+/g, '').includes(compact) || lower.includes(shortH) || new RegExp(`\\b0?${hourOnly}(?::${s.slice(3,5)})?\\s*${mer}\\b`).test(lower)) {
        return s;
      }
    }
    // Check bare 24h or ambiguous numbers like "at 2", "at 11:30"
    const tm = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
    if (tm && Number(tm[1]) >= 9 && Number(tm[1]) <= 17) {
      let h = Number(tm[1]);
      if (h >= 1 && h <= 5 && !tm[3]) h += 12;
      if (tm[3] === 'pm' && h < 12) h += 12;
      const mins = tm[2] || '30';
      const targetMin = h * 60 + Number(mins);
      let best = '';
      let bestDiff = 999;
      for (const s of ALL_SLOTS) {
        const diff = Math.abs(slotToMinutes(s) - targetMin);
        if (diff < bestDiff) { bestDiff = diff; best = s; }
      }
      if (best && bestDiff <= 35) return best;
    }
    if (/\bmorning\b/.test(lower)) return avail.find(s => slotToMinutes(s) < 720) || '';
    if (/\bafternoon\b|\blunch\b/.test(lower)) return avail.find(s => slotToMinutes(s) >= 720 && slotToMinutes(s) <= 930) || '';
    if (/\bevening\b|\blate\b/.test(lower)) return avail.find(s => slotToMinutes(s) >= 960) || '';
    return '';
  }

  function extractEntities(text) {
    const emailM = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    const phoneM = text.match(/(?:\+?\d[\d\s-]{7,15}\d)/);
    let email = emailM ? emailM[0] : '';
    let phone = phoneM ? phoneM[0].trim() : '';

    // Name heuristic: explicit "name is X" OR first alphabetic multi-letter phrase before comma/phone/email
    let name = '';
    const explicitName = text.match(/(?:my\s+name\s+is|i\s+am|name\s*[:=-]|for)\s+([A-Za-z][A-Za-z\s]{1,34}?)(?=\s*(?:,|\+|@|\d|tomorrow|today|at|on|$))/i);
    if (explicitName && !/morning|afternoon|evening|checkup|villa|audit|booking/i.test(explicitName[1])) {
      name = explicitName[1].trim();
    } else if (email || phone) {
      let clean = text;
      if (email) clean = clean.replace(email, '');
      if (phone) clean = clean.replace(phone, '');
      clean = clean.replace(/\b(book|confirm|lock|hold|my|slot|for|at|on|tomorrow|today|am|pm|name|is|call|please|hi|hello)\b/gi, ' ').replace(/[,;:|]+/g, ' ').replace(/\s+/g, ' ').trim();
      const cand = clean.match(/\b([A-Z]?[a-z]{2,}(?:\s+[A-Z]?[a-z]{2,}){0,2})\b/);
      if (cand) name = cand[1].trim();
    }
    return { name, phone, email };
  }

  function syncFormWithMemory() {
    if (aiMemory.name && !$('#bk-name').value) $('#bk-name').value = aiMemory.name;
    if (aiMemory.phone && !$('#bk-phone').value) $('#bk-phone').value = aiMemory.phone;
    if (aiMemory.email && !$('#bk-email').value) $('#bk-email').value = aiMemory.email;
  }

  async function executeChatBooking(date, slot, rawNotes) {
    const payload = {
      industry: state.industry,
      service: state.service,
      date,
      slot,
      score: Math.max(92, state.score),
      source: 'AI Chat',
      name: aiMemory.name,
      phone: aiMemory.phone,
      email: aiMemory.email,
      notes: rawNotes || `Qualified & booked directly via PulseBook AI Chat (${aiMemory.lastIntent}).`
    };
    const res = await fetch('api/bookings.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || 'Slot conflict during MySQL lock.');
    orbPulse = 1.5;
    setPipeline('crm');
    const chatBtn = $('#chat-form .send-btn');
    if (chatBtn) launchConfetti(chatBtn);
    await loadSchedule();
    return { ...payload, ref: data.ref_code };
  }

  async function handleUserMessage(raw) {
    const text = raw.trim();
    if (!text) return;
    orbPulse = 1;
    appendMsg('user', text);
    const lower = text.toLowerCase();
    setPipeline('intent');

    const feed = $('#chat-feed');
    const typing = document.createElement('div');
    typing.className = 'msg msg-ai';
    typing.innerHTML = '<span class="typing-dots" aria-label="AI thinking"><i></i><i></i><i></i></span>';
    feed.append(typing);
    feed.scrollTop = feed.scrollHeight;

    await new Promise(r => setTimeout(r, 340));
    typing.remove();

    try {
      // 1. Cross-industry auto-detection
      let detectedInd = '';
      let detectedSvc = '';
      for (const [key, icfg] of Object.entries(INDUSTRIES)) {
        for (const s of icfg.services) {
          if (s.kw && s.kw.test(lower)) { detectedInd = key; detectedSvc = s.name; break; }
        }
        if (detectedInd) break;
        if (icfg.keywords && icfg.keywords.test(lower)) detectedInd = key;
      }
      if (detectedInd && detectedInd !== state.industry) {
        state.industry = detectedInd;
        const icfg = INDUSTRIES[detectedInd];
        state.service = detectedSvc || icfg.services[0].name;
        $$('#industry-pills button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ind === detectedInd)));
        $('#ai-title').textContent = `PulseBook Receptionist · ${icfg.label}`;
        $('#sum-industry').textContent = icfg.label;
        renderServiceOptions();
        const qp = $('#quick-prompts');
        qp.innerHTML = icfg.prompts.map(p => `<button type="button">${p}</button>`).join('');
        $$('#quick-prompts button').forEach(b => b.addEventListener('click', () => handleUserMessage(b.textContent)));
      } else if (detectedSvc) {
        state.service = detectedSvc;
        $$('#service-options button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.svc === detectedSvc)));
      }

      // 2. Date & slot parsing + contact extraction
      const parsedDate = resolveDateFromText(lower) || aiMemory.pendingDate || state.date;
      if (parsedDate && parsedDate !== state.date) {
        state.date = parsedDate;
        $$('#date-strip button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.date === parsedDate)));
        await loadSchedule();
      }
      const openSlots = getAvailableSlots(state.date);
      const parsedSlot = resolveSlotFromText(lower, openSlots);
      const ent = extractEntities(text);
      if (ent.name) aiMemory.name = ent.name;
      if (ent.phone) aiMemory.phone = ent.phone;
      if (ent.email) aiMemory.email = ent.email;
      syncFormWithMemory();

      if (parsedSlot) { aiMemory.pendingSlot = parsedSlot; aiMemory.pendingDate = state.date; }

      // Compute weighted multi-factor intent score
      const bd = {
        base: 72,
        service: detectedSvc ? 10 : 6,
        schedule: (parsedDate || parsedSlot || /book|schedule|tomorrow|slot/i.test(lower)) ? 8 : 2,
        contact: (aiMemory.name ? 3 : 0) + (aiMemory.phone ? 3 : 0) + (aiMemory.email ? 3 : 0),
        urgency: /\b(urgent|pain|today|now|asap|confirm|lock|90l|crore|guarantee)\b/i.test(lower) ? 5 : 2
      };
      aiMemory.scoreBreakdown = bd;
      state.score = Math.min(99, bd.base + bd.service + bd.schedule + bd.contact + bd.urgency);
      $('#ai-intent').textContent = `Score: ${state.score} · ${state.score >= 90 ? 'Hot' : 'Warm'}`;

      const cfg = INDUSTRIES[state.industry];
      const refM = text.match(/\b(APT-\d{3,6})\b/i);

      // Intent Branch A: Lookup / Cancel / Reschedule existing MySQL appointment
      if (refM && /\bcancel|delete|remove|drop\b/i.test(lower)) {
        aiMemory.lastIntent = 'CANCEL_BOOKING';
        const ref = refM[1].toUpperCase();
        const delRes = await fetch(`api/bookings.php?ref=${encodeURIComponent(ref)}`, { method: 'DELETE' });
        const delData = await delRes.json();
        if (!delRes.ok || !delData.ok) throw new Error(delData.error);
        setPipeline('crm');
        await loadSchedule();
        appendMsg('ai', `Cancelled ${ref} in MySQL and released its time slot back to the live calendar.`, { quickSlots: getAvailableSlots().slice(0, 2) });
        updateSchemaPreview(text);
        return;
      }

      if (refM && /\breschedule|move|change|shift\b/i.test(lower)) {
        aiMemory.lastIntent = 'RESCHEDULE_BOOKING';
        const ref = refM[1].toUpperCase();
        const targetSlot = parsedSlot || openSlots[0];
        if (!targetSlot) {
          appendMsg('ai', `All slots on ${state.date} are booked. Pick another date first to move ${ref}.`);
        } else {
          const patRes = await fetch('api/bookings.php', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ ref_code: ref, date: state.date, slot: targetSlot })
          });
          const patData = await patRes.json();
          if (!patRes.ok || !patData.ok) throw new Error(patData.error);
          setPipeline('crm');
          await loadSchedule();
          appendMsg('ai', `Rescheduled ${ref} atomically in MySQL to ${state.date} at ${targetSlot}.`, {
            icsAppt: { ref, date: state.date, slot: targetSlot, service: state.service, name: aiMemory.name || 'Client' }
          });
        }
        updateSchemaPreview(text);
        return;
      }

      if (refM || /\b(check|status|lookup|find)\b.*\b(apt|booking)\b/i.test(lower)) {
        aiMemory.lastIntent = 'LOOKUP_BOOKING';
        const code = refM ? refM[1].toUpperCase() : '';
        const match = code ? state.appointments.find(a => a.ref_code.toUpperCase() === code) : state.appointments[0];
        if (match) {
          appendMsg('ai', `Found ${match.ref_code}: ${match.name} — ${match.service} on ${match.appt_date} at ${match.appt_slot} (Score ${match.score}, Channel: ${match.source}). Reply "cancel ${match.ref_code}" or "reschedule ${match.ref_code} to 04:30 PM".`);
        } else {
          appendMsg('ai', `No appointment matched ${code || 'that query'}. Currently ${state.appointments.length} bookings are live in MySQL.`);
        }
        updateSchemaPreview(text);
        return;
      }

      // Intent Branch B: Dynamic ROI Calculator sync
      const roiM = lower.match(/(\d+)\s*(?:missed\s*)?leads?.*?(\d{3,6})/i);
      if (/\broi\b|revenue|recover|costing/.test(lower) && roiM) {
        aiMemory.lastIntent = 'ROI_SIMULATION';
        const leads = Math.max(2, Math.min(60, Number(roiM[1])));
        const val = Math.max(1500, Math.min(50000, Number(roiM[2])));
        missedEl.value = String(leads);
        dealEl.value = String(val);
        updateROI();
        const bookings = Math.round(leads * 4 * 0.35);
        appendMsg('ai', `Updated your live ROI calculator: ${leads} missed leads/week at ₹${val.toLocaleString('en-IN')} recovers ₹${(bookings * val).toLocaleString('en-IN')}/month (+${bookings} bookings). Want to book an Automation Strategy Audit?`, { quickSlots: openSlots.slice(0, 2) });
        updateSchemaPreview(text);
        return;
      }

      // Intent Branch C: Ready to Book in MySQL if user provided contact + slot OR clicked Hold + sent contact
      const wantsToBook = /book|confirm|lock|hold|schedule|reserve|fix|visit|tour|audit|call/i.test(lower) || aiMemory.awaitingBookingDetails || Boolean(ent.email || ent.phone);
      const activeSlot = aiMemory.pendingSlot || parsedSlot;

      if (parsedSlot && !openSlots.includes(parsedSlot)) {
        aiMemory.lastIntent = 'SLOT_CONFLICT_DETECTED';
        setPipeline('calendar');
        appendMsg('ai', `${parsedSlot} on ${state.date} is already locked in MySQL. Closest open slots for ${state.service}:`, {
          quickSlots: openSlots.slice(0, 3)
        });
        updateSchemaPreview(text, openSlots.slice(0, 3));
        return;
      }

      if (wantsToBook && activeSlot && openSlots.includes(activeSlot)) {
        selectSlot(activeSlot);
        if (aiMemory.name && aiMemory.phone && aiMemory.email) {
          aiMemory.lastIntent = 'BOOKED_VIA_AI';
          const booked = await executeChatBooking(state.date, activeSlot, text);
          aiMemory.awaitingBookingDetails = false;
          aiMemory.pendingSlot = '';
          appendMsg('ai', `Confirmed ${booked.ref} in MySQL! ${booked.name}, your ${booked.service} is locked for ${booked.date} at ${booked.slot}. Live CRM updated.`, {
            icsAppt: booked
          });
          updateSchemaPreview(text, getAvailableSlots(state.date));
          return;
        }
        aiMemory.lastIntent = 'COLLECT_CONTACT';
        aiMemory.awaitingBookingDetails = true;
        setPipeline('calendar');
        const missing = [!aiMemory.name && 'Full Name', !aiMemory.phone && 'Phone', !aiMemory.email && 'Email'].filter(Boolean);
        appendMsg('ai', `Slot ${activeSlot} on ${state.date} (${state.service}) is open! Send your ${missing.join(', ')} right here to lock it in MySQL instantly—or click below to open the form.`, {
          bookBtnSlot: activeSlot
        });
        updateSchemaPreview(text, openSlots.slice(0, 3));
        return;
      }

      // Intent Branch D: Pricing / Guarantee / Timeline / Availability
      if (/fee|price|cost|budget|guarantee|refund|how long|timeline/.test(lower)) {
        aiMemory.lastIntent = 'PRICING_QUERY';
        setPipeline('calendar');
        appendMsg('ai', `${cfg.replies.fee} Open slots on ${state.date}:`, { quickSlots: openSlots.slice(0, 3) });
        updateSchemaPreview(text, openSlots.slice(0, 3));
        return;
      }

      // Intent Branch E: General smart qualification + live 7-day open slots
      aiMemory.lastIntent = 'QUALIFY_SLOT';
      setPipeline('calendar');
      if (openSlots.length) {
        appendMsg('ai', `Matched to ${state.service} (${cfg.label}, Intent ${state.score}/100). Open slots on ${state.date}:`, {
          quickSlots: openSlots.slice(0, 3)
        });
      } else {
        const altDate = dates.find(d => getAvailableSlots(d.iso).length > 0);
        appendMsg('ai', altDate
          ? `${state.date} is fully booked. Next open day is ${altDate.iso} (${getAvailableSlots(altDate.iso).slice(0, 2).join(', ')}). Tap a date in the Scheduler below.`
          : 'All slots across the next 7 days are currently booked.');
      }
      updateSchemaPreview(text, openSlots.slice(0, 3));
    } catch (err) {
      appendMsg('ai', `Notice: ${err.message}`);
      updateSchemaPreview(text);
    }
  }

  $('#chat-form').addEventListener('submit', e => {
    e.preventDefault();
    const inp = $('#chat-input');
    handleUserMessage(inp.value);
    inp.value = '';
  });

  /* ROI Calculator */
  const missedEl = $('#missed-leads'), dealEl = $('#deal-value');
  function updateROI() {
    const missed = Number(missedEl.value);
    const deal = Number(dealEl.value);
    const bookings = Math.round(missed * 4 * 0.35);
    const revenue = bookings * deal;
    const hours = Math.round(missed * 4 * 0.5);
    $('#missed-val').textContent = `${missed} leads`;
    $('#deal-val').textContent = `₹${deal.toLocaleString('en-IN')}`;
    $('#roi-monthly').textContent = `₹${revenue.toLocaleString('en-IN')}`;
    $('#roi-bookings').textContent = String(bookings);
    $('#roi-hours').textContent = `${hours} hrs`;
  }
  missedEl.addEventListener('input', updateROI);
  dealEl.addEventListener('input', updateROI);
  updateROI();

  /* Calendar & Slots */
  function renderDates() {
    const strip = $('#date-strip');
    strip.innerHTML = dates.map(d => `
      <button type="button" data-date="${d.iso}" aria-pressed="${d.iso === state.date}">
        <small>${d.day}</small>
        <strong>${d.num}</strong>
      </button>`).join('');
    $$('#date-strip button').forEach(btn => btn.addEventListener('click', () => {
      state.date = btn.dataset.date;
      state.slot = '';
      $$('#date-strip button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      loadSchedule();
    }));
  }

  let bookedForDate = [];
  function getAvailableSlots(targetDate = state.date) {
    const busy = (state.bookedByDate && state.bookedByDate[targetDate]) || (targetDate === state.date ? bookedForDate : []);
    return ALL_SLOTS.filter(s => !busy.includes(s));
  }

  function selectSlot(slot) {
    state.slot = slot;
    $$('#slot-grid button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.slot === slot)));
    updateSummary();
  }

  function renderSlots() {
    const grid = $('#slot-grid');
    if (!state.slot || bookedForDate.includes(state.slot)) {
      state.slot = getAvailableSlots()[0] || '';
    }
    grid.innerHTML = ALL_SLOTS.map(s => {
      const busy = bookedForDate.includes(s);
      return `<button type="button" data-slot="${s}" ${busy ? 'disabled' : ''} aria-pressed="${s === state.slot}">${s}</button>`;
    }).join('');
    $$('#slot-grid button:not(:disabled)').forEach(btn => btn.addEventListener('click', () => {
      state.source = 'Scheduler';
      selectSlot(btn.dataset.slot);
    }));
    updateSummary();
  }

  function updateSummary() {
    $('#sum-service').textContent = state.service;
    const dtText = state.slot ? `${state.date} · ${state.slot}` : `${state.date} · Fully booked`;
    $('#sum-datetime').textContent = dtText;
    const heroChip = $('#hero-live-slot');
    if (heroChip) heroChip.textContent = state.slot ? `${state.slot} · Open` : 'Next Slot';
  }

  /* Load appointments & booked slots from PHP/MySQL */
  async function loadSchedule() {
    try {
      const res = await fetch(`api/bookings.php?date=${encodeURIComponent(state.date)}`);
      const data = await res.json();
      if (!data.ok) return;
      bookedForDate = data.bookedSlots || [];
      state.bookedByDate = data.bookedByDate || {};
      state.appointments = data.appointments || [];
      renderSlots();
      renderCRM();
      updateSchemaPreview();
    } catch (err) {
      console.error(err);
    }
  }

  function renderCRM() {
    const rows = state.appointments;
    const total = rows.length;
    const booked = rows.filter(r => r.intent === 'Booked').length;
    const avgScore = total ? Math.round(rows.reduce((a, r) => a + Number(r.score), 0) / total) : 0;
    const aiShare = total ? Math.round((rows.filter(r => r.source === 'AI Chat').length / total) * 100) : 0;

    $('#stat-total').textContent = String(total);
    $('#stat-booked').textContent = String(booked);
    $('#stat-score').textContent = `${avgScore}/100`;
    $('#stat-ai').textContent = `${aiShare}%`;

    const q = (state.crmSearch || '').toLowerCase();
    const filtered = rows.filter(r => {
      const matchesTab = state.crmFilter === 'All' ? true : state.crmFilter === 'AI Chat' ? r.source === 'AI Chat' : r.intent === state.crmFilter;
      if (!matchesTab) return false;
      if (!q) return true;
      return `${r.ref_code} ${r.name} ${r.phone} ${r.service} ${r.appt_date} ${r.appt_slot}`.toLowerCase().includes(q);
    });

    const tbody = $('#crm-tbody');
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="crm-empty">No leads match this filter yet.</td></tr>';
      return;
    }
    tbody.innerHTML = '';
    filtered.forEach(r => {
      const tr = document.createElement('tr');
      const cells = [
        r.ref_code,
        `${r.name} (${r.phone})`,
        `${r.service}`,
        `${r.appt_date} · ${r.appt_slot}`,
      ];
      cells.forEach(txt => {
        const td = document.createElement('td');
        td.textContent = txt;
        tr.append(td);
      });
      const tdScore = document.createElement('td');
      const sp = document.createElement('span');
      sp.className = 'score-pill';
      sp.textContent = `${r.score} · ${r.intent}`;
      tdScore.append(sp);

      const tdChan = document.createElement('td');
      const ch = document.createElement('span');
      ch.className = 'chan-pill';
      ch.textContent = r.source;
      tdChan.append(ch);

      const tdAct = document.createElement('td');
      const actGroup = document.createElement('div');
      actGroup.className = 'crm-act-group';
      const icsBtn = document.createElement('button');
      icsBtn.type = 'button';
      icsBtn.className = 'crm-mini-btn';
      icsBtn.textContent = '.ICS';
      icsBtn.title = `Download ${r.ref_code}.ics`;
      icsBtn.addEventListener('click', () => downloadICS({ ref: r.ref_code, date: r.appt_date, slot: r.appt_slot, service: r.service, name: r.name }));

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'crm-mini-btn crm-mini-del';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.title = `Cancel ${r.ref_code}`;
      cancelBtn.addEventListener('click', async () => {
        cancelBtn.disabled = true;
        cancelBtn.textContent = '…';
        try {
          const res = await fetch(`api/bookings.php?ref=${encodeURIComponent(r.ref_code)}`, { method: 'DELETE' });
          const d = await res.json();
          if (d.ok) await loadSchedule();
        } catch (err) { console.error(err); }
      });
      actGroup.append(icsBtn, cancelBtn);
      tdAct.append(actGroup);

      tr.append(tdScore, tdChan, tdAct);
      tbody.append(tr);
    });
  }

  $$('#crm-filters button').forEach(btn => btn.addEventListener('click', () => {
    state.crmFilter = btn.dataset.filter;
    $$('#crm-filters button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    renderCRM();
  }));
  $('#crm-search')?.addEventListener('input', e => {
    state.crmSearch = e.target.value.trim();
    renderCRM();
  });

  /* Accurate-time Downloadable .ICS Calendar Invite */
  function downloadICS(appt) {
    const dt = (appt.date || state.date).replace(/-/g, '');
    const m = (appt.slot || '10:00 AM').match(/(\d+):(\d+)\s*(AM|PM)/i);
    let hh = m ? Number(m[1]) % 12 : 10;
    if (m && m[3].toUpperCase() === 'PM') hh += 12;
    const mm = m ? Number(m[2]) : 0;
    const startMin = hh * 60 + mm;
    const endMin = startMin + 45;
    const fmt = mins => String(Math.floor(mins / 60)).padStart(2, '0') + String(mins % 60).padStart(2, '0') + '00';
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//PulseBook AI//Autonomous Scheduler//EN',
      'BEGIN:VEVENT',
      `UID:${appt.ref}@pulsebook.ai`,
      `DTSTAMP:${dt}T090000Z`,
      `DTSTART:${dt}T${fmt(startMin)}`,
      `DTEND:${dt}T${fmt(endMin)}`,
      `SUMMARY:${appt.service} (${appt.ref})`,
      `DESCRIPTION:Booked via PulseBook AI Assistant for ${appt.name}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${appt.ref}.ics`;
    a.click();
  }

  /* Interactive System Bento cards */
  $$('.bento[data-bento]').forEach(card => {
    const act = () => {
      const mode = card.dataset.bento;
      if (mode === 'schema') {
        const sb = $('#schema-toggle');
        if (sb && sb.getAttribute('aria-pressed') !== 'true') sb.click();
        $('#assistant')?.scrollIntoView({ behavior: 'smooth' });
      } else if (mode === 'scheduler') {
        $('#book')?.scrollIntoView({ behavior: 'smooth' });
      } else if (mode === 'ics') {
        const first = state.appointments[0];
        if (first) downloadICS({ ref: first.ref_code, date: first.appt_date, slot: first.appt_slot, service: first.service, name: first.name });
        else $('#book')?.scrollIntoView({ behavior: 'smooth' });
      } else if (mode === 'industry') {
        const order = ['clinic', 'realestate', 'consulting'];
        const next = order[(order.indexOf(state.industry) + 1) % order.length];
        applyIndustry(next);
        $('#assistant')?.scrollIntoView({ behavior: 'smooth' });
      }
    };
    card.addEventListener('click', e => { if (!e.target.closest('a')) act(); });
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
  });

  /* Booking form submit */
  $('#booking-form').addEventListener('submit', async e => {
    e.preventDefault();
    const status = $('#bk-status'), btn = $('#bk-submit');
    status.hidden = true;
    if (!state.slot) {
      status.className = 'bk-status err';
      status.textContent = 'No open slot selected. Pick another date.';
      status.hidden = false;
      return;
    }

    const payload = {
      industry: state.industry,
      service: state.service,
      date: state.date,
      slot: state.slot,
      score: state.score,
      source: state.source,
      name: $('#bk-name').value.trim(),
      phone: $('#bk-phone').value.trim(),
      email: $('#bk-email').value.trim(),
      notes: $('#bk-notes').value.trim()
    };

    btn.disabled = true;
    btn.textContent = 'Locking slot in MySQL…';
    try {
      const res = await fetch('api/bookings.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Could not confirm booking.');

      status.className = 'bk-status ok';
      status.innerHTML = '';
      const msg = document.createElement('div');
      msg.textContent = `Confirmed ${data.ref_code} for ${payload.date} at ${payload.slot}. Added to Live CRM below.`;
      const icsBtn = document.createElement('button');
      icsBtn.type = 'button';
      icsBtn.className = 'ics-btn';
      icsBtn.textContent = 'Download Calendar Invite (.ics)';
      icsBtn.addEventListener('click', () => downloadICS({ ...payload, ref: data.ref_code }));
      status.append(msg, icsBtn);
      status.hidden = false;
      orbPulse = 1.4;
      launchConfetti(btn);

      e.target.reset();
      await loadSchedule();
    } catch (err) {
      status.className = 'bk-status err';
      status.textContent = err.message;
      status.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Confirm Appointment →';
    }
  });

  $$('#industry-pills button').forEach(btn => btn.addEventListener('click', () => applyIndustry(btn.dataset.ind)));

  renderDates();
  applyIndustry('clinic');
  loadSchedule();
})();
