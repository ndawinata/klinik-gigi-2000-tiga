/* Patient app. Renders into #app and talks to KG (local data). */
(function () {
  const app = document.getElementById("app");
  const modal = document.getElementById("modal");
  const KEY = "kg-pasien";
  const TABS = [
    ["beranda", "Beranda", "home"],
    ["cabang", "Cabang", "pin"],
    ["reservasi", "Reservasi", "cal"],
    ["aktivitas", "Aktivitas", "clock"],
    ["profil", "Profil", "user"],
  ];
  const COND = { watch: "pantau", filled: "tambalan", caries: "karies", missing: "tidak ada", bracket: "behel" };
  const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
  const LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

  const ui = {
    auth: "masuk",
    tab: "beranda",
    overlay: null,
    branchId: null,
    step: 0,
    draft: {},
    ticketId: null,
    recordId: null,
    lookId: null,
    showWalkin: false,
    error: "",
    chatDraft: "",
    q: "",
    filter: "all",
    modal: null,
  };

  const hash = location.hash.slice(1);
  if (TABS.some(([id]) => id === hash)) ui.tab = hash;

  function session() {
    try {
      return JSON.parse(sessionStorage.getItem(KEY) || "null");
    } catch {
      return null;
    }
  }

  function setSession(value) {
    if (!value) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, JSON.stringify(value));
  }

  function current() {
    const ses = session();
    if (!ses) return null;
    if (ses.patientId && !KG.patient(ses.patientId)) {
      setSession(null);
      return null;
    }
    return ses;
  }

  function patient() {
    const ses = current();
    return ses?.patientId ? KG.patient(ses.patientId) : null;
  }

  function displayName(ses) {
    return patient()?.name || ses?.name || "Tamu";
  }

  function stepsOf(ses) {
    const ids = ["cabang", "layanan"];
    if (ses?.tier === "member") ids.push("dokter");
    ids.push("tanggal", "data", "tinjau");
    return ids;
  }

  function prefill(ses) {
    const person = patient();
    return {
      branchId: "",
      serviceId: "",
      doctorId: "",
      date: "",
      name: person?.name || "",
      phone: person?.phone || "",
    };
  }

  function sourceLabel(source) {
    if (source === "whatsapp") return "WhatsApp";
    if (source === "walkin") return "Walk-in";
    return "Aplikasi";
  }

  function odontogram(findings) {
    const map = new Map((findings || []).map((item) => [item.tooth, item]));
    const row = (nums) => nums.map((n) => {
      const found = map.get(n);
      return `<span class="tooth${found ? ` is-${found.condition}` : ""}">${n}</span>`;
    }).join("");
    const list = (findings || []).map((item) => `<li>Gigi ${item.tooth}: ${KG.esc(COND[item.condition] || item.condition)}${item.note ? `, ${KG.esc(item.note)}` : ""}</li>`).join("");
    return `<div class="teeth" aria-hidden="true"><div class="teeth-row">${row(UPPER)}</div><div class="teeth-row">${row(LOWER)}</div></div>${list ? `<ul class="findings">${list}</ul>` : ""}`;
  }

  function loginNote(accounts) {
    return `<aside class="login-note" aria-label="Akun demo">
      <p class="login-note-title">Akun demo</p>
      ${accounts.map(([user, label]) => `<button type="button" class="login-cred" data-act="fill" data-user="${user}"><span>${label}</span><span class="cred">${user} / demo123</span></button>`).join("")}
      <p class="small muted">Ketuk akun untuk mengisi form, lalu tekan Masuk.</p>
    </aside>`;
  }

  function authView() {
    if (ui.auth === "daftar") {
      return `<main class="auth-main">
        <div class="theme-row">${themeToggle()}</div>
        <img class="logo-xl" src="assets/logo-klinik-gigi-2000-tiga.png" alt="">
        <h1 class="center">Daftar</h1>
        <p class="muted center">Akun pasien umum. Tersimpan di peramban ini.</p>
        <form class="stack" data-form="register">
          <label class="field">Nama lengkap<input name="name" required autocomplete="name"></label>
          <label class="field">Nomor ponsel<input name="phone" required inputmode="tel" autocomplete="tel"></label>
          <label class="field">Email<input name="email" type="email" required autocomplete="email"></label>
          <label class="field">Username<input name="username" required minlength="4" maxlength="20" pattern="[a-z0-9._]{4,20}" autocomplete="username" spellcheck="false"></label>
          <label class="field">Kata sandi<input name="password" type="password" required minlength="6" autocomplete="new-password"></label>
          <label class="field">Ulangi kata sandi<input name="confirm" type="password" required autocomplete="new-password"></label>
          <label class="check"><input name="ok" type="checkbox" required> Saya setuju data ini hanya dipakai untuk demo.</label>
          ${ui.error ? `<p class="form-error" role="alert">${KG.esc(ui.error)}</p>` : ""}
          <button class="btn btn-primary btn-block" type="submit">Buat akun</button>
        </form>
        <button class="btn btn-ghost btn-block" type="button" data-act="show-login">Sudah punya akun? Masuk</button>
      </main>`;
    }
    return `<main class="auth-main">
      <div class="theme-row">${themeToggle()}</div>
      <img class="logo-xl" src="assets/logo-klinik-gigi-2000-tiga.png" alt="">
      <h1 class="center">Selamat datang</h1>
      <p class="muted center">Cari cabang, ajukan reservasi, dan pantau antrean Klinik Gigi 2000 Tiga.</p>
      <form class="stack" data-form="login">
        <label class="field">Username<input id="user" name="username" required autocomplete="username" spellcheck="false"></label>
        <label class="field">Kata sandi<input id="pass" name="password" type="password" required autocomplete="current-password"></label>
        ${ui.error ? `<p class="form-error" role="alert">${KG.esc(ui.error)}</p>` : ""}
        <button class="btn btn-primary btn-block" type="submit">Masuk</button>
      </form>
      ${loginNote([["pasien", "Pasien umum"], ["member", "Member"]])}
      <button class="btn btn-ghost btn-block" type="button" data-act="show-register">Belum punya akun? Daftar</button>
      <button class="btn btn-line btn-block" type="button" data-act="guest">Lanjut tanpa akun</button>
      <p class="center small"><a href="index.html">Kembali ke beranda demo</a> · <a href="klinik.html">Web klinik</a></p>
    </main>`;
  }

  function tabbar(tab) {
    return `<nav class="tabbar" aria-label="Utama">${TABS.map(([id, label, ico]) => `<button type="button" data-act="tab" data-tab="${id}" ${tab === id ? 'aria-current="page"' : ""}>${KG.icon(ico)}<span>${label}</span></button>`).join("")}</nav>`;
  }

  function homeHeader(ses) {
    const person = patient();
    const chat = person ? KG.unreadThread(person.id, false) : 0;
    const bell = person ? KG.unreadPushes(person) : 0;
    return `<header class="topbar">
      <img class="mark" src="assets/logo-klinik-gigi-2000-tiga.png" alt="Klinik Gigi 2000 Tiga">
      <div class="grow">
        <p class="eyebrow">${KG.esc(KG.greeting())}</p>
        <h1 class="hello">Halo, ${KG.esc(displayName(ses))}</h1>
      </div>
      ${themeToggle()}
      <button class="icon-btn" type="button" data-act="chat" aria-label="Chat admin klinik">${KG.icon("chat")}${chat ? `<span class="dot">${chat}</span>` : ""}</button>
      <button class="icon-btn" type="button" data-act="notif" aria-label="Notifikasi">${KG.icon("bell")}${bell ? `<span class="dot">${bell}</span>` : ""}</button>
    </header>`;
  }

  function pageHeader(title, back) {
    return `<header class="topbar">${back ? `<button class="icon-btn" type="button" data-act="back" aria-label="Kembali">${KG.icon("back")}</button>` : ""}<h1 class="grow">${KG.esc(title)}</h1>${themeToggle()}</header>`;
  }

  function activeCard(res) {
    const ticket = KG.ticketFor(res.id);
    const branch = KG.branch(res.branchId);
    const service = KG.service(res.serviceId);
    return `<article class="card">
      <div class="spread"><h2>${KG.esc(service?.name || "Reservasi")}</h2>${KG.badge(ticket ? ticket.status : res.status)}</div>
      <p>${KG.esc(branch?.name || "")}</p>
      <p class="muted small">${KG.esc(KG.visitLabel(res.at))}</p>
      ${ticket ? `<p class="queue-code">${KG.esc(ticket.code)}</p><button class="btn btn-primary btn-block" type="button" data-act="open-ticket" data-id="${ticket.id}">Lihat tiket</button>` : `<button class="btn btn-primary btn-block" type="button" data-act="tab" data-tab="reservasi">Lihat reservasi</button>`}
    </article>`;
  }

  function viewBeranda(ses) {
    const person = patient();
    const active = person ? KG.activeReservation(person.id) : null;
    const services = KG.services().map((svc) => `<article class="service-card"><img src="assets/${svc.photo}" alt=""><div><h3>${KG.esc(svc.name)}</h3><p class="small muted">${KG.esc(svc.blurb)}</p><button class="btn btn-ghost" type="button" data-act="reserve-service" data-id="${svc.id}">Reservasi</button></div></article>`).join("");
    const doctors = KG.doctors().map((doc) => `<article class="doc-card"><img src="assets/${doc.photo}" alt=""><div><h3>${KG.esc(doc.name)}</h3><p class="small muted">${KG.esc(doc.specialty)}</p></div></article>`).join("");
    return `${homeHeader(ses)}<main data-scroll>
      <div class="stack">
        <section class="hero">
          <img src="assets/hero_clinic.jpg" alt="Ruang perawatan klinik">
          <div class="hero-copy"><h2>Reservasi tanpa antre</h2><p>Pilih cabang, datang di jam praktik, lalu check-in.</p><button class="btn btn-primary" type="button" data-act="start-reserve" style="margin-top:8px">Buat reservasi</button></div>
        </section>
        ${person?.tier === "member" ? `<section class="member-card"><p class="small">Kartu member</p><strong>${KG.esc(person.memberNumber || "")}</strong><p>${KG.esc(person.name)} · berlaku s.d. ${KG.esc(person.memberUntil || "")}</p></section>` : ""}
        ${KG.banner("ok", "Reservasi tanpa biaya", "Reservasi layanan Umum, Ortho, dan Implan tidak dipungut biaya.")}
        <h2 class="section-title">Reservasi aktif</h2>
        ${active ? activeCard(active) : `<div class="empty"><p class="empty-title">Belum ada reservasi aktif</p><p>Satu pasien dapat memiliki satu reservasi berjalan.</p></div>`}
        <button class="link-card" type="button" data-act="tab" data-tab="cabang">${KG.icon("pin")}<span class="grow"><strong>6 cabang</strong><br><span class="small muted">Lihat alamat dan jam praktik</span></span>${KG.icon("chev")}</button>
        <h2 class="section-title">Layanan</h2>
        <div class="hscroll">${services}</div>
        <h2 class="section-title">Dokter kami</h2>
        <div class="hscroll">${doctors}</div>
        <h2 class="section-title">Cara kerja antrean</h2>
        <article class="card"><p><strong>1. Reservasi</strong> memilih hari kunjungan, belum menerbitkan nomor.</p><p style="margin-top:8px"><strong>2. Check-in</strong> di hari kunjungan menerbitkan tiket.</p><p style="margin-top:8px"><strong>3. Nomor</strong> member (P) dipanggil sebelum antrean umum (A).</p></article>
      </div>
    </main>${tabbar("beranda")}`;
  }

  function viewCabang() {
    const q = ui.q.trim().toLowerCase();
    const list = KG.branches().filter((b) => !q || `${b.name} ${b.address}`.toLowerCase().includes(q));
    if (ui.branchId) return viewBranch(KG.branch(ui.branchId));
    return `${pageHeader("Cabang")}<main data-scroll><div class="stack">
      <label class="field">Cari cabang<input id="q" type="search" value="${KG.esc(ui.q)}" placeholder="Nama atau kota"></label>
      ${list.map((b) => `<button class="branch-card" type="button" data-act="branch" data-id="${b.id}">${KG.icon("pin")}<span class="grow"><strong>${KG.esc(b.name)}</strong><br><span class="small muted">${KG.esc(b.address)}</span></span>${KG.icon("chev")}</button>`).join("") || `<p class="empty">Cabang tidak ditemukan.</p>`}
    </div></main>${tabbar("cabang")}`;
  }

  function viewBranch(branch) {
    if (!branch) {
      ui.branchId = null;
      return `${pageHeader("Cabang")}<main><p class="empty">Cabang tidak ditemukan.</p></main>${tabbar("cabang")}`;
    }
    const ses = current();
    const active = ses?.patientId ? KG.activeReservation(ses.patientId) : null;
    const docs = KG.doctorsAt(branch.id);
    return `${pageHeader(branch.name, true)}<main data-scroll><div class="stack">
      ${branch.open ? "" : KG.banner("danger", "Tutup sementara", "Check-in di cabang ini sedang tidak tersedia.")}
      <article class="card"><p>${KG.esc(branch.address)}</p><p class="small muted">WhatsApp ${KG.esc(branch.whatsapp)}</p></article>
      <article class="card"><h2>Jam praktik</h2>${KG.rules.map((rule) => `<p style="margin-top:8px"><strong>${KG.esc(rule.label)}</strong><br><span class="small muted">Dokter ${KG.esc(rule.hours)} · ${KG.esc(rule.info)}</span></p>`).join("")}</article>
      <h2 class="section-title">Dokter di cabang ini</h2>
      ${docs.map((doc) => `<article class="card doctor-head"><img class="avatar" src="assets/${doc.photo}" alt=""><div><strong>${KG.esc(doc.name)}</strong><p class="small muted">${KG.esc(doc.specialty)}</p></div></article>`).join("")}
      <button class="btn btn-primary btn-block" type="button" data-act="reserve-branch" data-id="${branch.id}">Reservasi di cabang ini</button>
      ${active ? `<p class="small muted">Anda sudah punya reservasi aktif.</p>` : `<button class="btn btn-line btn-block" type="button" data-act="show-walkin">Sudah di klinik tanpa reservasi? Check-in</button>`}
      ${ui.showWalkin && !active ? walkinForm(branch, current()) : ""}
    </div></main>${tabbar("cabang")}`;
  }

  function walkinForm(branch, ses) {
    const person = patient();
    return `<form class="card stack" data-form="walkin">
      <h2>Check-in langsung</h2>
      <input type="hidden" name="branchId" value="${branch.id}">
      ${person ? "" : `<label class="field">Nama<input name="name" required value="${KG.esc(ses?.name && !ses.guest ? ses.name : "")}"></label><label class="field">Ponsel<input name="phone" required inputmode="tel"></label>`}
      <label class="field">Layanan<select name="serviceId" required><option value="">Pilih</option>${KG.services().map((svc) => `<option value="${svc.id}">${KG.esc(svc.name)}</option>`).join("")}</select></label>
      ${ui.error ? `<p class="form-error" role="alert">${KG.esc(ui.error)}</p>` : ""}
      <button class="btn btn-primary" type="submit">Ambil nomor antrean</button>
    </form>`;
  }

  function viewReservasi(ses) {
    if (ui.lookId) {
      const looked = KG.reservations().find((res) => res.id === ui.lookId);
      if (looked) return `${pageHeader("Detail reservasi", true)}<main data-scroll>${reservationDetail(looked)}</main>${tabbar("reservasi")}`;
    }
    const person = patient();
    const active = person ? KG.activeReservation(person.id) : null;
    if (active) return `${pageHeader("Reservasi")}<main data-scroll>${reservationDetail(active)}</main>${tabbar("reservasi")}`;
    return `${pageHeader("Reservasi", ui.step > 0)}<main data-scroll>${wizard(ses)}</main>${tabbar("reservasi")}`;
  }

  function reservationDetail(res) {
    const ticket = KG.ticketFor(res.id);
    const doc = KG.doctor(res.doctorId);
    return `<div class="stack">
      <article class="card">
        <div class="spread"><h2>${KG.esc(res.code)}</h2>${KG.badge(ticket ? ticket.status : res.status)}</div>
        <p>${KG.esc(KG.branch(res.branchId)?.name || "")} · ${KG.esc(KG.service(res.serviceId)?.name || "")}</p>
        <p class="muted">${KG.esc(KG.visitLabel(res.at))}</p>
        <p class="small">Dokter: ${KG.esc(doc?.name || "Ditentukan klinik")}</p>
        <p class="small muted">Sumber ${sourceLabel(res.source)}</p>
      </article>
      ${ticket ? `<button class="btn btn-primary btn-block" type="button" data-act="open-ticket" data-id="${ticket.id}">Lihat tiket ${KG.esc(ticket.code)}</button>` : ""}
      ${!ticket && KG.isToday(res.at) && res.status === "scheduled" ? `<button class="btn btn-primary btn-block" type="button" data-act="checkin" data-id="${res.id}">Check-in sekarang</button>` : ""}
      ${!ticket && res.status === "scheduled" && !KG.isToday(res.at) ? KG.banner("info", "Check-in di hari kunjungan", "Nomor antrean terbit setelah Anda check-in pada hari yang dipilih.") : ""}
      ${res.status === "scheduled" ? `<button class="btn btn-ghost btn-block" type="button" data-act="ask-cancel" data-id="${res.id}">Batalkan reservasi</button>` : ""}
    </div>`;
  }

  function wizard(ses) {
    const ids = stepsOf(ses);
    const step = ids[Math.min(ui.step, ids.length - 1)];
    const draft = ui.draft;
    const bars = ids.map((id, index) => `<li class="${index < ui.step ? "done" : ""} ${index === ui.step ? "on" : ""}"></li>`).join("");
    let body = "";
    if (step === "cabang") {
      body = `<h2>Pilih cabang</h2>${KG.branches().map((b) => `<button class="branch-card" type="button" data-act="pick" data-key="branchId" data-id="${b.id}" ${draft.branchId === b.id ? 'aria-pressed="true"' : ""}><span class="grow"><strong>${KG.esc(b.name)}</strong><br><span class="small muted">${KG.esc(b.address)}</span></span></button>`).join("")}`;
    } else if (step === "layanan") {
      body = `<h2>Pilih layanan</h2>${KG.services().map((svc) => `<button class="branch-card" type="button" data-act="pick" data-key="serviceId" data-id="${svc.id}"><img src="assets/${svc.photo}" alt="" width="64" height="48" style="width:64px;height:48px;object-fit:cover;border-radius:10px"><span class="grow"><strong>${KG.esc(svc.name)}</strong><br><span class="small muted">${KG.esc(svc.blurb)}</span></span></button>`).join("")}`;
    } else if (step === "dokter") {
      const docs = KG.doctorsAt(draft.branchId, draft.serviceId);
      body = `<h2>Pilih dokter</h2><p class="muted">Member dapat memilih dokter.</p>${docs.map((doc) => `<button class="branch-card" type="button" data-act="pick" data-key="doctorId" data-id="${doc.id}"><img class="avatar" src="assets/${doc.photo}" alt=""><span class="grow"><strong>${KG.esc(doc.name)}</strong><br><span class="small muted">${KG.esc(doc.specialty)}</span></span></button>`).join("") || `<p class="empty">Tidak ada dokter untuk layanan ini di cabang tersebut.</p>`}`;
    } else if (step === "tanggal") {
      const days = [];
      for (let i = 0; i < 21 && days.length < 8; i += 1) {
        const date = new Date();
        date.setHours(12, 0, 0, 0);
        date.setDate(date.getDate() + i);
        let pool = KG.doctorsFor(draft.branchId, draft.serviceId, date);
        if (ses?.tier === "member" && draft.doctorId) pool = pool.filter((doc) => doc.id === draft.doctorId);
        if (pool.length) days.push(date);
      }
      body = `<h2>Pilih tanggal</h2><p class="muted">Datang di jam praktik dokter, lalu check-in. Nomor antrean belum terbit sekarang.</p><div class="chip-row">${days.map((date) => {
        const key = KG.dayKey(date);
        const rule = KG.schedule(date);
        return `<button class="chip" type="button" data-act="pick" data-key="date" data-id="${key}" aria-pressed="${draft.date === key}">${KG.esc(KG.fmtDate(date, true))}<br><span class="small">${KG.esc(rule.hours)}</span></button>`;
      }).join("")}</div>${days.length ? "" : `<p class="empty">Tidak ada jadwal dalam 3 minggu ke depan.</p>`}`;
    } else if (step === "data") {
      const locked = !!patient();
      body = `<h2>Data diri</h2><form class="stack" data-form="identity">
        <label class="field">Nama<input name="name" required value="${KG.esc(draft.name)}" ${locked ? "readonly" : ""}></label>
        <label class="field">Ponsel<input name="phone" required inputmode="tel" value="${KG.esc(draft.phone)}" ${locked ? "readonly" : ""}></label>
        <button class="btn btn-primary" type="submit">Lanjut</button>
      </form>`;
    } else {
      const doc = KG.doctor(draft.doctorId);
      body = `<h2>Tinjau</h2><article class="card">
        <p><strong>${KG.esc(KG.branch(draft.branchId)?.name || "")}</strong></p>
        <p>${KG.esc(KG.service(draft.serviceId)?.name || "")}${doc ? ` · ${KG.esc(doc.name)}` : ses?.tier === "member" ? "" : " · dokter dipilih otomatis"}</p>
        <p class="muted">${draft.date ? KG.esc(KG.visitLabel(KG.parseDay(draft.date))) : ""}</p>
        <p class="small">${KG.esc(draft.name)} · ${KG.esc(draft.phone)}</p>
      </article>
      ${ui.error ? `<p class="form-error" role="alert">${KG.esc(ui.error)}</p>` : ""}
      <button class="btn btn-primary btn-block" type="button" data-act="confirm-reserve">Konfirmasi reservasi</button>`;
    }
    return `<div class="stack"><ol class="steps" aria-hidden="true">${bars}</ol>${body}</div>`;
  }

  function viewAktivitas(ses) {
    const person = patient();
    if (!person) {
      return `${pageHeader("Aktivitas")}<main data-scroll><div class="empty"><p class="empty-title">Belum ada aktivitas</p><p>Masuk untuk melihat reservasi dan rekam medis.</p></div></main>${tabbar("aktivitas")}`;
    }
    const filters = [["all", "Semua"], ["scheduled", "Terjadwal"], ["queue", "Antrean"], ["history", "Riwayat"]];
    const reservations = KG.reservations().filter((res) => res.patientId === person.id);
    const records = KG.recordsFor(person.id);
    let body = "";
    if (ui.filter === "history") {
      body = `${records.map((rec) => recordCard(rec)).join("") || ""}<h2 class="section-title">Reservasi sebelumnya</h2>${reservations.filter((res) => !KG.isActive(res) && res.status !== "scheduled").map(resRow).join("") || `<p class="muted">Belum ada.</p>`}`;
    } else {
      const list = reservations.filter((res) => {
        const ticket = KG.ticketFor(res.id);
        if (ui.filter === "scheduled") return res.status === "scheduled" && KG.isActive(res);
        if (ui.filter === "queue") return ticket && ["waiting", "called", "serving"].includes(ticket.status);
        return true;
      });
      body = list.map(resRow).join("") || `<p class="empty">Tidak ada pada filter ini.</p>`;
    }
    return `${pageHeader("Aktivitas")}<main data-scroll><div class="stack">
      <div class="seg" role="group" aria-label="Filter">${filters.map(([id, label]) => `<button type="button" data-act="filter" data-id="${id}" aria-pressed="${ui.filter === id}">${label}</button>`).join("")}</div>
      ${body}
    </div></main>${tabbar("aktivitas")}`;
  }

  function resRow(res) {
    const ticket = KG.ticketFor(res.id);
    return `<button class="branch-card" type="button" data-act="open-res" data-id="${res.id}"><span class="grow"><strong>${KG.esc(res.code)}</strong> ${KG.badge(ticket ? ticket.status : res.status)}<br><span class="small muted">${KG.esc(KG.branch(res.branchId)?.name || "")} · ${KG.esc(KG.fmtDate(res.at, true))}</span></span></button>`;
  }

  function recordCard(rec) {
    const doc = KG.doctor(rec.doctorId);
    return `<button class="branch-card" type="button" data-act="open-record" data-id="${rec.id}"><span class="grow"><strong>${KG.esc(rec.diagnosis)}</strong><br><span class="small muted">${KG.esc(KG.fmtDate(rec.visitAt, true))} · ${KG.esc(doc?.name || "")}</span></span>${KG.icon("chev")}</button>`;
  }

  function viewRecord(ses) {
    const rec = KG.recordsFor(patient()?.id).find((item) => item.id === ui.recordId) || KG.snapshot().records.find((item) => item.id === ui.recordId);
    if (!rec) return `${pageHeader("Rekam medis", true)}<main><p class="empty">Rekam medis tidak ditemukan.</p></main>`;
    const doc = KG.doctor(rec.doctorId);
    return `${pageHeader("Hasil pemeriksaan", true)}<main data-scroll><article class="card stack">
      <p class="small muted">${KG.esc(KG.fmtDate(rec.visitAt))} · ${KG.esc(KG.branch(rec.branchId)?.name || "")}</p>
      <h2>${KG.esc(doc?.name || "Dokter")}</h2>
      <p><span class="small muted">Keluhan</span><br>${KG.esc(rec.complaint || "—")}</p>
      <p><span class="small muted">Diagnosis</span><br>${KG.esc(rec.diagnosis)}</p>
      <p><span class="small muted">Tindakan</span><br>${KG.esc(rec.treatment || "—")}</p>
      <p><span class="small muted">Saran</span><br>${KG.esc(rec.advice || "—")}</p>
      ${odontogram(rec.findings)}
    </article></main>`;
  }

  function viewProfil(ses) {
    const person = patient();
    return `${pageHeader("Profil")}<main data-scroll><div class="stack">
      <article class="card"><h2>${KG.esc(displayName(ses))}</h2><p class="muted">${person ? KG.esc(person.phone) : "Tamu"} · ${KG.esc(ses.tier === "member" ? "Member" : person ? "Pasien umum" : "Tanpa akun")}</p></article>
      ${person ? `<button class="branch-card" type="button" data-act="overlay" data-id="edit">${KG.icon("user")}<span class="grow">Ubah profil</span></button>` : ""}
      <button class="branch-card" type="button" data-act="overlay" data-id="rekam">${KG.icon("tooth")}<span class="grow">Rekam medis</span></button>
      <button class="branch-card" type="button" data-act="chat">${KG.icon("chat")}<span class="grow">Chat admin klinik</span></button>
      <button class="branch-card" type="button" data-act="overlay" data-id="faq">${KG.icon("clip")}<span class="grow">FAQ</span></button>
      <button class="branch-card" type="button" data-act="overlay" data-id="about">${KG.icon("pin")}<span class="grow">Tentang klinik</span></button>
      <button class="btn btn-line btn-block" type="button" data-act="logout">Keluar</button>
    </div></main>${tabbar("profil")}`;
  }

  function viewOverlay(ses) {
    if (ui.overlay === "chat") return viewChat(ses);
    if (ui.overlay === "notif") return viewNotif(ses);
    if (ui.overlay === "tiket") return viewTiket();
    if (ui.overlay === "rekam") {
      const records = patient() ? KG.recordsFor(patient().id) : [];
      return `${pageHeader("Rekam medis", true)}<main data-scroll><div class="stack">${records.map(recordCard).join("") || `<p class="empty">Belum ada rekam medis.</p>`}</div></main>`;
    }
    if (ui.overlay === "record") return viewRecord(ses);
    if (ui.overlay === "edit") {
      const person = patient();
      return `${pageHeader("Ubah profil", true)}<main data-scroll><form class="stack" data-form="profile">
        <label class="field">Nama<input name="name" required value="${KG.esc(person?.name || "")}"></label>
        <label class="field">Ponsel<input name="phone" required value="${KG.esc(person?.phone || "")}"></label>
        <button class="btn btn-primary" type="submit">Simpan</button>
      </form></main>`;
    }
    if (ui.overlay === "faq") {
      return `${pageHeader("FAQ", true)}<main data-scroll><div class="stack">
        <details class="card" open><summary><strong>Kapan nomor antrean terbit?</strong></summary><p>Saat check-in di hari kunjungan, bukan saat reservasi.</p></details>
        <details class="card"><summary><strong>Apa beda antrean A dan P?</strong></summary><p>P adalah antrean member dan dipanggil lebih dulu. A adalah antrean umum.</p></details>
        <details class="card"><summary><strong>Bisakah punya dua reservasi?</strong></summary><p>Tidak. Selesaikan atau batalkan reservasi yang masih aktif.</p></details>
      </div></main>`;
    }
    if (ui.overlay === "about") {
      return `${pageHeader("Tentang klinik", true)}<main data-scroll><article class="card stack"><img class="mark" src="assets/logo-klinik-gigi-2000-tiga.png" alt=""><h2>Klinik Gigi 2000 Tiga</h2><p>Enam cabang. Reservasi Umum, Ortho, dan Implan tidak dipungut biaya. Jam praktik mengikuti hari kunjungan.</p></article></main>`;
    }
    return "";
  }

  function viewChat(ses) {
    const person = patient();
    if (!person) {
      return `${pageHeader("Chat admin", true)}<main><div class="empty"><p class="empty-title">Masuk untuk mengobrol</p><p>Tamu tanpa akun belum memiliki kotak pesan.</p></div></main>`;
    }
    const messages = KG.chats(person.id).map((msg) => `<div class="bubble${msg.fromStaff ? "" : " mine"}"><p class="who">${KG.esc(msg.sender)}</p><p>${KG.esc(msg.text)}</p><p class="small muted">${KG.esc(KG.fmtTime(msg.at))}</p></div>`).join("");
    return `${pageHeader("Chat admin", true)}<main data-scroll><div class="thread">${messages || `<p class="muted">Belum ada pesan.</p>`}</div></main>
      <form class="chat-form" data-form="chat" style="padding:12px 16px;background:var(--surface);border-top:1px solid var(--border)">
        <label class="field grow">Pesan<textarea id="chatbox" name="text" required>${KG.esc(ui.chatDraft)}</textarea></label>
        <button class="btn btn-primary" type="submit">Kirim</button>
      </form>`;
  }

  function viewNotif(ses) {
    const person = patient();
    const items = person ? KG.pushesFor(person) : [];
    const active = person ? KG.activeReservation(person.id) : null;
    return `${pageHeader("Notifikasi", true)}<main data-scroll><div class="stack">
      ${active && KG.isToday(active.at) ? KG.banner("brand", "Kunjungan hari ini", `${KG.branch(active.branchId)?.name || ""} · ${active.code}`) : ""}
      ${items.map((push) => `<article class="card"><h2>${KG.esc(push.title)}</h2><p>${KG.esc(push.body)}</p><p class="small muted">${KG.esc(KG.fmtDate(push.at, true))} · ${KG.esc(push.author)}</p></article>`).join("") || `<p class="empty">Belum ada notifikasi.</p>`}
    </div></main>`;
  }

  function viewTiket() {
    const ticket = KG.ticket(ui.ticketId);
    if (!ticket) return `${pageHeader("Tiket antrean", true)}<main><p class="empty">Tiket tidak ditemukan.</p></main>`;
    const res = KG.reservations().find((item) => item.id === ticket.reservationId);
    const ahead = KG.peopleAhead(ticket);
    const record = KG.recordForTicket(ticket.id);
    let note = "";
    if (ticket.status === "waiting") note = ahead === 0 ? "Anda berikutnya." : `${ahead} antrean lagi sebelum Anda. Perkiraan ± ${ahead * 12} menit.`;
    if (ticket.status === "called") note = `Silakan menuju ${KG.roomName(ticket.branchId, ticket.doctorId)}.`;
    if (ticket.status === "serving") note = "Sedang diperiksa.";
    if (ticket.status === "done") note = "Pemeriksaan selesai.";
    if (ticket.status === "skipped") note = "Antrean dilewati. Hubungi resepsionis bila Anda sudah di klinik.";
    return `${pageHeader("Tiket antrean", true)}<main data-scroll><article class="pass">
      <div class="pass-top">
        <p class="small muted">${KG.esc(KG.branch(ticket.branchId)?.name || "")} · ${ticket.priority ? "Antrean prioritas" : "Antrean umum"}</p>
        <p class="queue-code">${KG.esc(ticket.code)}</p>
        <div class="center">${KG.badge(ticket.status)}</div>
        <p class="center" style="margin-top:8px">${KG.esc(note)}</p>
      </div>
      <div class="tear"></div>
      <div class="pass-bottom stack">
        <p>${KG.esc(res?.code || "")} · ${KG.esc(KG.service(res?.serviceId)?.name || "")}</p>
        <p class="small muted">${KG.esc(KG.doctor(ticket.doctorId)?.name || "Menunggu ruang")}</p>
        ${KG.qrMark(ticket.code)}
        <p class="center small muted">Tunjukkan nomor ini ke dokter.</p>
        ${record ? `<button class="btn btn-primary btn-block" type="button" data-act="open-record" data-id="${record.id}">Lihat hasil pemeriksaan</button>` : ""}
      </div>
    </article></main>`;
  }

  function shell() {
    const ses = current();
    if (!ses) return `<div class="app auth">${authView()}</div>`;
    if (ui.overlay) return `<div class="app">${viewOverlay(ses)}</div>`;
    const pages = { beranda: viewBeranda, cabang: viewCabang, reservasi: viewReservasi, aktivitas: viewAktivitas, profil: viewProfil };
    const view = pages[ui.tab] || viewBeranda;
    return `<div class="app">${view(ses)}</div>`;
  }

  function modalHtml() {
    const item = ui.modal;
    if (!item) return "";
    if (item.type === "confirm") {
      return `<div class="sheet"><h2>${KG.esc(item.title)}</h2><p>${KG.esc(item.text)}</p><button class="btn btn-danger btn-block" type="button" data-act="${item.act}" data-id="${KG.esc(item.id)}">Ya, batalkan</button><button class="btn btn-line btn-block" type="button" data-act="close-modal">Tidak</button></div>`;
    }
    return "";
  }

  let rendering = false;
  let storePaint = 0;
  function render(opts = {}) {
    cancelAnimationFrame(storePaint);
    const first = !render.ready;
    render.ready = true;
    const motion = opts.motion || (ui.keepScroll || first ? "none" : "fade");
    const apply = () => {
      rendering = true;
      const focus = document.activeElement;
      const remembered = focus && focus.id && app.contains(focus) ? { id: focus.id, start: focus.selectionStart, end: focus.selectionEnd } : null;
      const scroller = app.querySelector("[data-scroll]");
      const top = scroller ? scroller.scrollTop : 0;
      app.innerHTML = shell();
      if (ui.modal) {
        modal.className = "";
        modal.innerHTML = modalHtml();
        if (!modal.open) modal.showModal();
      } else if (modal.open) modal.close();
      if (!ui.modal && remembered) {
        const el = document.getElementById(remembered.id);
        if (el) {
          el.focus();
          if (typeof remembered.start === "number" && el.setSelectionRange) {
            try { el.setSelectionRange(remembered.start, remembered.end); } catch { /* date inputs */ }
          }
        }
      }
      const next = app.querySelector("[data-scroll]");
      if (next && ui.keepScroll) next.scrollTop = top;
      ui.keepScroll = false;
      rendering = false;
    };
    KG.play(motion, apply, motion === "forward" || motion === "back");
  }

  function goTab(tab) {
    const order = TABS.map(([id]) => id);
    const from = order.indexOf(ui.tab);
    const to = order.indexOf(tab);
    const leaving = Boolean(ui.overlay || ui.branchId || ui.lookId);
    const motion = leaving ? "back" : to === from ? "none" : to < from ? "back" : "forward";
    ui.tab = tab;
    ui.overlay = null;
    ui.branchId = null;
    ui.lookId = null;
    ui.showWalkin = false;
    ui.error = "";
    if (tab === "reservasi") {
      const ses = current();
      ui.step = 0;
      ui.draft = prefill(ses);
    }
    history.replaceState(null, "", `#${tab}`);
    render({ motion });
  }

  function onAct(btn) {
    const act = btn.dataset.act;
    const ses = current();
    ui.error = "";
    if (act === "fill") {
      const user = document.getElementById("user");
      const pass = document.getElementById("pass");
      if (user && pass) {
        user.value = btn.dataset.user;
        pass.value = "demo123";
        user.focus();
      }
      return;
    }
    if (act === "show-login") { ui.auth = "masuk"; render({ motion: "back" }); return; }
    if (act === "show-register") { ui.auth = "daftar"; render({ motion: "forward" }); return; }
    if (act === "guest") {
      setSession({ guest: true, patientId: null, name: "Tamu", tier: "umum" });
      goTab("beranda");
      return;
    }
    if (act === "logout") { setSession(null); ui.overlay = null; render({ motion: "back" }); return; }
    if (act === "tab") { goTab(btn.dataset.tab); return; }
    if (act === "back") {
      if (ui.modal) { ui.modal = null; render({ motion: "none" }); return; }
      if (ui.overlay === "record") { ui.overlay = "rekam"; render({ motion: "back" }); return; }
      if (ui.overlay) { ui.overlay = null; render({ motion: "back" }); return; }
      if (ui.showWalkin) { ui.showWalkin = false; render({ motion: "back" }); return; }
      if (ui.lookId) { ui.lookId = null; render({ motion: "back" }); return; }
      if (ui.branchId) { ui.branchId = null; render({ motion: "back" }); return; }
      if (ui.tab === "reservasi" && ui.step > 0) { ui.step -= 1; render({ motion: "back" }); return; }
      return;
    }
    if (act === "branch") { ui.branchId = btn.dataset.id; ui.overlay = null; render({ motion: "forward" }); return; }
    if (act === "start-reserve") { goTab("reservasi"); return; }
    if (act === "reserve-service") {
      goTab("reservasi");
      ui.draft.serviceId = btn.dataset.id;
      ui.step = 0;
      render();
      return;
    }
    if (act === "reserve-branch") {
      goTab("reservasi");
      ui.draft.branchId = btn.dataset.id;
      ui.step = 1;
      render();
      return;
    }
    if (act === "pick") {
      ui.draft[btn.dataset.key] = btn.dataset.id;
      ui.step += 1;
      render({ motion: "forward" });
      return;
    }
    if (act === "confirm-reserve") {
      const result = KG.createReservation({
        patientId: ses?.patientId || null,
        inline: !ses?.patientId,
        branchId: ui.draft.branchId,
        serviceId: ui.draft.serviceId,
        doctorId: ui.draft.doctorId,
        date: ui.draft.date,
        member: ses?.tier === "member",
        name: ui.draft.name,
        phone: ui.draft.phone,
      });
      if (!result.ok) { ui.error = result.error; render(); return; }
      if (ses?.guest) setSession({ ...ses, patientId: result.patientId, name: ui.draft.name, phone: ui.draft.phone });
      KG.toast(`Reservasi ${result.reservation.code} terjadwal.`);
      ui.step = 0;
      render();
      return;
    }
    if (act === "checkin") {
      const result = KG.checkIn(btn.dataset.id);
      if (!result.ok) { KG.toast(result.error); return; }
      ui.ticketId = result.ticket.id;
      ui.overlay = "tiket";
      render({ motion: "forward" });
      return;
    }
    if (act === "open-ticket") { ui.ticketId = btn.dataset.id; ui.overlay = "tiket"; render({ motion: "forward" }); return; }
    if (act === "open-res") {
      ui.tab = "reservasi";
      ui.lookId = btn.dataset.id;
      ui.overlay = null;
      history.replaceState(null, "", "#reservasi");
      render();
      return;
    }
    if (act === "ask-cancel") {
      ui.modal = { type: "confirm", title: "Batalkan reservasi?", text: "Reservasi terjadwal akan dibatalkan.", act: "confirm-cancel", id: btn.dataset.id };
      render();
      return;
    }
    if (act === "confirm-cancel") {
      const result = KG.cancelReservation(btn.dataset.id);
      ui.modal = null;
      KG.toast(result.ok ? "Reservasi dibatalkan." : result.error);
      render();
      return;
    }
    if (act === "close-modal") { ui.modal = null; render(); return; }
    if (act === "chat") {
      ui.overlay = "chat";
      if (ses?.patientId) KG.markThread(ses.patientId, false);
      render({ motion: "forward" });
      return;
    }
    if (act === "notif") {
      ui.overlay = "notif";
      if (ses?.patientId) KG.markPushesRead(ses.patientId);
      render({ motion: "forward" });
      return;
    }
    if (act === "overlay") { ui.overlay = btn.dataset.id; render({ motion: "forward" }); return; }
    if (act === "open-record") { ui.recordId = btn.dataset.id; ui.overlay = "record"; render({ motion: "forward" }); return; }
    if (act === "filter") { ui.filter = btn.dataset.id; render(); return; }
    if (act === "show-walkin") { ui.showWalkin = true; render({ motion: "forward" }); return; }
  }

  document.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-act]");
    if (!btn) return;
    if (!app.contains(btn) && !modal.contains(btn)) return;
    onAct(btn);
  });

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (!app.contains(form)) return;
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    const ses = current();
    if (form.dataset.form === "login") {
      const result = KG.loginPatient(data.username, data.password);
      if (!result.ok) { ui.error = result.error; render(); return; }
      setSession(result.session);
      ui.error = "";
      goTab("beranda");
      return;
    }
    if (form.dataset.form === "register") {
      const result = KG.registerPatient(data);
      if (!result.ok) { ui.error = result.error; render(); return; }
      setSession(result.session);
      goTab("beranda");
      return;
    }
    if (form.dataset.form === "identity") {
      ui.draft.name = data.name;
      ui.draft.phone = data.phone;
      ui.step += 1;
      render();
      return;
    }
    if (form.dataset.form === "profile") {
      const result = KG.updatePatient(ses.patientId, data);
      if (!result.ok) { KG.toast(result.error); return; }
      setSession({ ...ses, name: result.patient.name, phone: result.patient.phone });
      ui.overlay = null;
      KG.toast("Profil disimpan.");
      render();
      return;
    }
    if (form.dataset.form === "chat") {
      const person = patient();
      if (!person) return;
      KG.addChat(person.id, false, person.name, data.text);
      ui.chatDraft = "";
      render();
      return;
    }
    if (form.dataset.form === "walkin") {
      const person = patient();
      const result = KG.walkIn({
        branchId: data.branchId,
        serviceId: data.serviceId,
        patientId: person?.id || null,
        name: person?.name || data.name,
        phone: person?.phone || data.phone,
        member: ses?.tier === "member",
      });
      if (!result.ok) { ui.error = result.error; render(); return; }
      if (ses?.guest) setSession({ ...ses, patientId: result.patientId, name: data.name || ses.name, phone: data.phone || ses.phone });
      ui.overlay = "tiket";
      ui.ticketId = result.ticket.id;
      KG.toast(`Nomor antrean ${result.ticket.code}.`);
      render();
    }
  });

  app.addEventListener("input", (event) => {
    const target = event.target;
    if (target.id === "q") {
      ui.q = target.value;
      ui.keepScroll = true;
      render();
    }
    if (target.id === "chatbox") ui.chatDraft = target.value;
  });

  modal.addEventListener("close", () => {
    if (rendering) return;
    ui.modal = null;
  });
  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      ui.modal = null;
      modal.close();
    }
  });

  KG.on(() => {
    cancelAnimationFrame(storePaint);
    storePaint = requestAnimationFrame(() => render({ motion: "none" }));
  });
  render();
})();
