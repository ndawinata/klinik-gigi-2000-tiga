/* Clinic web: branch admin, organization admin, and doctor room. */
(function () {
  const app = document.getElementById("app");
  const modal = document.getElementById("modal");
  const KEY = "kg-klinik";
  const NAV = [
    ["dashboard", "Dashboard", "grid"],
    ["reservasi", "Reservasi", "cal"],
    ["checkin", "Check-in", "check"],
    ["antrean", "Antrean", "ticket"],
    ["denah", "Denah Klinik", "map"],
    ["pasien", "Pasien", "users"],
    ["member", "Member", "star"],
    ["dokter", "Dokter & Jadwal", "steth"],
    ["layanan", "Layanan", "plus"],
    ["pengaturan", "Pengaturan Cabang", "pin"],
    ["push", "Push Notifikasi", "mega"],
    ["chat", "Chat Pasien", "chat"],
    ["teknis", "Bantuan Teknis", "tool"],
    ["setuju", "Persetujuan", "clip"],
  ];
  const TEMPLATES = {
    service_general: {
      complaint: "Gigi terasa ngilu saat makan dingin.",
      diagnosis: "Karies dentin gigi 36.",
      treatment: "Penambalan komposit gigi 36.",
      advice: "Hindari makanan lengket selama 24 jam. Sikat gigi dua kali sehari.",
      findings: [{ tooth: 36, condition: "caries", note: "Karies dentin" }],
    },
    service_orthodontics: {
      complaint: "Kontrol rutin behel.",
      diagnosis: "Perawatan ortodonti berjalan baik.",
      treatment: "Penggantian karet dan aktivasi kawat.",
      advice: "Hindari makanan keras. Kontrol 4 minggu lagi.",
      findings: [{ tooth: 11, condition: "bracket", note: "" }, { tooth: 21, condition: "bracket", note: "" }],
    },
    service_implant: {
      complaint: "Kontrol pasca pemasangan implan.",
      diagnosis: "Implan stabil, jaringan sekitar tenang.",
      treatment: "Pembersihan area implan dan evaluasi oklusi.",
      advice: "Jaga kebersihan area implan. Kontrol sesuai jadwal.",
      findings: [],
    },
  };

  const ui = {
    page: "dashboard",
    q: "",
    filter: "all",
    resId: null,
    patientId: null,
    thread: null,
    nav: false,
    exam: {},
    examFor: null,
    profile: false,
    error: "",
    modal: null,
  };
  const hash = location.hash.slice(1);
  if (NAV.some(([id]) => id === hash)) ui.page = hash;

  function session() {
    try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch { return null; }
  }
  function setSession(value) {
    if (!value) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, JSON.stringify(value));
  }
  function branchId() { return session()?.branchId; }
  function isOrg() { return session()?.role === "org"; }

  function peopleName(id, fallback) { return KG.displayName(id, fallback); }
  function svcName(id) { return KG.service(id)?.name || "—"; }
  function docName(id) { return KG.doctor(id)?.name || "Belum ditentukan"; }

  function todayReservations() {
    return KG.reservations().filter((res) => res.branchId === branchId() && KG.isToday(res.at));
  }

  function loginView() {
    return `<div class="login-split">
      <section class="login-photo">
        <img class="cover" src="assets/admin_login.jpg" alt="Ruang tunggu klinik">
        <div class="caption"><img src="assets/logo-klinik-gigi-2000-tiga.png" alt=""><h1>Web Klinik</h1><p>Admin cabang, admin organisasi, dan dokter.</p></div>
      </section>
      <section class="login-panel">
        <div class="login-card">
          <div class="spread"><p class="eyebrow">Masuk</p>${themeToggle()}</div>
          <h2>Klinik Gigi 2000 Tiga</h2>
          <form class="stack" data-form="login">
            <label class="field">Username<input id="user" name="username" required autocomplete="username" spellcheck="false"></label>
            <label class="field">Kata sandi<input id="pass" name="password" type="password" required autocomplete="current-password"></label>
            ${ui.error ? `<p class="form-error" role="alert">${KG.esc(ui.error)}</p>` : ""}
            <button class="btn btn-primary" type="submit">Masuk</button>
          </form>
          <aside class="login-note" aria-label="Akun demo">
            <p class="login-note-title">Akun demo</p>
            ${[["admin.serpong", "Admin Serpong"], ["admin.pusat", "Admin pusat"], ["dokter.arief", "drg. Arief"], ["dokter.nadia", "drg. Nadia"]].map(([user, label]) => `<button type="button" class="login-cred" data-act="fill" data-user="${user}"><span>${label}</span><span class="cred">${user} / demo123</span></button>`).join("")}
            <p class="small muted">Ketuk akun untuk mengisi form. Dokter lain memakai pola yang sama, kata sandi demo123.</p>
          </aside>
          <p class="small"><a href="index.html">Beranda demo</a> · <a href="pasien.html">Aplikasi pasien</a></p>
        </div>
      </section>
    </div>`;
  }

  function menuPop(ses) {
    return `<details class="menu">
      <summary>${KG.esc(ses.name)}</summary>
      <div class="menu-pop">
        <a href="index.html">Situs demo</a>
        <a href="pasien.html">Aplikasi pasien</a>
        <button type="button" data-act="reset">Reset data demo</button>
        <button type="button" data-act="logout">Keluar</button>
      </div>
    </details>`;
  }

  function topbar(ses, title) {
    const branches = ses.role === "doctor"
      ? KG.branches().filter((b) => KG.doctor(ses.doctorId)?.branchIds.includes(b.id))
      : KG.branches();
    const canSwitch = ses.role === "org" || (ses.role === "doctor" && branches.length > 1);
    return `<header class="top">
      <button class="icon-btn only-mobile" type="button" data-act="nav" aria-label="Menu">${KG.icon("grid")}</button>
      <div class="grow"><strong>${KG.esc(title)}</strong><p class="small muted">${KG.esc(KG.branch(branchId())?.name || "")} · ${KG.esc(KG.fmtDate(new Date()))}</p></div>
      ${canSwitch ? `<label class="field" style="min-width:min(100%, 11rem)">Cabang<select id="branch">${branches.map((b) => `<option value="${b.id}" ${b.id === branchId() ? "selected" : ""}>${KG.esc(b.name)}</option>`).join("")}</select></label>` : ""}
      <div class="top-tools">${themeToggle()}${menuPop(ses)}</div>
    </header>`;
  }

  function side(ses) {
    const chat = KG.unreadInbox(isOrg() ? null : branchId());
    const pending = KG.requestsFor(branchId(), isOrg()).filter((req) => req.status === "pending").length;
    return `${ui.nav ? `<button class="backdrop" type="button" data-act="nav-close" aria-label="Tutup menu"></button>` : ""}
    <aside class="side${ui.nav ? " open" : ""}">
      <div class="brand"><img src="assets/logo-klinik-gigi-2000-tiga.png" alt=""><span>Web Klinik</span></div>
      ${NAV.map(([id, label, ico]) => {
        const count = id === "chat" ? chat : id === "setuju" ? pending : 0;
        return `<button class="nav-btn" type="button" data-act="go" data-page="${id}" ${ui.page === id ? 'aria-current="page"' : ""}>${KG.icon(ico)}<span>${label}</span>${count ? `<span class="nav-count">${count}</span>` : ""}</button>`;
      }).join("")}
    </aside>`;
  }

  function frame(ses, title, body) {
    return `<div class="shell">${side(ses)}<div class="workspace">${topbar(ses, title)}<main class="content" data-scroll>${body}</main></div></div>`;
  }

  function stat(label, value, note, page) {
    return `<button class="stat" type="button" data-act="go" data-page="${page}"><span>${KG.esc(label)}</span><b>${value}</b><span>${KG.esc(note)}</span></button>`;
  }

  function viewDashboard(ses) {
    const today = todayReservations();
    const queue = KG.queue(branchId());
    const running = queue.filter((t) => ["waiting", "called", "serving"].includes(t.status)).length;
    const latest = KG.reservations().filter((res) => res.branchId === branchId()).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
    return `<div class="stack">
      <div class="spread"><div><h1>Dashboard operasional</h1><p class="muted">${KG.esc(KG.greeting())}, ${KG.esc(ses.role === "org" ? "Admin Organisasi" : "Admin Cabang")}. Nomor antrean terbit setelah check-in.</p></div>
        <div class="actions"><button class="btn btn-line" type="button" data-act="go" data-page="checkin">Walk-in</button><button class="btn btn-primary" type="button" data-act="go" data-page="checkin">Check-in</button></div>
      </div>
      <div class="stats">
        ${stat("Reservasi hari ini", today.length, "Semua status", "reservasi")}
        ${stat("Terjadwal", today.filter((r) => r.status === "scheduled").length, "Belum check-in", "checkin")}
        ${stat("Sudah check-in", today.filter((r) => r.status === "checked_in" || r.status === "done").length, "Tiket terbit", "antrean")}
        ${stat("Antrean berjalan", running, "Menunggu, dipanggil, dilayani", "antrean")}
        ${stat("Tidak hadir", today.filter((r) => r.status === "no_show").length, "Ditandai manual", "reservasi")}
      </div>
      <section class="card"><h2>Reservasi terbaru</h2><div class="list" style="margin-top:10px">${latest.map(resButton).join("") || `<p class="muted">Belum ada.</p>`}</div></section>
    </div>`;
  }

  function resButton(res) {
    const ticket = KG.ticketFor(res.id);
    return `<button class="item" type="button" data-act="open-res" data-id="${res.id}" ${ui.resId === res.id ? 'aria-current="true"' : ""}>
      <span><strong>${KG.esc(res.code)}</strong><br><span class="small muted">${KG.esc(peopleName(res.patientId, res.name))}</span></span>
      <span>${KG.esc(svcName(res.serviceId))}<br><span class="small muted">${KG.esc(docName(res.doctorId))}</span></span>
      <span class="small">${KG.esc(KG.fmtDate(res.at, true))}<br>${KG.esc(KG.fmtTime(res.at))}</span>
      ${KG.badge(ticket ? ticket.status : res.status)}
    </button>`;
  }

  function resDetail(res) {
    if (!res) return `<aside class="card"><p class="muted">Pilih reservasi untuk melihat detail.</p></aside>`;
    const ticket = KG.ticketFor(res.id);
    const logs = KG.logsFor(res.id);
    return `<aside class="card stack">
      <div class="spread"><h2>${KG.esc(res.code)}</h2><button class="icon-btn" type="button" data-act="close-res" aria-label="Tutup">${KG.icon("x")}</button></div>
      ${KG.badge(ticket ? ticket.status : res.status)}
      <p><strong>${KG.esc(peopleName(res.patientId, res.name))}</strong><br><span class="small muted">${KG.esc(KG.patient(res.patientId)?.phone || res.phone || "")}</span></p>
      <p>${KG.esc(svcName(res.serviceId))} · ${KG.esc(docName(res.doctorId))}</p>
      <p class="small muted">${KG.esc(KG.visitLabel(res.at))}</p>
      ${ticket ? `<p>Antrean <strong>${KG.esc(ticket.code)}</strong> · ${KG.esc(KG.statusLabel(ticket.status))}</p>` : ""}
      <div class="actions">
        ${res.status === "scheduled" && KG.isToday(res.at) ? `<button class="btn btn-primary" type="button" data-act="checkin" data-id="${res.id}">Check-in</button>` : ""}
        ${res.status === "scheduled" ? `<button class="btn btn-line" type="button" data-act="cancel" data-id="${res.id}">Batalkan</button>` : ""}
        ${res.status === "scheduled" && KG.isToday(res.at) ? `<button class="btn btn-line" type="button" data-act="noshow" data-id="${res.id}">Tidak hadir</button>` : ""}
      </div>
      <h3>Riwayat</h3>
      ${logs.map((entry) => `<p class="small"><span class="muted">${KG.esc(KG.fmtTime(entry.at))}</span> ${KG.esc(entry.text)}</p>`).join("") || `<p class="small muted">Belum ada catatan perubahan.</p>`}
    </aside>`;
  }

  function viewReservasi() {
    const q = ui.q.trim().toLowerCase();
    let list = KG.reservations().filter((res) => res.branchId === branchId());
    if (ui.filter === "today") list = list.filter((res) => KG.isToday(res.at));
    if (ui.filter === "scheduled") list = list.filter((res) => res.status === "scheduled");
    if (ui.filter === "done") list = list.filter((res) => res.status === "done");
    if (q) list = list.filter((res) => `${res.code} ${res.name} ${peopleName(res.patientId, "")}`.toLowerCase().includes(q));
    list.sort((a, b) => b.at.localeCompare(a.at));
    const selected = list.find((res) => res.id === ui.resId) || KG.reservations().find((res) => res.id === ui.resId);
    return `<div class="stack">
      <div class="spread"><h1>Reservasi</h1><button class="btn btn-line" type="button" data-act="modal" data-id="wa">Input reservasi WhatsApp</button></div>
      <div class="spread">
        <label class="field grow">Cari<input id="q" type="search" value="${KG.esc(ui.q)}" placeholder="Nama atau kode"></label>
        <div class="seg">${[["all", "Semua"], ["today", "Hari ini"], ["scheduled", "Terjadwal"], ["done", "Selesai"]].map(([id, label]) => `<button type="button" data-act="filter" data-id="${id}" aria-pressed="${ui.filter === id}">${label}</button>`).join("")}</div>
      </div>
      <div class="split"><div class="list">${list.slice(0, 40).map(resButton).join("") || `<p class="empty">Tidak ada reservasi.</p>`}</div>${resDetail(selected)}</div>
    </div>`;
  }

  function viewCheckin() {
    const waiting = todayReservations().filter((res) => res.status === "scheduled");
    return `<div class="stack">
      <h1>Check-in</h1>
      <div class="split">
        <section class="stack"><h2>Reservasi hari ini</h2>${waiting.map((res) => `<article class="card spread"><div><strong>${KG.esc(peopleName(res.patientId, res.name))}</strong><p class="small muted">${KG.esc(res.code)} · ${KG.esc(svcName(res.serviceId))}</p></div><button class="btn btn-primary" type="button" data-act="checkin" data-id="${res.id}">Check-in</button></article>`).join("") || `<p class="empty">Semua reservasi hari ini sudah diproses.</p>`}</section>
        <form class="card stack" data-form="walkin"><h2>Walk-in</h2>
          <label class="field">Nama<input name="name" required></label>
          <label class="field">Ponsel<input name="phone" required inputmode="tel"></label>
          <label class="field">Layanan<select name="serviceId" required><option value="">Pilih</option>${KG.services().map((svc) => `<option value="${svc.id}">${KG.esc(svc.name)}</option>`).join("")}</select></label>
          <label class="check"><input type="checkbox" name="member"> Pasien member (antrean prioritas)</label>
          ${ui.error ? `<p class="form-error" role="alert">${KG.esc(ui.error)}</p>` : ""}
          <button class="btn btn-primary" type="submit">Terbitkan nomor</button>
        </form>
      </div>
      ${ui.modal?.type === "printed" ? "" : ""}
    </div>`;
  }

  function viewAntrean() {
    const queue = KG.queue(branchId());
    const counts = ["waiting", "called", "serving", "done", "skipped"].map((status) => `<article class="count-card"><span>${KG.esc(KG.statusLabel(status))}</span><strong>${queue.filter((t) => t.status === status).length}</strong></article>`);
    return `<div class="stack">
      <div class="spread"><h1>Antrean</h1><button class="btn btn-line" type="button" data-act="screen">${KG.icon("mega")} Mode layar</button></div>
      <div class="stats" style="grid-template-columns:repeat(5,1fr)">${counts.join("")}</div>
      <div class="list">${queue.map(ticketRow).join("") || `<p class="empty">Belum ada tiket hari ini.</p>`}</div>
    </div>`;
  }

  function ticketRow(ticket) {
    const next = { waiting: ["Panggil", "called"], called: ["Mulai layani", "serving"], serving: ["Selesaikan", "done"], skipped: ["Kembalikan", "waiting"] }[ticket.status];
    return `<article class="card queue-card">
      <div><strong class="queue-no">${KG.esc(ticket.code)}</strong> ${ticket.priority ? `<span class="badge tone-brand">Prioritas</span>` : ""}<p>${KG.esc(peopleName(ticket.patientId))} · ${KG.esc(docName(ticket.doctorId))}</p><p class="small muted">${KG.roomName(ticket.branchId, ticket.doctorId)}</p></div>
      <div class="actions">${KG.badge(ticket.status)}${next ? `<button class="btn btn-primary" type="button" data-act="queue" data-id="${ticket.id}" data-next="${next[1]}">${next[0]}</button>` : ""}${ticket.status === "waiting" || ticket.status === "called" ? `<button class="btn btn-line" type="button" data-act="queue" data-id="${ticket.id}" data-next="skipped">Lewati</button>` : ""}</div>
    </article>`;
  }

  function viewDenah() {
    const rooms = KG.rooms(branchId());
    return `<div class="stack"><h1>Denah klinik</h1><p class="muted">Ketersediaan ruang dan jumlah yang menunggu. Tidak menampilkan nama pasien.</p>
      <div class="room-grid">${rooms.map((room) => `<article class="room ${room.mode}"><strong>${KG.esc(room.name)}</strong><p>${room.doctor ? KG.esc(room.doctor.name) : "Antrean berikutnya"}</p><p class="small muted">${room.mode === "tunggu" ? `${room.waiting} menunggu` : room.mode === "kosong" ? `${room.waiting} menunggu` : `${room.mode}${room.code ? ` · ${room.code}` : ""}`}</p>${room.mode !== "tunggu" ? `<p class="small">${room.waiting} menunggu dokter ini</p>` : ""}</article>`).join("")}</div>
    </div>`;
  }

  function viewPasien() {
    const q = ui.q.trim().toLowerCase();
    let list = KG.patients().filter((p) => KG.reservations().some((r) => r.patientId === p.id && r.branchId === branchId()) || KG.queue(branchId()).some((t) => t.patientId === p.id));
    if (!q) list = list.slice(0, 30);
    else list = KG.patients().filter((p) => `${p.name} ${p.phone}`.toLowerCase().includes(q));
    const selected = KG.patient(ui.patientId);
    return `<div class="split">
      <div class="stack"><h1>Pasien</h1><label class="field">Cari<input id="q" type="search" value="${KG.esc(ui.q)}" placeholder="Nama"></label>
        <div class="list">${list.map((p) => `<button class="item simple" type="button" data-act="open-patient" data-id="${p.id}" ${p.id === ui.patientId ? 'aria-current="true"' : ""}><span><strong>${KG.esc(p.name)}</strong><br><span class="small muted">${KG.esc(KG.maskPhone(p.phone))} · ${p.tier === "member" ? "Member" : "Umum"}</span></span>${KG.icon("chev")}</button>`).join("")}</div>
      </div>
      <aside class="card stack">${selected ? patientDetail(selected) : `<p class="muted">Pilih pasien.</p>`}</aside>
    </div>`;
  }

  function patientDetail(p) {
    const records = KG.recordsFor(p.id);
    const visits = KG.reservations().filter((r) => r.patientId === p.id);
    const latest = records[0];
    return `<h2>${KG.esc(p.name)}</h2><p class="small muted">${KG.esc(p.phone)} · ${p.tier === "member" ? `Member ${KG.esc(p.memberNumber || "")}` : "Pasien umum"}</p>
      <h3>Rekam medis</h3>
      ${records.slice(0, 4).map((rec) => `<article class="card"><p class="small muted">${KG.esc(KG.fmtDate(rec.visitAt, true))} · ${KG.esc(docName(rec.doctorId))}</p><p><strong>${KG.esc(rec.diagnosis)}</strong></p><p class="small">${KG.esc(rec.treatment || "")}</p></article>`).join("") || `<p class="muted">Belum ada.</p>`}
      ${latest ? `<form class="stack" data-form="record"><input type="hidden" name="id" value="${latest.id}"><label class="field">Ubah diagnosis terbaru<textarea name="diagnosis" required>${KG.esc(latest.diagnosis)}</textarea></label><button class="btn btn-line" type="submit">Simpan diagnosis</button></form>` : ""}
      <h3>Reservasi</h3>
      ${visits.slice(0, 5).map((res) => `<p class="small">${KG.esc(res.code)} · ${KG.esc(KG.fmtDate(res.at, true))} · ${KG.esc(KG.statusLabel(res.status))}</p>`).join("")}`;
  }

  function viewMember() {
    const members = KG.patients().filter((p) => p.tier === "member");
    return `<div class="stack"><h1>Member</h1><div class="list">${members.map((p) => `<article class="card"><strong>${KG.esc(p.name)}</strong><p class="small muted">${KG.esc(p.memberNumber || "—")} · berlaku s.d. ${KG.esc(p.memberUntil || "—")}</p></article>`).join("")}</div></div>`;
  }

  function viewDokter() {
    const docs = KG.doctors().filter((doc) => isOrg() || doc.branchIds.includes(branchId()));
    return `<div class="stack"><h1>Dokter & jadwal</h1>${docs.map((doc) => `<article class="card doctor-head"><img class="avatar" src="assets/${doc.photo}" alt=""><div class="grow"><strong>${KG.esc(doc.name)}</strong><p class="small muted">${KG.esc(doc.specialty)}</p><p class="small">${KG.shifts(doc.id).map((shift) => `${KG.esc(shift.name)} ${KG.esc(KG.branch(shift.branchId)?.name || "")} ${KG.esc(shift.hours)}`).join(" · ")}</p></div></article>`).join("")}</div>`;
  }

  function viewLayanan() {
    return `<div class="stack"><h1>Layanan</h1>${KG.services().map((svc) => `<article class="card spread"><div><strong>${KG.esc(svc.name)}</strong><p class="small muted">${KG.esc(svc.blurb)}</p></div><img src="assets/${svc.photo}" alt="" width="96" height="64" style="width:96px;height:64px;object-fit:cover;border-radius:12px"></article>`).join("")}</div>`;
  }

  function viewPengaturan() {
    const branch = KG.branch(branchId());
    return `<div class="stack"><h1>Pengaturan cabang</h1><article class="card stack"><h2>${KG.esc(branch.name)}</h2><p>${KG.esc(branch.address)}</p><p class="small muted">WhatsApp ${KG.esc(branch.whatsapp)}</p>${branch.open ? KG.banner("ok", "Cabang buka", "Pasien dapat check-in.") : KG.banner("danger", "Tutup sementara", "Check-in ditolak sampai cabang dibuka kembali.")}<button class="btn ${branch.open ? "btn-line" : "btn-primary"}" type="button" data-act="toggle-open">${branch.open ? "Tutup sementara" : "Buka kembali"}</button></article></div>`;
  }

  function viewPush(ses) {
    const mine = KG.snapshot().pushes.filter((push) => !push.branchId || push.branchId === branchId() || isOrg());
    return `<div class="split">
      <form class="card stack" data-form="push"><h1>Push notifikasi</h1>
        <label class="field">Judul<input name="title" required></label>
        <label class="field">Isi<textarea name="body" required></textarea></label>
        <label class="field">Penerima<select name="audience"><option value="all">Semua</option><option value="member">Member</option><option value="umum">Pasien umum</option><option value="upcoming">Yang punya reservasi aktif</option></select></label>
        <label class="check"><input type="checkbox" name="allbranches" ${isOrg() ? "" : "disabled"}> Kirim ke semua cabang</label>
        <button class="btn btn-primary" type="submit">Kirim sekarang</button>
      </form>
      <div class="stack"><h2>Riwayat</h2>${mine.slice(0, 8).map((push) => `<article class="card"><strong>${KG.esc(push.title)}</strong><p class="small">${KG.esc(push.body)}</p><p class="small muted">${KG.esc(push.author)} · ${KG.esc(KG.fmtDate(push.at, true))}</p></article>`).join("")}</div>
    </div>`;
  }

  function viewChat() {
    const threads = KG.inbox(isOrg() ? null : branchId());
    const active = ui.thread || threads[0] || "";
    const person = KG.patient(active);
    const messages = active ? KG.chats(active) : [];
    return `<div class="split">
      <div class="stack"><h1>Chat pasien</h1><div class="list">${threads.map((thread) => {
        const p = KG.patient(thread);
        const unread = KG.unreadThread(thread, true);
        return `<button class="item simple" type="button" data-act="thread" data-id="${thread}" ${thread === active ? 'aria-current="true"' : ""}><span><strong>${KG.esc(p?.name || "Pasien")}</strong>${unread ? ` <span class="nav-count">${unread}</span>` : ""}</span></button>`;
      }).join("") || `<p class="muted">Belum ada percakapan.</p>`}</div></div>
      <section class="card stack">${person ? `<h2>${KG.esc(person.name)}</h2><div class="thread">${messages.map((msg) => `<div class="bubble${msg.fromStaff ? " mine" : ""}"><p class="who">${KG.esc(msg.sender)}</p><p>${KG.esc(msg.text)}</p></div>`).join("")}</div><form class="chat-form" data-form="chat"><input type="hidden" name="thread" value="${KG.esc(active)}"><label class="field grow">Balasan<textarea name="text" required></textarea></label><button class="btn btn-primary" type="submit">Kirim</button></form>` : `<p class="muted">Pilih percakapan.</p>`}</section>
    </div>`;
  }

  function viewTeknis(ses) {
    const thread = KG.techThread(branchId());
    const messages = KG.chats(thread);
    return `<div class="stack"><h1>Bantuan teknis</h1><article class="card stack"><div class="thread">${messages.map((msg) => `<div class="bubble${msg.fromStaff ? "" : " mine"}"><p class="who">${KG.esc(msg.sender)}</p><p>${KG.esc(msg.text)}</p></div>`).join("")}</div>
      <form class="chat-form" data-form="tech"><label class="field grow">Pesan ke admin teknis<textarea name="text" required></textarea></label><button class="btn btn-primary" type="submit">Kirim</button></form></article></div>`;
  }

  function viewSetuju(ses) {
    const list = KG.requestsFor(branchId(), isOrg());
    return `<div class="stack"><h1>Persetujuan</h1>${list.map((req) => {
      const doc = KG.doctor(req.doctorId);
      return `<article class="card stack"><div class="spread"><strong>${KG.esc(doc?.name || "Dokter")}</strong>${KG.badge(req.status === "pending" ? "waiting" : req.status === "approved" ? "done" : "cancelled")}</div><p>${KG.esc(req.summary)}</p><p class="small">Saat ini: ${KG.esc(req.currentText)}</p><p class="small">Diajukan: ${KG.esc(req.proposedText)}</p>${req.status === "pending" ? `<div class="actions"><button class="btn btn-primary" type="button" data-act="approve" data-id="${req.id}">Setujui</button><button class="btn btn-line" type="button" data-act="reject" data-id="${req.id}">Tolak</button></div>` : `<p class="small muted">${KG.esc(req.decidedBy || "")}</p>`}</article>`;
    }).join("")}</div>`;
  }

  const PAGES = { dashboard: viewDashboard, reservasi: viewReservasi, checkin: viewCheckin, antrean: viewAntrean, denah: viewDenah, pasien: viewPasien, member: viewMember, dokter: viewDokter, layanan: viewLayanan, pengaturan: viewPengaturan, push: viewPush, chat: viewChat, teknis: viewTeknis, setuju: viewSetuju };
  const TITLES = Object.fromEntries(NAV);

  function adminApp(ses) {
    const view = PAGES[ui.page] || viewDashboard;
    return frame(ses, TITLES[ui.page] || "Dashboard", view(ses));
  }

  function doctorApp(ses) {
    if (ui.profile) return doctorProfile(ses);
    const queue = KG.queue(branchId()).filter((t) => ["waiting", "called", "serving"].includes(t.status) && (!t.doctorId || t.doctorId === ses.doctorId));
    const serving = queue.find((t) => t.status === "serving" && t.doctorId === ses.doctorId);
    const selected = KG.ticket(ui.ticketId) || serving;
    if (selected && ui.examFor !== selected.id) {
      ui.exam = {};
      ui.examFor = selected.id;
    }
    return `<div class="shell" style="grid-template-columns:1fr"><div class="workspace">${topbar(ses, "Ruang Dokter")}<main class="content" data-scroll>
      <div class="spread"><div class="doctor-head"><img class="avatar" src="assets/${KG.doctor(ses.doctorId)?.photo || ""}" alt=""><div><h1>${KG.esc(ses.name)}</h1><p class="muted">${KG.esc(KG.doctor(ses.doctorId)?.specialty || "")}</p></div></div><button class="btn btn-line" type="button" data-act="profile">Profil saya</button></div>
      <div class="split">
        <section class="stack"><h2>Antrean untuk Anda</h2>
          <form class="card stack" data-form="scan"><label class="field">Nomor antrean<input name="code" placeholder="mis. A-05" autocomplete="off"></label><div class="actions"><button class="btn btn-primary" type="submit">Pindai</button><button class="btn btn-line" type="button" data-act="scan-next">Ambil antrean berikutnya</button></div>${ui.error ? `<p class="form-error" role="alert">${KG.esc(ui.error)}</p>` : ""}</form>
          ${queue.map((t) => `<button class="item simple" type="button" data-act="select-ticket" data-id="${t.id}" ${selected?.id === t.id ? 'aria-current="true"' : ""}><span><strong>${KG.esc(t.code)}</strong> ${KG.badge(t.status)}<br><span class="small muted">${KG.esc(peopleName(t.patientId))}${t.priority ? " · prioritas" : ""}</span></span></button>`).join("") || `<p class="empty">Tidak ada pasien menunggu.</p>`}
        </section>
        <section class="card stack">${selected && selected.status === "serving" && selected.doctorId === ses.doctorId ? examForm(selected) : `<h2>Pemeriksaan</h2><p class="muted">Pindai nomor antrean pasien. Status berubah menjadi sedang dilayani, dan pasien melihatnya di tiket.</p>`}</section>
      </div>
    </main></div></div>`;
  }

  function examForm(ticket) {
    const res = KG.reservations().find((item) => item.id === ticket.reservationId);
    const exam = ui.exam;
    const history = KG.recordsFor(ticket.patientId).slice(0, 2);
    return `<h2>${KG.esc(ticket.code)} · ${KG.esc(peopleName(ticket.patientId))}</h2>
      <p class="small muted">${KG.esc(svcName(res?.serviceId))} · ${KG.esc(res?.code || "")}</p>
      ${history.length ? `<div class="banner tone-brand"><p class="banner-title">Riwayat</p>${history.map((rec) => `<p class="small">${KG.esc(KG.fmtDate(rec.visitAt, true))}: ${KG.esc(rec.diagnosis)}</p>`).join("")}</div>` : ""}
      <button class="btn btn-line" type="button" data-act="template" data-service="${res?.serviceId || "service_general"}">Isi template ${KG.esc(svcName(res?.serviceId))}</button>
      <form class="stack" data-form="exam">
        <label class="field">Keluhan<textarea name="complaint" data-exam="complaint">${KG.esc(exam.complaint || "")}</textarea></label>
        <label class="field">Diagnosis<textarea name="diagnosis" data-exam="diagnosis" required>${KG.esc(exam.diagnosis || "")}</textarea></label>
        <label class="field">Tindakan<textarea name="treatment" data-exam="treatment">${KG.esc(exam.treatment || "")}</textarea></label>
        <label class="field">Saran<textarea name="advice" data-exam="advice">${KG.esc(exam.advice || "")}</textarea></label>
        <button class="btn btn-primary" type="submit">Selesaikan pemeriksaan</button>
      </form>`;
  }

  function doctorProfile(ses) {
    const doc = KG.doctor(ses.doctorId);
    const pending = KG.snapshot().requests.find((req) => req.doctorId === ses.doctorId && req.status === "pending");
    return `<div class="shell" style="grid-template-columns:1fr"><div class="workspace">${topbar(ses, "Profil saya")}<main class="content stack">
      <button class="btn btn-ghost" type="button" data-act="profile-back">${KG.icon("back")} Kembali ke pemeriksaan</button>
      <article class="card doctor-head"><img class="avatar" src="assets/${doc.photo}" alt=""><div><h1>${KG.esc(doc.name)}</h1><p>${KG.esc(doc.specialty)}</p></div></article>
      <article class="card"><h2>Jadwal praktik</h2>${KG.shifts(doc.id).map((shift) => `<p>${KG.esc(shift.name)} · ${KG.esc(KG.branch(shift.branchId)?.name || "")} · ${KG.esc(shift.hours)}</p>`).join("")}</article>
      ${pending ? KG.banner("warn", "Menunggu persetujuan", pending.summary) : `<form class="card stack" data-form="request"><h2>Ajukan perubahan spesialisasi</h2><label class="field">Spesialisasi baru<input name="specialty" required value="${KG.esc(doc.specialty)}"></label><button class="btn btn-primary" type="submit">Kirim pengajuan</button></form>`}
    </main></div></div>`;
  }

  function modalHtml() {
    const item = ui.modal;
    if (!item) return "";
    if (item.type === "wa") {
      return `<form class="sheet stack" data-form="wa"><h2>Reservasi WhatsApp</h2><label class="field">Nama<input name="name" required></label><label class="field">Ponsel<input name="phone" required></label><label class="field">Layanan<select name="serviceId" required><option value="">Pilih</option>${KG.services().map((svc) => `<option value="${svc.id}">${KG.esc(svc.name)}</option>`).join("")}</select></label><label class="field">Tanggal<input name="date" type="date" required value="${KG.dayKey(new Date())}"></label><button class="btn btn-primary" type="submit">Simpan sebagai terjadwal</button><button class="btn btn-line" type="button" data-act="close-modal">Batal</button></form>`;
    }
    if (item.type === "printed") {
      return `<div class="sheet center"><p class="small muted">Tiket antrean</p><p class="queue-code">${KG.esc(item.code)}</p><p>${KG.esc(item.name)}</p>${KG.qrMark(item.code)}<button class="btn btn-primary" type="button" data-act="close-modal">Tutup</button></div>`;
    }
    if (item.type === "screen") {
      const called = KG.queue(branchId()).filter((t) => t.status === "called" || t.status === "serving");
      return `<div class="sheet"><p class="eyebrow" style="color:white">Ruang tunggu · ${KG.esc(KG.branch(branchId())?.name || "")}</p><h2>Sedang dipanggil</h2>${called.length ? called.map((t) => `<p class="screen-num">${KG.esc(t.code)}</p><p>${KG.esc(KG.roomName(t.branchId, t.doctorId))}</p>`).join("") : `<p class="screen-num">—</p><p>Belum ada panggilan</p>`}<button class="btn btn-line" type="button" data-act="close-modal">Tutup layar</button></div>`;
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
      const remembered = focus && focus.id ? { id: focus.id, start: focus.selectionStart, end: focus.selectionEnd } : null;
      const scroller = document.querySelector("[data-scroll]");
      const top = scroller ? scroller.scrollTop : 0;
      const ses = session();
      app.innerHTML = !ses ? loginView() : ses.role === "doctor" ? doctorApp(ses) : adminApp(ses);
      if (ui.modal) {
        modal.className = ui.modal.type === "screen" ? "screen" : "";
        modal.innerHTML = modalHtml();
        if (!modal.open) modal.showModal();
      } else if (modal.open) modal.close();
      if (!ui.modal && remembered) {
        const el = document.getElementById(remembered.id);
        if (el) {
          el.focus();
          if (typeof remembered.start === "number" && el.setSelectionRange) {
            try { el.setSelectionRange(remembered.start, remembered.end); } catch { /* ignore */ }
          }
        }
      }
      const next = document.querySelector("[data-scroll]");
      if (next && ui.keepScroll) next.scrollTop = top;
      ui.keepScroll = false;
      rendering = false;
    };
    KG.play(motion, apply, motion === "forward" || motion === "back");
  }

  function go(page) {
    const order = NAV.map(([id]) => id);
    const from = order.indexOf(ui.page);
    const to = order.indexOf(page);
    const motion = to === from ? "none" : to < from ? "back" : "forward";
    ui.page = page;
    ui.nav = false;
    ui.error = "";
    history.replaceState(null, "", `#${page}`);
    render({ motion });
  }

  document.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-act]");
    if (!btn) return;
    const ses = session();
    const act = btn.dataset.act;
    if (act === "fill") {
      const user = document.getElementById("user");
      const pass = document.getElementById("pass");
      if (user && pass) { user.value = btn.dataset.user; pass.value = "demo123"; user.focus(); }
      return;
    }
    if (act === "logout") { setSession(null); ui.modal = null; render({ motion: "back" }); return; }
    if (act === "reset") { KG.reset(); ui.modal = null; KG.toast("Data demo dikembalikan ke awal."); render(); return; }
    if (act === "nav") { ui.nav = true; render({ motion: "forward" }); return; }
    if (act === "nav-close") { ui.nav = false; render({ motion: "back" }); return; }
    if (act === "go") { go(btn.dataset.page); return; }
    if (act === "close-modal" || act === "close-res") {
      if (act === "close-res") ui.resId = null;
      ui.modal = null;
      render({ motion: act === "close-modal" ? "none" : "fade" });
      return;
    }
    if (act === "open-res") { ui.resId = btn.dataset.id; ui.page = "reservasi"; render(); return; }
    if (act === "filter") { ui.filter = btn.dataset.id; render(); return; }
    if (act === "open-patient") { ui.patientId = btn.dataset.id; render(); return; }
    if (act === "thread") { ui.thread = btn.dataset.id; KG.markThread(ui.thread, true); render(); return; }
    if (act === "modal") { ui.modal = { type: btn.dataset.id }; render({ motion: "none" }); return; }
    if (act === "screen") { ui.modal = { type: "screen" }; render({ motion: "none" }); return; }
    if (act === "checkin") {
      const result = KG.checkIn(btn.dataset.id);
      if (!result.ok) { KG.toast(result.error); return; }
      ui.modal = { type: "printed", code: result.ticket.code, name: peopleName(result.ticket.patientId) };
      KG.toast(`Tiket ${result.ticket.code} terbit.`);
      render();
      return;
    }
    if (act === "cancel") {
      const result = KG.cancelReservation(btn.dataset.id);
      KG.toast(result.ok ? "Reservasi dibatalkan." : result.error);
      return;
    }
    if (act === "noshow") {
      const result = KG.markNoShow(btn.dataset.id);
      KG.toast(result.ok ? "Ditandai tidak hadir." : result.error);
      return;
    }
    if (act === "queue") {
      const result = KG.queueAct(btn.dataset.id, btn.dataset.next);
      if (!result.ok) KG.toast(result.error);
      return;
    }
    if (act === "toggle-open") {
      const branch = KG.branch(branchId());
      KG.setBranchOpen(branchId(), !branch.open);
      return;
    }
    if (act === "approve" || act === "reject") {
      KG.decideRequest(btn.dataset.id, act === "approve" ? "approved" : "rejected", ses.name);
      KG.toast(act === "approve" ? "Pengajuan disetujui." : "Pengajuan ditolak.");
      return;
    }
    if (act === "profile") { ui.profile = true; render({ motion: "forward" }); return; }
    if (act === "profile-back") { ui.profile = false; render({ motion: "back" }); return; }
    if (act === "select-ticket") { ui.ticketId = btn.dataset.id; ui.error = ""; render(); return; }
    if (act === "template") {
      ui.exam = { ...(TEMPLATES[btn.dataset.service] || TEMPLATES.service_general) };
      render();
      return;
    }
    if (act === "scan-next") {
      const next = KG.queue(branchId()).find((t) => ["waiting", "called"].includes(t.status) && (!t.doctorId || t.doctorId === ses.doctorId));
      if (!next) { ui.error = "Tidak ada antrean yang bisa dipindai."; render(); return; }
      const result = KG.doctorScan(ses.doctorId, branchId(), next.code);
      if (!result.ok) { ui.error = result.error; render(); return; }
      ui.ticketId = result.ticket.id;
      ui.error = "";
      render();
    }
  });

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    const ses = session();
    if (form.dataset.form === "login") {
      const result = KG.loginStaff(data.username, data.password);
      if (!result.ok) { ui.error = result.error; render(); return; }
      setSession(result.session);
      ui.error = "";
      ui.page = "dashboard";
      render();
      return;
    }
    if (form.dataset.form === "walkin") {
      const result = KG.walkIn({ branchId: branchId(), name: data.name, phone: data.phone, serviceId: data.serviceId, member: form.member?.checked });
      if (!result.ok) { ui.error = result.error; render(); return; }
      ui.error = "";
      ui.modal = { type: "printed", code: result.ticket.code, name: data.name };
      form.reset();
      render();
      return;
    }
    if (form.dataset.form === "wa") {
      const result = KG.addWhatsApp({ name: data.name, phone: data.phone, serviceId: data.serviceId, date: data.date, branchId: branchId() });
      ui.modal = null;
      if (!result.ok) { KG.toast(result.error); return; }
      ui.resId = result.reservation.id;
      KG.toast(`Reservasi ${result.reservation.code} terjadwal.`);
      render();
      return;
    }
    if (form.dataset.form === "record") {
      const result = KG.updateRecord(data.id, { diagnosis: data.diagnosis });
      KG.toast(result.ok ? "Diagnosis diperbarui." : result.error);
      return;
    }
    if (form.dataset.form === "push") {
      const result = KG.sendPush({
        title: data.title,
        body: data.body,
        audience: data.audience,
        branchId: form.allbranches?.checked ? null : branchId(),
        author: ses.name,
      });
      if (!result.ok) { KG.toast(result.error); return; }
      form.reset();
      KG.toast("Notifikasi terkirim.");
      render();
      return;
    }
    if (form.dataset.form === "chat") {
      KG.addChat(data.thread, true, ses.name, data.text);
      KG.markThread(data.thread, true);
      render();
      return;
    }
    if (form.dataset.form === "tech") {
      const thread = KG.techThread(branchId());
      KG.addChat(thread, false, ses.name, data.text);
      setTimeout(() => {
        KG.addChat(thread, true, "Admin Teknis", "Baik, laporan diterima. Kami cek dari jarak jauh dan kabari lagi bila perlu tindakan di tempat.");
      }, 700);
      render();
      return;
    }
    if (form.dataset.form === "scan") {
      const result = KG.doctorScan(ses.doctorId, branchId(), data.code);
      if (!result.ok) { ui.error = result.error; render(); return; }
      ui.ticketId = result.ticket.id;
      ui.error = "";
      render();
      return;
    }
    if (form.dataset.form === "exam") {
      const result = KG.completeExam(ses.doctorId, ui.ticketId, { ...ui.exam, ...data, findings: ui.exam.findings || [] });
      if (!result.ok) { ui.error = result.error; KG.toast(result.error); return; }
      ui.ticketId = null;
      ui.exam = {};
      ui.error = "";
      KG.toast("Pemeriksaan selesai dan rekam medis tersimpan.");
      render();
      return;
    }
    if (form.dataset.form === "request") {
      const result = KG.addRequest({ doctorId: ses.doctorId, summary: `Mengubah spesialisasi menjadi ${data.specialty}.`, patch: { specialty: data.specialty } });
      KG.toast(result.ok ? "Pengajuan terkirim ke admin." : result.error);
      render();
    }
  });

  document.addEventListener("input", (event) => {
    const target = event.target;
    if (target.id === "q") { ui.q = target.value; ui.keepScroll = true; render(); }
    if (target.dataset.exam) ui.exam[target.dataset.exam] = target.value;
  });
  document.addEventListener("change", (event) => {
    if (event.target.id === "branch") {
      const ses = session();
      setSession({ ...ses, branchId: event.target.value });
      ui.resId = null;
      ui.thread = null;
      render();
    }
  });
  modal.addEventListener("close", () => { if (!rendering) ui.modal = null; });
  modal.addEventListener("click", (event) => { if (event.target === modal) { ui.modal = null; modal.close(); } });
  KG.on(() => {
    cancelAnimationFrame(storePaint);
    storePaint = requestAnimationFrame(() => render({ motion: "none" }));
  });
  render();
})();
