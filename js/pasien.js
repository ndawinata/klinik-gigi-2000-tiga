/* Aplikasi pasien — port layar Flutter ke HTML/CSS/JS. */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, D, IdDate, Config, C, icon, esc, ui } = KG;
  const S = KG.session;
  const $ = (s, r = document) => r.querySelector(s);

  // ------------------------------------------------------------ status aplikasi
  const P = (KG.P = {
    path: "/splash", tab: 0, entry: 0, anim: "", animKey: "",
    tabPaths: ["/beranda", "/cabang", "/reservasi", "/aktivitas", "/profil"],
    loads: {}, scroll: {}, st: {}, form: {},
  });
  const draft = (P.draft = {
    branch: null, service: null, doctorChosen: false, doctorId: null, date: null, slot: null,
    patientName: null, patientPhone: null, step: "branch", canChooseDoctor: false, lastIndex: 0, dir: "fwd",
  });
  const STEPS = { branch: ["Cabang", "Pilih cabang"], service: ["Layanan", "Pilih layanan"], doctor: ["Dokter", "Pilih dokter"], schedule: ["Jadwal", "Pilih tanggal & jam"], patient: ["Data diri", "Isi data diri"], review: ["Tinjau", "Tinjau & kirim"] };
  const Draft = (KG.Draft = {
    steps: () => Object.keys(STEPS).filter((s) => s !== "doctor" || draft.canChooseDoctor),
    index: () => Draft.steps().indexOf(draft.step),
    setCanChoose(v) {
      if (v === draft.canChooseDoctor) return;
      draft.canChooseDoctor = v;
      if (!v) { draft.doctorChosen = false; draft.doctorId = null; if (draft.step === "doctor") draft.step = "schedule"; }
    },
    canContinue() {
      return { branch: !!draft.branch, service: !!draft.service, doctor: draft.doctorChosen, schedule: !!draft.slot, patient: true, review: false }[draft.step];
    },
    isComplete: () => !!(draft.branch && draft.service && (draft.doctorChosen || !draft.canChooseDoctor) && draft.slot && draft.patientName && draft.patientPhone),
    selectBranch(b) { if (draft.branch !== b) { draft.date = null; draft.slot = null; } draft.branch = b; },
    next() { if (!Draft.canContinue()) return; const s = Draft.steps(), i = s.indexOf(draft.step); if (i < s.length - 1) draft.step = s[i + 1]; },
    goTo(step) { const s = Draft.steps(); if (!s.includes(step) || s.indexOf(step) >= Draft.index()) return; draft.step = step; },
    back() { const i = Draft.index(); if (i <= 0) return false; draft.step = Draft.steps()[i - 1]; return true; },
    reset() { Object.assign(draft, { branch: null, service: null, doctorChosen: false, doctorId: null, date: null, slot: null, patientName: null, patientPhone: null, step: "branch" }); P.form.rName = undefined; },
  });

  // ------------------------------------------------------------ helper markup
  const rs = () => S.reservations;
  const branchName = (id) => KG.branchById(id)?.name || "-";
  const serviceName = (id) => db.serviceById(id)?.name || "-";
  const visitLabel = (r, short) => Config.visitLabel(r.requestedDateTime, { short, hours: db.practiceHours(r.doctorId, r.branchId, r.requestedDateTime) });
  const initials = (name) => name.replace(/^drg\.\s*/, "").split(" ").filter((p) => p && p[0].toUpperCase() === p[0]).slice(0, 2).map((p) => p[0]).join("");
  const practiceDays = (d) => [...d.weekdays].sort((a, b) => a - b).map((w) => KG.weekdayNames[w - 1].slice(0, 3)).join(", ");
  const H = (KG.PH = {
    avatar(d, size) {
      const src = db.doctorPhoto(d);
      return `<div class="davatar" style="width:${size}px;height:${size}px;border-radius:${size * 0.32}px;font-size:${size * 0.34}px">${src ? `<img class="fadeimg" src="${esc(src)}" alt="Foto ${esc(d.name)}" onerror="this.remove()">` : ""}${src ? "" : esc(initials(d.name))}</div>`;
    },
    svcIll(s, size) {
      const ic = { general: "medical_services_rounded", orthodontics: "mood_rounded", implant: "health_and_safety_rounded" }[s.type];
      return `<div class="svc-ill" style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;color:var(--c-action)">${s.art ? `<img class="fadeimg" src="${esc(s.art)}" alt="" onerror="this.remove()">` : icon(ic, size * 0.48)}</div>`;
    },
    detailRow(ic, label, value, trailing = "") {
      return `<div class="row gap12" style="padding:8px 0">${icon(ic, 20, "cA")}<div class="grow"><div class="ls">${esc(label)}</div><div class="ts mt2">${esc(value)}</div></div>${trailing}</div>`;
    },
    sectionHeader(title, sub, action) {
      return `<div class="row" style="align-items:flex-end"><div class="grow"><h2 class="tl" style="margin:0">${esc(title)}</h2>${sub ? `<div class="bs mt4">${esc(sub)}</div>` : ""}</div>${action || ""}</div>`;
    },
    stepIntro(title, sub) { return `<h2 class="hs" style="margin:0">${esc(title)}</h2><div class="bm c2 mt4">${esc(sub)}</div>`; },
    reservationCard(r, action, footer = "") {
      return `<div class="card pressable tap" data-a="${action}" data-arg="${esc(r.id)}" role="button" style="padding:16px"><div class="wrap sb ac gap8"><span class="code" data-hero="rsv-${esc(r.id)}">${esc(r.reservationCode)}</span>${C.resBadge(r.status)}</div><div class="tm mt12">Cabang ${esc(branchName(r.branchId))}</div><div class="bs">Layanan: ${esc(serviceName(r.serviceId))}</div><div class="subtlebox row gap8 mt12">${icon("calendar_month_rounded", 18, "cA")}<div class="grow bm">${esc(visitLabel(r, true))}</div></div>${footer}</div>`;
    },
    queueMini(t, action) {
      return `<div class="card queue-mini pressable tap" data-a="${action}" data-arg="${esc(t.id)}" role="button" style="padding:16px"><div class="row"><div class="col"><div class="ls">NO. ANTREAN</div><div class="hl cA" data-hero="queue-${esc(t.id)}">${esc(t.queueCode)}</div></div><div class="hs16"></div><div class="grow"><div class="ts">Cabang ${esc(branchName(t.branchId))}</div><div class="wrap gap4 mt4">${C.queueBadge(t.status)}${t.priority ? C.badge("Prioritas", "workspace_premium_rounded", "info") : ""}</div></div>${icon("chevron_right_rounded", 24, "c2")}</div></div>`;
    },
    branchCard(b, o = {}) {
      const sel = !!o.selected;
      return `<div class="card pressable tap${sel ? " sel" : ""}" data-a="${o.action}" data-arg="${esc(b.id)}" role="button"${o.selectable ? ` aria-pressed="${sel}"` : ""} style="padding:16px;min-height:76px"><div class="row"><div class="iconbox">${icon("location_on_rounded", 24)}</div><div class="hs12" style="width:14px"></div><div class="grow"><div class="tm" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(b.name)}</div><div class="bs ell mt2">${esc(Config.clinicName)}</div><div style="height:6px"></div>${b.address ? `<div class="bs">${esc(b.address)}</div>` : C.placeholder("Alamat belum diisi", true)}</div><div class="hs8"></div>${o.selectable ? `<div class="selind${sel ? " on" : ""}">${sel ? icon("check_rounded", 16) : ""}</div>` : icon("chevron_right_rounded", 24, "c2")}</div></div>`;
    },
    doctorTile(d, o = {}) {
      const sel = !!o.selected;
      return `<div class="card${o.action ? " pressable tap" : ""}${sel ? " sel" : ""}"${o.action ? ` data-a="${o.action}" data-arg="${esc(d.id)}" role="button"` : ""} style="padding:12px"><div class="row gap12">${H.avatar(d, 60)}<div class="grow"><div class="ts">${esc(d.name)}</div><div class="bs">${esc(d.specialty)}</div><div class="row gap4 mt2">${icon("event_available_rounded", 14, "cA")}<span class="ls cA">${esc(practiceDays(d))}</span></div></div>${o.selected !== undefined ? icon(sel ? "radio_button_checked_rounded" : "radio_button_unchecked_rounded", 24, "", `color:${sel ? "var(--c-action)" : "var(--c-disabled)"}`) : ""}</div></div>`;
    },
    memberCard(p, compact) {
      return `<div class="member-card${compact ? " compact" : ""}" role="img" aria-label="Kartu member ${esc(p.fullName)}, nomor ${esc(p.memberNumber)}. Jalur antrean prioritas."><div class="row gap8">${icon("workspace_premium_rounded", 20)}<div class="grow ll">Member ${esc(Config.clinicName)}</div>${compact ? "" : C.headerMark()}</div><div style="height:${compact ? 12 : 20}px"></div><div class="tl">${esc(p.fullName)}</div><div class="bm mno">${esc(p.memberNumber || "-")}</div><div class="bs cW mt12">Antrean prioritas setelah check-in</div></div>`;
    },
  });

  // ------------------------------------------------------------ async (AsyncView)
  function ready(key, ms = 450) {
    const k = P.path + "|" + key;
    if (P.loads[k] === "done") return true;
    if (!P.loads[k]) { P.loads[k] = "wait"; setTimeout(() => { P.loads[k] = "done"; render(); }, ms); }
    return false;
  }

  // ------------------------------------------------------------ router
  const PUBLIC = ["/splash", "/onboarding", "/masuk", "/daftar"];
  const ROUTES = [];
  KG.onEnter = {};
  const route = (pattern, fn, tab = -1, parent = null) => ROUTES.push({ re: new RegExp("^" + pattern.replace(/:\w+/g, "([^/]+)") + "$"), fn, tab, parent, pattern });
  function match(path) {
    for (const r of ROUTES) { const m = path.match(r.re); if (m) return { r, args: m.slice(1).map(decodeURIComponent) }; }
    return null;
  }
  const depth = (p) => p.split("/").filter(Boolean).length;
  function go(path, opts = {}) {
    if (location.hash.slice(1) === path && !opts.force) return;
    P.navOpts = opts;
    location.hash = path;
  }
  KG.go = go;
  function onHash() {
    let path = location.hash.slice(1) || "/";
    if (path === "/") path = "/splash";
    const pub = PUBLIC.includes(path);
    if (!S.isSignedIn && !pub) path = "/masuk";
    else if (S.isSignedIn && (path === "/masuk" || path === "/daftar")) path = "/beranda";
    if (location.hash.slice(1) !== path) { history.replaceState(null, "", "#" + path); }
    const m = match(path) || match("/beranda");
    const prev = P.path, prevTab = P.tab;
    const prevM = match(prev);
    const tab = m.r.tab;
    let anim = "";
    const opts = P.navOpts || {};
    P.navOpts = null;
    if (opts.anim !== undefined) anim = opts.anim;
    else if (tab >= 0 && prevM && prevM.r.tab === tab) anim = depth(path) > depth(prev) ? "fwd" : depth(path) < depth(prev) ? "back" : "fade";
    else if (tab < 0 || !prevM || prevM.r.tab < 0) anim = "fade";
    const preserved = tab >= 0 && prevTab !== tab && P.tabPaths[tab] === path && !opts.reset;
    if (!preserved) for (const k of Object.keys(P.loads)) if (k.startsWith(path + "|")) delete P.loads[k];
    if (tab >= 0) P.tabPaths[tab] = path;
    P.path = path; P.tab = tab >= 0 ? tab : P.tab; P.entry++;
    P.anim = anim; P.animKey = path;
    P.args = m.args;
    P.route = m.r;
    if (m.r.enter) m.r.enter(...m.args);
    if (prev !== path && KG.onEnter[m.r.pattern]) KG.onEnter[m.r.pattern](...m.args);
    ui.hideSnack();
    render();
  }
  window.addEventListener("hashchange", onHash);

  // ------------------------------------------------------------ render
  let rendering = false, queued = false;
  function render() {
    if (rendering) { queued = true; return; }
    rendering = true;
    try {
      const m = P.route;
      if (!m) return;
      const s = m.fn(...(P.args || []));
      const key = s.key || P.path;
      const anim = P.animKey === P.path && P.anim ? ` anim-${P.anim}` : "";
      const nav = m.tab >= 0 && s.nav !== false ? navBar() : "";
      const html = `<div class="page${anim}" data-k="${esc(key)}"><div class="scaffold${s.surface ? " surface" : ""}">${s.appBar !== undefined ? s.appBar : ""}${s.raw ? s.raw : `<div class="page-body" data-scroll="${esc(key)}">${s.body}</div>`}${s.bottom || ""}${nav}</div></div>`;
      KG.morph($("#app"), html);
      const body = $("#app .page-body");
      if (body && !body._init) {
        body._init = true;
        const y = P.scroll[body.dataset.scroll];
        if (y && !P.anim) body.scrollTop = y; else if (P.anim) P.scroll[body.dataset.scroll] = 0;
      }
      if (s.after) s.after();
    } finally {
      rendering = false;
      if (queued) { queued = false; render(); }
    }
  }
  KG.render = render;
  document.addEventListener("scroll", (e) => {
    const b = e.target;
    if (!b.classList || !b.classList.contains("page-body")) return;
    P.scroll[b.dataset.scroll] = b.scrollTop;
    const ab = b.parentNode.querySelector(".appbar");
    if (ab) ab.classList.toggle("scrolled", b.scrollTop > 0);
  }, true);

  function appBar(title, o = {}) {
    const lead = o.back ? `<button class="ibtn ab-lead" data-a="nav.back" data-arg="${esc(o.back)}" data-tip="${esc(o.backTip || "Kembali")}" aria-label="${esc(o.backTip || "Kembali")}">${icon(o.backIcon || "arrow_back")}</button>` : o.lead || "";
    return `<header class="appbar">${lead}<div class="ab-title">${esc(title || "")}</div>${o.actions ? `<div class="ab-actions">${o.actions}</div>` : ""}</header>`;
  }
  KG.appBar = appBar;
  const NAV = [["home_outlined", "home_rounded", "Beranda", "Beranda"], ["location_on_outlined", "location_on_rounded", "Cabang", "Daftar cabang"], ["event_available_outlined", "event_available_rounded", "Reservasi", "Buat reservasi"], ["receipt_long_outlined", "receipt_long_rounded", "Aktivitas", "Aktivitas reservasi"], ["person_outline_rounded", "person_rounded", "Profil", "Profil dan bantuan"]];
  function navBar() {
    return `<nav class="navbar" aria-label="Navigasi utama">${NAV.map((n, i) => `<button class="${i === P.tab ? "on" : ""}" data-a="nav.tab" data-arg="${i}" data-tip="${n[3]}" aria-current="${i === P.tab ? "page" : "false"}"><span class="ind">${icon(i === P.tab ? n[1] : n[0])}</span><span class="lbl">${n[2]}</span></button>`).join("")}</nav>`;
  }
  KG.on({
    a: {
      "nav.tab"(i) {
        i = +i;
        if (i === P.tab) { const root = ["/beranda", "/cabang", "/reservasi", "/aktivitas", "/profil"][i]; if (P.path !== root) go(root, { anim: "" }); return; }
        go(P.tabPaths[i], { anim: "" });
      },
      "nav.back"(p) { go(p); },
      "nav.go"(p) { go(p); },
    },
  });

  const snack = (m, o) => ui.snack(m, o);
  KG.snack = snack;

  // ================================================================ SPLASH
  route("/splash", () => ({ raw: `<div class="splash">${C.logo(180)}</div>`, appBar: "" }));
  ROUTES[ROUTES.length - 1].enter = () => {
    setTimeout(() => { if (P.path === "/splash") go(S.isSignedIn ? "/beranda" : S.onboardingDone ? "/masuk" : "/onboarding", { anim: "fade" }); }, 1400);
  };

  // ================================================================ ONBOARDING
  const SLIDES = [
    ["location_on_rounded", "Temukan cabang", "Enam cabang Klinik Gigi 2000 Tiga dalam satu aplikasi.", "logo"],
    ["event_available_rounded", "Reservasi lebih mudah", "Ajukan reservasi tanpa biaya, tanpa perlu chat WhatsApp.", "assets/hero_clinic.jpg"],
    ["confirmation_number_rounded", "Pantau antrean", "Setelah check-in di klinik, nomor antrean tampil di ponsel Anda."],
  ];
  route("/onboarding", () => {
    const i = P.st.ob || 0;
    const last = i === SLIDES.length - 1;
    const slides = SLIDES.map((s) => `<div class="slide"><div style="margin:auto 0;display:flex;flex-direction:column;align-items:center;width:100%">${s[3] === "logo" ? C.logo(220) : s[3] ? `<img class="fadeimg" src="${s[3]}" alt="" style="height:240px;width:100%;object-fit:cover;border-radius:28px">` : `<div class="slide-art"><div class="o"></div><div class="i">${icon(s[0], 60)}</div><div class="r"></div></div>`}<div class="sp32"></div><h1 class="hm" style="margin:0">${esc(s[1])}</h1><div class="sp12"></div><p class="bl c2" style="margin:0">${esc(s[2])}</p></div></div>`).join("");
    return {
      surface: true, appBar: "",
      raw: `<div class="row je" style="padding:8px"><button class="btn txt" data-a="ob.finish">Lewati</button></div><div class="slides" id="slides"><div class="slides-track" style="transform:translateX(${-i * 100}%)">${slides}</div></div><div class="dots" role="img" aria-label="Halaman ${i + 1} dari ${SLIDES.length}">${SLIDES.map((_, k) => `<span class="${k === i ? "on" : ""}"></span>`).join("")}</div><div style="padding:20px"><button class="btn fill block" data-a="ob.next">${last ? "Mulai" : "Lanjut"}</button></div>`,
      after() {
        const el = $("#slides");
        if (!el || el._sw) return;
        el._sw = true;
        let x0 = null;
        el.addEventListener("pointerdown", (e) => { x0 = e.clientX; });
        el.addEventListener("pointerup", (e) => {
          if (x0 === null) return;
          const dx = e.clientX - x0; x0 = null;
          if (Math.abs(dx) < 50) return;
          const n = Math.max(0, Math.min(SLIDES.length - 1, (P.st.ob || 0) + (dx < 0 ? 1 : -1)));
          if (n !== P.st.ob) { P.st.ob = n; render(); }
        });
      },
    };
  });
  KG.on({
    a: {
      "ob.finish"() { S.completeOnboarding(); go("/masuk", { anim: "fade" }); },
      "ob.next"() { const i = P.st.ob || 0; if (i === SLIDES.length - 1) { S.completeOnboarding(); go("/masuk", { anim: "fade" }); } else { P.st.ob = i + 1; render(); } },
    },
  });

  // ================================================================ MASUK
  function loginForm() {
    const f = (P.form.login = P.form.login || { user: "", pass: "", obscure: true, errors: {} });
    return `<form class="col st gap12" autocomplete="on" onsubmit="return false">
      ${C.field({ id: "lg-user", label: "Username", preIcon: "person_outline_rounded", value: f.user, onInput: "lg.user", onEnter: "lg.toPass", error: f.errors.user, autocomplete: "username", spellcheck: false, autocapitalize: "none" })}
      ${C.field({ id: "lg-pass", label: "Kata sandi", type: f.obscure ? "password" : "text", preIcon: "lock_outline_rounded", value: f.pass, onInput: "lg.pass", onEnter: "lg.submit", error: f.errors.pass, autocomplete: "current-password", force: f.clear, suffix: `<button type="button" class="ibtn" data-a="lg.eye" data-tip="${f.obscure ? "Tampilkan kata sandi" : "Sembunyikan kata sandi"}">${icon(f.obscure ? "visibility_outlined" : "visibility_off_outlined")}</button>` })}
      ${f.error ? `<div class="row gap8" role="alert">${icon("error_outline_rounded", 18, "cD")}<div class="grow bs cD">${esc(f.error)}</div></div>` : ""}
      <div class="sp4"></div><button class="btn fill" data-a="lg.submit">Masuk</button></form>`;
  }
  KG.on({
    i: { "lg.user"(v) { P.form.login.user = v; }, "lg.pass"(v) { P.form.login.pass = v; P.form.login.clear = false; } },
    enter: { "lg.toPass"() { $("#lg-pass")?.focus(); }, "lg.submit"() { loginSubmit(); } },
    a: { "lg.eye"() { P.form.login.obscure = !P.form.login.obscure; render(); }, "lg.submit"() { loginSubmit(); } },
  });
  function loginSubmit() {
    const f = P.form.login;
    f.error = null;
    f.errors = { user: f.user.trim() ? null : "Masukkan username.", pass: f.pass ? null : "Masukkan kata sandi." };
    if (f.errors.user || f.errors.pass) { render(); return; }
    const err = S.signInWithPassword(f.user, f.pass);
    if (err) { f.error = err; f.pass = ""; f.clear = true; render(); $("#lg-pass")?.focus(); return; }
    P.form.login = null;
    Draft.reset();
    go("/beranda", { anim: "fade" });
  }
  route("/masuk", () => ({
    surface: true, appBar: "",
    body: `<div style="padding:24px" class="col st">
      <div class="row jc">${C.logo(140)}</div><div class="sp20"></div>
      <h1 class="hm center" style="margin:0">Selamat datang</h1><div class="sp8"></div>
      <p class="bl c2 center" style="margin:0">Cari cabang, ajukan reservasi, dan pantau antrean Klinik Gigi 2000 Tiga.</p><div class="sp24"></div>
      ${loginForm()}<div class="sp8"></div>
      <div class="wrap jc ac"><span class="bm">Belum punya akun?</span><button class="btn txt" data-a="nav.go" data-arg="/daftar">Daftar</button></div><div class="sp12"></div>
      <button class="btn txt" data-a="lg.guest">Lanjut tanpa akun</button></div>`,
  }));
  KG.on({ a: { "lg.guest"() { Draft.reset(); S.signIn("guest"); go("/beranda", { anim: "fade" }); } } });

  // ================================================================ DAFTAR
  route("/daftar", () => {
    const f = (P.form.reg = P.form.reg || { name: "", phone: "", email: "", user: "", pass: "", confirm: "", agree: false, obscure: true, e: {} });
    const e = f.e;
    const eye = `<button type="button" class="ibtn" data-a="rg.eye" data-tip="${f.obscure ? "Tampilkan kata sandi" : "Sembunyikan kata sandi"}">${icon(f.obscure ? "visibility_outlined" : "visibility_off_outlined")}</button>`;
    return {
      surface: true, appBar: appBar("Daftar akun", { back: "/masuk" }),
      body: `<form class="col st" style="padding:24px" onsubmit="return false">
        <p class="bl c2" style="margin:0">Buat akun untuk reservasi, check-in, dan melihat rekam medis Anda.</p><div class="sp20"></div>
        ${C.field({ label: "Nama lengkap", preIcon: "badge_outlined", value: f.name, onInput: "rg.name", error: e.name, autocomplete: "name", autocapitalize: "words" })}<div class="sp12"></div>
        ${C.field({ label: "Nomor ponsel", hint: "0812xxxxxxxx", preIcon: "phone_outlined", type: "tel", value: f.phone, onInput: "rg.phone", error: e.phone, autocomplete: "tel" })}<div class="sp12"></div>
        ${C.field({ label: "Email", hint: "nama@email.com", preIcon: "mail_outline_rounded", type: "email", value: f.email, onInput: "rg.email", error: e.email, autocomplete: "email", spellcheck: false })}<div class="sp12"></div>
        ${C.field({ label: "Username", helper: "4–20 karakter: huruf kecil, angka, . atau _", preIcon: "person_outline_rounded", value: f.user, onInput: "rg.user", error: e.user, autocomplete: "username", spellcheck: false, autocapitalize: "none" })}<div class="sp12"></div>
        ${C.field({ label: "Kata sandi", helper: "Minimal 6 karakter, gabungan huruf dan angka", preIcon: "lock_outline_rounded", type: f.obscure ? "password" : "text", value: f.pass, onInput: "rg.pass", error: e.pass, autocomplete: "new-password", suffix: eye })}<div class="sp12"></div>
        ${C.field({ label: "Ulangi kata sandi", preIcon: "lock_outline_rounded", type: f.obscure ? "password" : "text", value: f.confirm, onInput: "rg.confirm", onEnter: "rg.submit", error: e.confirm, autocomplete: "new-password" })}<div class="sp12"></div>
        <label class="cbx-tile">${C.cbx({ on: f.agree, onChange: "rg.agree", label: "Persetujuan data" })}<div class="grow"><div class="bm">Saya setuju data saya dipakai untuk reservasi di Klinik Gigi 2000 Tiga.</div>${f.agreeError ? `<div class="bs cD">Centang persetujuan untuk melanjutkan.</div>` : ""}</div></label><div class="sp16"></div>
        <button class="btn fill" data-a="rg.submit">Daftar</button><div class="sp8"></div>
        <div class="wrap jc ac"><span class="bm">Sudah punya akun?</span><button class="btn txt" data-a="nav.go" data-arg="/masuk">Masuk</button></div></form>`,
    };
  });
  KG.on({
    i: { "rg.name"(v) { P.form.reg.name = v; }, "rg.phone"(v) { P.form.reg.phone = v; }, "rg.email"(v) { P.form.reg.email = v; }, "rg.user"(v) { P.form.reg.user = v; P.form.reg.taken = null; }, "rg.pass"(v) { P.form.reg.pass = v; }, "rg.confirm"(v) { P.form.reg.confirm = v; } },
    c: { "rg.agree"(v) { P.form.reg.agree = v; if (v) P.form.reg.agreeError = false; render(); } },
    enter: { "rg.submit"() { regSubmit(); } },
    a: { "rg.eye"() { P.form.reg.obscure = !P.form.reg.obscure; render(); }, "rg.submit"() { regSubmit(); } },
  });
  function regSubmit() {
    const f = P.form.reg, V = KG.Validators;
    f.taken = null;
    f.agreeError = !f.agree;
    const val = () => ({ name: V.fullName(f.name), phone: V.phone(f.phone), email: V.email(f.email), user: S.usernameError(f.user) || f.taken, pass: S.passwordError(f.pass), confirm: f.confirm !== f.pass ? "Kata sandi tidak sama." : null });
    f.e = val();
    const ok = !Object.values(f.e).some(Boolean);
    if (!ok || !f.agree) { render(); return; }
    const err = S.register({ username: f.user, password: f.pass, fullName: f.name, phone: V.normalizePhone(f.phone), email: f.email });
    if (err) { f.taken = err; f.e = val(); render(); return; }
    const u = f.user.trim();
    P.form.reg = null;
    Draft.reset();
    go("/beranda", { anim: "fade" });
    setTimeout(() => snack(`Akun ${u} berhasil dibuat.`), 50);
  }

  // ================================================================ BERANDA
  route("/beranda", () => {
    const p = S.profile;
    const pid = p?.id || "";
    const chatUnread = db.unreadIn(pid, false);
    const pushUnread = db.pushesFor(pid).filter((x) => !x.readBy.includes(pid)).length;
    const services = db.services();
    const names = KG.BRANCHES.map((b) => b.name);
    const doctors = db.doctors();
    // aktif
    const repo = rs();
    const activeT = repo.tickets.find((t) => db.isActiveTicket(t));
    let active;
    if (activeT) active = H.queueMini(activeT, "home.ticket");
    else {
      const today = D.dateOnly(D.now());
      const up = repo.reservations.filter((r) => (r.status === "pending" || r.status === "confirmed") && !D.before(D.dateOnly(r.requestedDateTime), today)).sort((a, b) => D.cmp(a.requestedDateTime, b.requestedDateTime));
      active = up.length ? H.reservationCard(up[0], "home.rsv") : `<div class="card flat row gap12" style="padding:16px;background:var(--c-subtle)"><div class="iconbox s44">${icon("event_note_rounded")}</div><div class="grow"><div class="ts">Belum ada reservasi aktif</div><div class="bs mt2">Reservasi yang Anda ajukan akan tampil di sini beserta statusnya.</div></div></div>`;
    }
    const svc = ready("svc")
      ? `<div class="hscroll">${services.map((s) => `<div class="card svc-card pressable"><div>${H.svcIll(s, 88)}</div><div class="sp12"></div><h3 class="tm" style="margin:0">Layanan ${esc(s.name)}</h3><div class="sp4"></div><div class="bs desc">${esc(s.desc)}</div><div class="sp8"></div><button class="svc-link ink" data-a="home.svc" data-arg="${esc(s.id)}"><span class="ell">Buat reservasi</span></button></div>`).join("")}</div>`
      : `<div class="row gap12" style="height:288px"><div class="skel grow" style="height:288px;border-radius:20px"></div><div class="skel grow" style="height:288px;border-radius:20px"></div></div>`;
    return {
      body: `<div style="padding:16px 20px 32px">
        <div class="row">${C.headerMark()}<div class="hs12"></div><div class="grow"><div class="bs row" style="gap:4px">${esc(KG.greeting())}${S.isMember ? `<span role="img" aria-label="Member, jalur antrean prioritas" data-tip="Member, jalur antrean prioritas" style="display:inline-flex;color:var(--c-brand-red)">${icon("workspace_premium_rounded", 18)}</span>` : ""}</div><div class="w8 ell" style="font-size:18px;line-height:1.35;letter-spacing:-0.3px">Halo, ${esc(p?.fullName || "Tamu")}</div></div>
          <div class="row gap8"><button class="hbtn" data-a="nav.go" data-arg="/profil/chat" data-tip="Chat admin klinik" aria-label="Chat admin klinik">${icon("chat_bubble_outline_rounded")}${chatUnread ? `<span class="mbadge">${chatUnread}</span>` : ""}</button><button class="hbtn" data-a="home.notif" data-tip="Notifikasi" aria-label="Notifikasi">${icon("notifications_none_rounded")}${pushUnread ? `<span class="mbadge">${pushUnread}</span>` : ""}</button></div></div>
        <div class="sp20"></div>
        <div class="hero"><div class="hero-photo"><img class="fadeimg" src="assets/hero_clinic.jpg" alt=""></div><div class="hero-body"><span class="hero-pill">${KG.BRANCHES.length} cabang klinik</span><h1 class="hl">Senyum sehat<br>dimulai dari sini</h1><p class="bm">Ajukan reservasi di cabang pilihan Anda, lalu check-in saat tiba di klinik.</p><div class="sp20"></div><button class="btn white" data-a="home.reserve">${icon("event_available_rounded", 20)}Buat Reservasi</button></div></div>
        <div class="sp16"></div>${C.banner({ tone: "success", icon: "volunteer_activism_rounded", title: "Reservasi tanpa biaya", message: Config.freeReservationNote })}
        <div class="sp32"></div>${H.sectionHeader("Reservasi aktif")}<div class="sp12"></div>${active}
        <div class="sp16"></div><div class="card pressable tap" data-a="nav.go" data-arg="/cabang" role="button" aria-label="Pilih cabang. ${names.length} cabang tersedia." style="padding:16px"><div class="row gap12"><div class="iconbox">${icon("storefront_rounded")}</div><div class="grow"><div class="tm">Pilih Cabang</div><div class="bs mt2">${esc(names.slice(0, 3).join(", "))}, dan ${names.length - 3} lainnya</div></div>${icon("chevron_right_rounded", 24, "c2")}</div></div>
        <div class="sp32"></div>${H.sectionHeader("Layanan", "Kategori layanan Klinik Gigi 2000 Tiga")}<div class="sp12"></div>${svc}
        <div class="sp32"></div>${H.sectionHeader("Dokter kami", "Dokter yang praktik di cabang kami")}<div class="sp12"></div>
        <div class="hscroll">${doctors.map((d) => `<div class="portrait">${H.avatar(d, 150)}<div class="sp8"></div><div class="ts" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(d.name)}</div><div class="bs ell">${esc(d.specialty)}</div></div>`).join("")}</div>
        <div class="sp32"></div>${H.sectionHeader("Cara kerja antrean", "Seperti boarding pass: tiket keluar saat check-in")}<div class="sp12"></div>${journeyTicket()}
      </div>`,
    };
  }, 0);
  function journeyTicket() {
    const stop = (i, ic, label, cap, hi) => `<div class="grow col ac"><div class="row" style="width:100%"><div class="grow">${i === 0 ? "" : `<div class="dash s4" style="--dc:var(--c-focus)"></div>`}</div><div class="stop-ico${hi ? " hi" : ""}">${icon(ic, 20)}</div><div class="grow">${i === 2 ? "" : `<div class="dash s4" style="--dc:var(--c-focus)"></div>`}</div></div><div class="sp8"></div><div class="lm w7 center ell" style="max-width:100%">${label}</div><div class="bs center mt2" style="font-size:11.5px;line-height:1.3">${cap}</div></div>`;
    return `<div class="ticket-wrap" role="group" aria-label="Alur kunjungan: 1 reservasi di aplikasi, 2 check-in di klinik, 3 nomor antrean diberikan setelah check-in."><div class="ticket" style="--ny:150px"><div class="col" style="height:150px;padding:16px 16px 12px"><div class="row"><div class="grow ls ell" style="letter-spacing:1.4px">ALUR KUNJUNGAN</div>${icon("airplane_ticket_outlined", 20, "", "color:var(--c-brand-blue)")}</div><div class="grow"></div><div class="row top">${stop(0, "event_available_rounded", "Reservasi", "Di aplikasi")}${stop(1, "how_to_reg_rounded", "Check-in", "Saat tiba di klinik")}${stop(2, "confirmation_number_rounded", "No. antrean", "Dibuat setelah check-in", true)}</div><div class="grow"></div></div><div style="padding:0 20px"><div class="dash"></div></div><div class="row top gap8" style="padding:12px 16px 16px"><div class="reddot" style="margin-top:6px"></div><div class="grow bm c2">Reservasi belum berarti nomor antrean. Nomor antrean diberikan setelah Anda tiba dan melakukan check-in di klinik.</div></div></div></div>`;
  }
  KG.on({
    a: {
      "home.reserve"() { Draft.reset(); go("/reservasi", { reset: true }); },
      "home.svc"(id) { Draft.reset(); draft.service = db.serviceById(id); draft.step = "branch"; go("/reservasi", { reset: true }); },
      "home.ticket"(id) { go(`/aktivitas/tiket/${id}`, { anim: "fwd" }); },
      "home.rsv"(id) { go(`/aktivitas/reservasi/${id}`, { anim: "fwd" }); },
      "home.notif"() { showNotifications(); },
    },
  });

  function showNotifications() {
    const p = S.profile, pid = p?.id || "", repo = rs();
    const pushes = db.pushesFor(pid);
    for (const x of pushes) db.markPushRead(x.id, pid);
    db.commit();
    const items = [];
    for (const x of pushes) items.push([{ promo: "local_offer_rounded", holiday: "event_busy_rounded", reminder: "alarm_rounded", info: "campaign_rounded" }[x.kind], `${KG.PUSH_KIND[x.kind]} · ${x.title}`, `${x.body}\n${IdDate.dateTime(x.sendAt)}`]);
    if (S.notifyQueue) for (const t of repo.tickets.filter((t) => db.isActiveTicket(t))) items.push(["confirmation_number_rounded", `Antrean ${t.queueCode}`, `Status: ${{ waiting: "menunggu dipanggil", called: "Anda dipanggil", inTreatment: "sedang dilayani" }[t.status] || "-"} · Cabang ${branchName(t.branchId)}`]);
    if (S.notifyReminder) for (const r of repo.reservations.filter((r) => r.status === "confirmed")) items.push(["alarm_rounded", "Pengingat kunjungan", `${r.reservationCode} · ${visitLabel(r)}. Jangan lupa check-in saat tiba.`]);
    ui.modal(() => items.length
      ? `<div style="padding:0 20px 20px;max-height:70vh"><div class="tl">Notifikasi</div><div class="bs">Dari klinik &amp; reservasi Anda</div><div class="sp12"></div>${items.map(([ic, t, b]) => `<div class="row top gap16" style="padding:8px 0"><div class="cav" style="width:40px;height:40px">${icon(ic, 20)}</div><div class="grow"><div class="ts">${esc(t)}</div><div class="bm c2 pre">${esc(b)}</div></div></div>`).join("")}</div>`
      : C.empty({ compact: true, icon: "notifications_none_rounded", title: "Belum ada notifikasi", message: "Pengingat reservasi dan status antrean akan muncul di sini." }), { sheet: true });
  }

  // ================================================================ CABANG
  route("/cabang", () => {
    const q = (P.st.bq || "").trim().toLowerCase();
    const items = KG.BRANCHES.filter((b) => !q || b.name.toLowerCase().includes(q));
    const raw = P.st.bq || "";
    const body = !ready("br")
      ? `<div style="padding:20px">${C.skelList(6, 84)}</div>`
      : `<div style="padding:8px 20px 0"><p class="bm c2" style="margin:0">Pilih cabang Klinik Gigi 2000 Tiga yang ingin Anda kunjungi.</p><div class="sp16"></div>
        ${C.field({ id: "br-q", hint: "Cari cabang, mis. Serpong", preIcon: "search_rounded", value: raw, onInput: "br.q", force: P.st.bqClear, suffix: raw ? `<button type="button" class="ibtn" data-a="br.clear" data-tip="Hapus pencarian">${icon("close_rounded")}</button>` : "", autocomplete: "off" })}
        <div class="sp20"></div><div class="lm c2" aria-live="polite">${raw.trim() ? `${items.length} hasil untuk “${esc(raw.trim())}”` : `${items.length} cabang`}</div><div class="sp12"></div></div>
        ${items.length ? `<div class="col gap12" style="padding:0 20px 32px">${items.map((b) => H.branchCard(b, { action: "br.open" })).join("")}</div>` : C.empty({ icon: "search_off_rounded", title: "Cabang tidak ditemukan", message: "Coba kata kunci lain atau lihat semua cabang.", action: "br.clear", actionLabel: "Lihat semua cabang" })}`;
    return { appBar: appBar("Cabang"), body };
  }, 1);
  KG.on({
    i: { "br.q"(v) { P.st.bq = v; P.st.bqClear = false; render(); } },
    a: { "br.clear"() { P.st.bq = ""; P.st.bqClear = true; render(); }, "br.open"(id) { go(`/cabang/${id}`); } },
  });

  route("/cabang/:id", (id) => {
    const b = KG.branchById(id);
    if (!ready("bd")) return { appBar: appBar("", { back: "/cabang" }), body: `<div style="padding:20px">${C.skelList(3, 140)}</div>` };
    if (!b) return { appBar: appBar("", { back: "/cabang" }), body: C.empty({ icon: "location_off_rounded", title: "Cabang tidak ditemukan", message: "Cabang ini tidak tersedia atau sudah tidak aktif.", action: "nav.go", arg: "/cabang", actionLabel: "Kembali ke daftar cabang" }) };
    const info = (ic, label, child, trailing = "") => `<div class="row gap12" style="padding:14px 16px">${icon(ic, 22, "cA")}<div class="grow"><div class="ls">${label}</div><div class="mt2">${child}</div></div>${trailing}</div>`;
    return {
      appBar: appBar(`Cabang ${b.name}`, { back: "/cabang" }),
      body: `<div style="padding:8px 20px 32px">
        <div class="mapph" role="img" aria-label="Peta dan denah cabang belum tersedia">${icon("map_outlined", 30)}<div class="sp8"></div><div class="ts" style="color:var(--c-text)">Peta &amp; denah klinik</div><div class="sp4"></div></div>
        <div class="sp20"></div><h1 class="hm" style="margin:0">${esc(b.name)}</h1><div class="bm c2">${esc(Config.clinicName)}</div><div class="sp20"></div>
        <div class="card">${info("place_outlined", "Alamat", b.address ? `<div class="bm">${esc(b.address)}</div>` : C.placeholder("Belum diisi"))}<hr class="divider" style="margin:0 16px">${info("support_agent_rounded", "Admin cabang", b.whatsappNumber ? `<div class="bm">${esc(b.whatsappNumber)}</div>` : C.placeholder("Nomor belum tersedia"), `<button class="btn txt" data-a="bd.contact" data-arg="${esc(b.id)}">Hubungi</button>`)}</div>
        <div class="sp20"></div><div class="tm">Dokter di cabang ini</div><div class="sp12"></div>
        ${db.doctorsFor(b.id).map((d) => H.doctorTile(d) + '<div class="sp12"></div>').join("")}
        <div class="sp16"></div>
        <div class="card" style="padding:16px"><div class="row gap12">${icon("schedule_rounded", 24, "cA")}<div class="grow tm">Jadwal umum</div></div><div class="sp12"></div>
          ${Config.generalSchedule.map((r) => `<div class="row top" style="padding-top:12px"><div class="ts none" style="width:96px">${r.days}</div><div class="grow"><div class="bm">Dokter ${r.doctorHours}</div><div class="bs">${r.clinicInfo}</div></div></div>`).join("")}
          <div class="sp16"></div><div class="bs">Jadwal dapat berbeda per cabang dan masih menunggu konfirmasi resmi klinik.</div></div>
      </div>`,
      bottom: `<div class="bottombar"><button class="btn fill" data-a="bd.reserve" data-arg="${esc(b.id)}">${icon("event_available_rounded", 20)}Reservasi di cabang ini</button><button class="btn txt" data-a="bd.walkin" data-arg="${esc(b.id)}">Sudah di klinik tanpa reservasi? Check-in</button></div>`,
    };
  }, 1);
  KG.contactAdmin = (b) => ui.alert({ icon: "support_agent_rounded", iconColor: "var(--c-action)", title: "Hubungi admin cabang", body: b?.whatsappNumber ? `Kontak admin: ${b.whatsappNumber}` : `Nomor admin cabang ${b?.name || ""} sedang diperbarui. Silakan gunakan chat admin di aplikasi.`, actions: [{ label: "Mengerti", kind: "fill", value: "ok" }] });
  KG.on({
    a: {
      "bd.contact"(id) { KG.contactAdmin(KG.branchById(id)); },
      "bd.reserve"(id) { Draft.reset(); draft.branch = KG.branchById(id); draft.step = "service"; go("/reservasi", { reset: true }); },
      async "bd.walkin"(id) {
        const b = KG.branchById(id), repo = rs();
        const block = repo.walkInBlock(id);
        if (block) { snack(KG.BLOCK_MSG[block]); return; }
        const ok = await ui.confirm({ icon: "how_to_reg_rounded", title: "Check-in tanpa reservasi", message: `Lokasi Anda terdeteksi di cabang ${b.name}. Nomor antrean dibuat setelah konfirmasi.`, confirmLabel: "Check-in" });
        if (!ok) return;
        try { const t = await repo.walkIn(id); go(`/aktivitas/tiket/${t.id}`, { anim: "" }); } catch (e) { snack(e.message); }
      },
    },
  });

  // ================================================================ RESERVASI
  route("/reservasi", () => {
    const repo = rs();
    const active = repo.activeReservation;
    if (active && !P.st.submitting) return KG.reservationDetail(active.id, true);
    return wizard();
  }, 2);
  function wizard() {
    Draft.setCanChoose(S.isMember);
    const steps = Draft.steps(), idx = Draft.index();
    if (idx !== draft.lastIndex) { draft.dir = idx > draft.lastIndex ? "fwd" : "back"; draft.lastIndex = idx; draft.animStep = draft.step; }
    const hasSel = draft.branch || draft.service;
    if (!P.form.rName && P.form.rName !== "") {
      const p = S.profile;
      P.form.rName = draft.patientName ?? (!p || p.fullName === "Tamu" ? "" : p.fullName);
      P.form.rPhone = draft.patientPhone ?? (p?.phoneNumber || "");
    }
    const labels = steps.map((s) => STEPS[s][0]);
    const parts = [draft.branch?.name, draft.service?.name, draft.date ? IdDate.short(draft.date) : null].filter(Boolean);
    const isReview = draft.step === "review";
    const enabled = isReview ? Draft.isComplete() && !P.st.submitting : Draft.canContinue();
    const stepBody = { branch: branchStep, service: serviceStep, doctor: doctorStep, schedule: scheduleStep, patient: patientStep, review: reviewStep }[draft.step]();
    const anim = draft.animStep === draft.step ? ` in-${draft.dir}` : "";
    return {
      key: "/reservasi#wizard",
      appBar: appBar("Buat Reservasi", { lead: idx === 0 ? "" : `<button class="ibtn ab-lead" data-a="rz.back" data-tip="Langkah sebelumnya" aria-label="Langkah sebelumnya">${icon("arrow_back_rounded")}</button>`, actions: hasSel ? `<button class="btn txt" data-a="rz.reset">Mulai ulang</button>` : "" }),
      raw: `<div style="padding:4px 20px 12px" role="img" aria-label="Langkah ${idx + 1} dari ${steps.length}: ${labels[idx]}"><div class="steps-bar">${labels.map((_, i) => `<span class="${i <= idx ? "on" : ""}"></span>`).join("")}</div><div class="row mt8"><span class="lm cA">Langkah ${idx + 1} dari ${steps.length}</span><span class="grow"></span>${idx + 1 < steps.length ? `<span class="bs ell">Berikutnya: ${labels[idx + 1]}</span>` : ""}</div></div>
        <div class="step-host"><div class="step page-body${anim}" data-k="step-${draft.step}" data-scroll="step-${draft.step}">${stepBody}</div></div>`,
      bottom: `<div class="bottombar"><div class="bs center ell summary-line" aria-live="polite" data-k="sum-${esc(parts.join())}" style="animation:fadeIn 150ms">${esc(parts.length ? parts.join(" · ") : "Belum ada pilihan")}</div><div class="sp8"></div><button class="btn fill" data-a="rz.primary"${enabled ? "" : " disabled"}>${P.st.submitting ? `<span class="spinner" role="status" aria-label="Mengirim"></span>` : isReview ? "Konfirmasi Reservasi" : "Lanjut"}</button></div>`,
    };
  }
  const pick = (fn) => (arg, el) => { if (navigator.vibrate) try { navigator.vibrate(5); } catch (e) { /* */ } fn(arg, el); render(); };
  function branchStep() {
    const list = ready("rz-br") ? KG.BRANCHES.map((b) => H.branchCard(b, { action: "rz.branch", selectable: true, selected: draft.branch?.id === b.id }) + '<div class="sp12"></div>').join("") : C.skelList(6, 76);
    return `${H.stepIntro("Pilih cabang", "Cabang wajib dipilih sebelum memilih jadwal.")}
      ${draft.service ? `<div class="sp12"></div><span class="chip" style="pointer-events:none;padding-left:8px">${icon({ general: "medical_services_rounded", orthodontics: "mood_rounded", implant: "health_and_safety_rounded" }[draft.service.type], 18, "cA")}<span>Layanan dipilih: ${esc(draft.service.name)}</span></span>` : ""}
      <div class="sp16"></div>${C.banner({ tone: "brand", icon: "confirmation_number_outlined", title: "Reservasi bukan nomor antrean", message: "Nomor antrean diberikan setelah Anda tiba dan melakukan check-in di klinik." })}<div class="sp20"></div>${list}`;
  }
  function serviceStep() {
    const list = ready("rz-svc") ? db.services().map((s) => {
      const sel = draft.service?.id === s.id;
      return `<div class="card pressable tap${sel ? " sel" : ""}" data-a="rz.service" data-arg="${esc(s.id)}" role="button" aria-pressed="${sel}" style="padding:16px"><div class="row">${H.svcIll(s, 52)}<div style="width:14px"></div><div class="grow"><div class="tm">${esc(s.name)}</div><div class="bs mt2">${esc(s.desc)}</div></div><div class="hs8"></div>${icon(sel ? "radio_button_checked_rounded" : "radio_button_unchecked_rounded", 24, "", `color:${sel ? "var(--c-action)" : "var(--c-disabled)"}`)}</div></div><div class="sp12"></div>`;
    }).join("") : C.skelList(3, 88);
    return `${H.stepIntro("Pilih layanan", `Di cabang ${draft.branch?.name || "-"}`)}<div class="sp16"></div>${C.banner({ title: "Layanan per cabang", message: draft.canChooseDoctor ? "Dokter di langkah berikutnya menyesuaikan cabang dan layanan yang Anda pilih." : "Dokter ditentukan acak oleh sistem dari dokter yang praktik di cabang ini. Member bisa memilih dokter." })}<div class="sp20"></div>${list}`;
  }
  function doctorStep() {
    const docs = draft.branch ? db.doctorsFor(draft.branch.id, draft.service?.type) : [];
    const none = draft.doctorChosen && !draft.doctorId;
    return `${H.stepIntro("Pilih dokter", `${draft.service?.name || "Layanan"} di cabang ${draft.branch?.name || "-"}`)}<div class="sp16"></div>
      ${docs.map((d) => H.doctorTile(d, { action: "rz.doctor", selected: draft.doctorId === d.id }) + '<div class="sp12"></div>').join("")}
      ${docs.length ? "" : `<div class="bs" style="padding-bottom:12px">Belum ada dokter untuk layanan ini di cabang tersebut.</div>`}
      <button class="btn out block ob-btn-out${none ? " on" : ""}" data-a="rz.doctor" data-arg="" aria-pressed="${none}">${icon(none ? "radio_button_checked_rounded" : "person_search_rounded", 18)}Belum menentukan dokter</button><div class="sp8"></div><div class="bs center">Klinik menyesuaikan dengan dokter yang bertugas.</div>`;
  }
  function shiftsOn(date) {
    const b = draft.branch;
    if (!b) return [];
    const now = D.now();
    return db.practiceOn(b.id, date, { type: draft.service?.type, doctorId: draft.doctorId }).filter((x) => !D.sameDay(date, now) || D.before(now, D.utc(D.p(date).getUTCFullYear(), D.p(date).getUTCMonth() + 1, D.p(date).getUTCDate(), Math.floor(x.end / 60), x.end % 60)));
  }
  function chooseDate(date) {
    const first = shiftsOn(date)[0];
    const d = D.p(date);
    draft.date = D.iso(date);
    draft.slot = first ? D.iso(D.utc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), Math.floor(first.start / 60), first.start % 60)) : null;
  }
  function scheduleStep() {
    const now = D.now(), today = D.dateOnly(now);
    const dates = Array.from({ length: Config.bookingWindowDays }, (_, i) => D.add(today, i * D.DAY));
    const date = draft.date ? D.p(draft.date) : null;
    const shifts = date ? shiftsOn(date) : [];
    const chosen = draft.doctorId ? db.doctorById(draft.doctorId) : null;
    let lower;
    if (!date) lower = `<div class="bm c2">Pilih tanggal kunjungan di atas.</div>`;
    else if (!shifts.length) lower = C.empty({ compact: true, icon: "event_busy_rounded", title: chosen ? `${chosen.name} tidak praktik` : "Tidak ada dokter praktik", message: `Tidak ada jadwal praktik di ${draft.branch?.name || "cabang ini"} pada tanggal ini, atau jam praktiknya sudah selesai. Pilih tanggal yang tidak diredupkan.` });
    else lower = `<div class="card" style="padding:16px"><div class="tm">${esc(IdDate.long(date))}</div><div class="bs mt4">${chosen ? "Jam praktik dokter pilihan Anda." : "Dokter yang praktik hari itu. Sistem memilih salah satu saat reservasi dikirim."}</div><div class="sp12"></div>
      ${shifts.map((x) => { const d = db.doctorById(x.doctorId); return d ? `<div class="row gap12" style="padding:4px 0">${H.avatar(d, 36)}<div class="grow bm ell">${esc(d.name)}</div><div class="ts cA tab">${KG.hhmm(x.start)}–${KG.hhmm(x.end)}</div></div>` : ""; }).join("")}
      <hr class="divider" style="margin:10px 0"><div class="bs">Datang di jam praktik dokter, lalu check-in di aplikasi. Nomor antrean dibuat saat check-in dan menentukan urutan dilayani.</div></div>`;
    return `${H.stepIntro("Pilih tanggal", "Tanggal kunjungan dalam 14 hari ke depan.")}<div class="sp20"></div>
      <div class="row"><div class="grow ts">Tanggal</div><button class="btn txt" data-a="rz.cal">${icon("calendar_month_rounded", 18)}Kalender</button></div>
      <div class="hscroll" style="gap:8px;padding-bottom:4px">${dates.map((d) => { const sel = date && D.sameDay(d, date); const isT = D.sameDay(d, now); const muted = !shiftsOn(d).length; return `<button class="datechip ink${sel ? " on" : ""}${muted ? " muted" : ""}" data-a="rz.date" data-arg="${D.iso(d)}" aria-pressed="${!!sel}" aria-label="${isT ? "Hari ini, " : ""}${esc(IdDate.long(d))}"><span class="ls">${isT ? "Hari ini" : IdDate.dayShort(d)}</span><span class="tl">${D.p(d).getUTCDate()}</span><span class="ls">${IdDate.monthShort(d)}</span></button>`; }).join("")}</div>
      <div class="sp20"></div>${lower}`;
  }
  function patientStep() {
    const e = P.form.rErr || {};
    return `${H.stepIntro("Isi data diri", "Dipakai untuk data reservasi dan check-in.")}<div class="sp20"></div>
      ${C.field({ label: "Nama lengkap", hint: "Sesuai identitas", preIcon: "person_outline_rounded", value: P.form.rName, onInput: "rz.name", error: e.name, autocomplete: "name", autocapitalize: "words" })}<div class="sp16"></div>
      ${C.field({ label: "Nomor telepon", hint: "0812xxxxxxxx", helper: "Nomor ponsel aktif untuk konfirmasi.", type: "tel", preIcon: "phone_outlined", value: P.form.rPhone, onInput: "rz.phone", onEnter: "rz.primary", error: e.phone, autocomplete: "tel" })}`;
  }
  function reviewStep() {
    const ed = (s) => `<button class="btn txt" data-a="rz.goto" data-arg="${s}">Ubah</button>`;
    const slot = draft.slot;
    const sched = slot ? Config.visitLabel(slot, { hours: db.practiceHours(draft.doctorId, draft.branch.id, slot) || "" }) : "-";
    return `${H.stepIntro("Tinjau permintaan", "Pastikan data sudah benar sebelum dikirim.")}<div class="sp20"></div>
      <div class="card" style="padding:8px 8px 8px 16px">
        ${H.detailRow("location_on_rounded", "Cabang", draft.branch?.name || "-", ed("branch"))}
        ${H.detailRow("medical_services_rounded", "Layanan", draft.service?.name || "-", ed("service"))}
        ${H.detailRow("badge_outlined", "Dokter", draft.canChooseDoctor ? db.doctorById(draft.doctorId)?.name || "Belum menentukan dokter" : "Dipilih acak oleh sistem", draft.canChooseDoctor ? ed("doctor") : "")}
        ${H.detailRow("calendar_month_rounded", "Jadwal", sched, ed("schedule"))}
        ${H.detailRow("person_outline_rounded", "Nama", draft.patientName || "-", ed("patient"))}
        ${H.detailRow("phone_outlined", "Telepon", draft.patientPhone || "-", ed("patient"))}
      </div><div class="sp16"></div>
      ${C.banner({ tone: "success", icon: "volunteer_activism_rounded", title: "Tanpa biaya reservasi", message: Config.freeReservationNote })}
      ${S.isMember ? `<div class="sp12"></div>${C.banner({ tone: "brand", icon: "workspace_premium_rounded", title: "Jalur prioritas member", message: Config.memberPriorityNote })}` : ""}
      <div class="sp12"></div>${C.banner({ tone: "brand", icon: "confirmation_number_outlined", title: "Setelah dikirim", message: "Reservasi langsung terkonfirmasi. Reservasi belum merupakan nomor antrean; nomor diberikan saat check-in." })}
      <div class="sp8"></div><div class="bs">Dengan mengirim, jadwal ini langsung tercatat di cabang.</div>`;
  }
  KG.on({
    i: { "rz.name"(v) { P.form.rName = v; }, "rz.phone"(v) { P.form.rPhone = v; } },
    enter: { "rz.primary"() { rzPrimary(); } },
    a: {
      "rz.branch": pick((id) => Draft.selectBranch(KG.branchById(id))),
      "rz.service": pick((id) => { draft.service = db.serviceById(id); }),
      "rz.doctor": pick((id) => { draft.doctorChosen = true; draft.doctorId = id || null; }),
      "rz.date": pick((iso) => chooseDate(iso)),
      async "rz.cal"() {
        const today = D.dateOnly(D.now());
        const v = await ui.datePicker({ initial: draft.date || today, first: today, last: D.add(today, (Config.bookingWindowDays - 1) * D.DAY), help: "Pilih tanggal kunjungan", cancel: "Batal", ok: "Pilih" });
        if (v) { chooseDate(D.dateOnly(v)); render(); }
      },
      "rz.back"() { Draft.back(); render(); },
      "rz.goto"(s) { Draft.goTo(s); render(); },
      async "rz.reset"() {
        const ok = await ui.alert({ title: "Mulai ulang reservasi?", body: "Semua pilihan pada draf ini akan dihapus.", actions: [{ label: "Batal", value: "false" }, { label: "Mulai ulang", value: "true", kind: "fill" }] });
        if (ok === true) { Draft.reset(); render(); }
      },
      "rz.primary"() { rzPrimary(); },
    },
  });
  function rzPrimary() {
    if (draft.step === "patient") {
      const V = KG.Validators;
      const e = { name: V.fullName(P.form.rName), phone: V.phone(P.form.rPhone) };
      P.form.rErr = e;
      if (e.name || e.phone) { render(); return; }
      draft.patientName = P.form.rName.trim();
      draft.patientPhone = V.normalizePhone(P.form.rPhone);
      Draft.next(); render();
      return;
    }
    if (draft.step === "review") { rzSubmit(); return; }
    if (!Draft.canContinue()) return;
    Draft.next(); render();
  }
  async function rzSubmit() {
    if (!Draft.isComplete() || P.st.submitting) return;
    P.st.submitting = true; render();
    try {
      const r = await rs().submit({ branchId: draft.branch.id, serviceId: draft.service.id, doctorId: draft.doctorId, requestedDateTime: draft.slot, patientName: draft.patientName, patientPhone: draft.patientPhone });
      Draft.reset();
      P.st.submitting = false;
      go(`/reservasi/terkirim/${r.id}`, { anim: "fwd" });
    } catch (e) {
      P.st.submitting = false;
      render();
      snack(/reservasi aktif/.test(e.message) ? e.message : "Gagal mengirim. Silakan coba lagi.");
    }
  }

  route("/reservasi/terkirim/:id", (id) => {
    const r = rs().reservationById(id);
    if (!r) return { appBar: appBar(""), body: C.empty({ icon: "search_off_rounded", title: "Reservasi tidak ditemukan", message: "Data reservasi ini tidak tersedia.", action: "nav.go", arg: "/aktivitas", actionLabel: "Ke Aktivitas" }) };
    const steps = [["support_agent_rounded", "Admin cabang akan memproses permintaan Anda."], ["confirmation_number_outlined", "Reservasi ini belum merupakan nomor antrean."], ["how_to_reg_rounded", "Pada hari kunjungan, datang lalu check-in untuk mendapat nomor antrean."]];
    return {
      appBar: "",
      body: `<div class="col st" style="padding:20px"><div class="sp24"></div><div class="success-mark" role="img" aria-label="Berhasil">${icon("event_available_rounded", 48)}</div><div class="sp20"></div>
        <h1 class="hm center" style="margin:0">Reservasi berhasil dibuat</h1><div class="sp12"></div><div class="row jc">${C.badge("Terjadwal", "check_circle_rounded", "success")}</div><div class="sp24"></div>
        <div class="card" style="padding:16px"><div class="ls">KODE RESERVASI</div><div class="code mt2" style="font-size:22px;line-height:1.25">${esc(r.reservationCode)}</div><hr class="divider" style="margin:12px 0">
          ${H.detailRow("location_on_rounded", "Cabang", branchName(r.branchId))}${H.detailRow("medical_services_rounded", "Layanan", serviceName(r.serviceId))}${H.detailRow("calendar_month_rounded", "Jadwal", visitLabel(r))}</div>
        <div class="sp16"></div><div style="padding:16px;border-radius:20px;background:var(--c-subtle)"><div class="ts">Langkah selanjutnya</div>${steps.map(([ic, t]) => `<div class="row top gap12" style="padding-top:12px">${icon(ic, 20, "cA")}<div class="grow bm">${t}</div></div>`).join("")}</div>
        <div class="sp24"></div><button class="btn fill" data-a="nav.go" data-arg="/aktivitas/reservasi/${esc(r.id)}">Lihat detail reservasi</button><div class="sp12"></div><button class="btn out" data-a="nav.go" data-arg="/beranda">Kembali ke Beranda</button></div>`,
    };
  }, 2);

  // ------------------------------------------------------------ ekspor & boot
  Object.assign(KG, { route, ready, H, appBar, rs, branchName, serviceName, visitLabel, initials, practiceDays });
  KG.bootPatient = function () {
    db.listen(() => render());
    S.listen(() => render());
    if (!location.hash || location.hash === "#/" || location.hash === "#") history.replaceState(null, "", "#/splash");
    onHash();
  };
})();
