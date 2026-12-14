/* Web klinik — kerangka, login, daftar dokter, dashboard (port admin_shell, login, register, dashboard). */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, D, IdDate, C, icon, esc, ui } = KG;
  const A = KG.admin;
  const $ = (s, r = document) => r.querySelector(s);
  const W = (KG.W = { view: "main", form: {}, st: {}, pages: {}, anim: "" });

  // ------------------------------------------------------------ komponen admin
  const K = (KG.K = {
    toast(msg, error) { ui.snack(msg, { width: 440, icon: error ? "error_outline_rounded" : "check_circle_rounded", bg: error ? "var(--c-danger)" : "var(--c-text)" }); },
    panel(o, body) {
      return `<section class="panel${o.cls ? " " + o.cls : ""}"${o.k ? ` data-k="${esc(o.k)}"` : ""}>${o.title ? `<div class="p-head"><div class="grow"><h2 class="tm">${esc(o.title)}</h2>${o.subtitle ? `<div class="bs">${esc(o.subtitle)}</div>` : ""}</div>${o.trailing || ""}</div>` : ""}<div class="p-body" style="padding:${o.pad ?? "20px"}">${body}</div></section>`;
    },
    header(title, sub, actions = "") {
      return `<div class="pghead"><div class="pg-t"><h1 class="hs">${esc(title)}</h1><div class="bm c2 mt4">${esc(sub)}</div></div>${actions ? `<div class="pg-a">${actions}</div>` : ""}</div>`;
    },
    btn(label, action, o = {}) {
      return `<button class="btn ${o.kind || "out"}${o.sm ? " sm" : ""}${o.danger ? " danger" : ""}" data-a="${action}"${o.arg !== undefined ? ` data-arg="${esc(o.arg)}"` : ""}${o.disabled ? " disabled" : ""}${o.tip ? ` data-tip="${esc(o.tip)}"` : ""}${o.style ? ` style="${o.style}"` : ""}>${o.icon ? icon(o.icon, o.sm ? 18 : 20) : ""}${o.busy ? '<span class="spinner sm"></span>' : ""}${esc(label)}</button>`;
    },
    summary(o) {
      return `<button class="sumcard${o.action ? " tap" : ""}" ${o.action ? `data-a="${o.action}" data-arg="${esc(o.arg ?? "")}"` : "disabled"} aria-label="${esc(`${o.label}: ${o.value}. ${o.note}`)}"><div class="row"><span class="grow ll">${esc(o.label)}</span>${icon(o.icon, 20, "", `color:${o.accent || "var(--c-action)"}`)}</div><div class="sp8"></div><div class="hm tab count" data-to="${o.value}">${o.value}</div><div class="sp2"></div><div class="bs">${esc(o.note)}</div></button>`;
    },
    colHead(text, sort) {
      if (!sort) return `<span class="lm c2 colhead">${esc(text)}</span>`;
      return `<button class="colhead sortable lm" data-a="${sort.action}" data-arg="${esc(sort.arg)}" aria-label="Urutkan menurut ${esc(text)}"><span>${esc(text)}</span>${sort.on !== undefined && sort.on !== null ? icon(sort.on ? "arrow_upward_rounded" : "arrow_downward_rounded", 14, "cA") : ""}</button>`;
    },
    sourceBadge: (s) => ({ mobileApp: C.badge("Aplikasi", "phone_iphone_rounded", "info"), whatsapp: C.badge("WhatsApp", "chat_rounded", "neutral"), walkIn: C.badge("Walk-in", "directions_walk_rounded", "neutral") }[s]),
    sourceLabel: (s) => ({ mobileApp: "Aplikasi", whatsapp: "WhatsApp", walkIn: "Walk-in" }[s]),
    maskPhone(p) { const d = (p || "").replace(/\D/g, ""); return d.length < 8 ? p : `${d.slice(0, 4)}-****-${d.slice(-4)}`; },
    avatar: (d, size) => KG.PH ? KG.PH.avatar(d, size) : "",
    async run(fn, okMsg) {
      try { const r = await fn(); if (okMsg) K.toast(typeof okMsg === "function" ? okMsg(r) : okMsg); return r; }
      catch (e) { K.toast(e.message, true); return undefined; }
    },
    svcName: (id) => db.serviceById(id)?.name || "-",
    docName: (id) => db.doctorById(id)?.name || "-",
  });
  KG.PH = KG.PH || {
    avatar(d, size) {
      const src = db.doctorPhoto(d);
      const ini = d.name.replace(/^drg\.\s*/, "").split(" ").filter((p) => p && p[0].toUpperCase() === p[0]).slice(0, 2).map((p) => p[0]).join("");
      return `<div class="davatar" style="width:${size}px;height:${size}px;border-radius:${size * 0.32}px;font-size:${size * 0.34}px">${src ? `<img class="fadeimg" src="${esc(src)}" alt="Foto ${esc(d.name)}" onerror="this.remove()">` : esc(ini)}</div>`;
    },
  };

  // ------------------------------------------------------------ render
  let rendering = false, again = false, lastKey = null;
  function render() {
    if (rendering) { again = true; return; }
    rendering = true;
    try {
      const narrow = innerWidth < 900;
      let key, html;
      if (!A.signedIn) {
        key = W.view === "register" ? "register" : "login";
        html = key === "register" ? registerPage() : loginPage();
      } else if (A.mustChangePassword) { key = "pw"; html = forcedPw(); }
      else if (A.isDoctor) { key = "doctor"; html = KG.doctorShell ? KG.doctorShell() : ""; }
      else if (narrow) { key = "narrow"; html = `<div class="toonarrow">${icon("desktop_windows_rounded", 48, "cA")}<div class="sp16"></div><div class="tl center">Gunakan layar yang lebih lebar</div><div class="sp8"></div><div class="bm center">Dashboard admin dirancang untuk desktop, laptop, dan tablet landscape (lebar minimal 900 px).</div></div>`; }
      else { key = "shell"; html = shell(); }
      const anim = key !== lastKey ? " swap-in" : "";
      lastKey = key;
      KG.morph($("#app"), `<div class="root${anim}" data-k="root-${key}">${html}</div>`);
      KG.animateCounts && KG.animateCounts();
      for (const f of afters.splice(0)) f();
    } finally {
      rendering = false;
      if (again) { again = false; render(); }
    }
  }
  const afters = [];
  KG.after = (f) => afters.push(f);
  KG.render = render;
  A.listen(render);
  addEventListener("resize", () => { const n = innerWidth < 900; if (n !== W.narrow) { W.narrow = n; render(); } });

  // angka ringkasan beranimasi seperti TweenAnimationBuilder
  const shown = new WeakMap();
  KG.animateCounts = function () {
    for (const el of document.querySelectorAll(".count[data-to]")) {
      const to = +el.dataset.to, from = shown.has(el) ? shown.get(el) : to;
      shown.set(el, to);
      if (from === to || KG.reduceMotion()) { el.textContent = to; continue; }
      const t0 = performance.now();
      const step = (t) => { const k = Math.min(1, (t - t0) / 400), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
  };

  // ================================================================ LOGIN
  const sideImage = (alt) => `<div class="auth-img"><img class="fadeimg" src="assets/admin_login.jpg" ${alt ? `alt="${alt}"` : 'alt="" aria-hidden="true"'}></div>`;
  function loginPage() {
    const f = (W.form.login = W.form.login || { user: "", pass: "", obscure: true, e: {} });
    const eye = `<button type="button" class="ibtn" data-a="al.eye" data-tip="${f.obscure ? "Tampilkan kata sandi" : "Sembunyikan kata sandi"}">${icon(f.obscure ? "visibility_outlined" : "visibility_off_outlined")}</button>`;
    return `<div class="auth"><div class="auth-form"><div class="auth-in" style="max-width:400px">
      <div class="row jc">${C.logo(96)}</div><div class="sp16"></div><h1 class="hm" style="margin:0">Klinik Gigi 2000 Tiga</h1><div class="sp8"></div>
      <p class="bl c2" style="margin:0">Admin: reservasi, check-in, dan antrean cabang. Dokter: pemeriksaan pasien dan rekam medis.</p><div class="sp24"></div>
      <form class="col st gap12" onsubmit="return false">
        ${C.field({ id: "al-user", label: "Username", hint: "Mis. admin.serpong", preIcon: "person_outline_rounded", value: f.user, onInput: "al.user", onEnter: "al.toPass", error: f.e.user, autocomplete: "username", spellcheck: false, autocapitalize: "none" })}
        ${C.field({ id: "al-pass", label: "Kata sandi", type: f.obscure ? "password" : "text", preIcon: "lock_outline_rounded", value: f.pass, onInput: "al.pass", onEnter: "al.submit", error: f.e.pass, autocomplete: "current-password", force: f.clear, suffix: eye })}
        ${f.error ? `<div class="row gap8" role="alert">${icon("error_outline_rounded", 18, "cD")}<div class="grow bs cD">${esc(f.error)}</div></div>` : ""}
        <div class="sp4"></div><button class="btn fill" data-a="al.submit">Masuk</button></form><div class="sp16"></div>
      <div class="wrap jc ac"><span class="bm">Dokter belum punya akun?</span><button class="btn txt" data-a="al.reg">Daftar Dokter</button></div><div class="sp8"></div>
      <div class="bs c2 center">Akun admin klinik dibuat oleh pengelola. Lupa kata sandi? Minta pengelola meresetnya.</div>
    </div></div>${innerWidth >= 1000 ? sideImage("Resepsionis klinik di meja depan (ilustrasi)") : ""}</div>`;
  }
  function loginSubmit() {
    const f = W.form.login;
    f.error = null;
    f.e = { user: f.user.trim() ? null : "Masukkan username.", pass: f.pass ? null : "Masukkan kata sandi." };
    if (f.e.user || f.e.pass) { render(); return; }
    const err = A.signInWithPassword(f.user, f.pass);
    if (err) { f.error = err; f.pass = ""; f.clear = true; render(); $("#al-pass")?.focus(); return; }
    W.form.login = null;
  }
  KG.on({
    i: { "al.user"(v) { W.form.login.user = v; }, "al.pass"(v) { W.form.login.pass = v; W.form.login.clear = false; } },
    enter: { "al.toPass"() { $("#al-pass")?.focus(); }, "al.submit"() { loginSubmit(); } },
    a: { "al.eye"() { W.form.login.obscure = !W.form.login.obscure; render(); }, "al.submit"() { loginSubmit(); }, "al.reg"() { W.view = "register"; W.form.reg = null; render(); } },
  });

  // ================================================================ DAFTAR DOKTER
  function registerPage() {
    const f = (W.form.reg = W.form.reg || { name: "", email: "", str: "", sp: "general", user: "", pass: "", confirm: "", code: "", obscure: true, e: {} });
    const e = f.e;
    const eye = `<button type="button" class="ibtn" data-a="rg2.eye" data-tip="${f.obscure ? "Tampilkan kata sandi" : "Sembunyikan kata sandi"}">${icon(f.obscure ? "visibility_outlined" : "visibility_off_outlined")}</button>`;
    return `<div class="auth"><div class="auth-form"><div class="auth-in" style="max-width:460px"><form class="col st" onsubmit="return false">
      <div><button class="btn txt" data-a="rg2.back">${icon("arrow_back_rounded")}Kembali ke halaman masuk</button></div><div class="sp8"></div>
      <div class="row jc">${C.logo(80)}</div><div class="sp16"></div><h1 class="hm" style="margin:0">Daftar akun Dokter</h1><div class="sp8"></div>
      <p class="bl c2" style="margin:0">Untuk dokter yang praktik di Klinik Gigi 2000 Tiga: memindai QR pasien dan mengisi rekam medis.</p><div class="sp24"></div><div class="sp24"></div>
      ${C.field({ label: "Nama lengkap", hint: "Mis. drg. Rina Kartika", preIcon: "badge_outlined", value: f.name, onInput: "rg2.name", error: e.name, autocapitalize: "words", autocomplete: "name" })}<div class="sp8"></div>
      ${C.field({ label: "Email", hint: "nama@email.com", preIcon: "mail_outline_rounded", type: "email", value: f.email, onInput: "rg2.email", error: e.email, spellcheck: false, autocomplete: "email" })}<div class="sp8"></div>
      ${C.field({ label: "Nomor STR", helper: "Surat Tanda Registrasi, 16 digit", preIcon: "verified_outlined", inputmode: "numeric", value: f.str, onInput: "rg2.str", error: e.str })}<div class="sp8"></div>
      ${C.dropdown({ label: "Spesialisasi", preIcon: "medical_services_outlined", value: f.sp, onPick: "rg2.sp", options: Object.entries(KG.SPECIALTY).map(([k, v]) => ({ value: k, label: v[0] })) })}<div class="sp16"></div><div class="sp8"></div>
      <div class="bs c2">Jadwal praktik (hari, cabang, jam) diatur nanti di Profil Saya setelah masuk, lalu disetujui admin klinik.</div><div class="sp16"></div>
      ${C.field({ label: "Username", hint: "Mis. dokter.rina", helper: "4–20 karakter: huruf kecil, angka, . atau _", preIcon: "person_outline_rounded", value: f.user, onInput: "rg2.user", error: e.user, spellcheck: false, autocapitalize: "none", autocomplete: "username" })}<div class="sp8"></div>
      ${C.field({ label: "Kata sandi", helper: "Minimal 8 karakter, gabungan huruf dan angka", type: f.obscure ? "password" : "text", preIcon: "lock_outline_rounded", value: f.pass, onInput: "rg2.pass", error: e.pass, suffix: eye, autocomplete: "new-password" })}<div class="sp8"></div>
      ${C.field({ label: "Ulangi kata sandi", type: f.obscure ? "password" : "text", preIcon: "lock_outline_rounded", value: f.confirm, onInput: "rg2.confirm", error: e.confirm, autocomplete: "new-password" })}<div class="sp8"></div>
      ${C.field({ label: "Kode registrasi klinik", helper: "Diberikan pengelola klinik", preIcon: "key_outlined", value: f.code, onInput: "rg2.code", onEnter: "rg2.submit", error: e.code, autocapitalize: "characters" })}
      ${f.error ? `<div class="sp8"></div><div class="row gap8" role="alert">${icon("error_outline_rounded", 18, "cD")}<div class="grow bs cD">${esc(f.error)}</div></div>` : ""}
      <div class="sp16"></div><button class="btn fill" data-a="rg2.submit">Daftar sebagai Dokter</button>
    </form></div></div>${innerWidth >= 1000 ? sideImage() : ""}</div>`;
  }
  KG.on({
    i: { "rg2.name"(v) { W.form.reg.name = v; }, "rg2.email"(v) { W.form.reg.email = v; }, "rg2.str"(v) { W.form.reg.str = v; }, "rg2.user"(v) { W.form.reg.user = v; }, "rg2.pass"(v) { W.form.reg.pass = v; }, "rg2.confirm"(v) { W.form.reg.confirm = v; }, "rg2.code"(v) { W.form.reg.code = v; } },
    c: { "rg2.sp"(v) { W.form.reg.sp = v; render(); } },
    enter: { "rg2.submit"() { regSubmit(); } },
    a: { "rg2.eye"() { W.form.reg.obscure = !W.form.reg.obscure; render(); }, "rg2.back"() { W.view = "main"; render(); }, "rg2.submit"() { regSubmit(); } },
  });
  function regSubmit() {
    const f = W.form.reg, V = KG.Validators;
    f.error = null;
    f.e = {
      name: V.fullName(f.name), email: V.email(f.email), str: /^\d{16}$/.test(f.str.replace(/ /g, "")) ? null : "Nomor STR harus 16 digit angka.",
      user: A.usernameError(f.user), pass: A.passwordError(f.pass), confirm: f.confirm !== f.pass ? "Kata sandi tidak sama." : null, code: f.code.trim() ? null : "Masukkan kode registrasi klinik.",
    };
    if (Object.values(f.e).some(Boolean)) { render(); return; }
    const err = A.registerDoctor({ username: f.user, password: f.pass, fullName: f.name, email: f.email, specialty: f.sp, code: f.code });
    if (err) { f.error = err; render(); return; }
    W.view = "main"; W.form.reg = null;
  }

  // ================================================================ GANTI KATA SANDI
  KG.pwForm = function (forced, key) {
    const f = (W.form[key] = W.form[key] || { cur: "", next: "", confirm: "", obscure: true });
    const eye = `<button type="button" class="ibtn" data-a="pw2.eye" data-arg="${key}" data-tip="${f.obscure ? "Tampilkan kata sandi" : "Sembunyikan kata sandi"}">${icon(f.obscure ? "visibility_outlined" : "visibility_off_outlined")}</button>`;
    const fld = (k, label, o = {}) => C.field({ label, type: f.obscure ? "password" : "text", preIcon: "lock_outline_rounded", value: f[k], onInput: "pw2.in", key: `${key}|${k}`, suffix: eye, ...o });
    return `<div class="col st">${fld("cur", forced ? "Kata sandi sementara" : "Kata sandi saat ini", { autofocus: true, autocomplete: "current-password" })}<div class="sp12"></div>${fld("next", "Kata sandi baru", { helper: "Minimal 8 karakter, gabungan huruf dan angka", autocomplete: "new-password" })}<div class="sp12"></div>${fld("confirm", "Ulangi kata sandi baru", { onEnter: "pw2.save", autocomplete: "new-password" })}${f.error ? `<div class="sp8"></div><div class="bs cD">${esc(f.error)}</div>` : ""}<div class="sp16"></div><button class="btn fill" data-a="pw2.save" data-arg="${key}">Simpan kata sandi</button></div>`;
  };
  KG.on({
    i: { "pw2.in"(v, el) { const [key, k] = el.dataset.k.split("|"); W.form[key][k] = v; } },
    enter: { "pw2.save"(v, el) { pwSave(el.dataset.k.split("|")[0]); } },
    a: {
      "pw2.eye"(key) { W.form[key].obscure = !W.form[key].obscure; rerenderPw(key); },
      "pw2.save"(key) { pwSave(key); },
    },
  });
  function rerenderPw(key) { if (key === "pwDlg" && W.pwCtx) W.pwCtx.render(); else render(); }
  function pwSave(key) {
    const f = W.form[key];
    const err = A.changePassword({ current: f.cur, next: f.next, confirm: f.confirm });
    if (err) { f.error = err; rerenderPw(key); return; }
    K.toast("Kata sandi diganti.");
    W.form[key] = null;
    if (key === "pwDlg" && W.pwCtx) W.pwCtx.close();
    else render();
  }
  KG.changePasswordDialog = function () {
    if (!A.currentUsername) { K.toast("Kata sandi akun ini dikelola klinik.", true); return; }
    W.form.pwDlg = null;
    ui.modal((ctx) => { W.pwCtx = ctx; return `<div class="d-title">Ganti kata sandi</div><div class="d-body plain" style="width:420px;max-width:100%">${KG.pwForm(false, "pwDlg")}</div>`; }, { onOpen: (ctx) => { W.pwCtx = ctx; } }).then(() => { W.pwCtx = null; });
  };
  function forcedPw() {
    return `<div class="center-page"><div style="max-width:420px;width:100%" class="col st"><div class="row jc">${C.logo(80)}</div><div class="sp16"></div><h1 class="hm" style="margin:0">Ganti kata sandi</h1><div class="sp8"></div>
      <p class="bl c2" style="margin:0">Halo ${esc(A.staffName || "")}, Anda masuk dengan kata sandi sementara dari pengelola. Buat kata sandi baru sebelum mulai bekerja.</p><div class="sp24"></div>${KG.pwForm(true, "pwForced")}<div class="sp8"></div><button class="btn txt" data-a="sh.signout">Keluar</button></div></div>`;
  }

  // ================================================================ SHELL ADMIN
  const NAV_ICON = {
    dashboard: "space_dashboard_rounded", reservations: "event_note_rounded", checkIn: "how_to_reg_rounded", queue: "confirmation_number_rounded", floorPlan: "map_rounded",
    patients: "people_alt_rounded", members: "workspace_premium_rounded", doctors: "medical_services_rounded", services: "healing_rounded", settings: "storefront_rounded",
    push: "campaign_rounded", patientChat: "forum_rounded", techSupport: "engineering_rounded", approvals: "fact_check_rounded", staff: "manage_accounts_rounded",
  };
  const unreadFor = (p) => p === "patientChat" ? db.patientThreads().reduce((n, th) => n + db.unreadIn(th, true), 0) : p === "approvals" ? A.pendingRequests.length : p === "techSupport" ? db.unreadIn(KG.techThread(A.branchId), false) : 0;
  function shell() {
    const canToggle = innerWidth >= 1180, compact = innerWidth < 1180 || A.sidebarCollapsed;
    const pages = Object.keys(KG.PAGES).filter((p) => p !== "staff" || A.canSwitchBranch);
    const nav = pages.map((p) => {
      const sel = A.page === p, n = unreadFor(p);
      return `<button class="navitem${sel ? " on" : ""}" data-a="sh.go" data-arg="${p}" aria-current="${sel ? "page" : "false"}"${compact ? ` data-tip="${esc(KG.PAGES[p])}"` : ""} aria-label="${esc(KG.PAGES[p])}"><span class="ni-ico">${icon(NAV_ICON[p], 20)}${n ? `<span class="nbadge">${n}</span>` : ""}</span>${compact ? "" : `<span class="ni-lbl ell">${esc(KG.PAGES[p])}</span>`}</button>`;
    }).join("");
    const page = KG.pages[A.page] ? KG.pages[A.page]() : `<div style="padding:32px">${esc(KG.PAGES[A.page])}</div>`;
    const pk = `${A.page}-${A.branchId}`;
    return `<div class="ashell"><aside class="sidebar${compact ? " compact" : ""}"><div class="sb-brand">${C.logo(44)}${compact ? "" : `<div class="grow" style="min-width:0"><div class="ts ell">Klinik Gigi 2000 Tiga</div><div class="bs">Admin Klinik</div></div>`}</div><div class="sp8"></div><nav class="sb-nav" aria-label="Menu admin">${nav}</nav>${canToggle ? `<div class="row jc" style="padding-bottom:8px"><button class="ibtn" data-a="sh.toggle" data-tip="${compact ? "Lebarkan sidebar" : "Ciutkan sidebar"}">${icon(compact ? "keyboard_double_arrow_right_rounded" : "keyboard_double_arrow_left_rounded")}</button></div>` : ""}</aside>
      <div class="amain">${topBar()}<div class="acontent${W.pageAnim !== pk ? " page-in" : ""}" data-k="pg-${esc(pk)}" data-scroll="pg">${page}</div></div></div>`;
  }
  function topBar() {
    const roomy = innerWidth - (innerWidth < 1180 || A.sidebarCollapsed ? 77 : 249) >= 1100;
    const branch = A.canSwitchBranch
      ? `<div class="tb-branch">${C.dropdown({ value: A.branchId, onPick: "sh.branch", options: KG.BRANCHES.map((b) => ({ value: b.id, label: `Cabang ${b.name}` })), cls: "plain" }).replace('class="field floating dropdown', 'class="field dropdown plain')}</div>`
      : `<span class="ts ell" data-tip="Admin Cabang hanya mengelola cabang yang ditugaskan" style="max-width:${roomy ? 220 : 170}px">Cabang ${esc(A.branchName)}</span>`;
    const n = A.unreadCount;
    return `<header class="topbar">${icon("storefront_rounded", 20, "c2")}<span class="hs8"></span>${branch}${roomy ? `<span class="hs16"></span><span class="bm c2 ell">${esc(IdDate.long(A.today))}</span>` : ""}<span class="grow"></span>
      <div class="tb-search" style="max-width:${roomy ? 300 : 200}px">${C.field({ id: "tb-q", hint: "Cari nama, telepon, kode", preIcon: "search_rounded", value: "", onEnter: "sh.search", dense: true, autocomplete: "off" })}</div><span class="hs8"></span>
      <button class="ibtn" data-a="sh.notices" data-tip="Notifikasi (${n} belum dibaca)" aria-label="Notifikasi">${icon("notifications_none_rounded")}${n ? `<span class="mbadge red">${n}</span>` : ""}</button><span class="hs8"></span>
      <button class="tb-acc" data-a="sh.acc" data-tip="Akun admin"><span class="cav" style="width:36px;height:36px">${icon("person_rounded", 22)}</span>${roomy ? `<span class="col" style="align-items:flex-start;margin-left:8px"><span class="ll">${esc(A.staffName || KG.ROLE[A.role] || "")}</span><span class="bs">${A.canSwitchBranch ? "Semua cabang" : A.staffName ? "Admin Cabang" : "Resepsionis"}</span></span>` : ""}${icon("expand_more_rounded")}</button></header>`;
  }
  const NOTICE_ICON = { newReservation: "event_available_rounded", changed: "edit_calendar_rounded", checkIn: "how_to_reg_rounded", queue: "confirmation_number_rounded", announcement: "campaign_rounded", approval: "fact_check_rounded" };
  KG.on({
    a: {
      "sh.go"(p) { A.go(p); },
      "sh.toggle"() { A.toggleSidebar(); },
      "sh.signout"() { A.signOut(); },
      async "sh.acc"(_, el) {
        const v = await ui.menu(el, [{ label: "Ganti kata sandi", value: "pw" }, { label: "Kembalikan data awal", value: "reset" }, { label: "Keluar", value: "out" }], { alignRight: true, minWidth: 200 });
        if (v === "pw") KG.changePasswordDialog();
        else if (v === "reset") {
          if (await ui.confirm({ title: "Kembalikan data awal?", message: "Semua reservasi, antrean, dan perubahan hari ini kembali ke data awal, di semua tab admin dan aplikasi pasien.", confirmLabel: "Reset data", destructive: true })) { A.resetDemo(); K.toast("Data dikembalikan ke kondisi awal."); }
        } else if (v === "out") {
          if (await ui.confirm({ title: "Keluar dari admin?", message: "Semua perubahan hari ini dihapus.", confirmLabel: "Keluar", icon: "logout_rounded" })) A.signOut();
        }
      },
      "sh.notices"(_, el) { openNotices(el); },
    },
    c: { "sh.branch"(v) { A.switchBranch(v); K.toast(`Cabang aktif: ${A.branchName}`); } },
    enter: { "sh.search"(v, el) { A.search(el.value); el.value = ""; } },
  });
  function openNotices(anchor) {
    const r = anchor.getBoundingClientRect();
    const layer = document.createElement("div");
    layer.style.cssText = "position:fixed;inset:0;z-index:1599";
    const m = document.createElement("div");
    m.className = "menu notices";
    m.style.cssText = `top:${r.bottom + 8}px;left:${Math.max(8, Math.min(innerWidth - 388, r.left - 300))}px;width:380px`;
    const draw = () => {
      const list = A.notices.slice(0, 12);
      m.innerHTML = `<div class="row" style="padding:8px 8px 4px 16px"><div class="grow ts">Notifikasi</div><button class="btn txt" data-n="all"${A.unreadCount ? "" : " disabled"}>Tandai semua dibaca</button></div><div class="nlist">${list.map((n, i) => `<button class="mitem nitem" data-n="${i}">${icon(NOTICE_ICON[n.kind] || "notifications_rounded", 24, "", `color:${n.read ? "var(--c-text-2)" : "var(--c-action)"}`)}<span class="grow" style="width:270px"><span class="ll d-b${n.read ? "" : " w7"}">${esc(n.title)}</span><span class="bs d-b clamp2">${esc(n.body)} · ${IdDate.time(n.at)}</span></span>${n.read ? "" : '<span class="udot" aria-label="Belum dibaca"></span>'}</button>`).join("")}</div><div class="bs" style="padding:4px 16px 12px">Notifikasi operasional cabang ini.</div>`;
      m._list = list;
    };
    draw();
    document.body.append(layer, m);
    const off = A.listen(draw);
    const close = () => { off(); layer.remove(); m.remove(); };
    layer.addEventListener("pointerdown", close);
    m.addEventListener("click", (e) => {
      const b = e.target.closest("[data-n]");
      if (!b) return;
      if (b.dataset.n === "all") { A.markAllRead(); return; }
      const n = m._list[+b.dataset.n];
      A.markRead(n);
      if (n.kind === "approval") { close(); A.go("approvals"); }
    });
    document.addEventListener("keydown", function esc(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", esc); } });
  }

  // ================================================================ DASHBOARD
  KG.pages = {};
  KG.pages.dashboard = function () {
    const wide = innerWidth - 249 >= 1100, cols = innerWidth - 249 >= 1000 ? 5 : 3;
    const cards = [
      K.summary({ label: "Reservasi Hari Ini", value: A.countToday, note: "Semua status, jadwal hari ini", icon: "event_note_rounded", action: "sh.go", arg: "reservations" }),
      K.summary({ label: "Terjadwal", value: A.countScheduled, note: "Belum check-in hari ini", icon: "schedule_rounded", action: "db.ci", arg: "0" }),
      K.summary({ label: "Sudah Check-in", value: A.countCheckedIn, note: "Tiket antrean terbit hari ini", icon: "how_to_reg_rounded", accent: "var(--c-success)" }),
      K.summary({ label: "Antrean Berjalan", value: A.countRunning, note: "Menunggu, dipanggil, dilayani", icon: "confirmation_number_rounded" }),
      K.summary({ label: "Tidak Hadir", value: A.countNoShow, note: "Ditandai manual (no-show)", icon: "person_off_rounded", accent: "var(--c-danger)" }),
    ];
    const rows = A.activeTickets;
    const row = (cells, cls = "") => `<div class="trow ${cls}" style="grid-template-columns:2fr 4fr 3fr 2fr 3fr">${cells.join("")}</div>`;
    const queue = K.panel({ title: "Antrean Aktif Hari Ini", subtitle: "Urutan sementara: waktu check-in, member di jalur prioritas", pad: "0" }, rows.length
      ? row(["Nomor", "Pasien", "Layanan", "Check-in", "Status"].map((x) => K.colHead(x)), "thead") + rows.map((q) => row([
        `<div class="row"><span class="tm ell" style="color:${q.priority ? "var(--c-brand-red)" : "var(--c-action)"}">${esc(q.queueCode)}</span>${q.priority ? `<span style="margin-left:4px" data-tip="Member · jalur prioritas">${icon("workspace_premium_rounded", 16, "", "color:var(--c-brand-red)")}</span>` : ""}</div>`,
        `<span class="bm clamp2">${esc(A.patientNameOf(q))}</span>`, `<span class="bm ell">${esc(K.svcName(A.serviceIdOf(q)))}</span>`, `<span class="bm ell">${IdDate.time(q.checkedInAt)} WIB</span>`, `<div>${C.queueBadge(q.status)}</div>`,
      ], q.status === "inTreatment" ? "rowhl" : "")).join("")
      : `<div style="padding:24px">${C.empty({ compact: true, icon: "event_seat_rounded", title: "Belum ada antrean aktif", message: "Nomor antrean muncul setelah pasien check-in." })}</div>`);
    const latest = K.panel({ title: "Reservasi Terbaru", subtitle: "Masuk dari aplikasi & WhatsApp, langsung terjadwal", trailing: `<button class="btn txt" data-a="sh.go" data-arg="reservations">Lihat semua</button>`, pad: "0 0 8px" },
      A.latestReservations.slice(0, 6).map((r) => `<button class="lrow" data-a="db.rsv" data-arg="${esc(r.id)}"><div class="grow" style="min-width:0"><div class="wrap ac gap8"><span class="ll cA">${esc(r.reservationCode)}</span>${K.sourceBadge(r.source)}</div><div class="sp2"></div><div class="ts">${esc(r.patientName)} · ${esc(K.svcName(r.serviceId))}</div><div class="bs">${IdDate.dateTime(r.requestedDateTime)}</div></div>${C.resBadge(r.status)}</button>`).join(""));
    return `<div class="pg">${K.header(`Dashboard Operasional · ${A.branchName}`, `${KG.greeting()}, ${KG.ROLE[A.role]}. Reservasi langsung terjadwal; nomor antrean dibuat setelah check-in.`,
      K.btn("Tambah Reservasi WA", "db.wa", { icon: "add_rounded" }) + K.btn("Walk-in", "db.ci", { icon: "directions_walk_rounded", arg: "1" }) + K.btn("Lihat Antrean", "sh.go", { icon: "format_list_numbered_rounded", arg: "queue" }) + K.btn("Check-in", "db.ci", { kind: "fill", icon: "how_to_reg_rounded", arg: "0" }))}
      <div class="cardgrid" style="grid-template-columns:repeat(${cols},1fr)">${cards.join("")}</div><div class="sp20"></div>
      ${wide ? `<div class="row top gap20"><div style="flex:3;min-width:0">${queue}</div><div style="flex:2;min-width:0">${latest}</div></div>` : queue + '<div class="sp20"></div>' + latest}</div>`;
  };
  KG.on({ a: { "db.ci"(tab) { A.go("checkIn", { tab: +tab }); }, "db.rsv"(id) { A.go("reservations", { reservationId: id }); }, "db.wa"() { KG.showWhatsAppForm && KG.showWhatsAppForm(); } } });

  // ------------------------------------------------------------ boot
  KG.bootClinic = function () {
    // halaman pertama memudar masuk; animasi halaman diputar saat menu berganti
    let lastPk = null;
    A.listen(() => { const pk = `${A.page}-${A.branchId}`; if (pk !== lastPk) { W.pageAnim = null; lastPk = pk; setTimeout(() => { W.pageAnim = pk; }, 0); } });
    render();
  };
})();
