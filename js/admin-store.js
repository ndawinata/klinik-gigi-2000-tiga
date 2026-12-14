/* Web klinik — logika admin & dokter (port AdminStore). Data bersama ada di db; status sesi per tab. */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, D, IdDate } = KG;
  const V = KG.Validators;
  const st = () => db.s;
  const hhmm = KG.hhmm, WD = KG.weekdayNames;
  const branchName = (id) => KG.branchById(id)?.name || "-";

  KG.ROLE = { branch: "Admin Cabang", organization: "Admin Organisasi", doctor: "Dokter" };
  KG.SPECIALTY = {
    general: ["Dokter gigi umum", ["general"]],
    orthodontics: ["Spesialis ortodonti", ["orthodontics", "general"]],
    prosthodontics: ["Spesialis prostodonti (implan)", ["implant"]],
    oralSurgery: ["Spesialis bedah mulut (implan)", ["implant", "general"]],
  };
  KG.PAGES = {
    dashboard: "Dashboard", reservations: "Reservasi", checkIn: "Check-in", queue: "Antrean", floorPlan: "Denah Klinik",
    patients: "Pasien", members: "Member", doctors: "Dokter & Jadwal", services: "Layanan", settings: "Pengaturan Cabang",
    push: "Push Notifikasi", patientChat: "Chat Pasien", techSupport: "Bantuan Teknis", approvals: "Persetujuan", staff: "Akun Staf",
  };
  const PASS = "demo123";
  KG.REG_CODE = "KG2T-2026";
  const demoAccounts = () => {
    const m = { "admin.serpong": ["branch", null], "admin.pusat": ["organization", null] };
    for (const d of db.doctors()) m["dokter." + d.id.replace(/^doc_/, "")] = ["doctor", d.id];
    return m;
  };
  KG.doctorUsername = (id) => "dokter." + id.replace(/^doc_/, "");
  class AdminError extends Error {}
  const fail = (m) => { throw new AdminError(m); };
  KG.shiftPlanLabel = (x) => `${WD[x.weekday - 1].slice(0, 3)} ${hhmm(x.start)}–${hhmm(x.end)} (${branchName(x.branchId)})`;
  const cmpPlan = (a, b) => (a.weekday !== b.weekday ? a.weekday - b.weekday : a.start - b.start);
  KG.shiftPlansLabel = (xs, sep = "\n") => (!xs || !xs.length ? "Belum ada" : [...xs].sort(cmpPlan).map(KG.shiftPlanLabel).join(sep));
  const sameSet = (a, b) => a.length === b.length && [...a].every((x) => b.includes(x));
  const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

  const A = (KG.admin = {
    role: null, branchId: "branch_serpong", page: "dashboard", sidebarCollapsed: false, selectedReservationId: null,
    pendingSearch: "", checkInTab: 0, lastTicketByBranch: {}, doctorId: null, staffName: null, currentUsername: null, deskDoctorId: null,
    _ls: new Set(),
    listen(fn) { A._ls.add(fn); return () => A._ls.delete(fn); },
    emit() { for (const f of A._ls) f(); },
    changed() { db.commit(); A.emit(); },
    get signedIn() { return !!A.role; },
    get isDoctor() { return A.role === "doctor"; },
    get doctor() { return db.doctorById(A.doctorId); },
    get canSwitchBranch() { return A.role === "organization"; },
    get branchName() { return branchName(A.branchId); },
    get today() { return D.dateOnly(D.now()); },
    now: () => D.now(),

    // ------------------------------------------------ akun staf
    staffOf: (u) => (st().staff[u] ? { username: u, ...st().staff[u] } : null),
    get staffAccounts() { return Object.keys(st().staff).map(A.staffOf).sort((a, b) => a.name.localeCompare(b.name)); },
    get mustChangePassword() { return !!(A.currentUsername && A.staffOf(A.currentUsername)?.mustChange); },
    usernameTaken(u) { u = u.trim().toLowerCase(); return u in demoAccounts() || u in st().staff; },
    signInWithPassword(username, password) {
      const u = username.trim().toLowerCase();
      const demo = demoAccounts()[u];
      if (demo && password === PASS) { A.signIn(demo[0], demo[1]); return null; }
      const acc = A.staffOf(u);
      if (!acc || acc.password !== password) return "Username atau kata sandi salah.";
      if (acc.role === "doctor" && !db.doctorById(acc.doctor)) return "Data dokter untuk akun ini sudah dihapus. Hubungi pengelola.";
      A.signIn(acc.role, acc.doctor, acc.branch);
      A.staffName = acc.name; A.currentUsername = u;
      A.changed();
      return null;
    },
    tempPassword() {
      const all = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
      for (;;) {
        const a = new Uint32Array(10); crypto.getRandomValues(a);
        const p = [...a].map((x) => all[x % all.length]).join("");
        if (/[A-Za-z]/.test(p) && /[2-9]/.test(p)) return p;
      }
    },
    createAdminAccount({ fullName, username, branchId }) {
      if (A.role !== "organization") return { error: "Hanya pengelola yang bisa membuat akun." };
      const e = V.fullName(fullName) || A.usernameError(username);
      if (e) return { error: e };
      const u = username.trim().toLowerCase();
      if (A.usernameTaken(u)) return { error: `Username "${u}" sudah dipakai.` };
      const temp = A.tempPassword();
      st().staff[u] = { password: temp, role: "branch", name: fullName.trim(), branch: branchId, doctor: null, email: null, mustChange: true };
      A.record(`Akun admin klinik dibuat: ${fullName.trim()} (${u})`, null, branchId);
      A.changed();
      return { password: temp };
    },
    resetStaffPassword(u) {
      if (A.role !== "organization") return { error: "Hanya pengelola yang bisa reset." };
      const acc = st().staff[u];
      if (!acc) return { error: "Akun tidak ditemukan." };
      const temp = A.tempPassword();
      acc.password = temp; acc.mustChange = true;
      A.record(`Kata sandi ${acc.name} (${u}) direset`);
      A.changed();
      return { password: temp };
    },
    deleteStaffAccount(u) {
      if (A.role !== "organization") return "Hanya pengelola yang bisa menghapus akun.";
      if (u === A.currentUsername) return "Tidak bisa menghapus akun yang sedang dipakai.";
      const acc = st().staff[u];
      if (!acc) return "Akun tidak ditemukan.";
      delete st().staff[u];
      A.record(`Akun ${acc.name} (${u}) dihapus`);
      A.changed();
      return null;
    },
    changePassword({ current, next, confirm }) {
      const acc = A.currentUsername && st().staff[A.currentUsername];
      if (!acc) return "Kata sandi akun ini dikelola klinik.";
      if (acc.password !== current) return "Kata sandi saat ini salah.";
      const e = A.passwordError(next);
      if (e) return e;
      if (next === current) return "Kata sandi baru harus berbeda dari kata sandi lama.";
      if (next !== confirm) return "Kata sandi baru tidak sama.";
      acc.password = next; acc.mustChange = false;
      A.record(`${acc.name} mengganti kata sandi`);
      A.changed();
      return null;
    },
    usernameError(v) {
      const s = (v || "").trim().toLowerCase();
      if (!s) return "Username wajib diisi.";
      if (!/^[a-z0-9._]{4,20}$/.test(s)) return "4–20 karakter: huruf kecil, angka, titik, atau garis bawah.";
      return null;
    },
    passwordError(v) {
      const s = v || "";
      if (s.length < 8) return "Kata sandi minimal 8 karakter.";
      if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return "Gabungkan huruf dan angka.";
      return null;
    },
    registerDoctor({ username, password, fullName, specialty, email, code }) {
      if (code.trim().toUpperCase() !== KG.REG_CODE) return "Kode registrasi klinik tidak valid.";
      if (A.usernameTaken(username)) return `Username "${username.trim().toLowerCase()}" sudah dipakai.`;
      const me = V.email(email);
      if (me) return me;
      const mail = email.trim().toLowerCase();
      if (A.staffAccounts.some((a) => a.email === mail)) return `Email ${mail} sudah terdaftar.`;
      const u = username.trim().toLowerCase();
      let name = fullName.trim();
      if (!name.toLowerCase().startsWith("drg")) name = "drg. " + name;
      const sp = KG.SPECIALTY[specialty];
      const d = { id: "doc_u_" + u.replace(/\./g, "_"), name, specialty: sp[0], branchIds: [], weekdays: [], services: [...sp[1]], email: mail, phone: null, asset: null };
      A.upsertDoctor(d);
      st().staff[u] = { password, role: "doctor", name, branch: "branch_serpong", doctor: d.id, email: mail, mustChange: false };
      A.signIn("doctor", d.id);
      A.staffName = name; A.currentUsername = u;
      A.record(`Dokter baru terdaftar: ${name}`);
      A.changed();
      return null;
    },
    signIn(role, doctorId, branch) {
      A.role = role; A.staffName = null; A.currentUsername = null;
      A.branchId = branch || "branch_serpong"; A.page = "dashboard"; A.doctorId = null;
      if (role === "doctor") {
        const d = db.doctorById(doctorId || "doc_nadia");
        if (!d) fail("Dokter tidak ditemukan.");
        A.doctorId = d.id;
        if (d.branchIds.length && !d.branchIds.includes(A.branchId)) A.branchId = d.branchIds[0];
      }
      A.changed();
    },
    signOut() { A.role = null; A.staffName = null; A.currentUsername = null; A.doctorId = null; A.selectedReservationId = null; A.changed(); },
    go(p, o = {}) { A.page = p; if (o.reservationId) A.selectedReservationId = o.reservationId; if (o.tab !== undefined) A.checkInTab = o.tab; A.emit(); },
    selectReservation(id) { A.selectedReservationId = id; A.emit(); },
    search(q) { A.pendingSearch = q.trim(); A.page = "reservations"; A.selectedReservationId = null; A.emit(); },
    toggleSidebar() { A.sidebarCollapsed = !A.sidebarCollapsed; A.emit(); },
    switchBranch(id) { if (!A.canSwitchBranch || id === A.branchId) return; A.branchId = id; A.selectedReservationId = null; A.emit(); },
    resetDemo() { db.reset(); A.lastTicketByBranch = {}; A.selectedReservationId = null; A.emit(); },

    // ------------------------------------------------ data dasar
    patient: (id) => st().patients[id] || null,
    get reservations() { return st().reservations.filter((r) => r.branchId === A.branchId); },
    findByCodeAnyBranch(code) { const c = code.trim().toUpperCase(); return st().reservations.find((r) => r.reservationCode === c) || null; },
    reservationById: (id) => (id ? db.reservationById(id) : null),
    get todayReservations() { return A.reservations.filter((r) => D.sameDay(r.requestedDateTime, A.today)).sort((a, b) => D.cmp(a.requestedDateTime, b.requestedDateTime)); },
    get latestReservations() { return A.reservations.sort((a, b) => D.cmp(b.createdAt, a.createdAt)); },
    get tickets() { return st().tickets.filter((t) => t.branchId === A.branchId).sort((a, b) => D.cmp(a.checkedInAt, b.checkedInAt)); },
    get activeTickets() { return A.tickets.filter(db.isActiveTicket); },
    ticketForReservation: (id) => st().tickets.find((t) => t.reservationId === id) || null,
    get lastTicket() { const id = A.lastTicketByBranch[A.branchId]; return st().tickets.find((t) => t.id === id) || null; },
    isNearby: (id) => st().nearby.includes(id),
    noteFor: (id) => st().notes[id],
    logFor: (ref) => st().log.filter((e) => e.refId === ref).reverse(),
    get notices() { return st().notices.filter((n) => !n.branchId || n.branchId === A.branchId).sort((a, b) => D.cmp(b.at, a.at)); },
    get unreadCount() { return A.notices.filter((n) => !n.read).length; },
    markRead(n) { n.read = true; A.changed(); },
    markAllRead() { for (const n of A.notices) n.read = true; A.changed(); },
    get countToday() { return A.todayReservations.length; },
    get countScheduled() { return A.todayReservations.filter((r) => r.status === "confirmed").length; },
    get countCheckedIn() { return A.tickets.filter((t) => D.sameDay(t.checkedInAt, A.today)).length; },
    get countRunning() { return A.activeTickets.length; },
    get countNoShow() { return A.todayReservations.filter((r) => r.status === "noShow").length; },
    record(text, refId, branch) { db.addLog(branch || A.branchId, text, refId); },
    notify(kind, title, body) { db.addNotice(A.branchId, kind, title, body); },
    patientFor(name, phone) {
      const f = Object.values(st().patients).find((p) => p.phone === phone);
      if (f) return f;
      const p = { id: db.nextId("pt"), name, phone, tier: "umum", memberNumber: null, memberUntil: null };
      st().patients[p.id] = p;
      return p;
    },

    // ------------------------------------------------ reservasi & check-in
    checkInBlock(r) {
      const t = A.ticketForReservation(r.id);
      if (t) return `Sudah check-in (${t.queueCode}). Check-in ganda dicegah.`;
      if (!A.settings.open) return "Cabang sedang tutup sementara (Pengaturan Cabang).";
      if (r.branchId !== A.branchId) return `Reservasi ini untuk cabang ${branchName(r.branchId)}, bukan cabang aktif.`;
      const m = { cancelled: "Reservasi dibatalkan tidak dapat check-in.", rejected: "Reservasi ditolak tidak dapat check-in.", noShow: "Reservasi sudah ditandai tidak hadir.", checkedIn: "Sudah check-in. Check-in ganda dicegah." }[r.status];
      if (m) return m;
      if (!D.sameDay(r.requestedDateTime, A.today)) return `Jadwal reservasi ${IdDate.long(r.requestedDateTime)}, bukan hari ini.`;
      return null;
    },
    addWhatsAppReservation({ name, phone, serviceId, dateTime, doctorId, note }) {
      const p = A.patientFor(name, phone);
      const act = db.activeReservationOf(p.id);
      if (act) fail(`Pasien ini sudah punya reservasi aktif (${act.reservationCode}). Satu pasien hanya boleh satu reservasi.`);
      const r = {
        id: db.nextId("r"), reservationCode: db.nextReservationCode(A.branchId), clinicId: KG.Config.clinicId, branchId: A.branchId,
        patientId: p.id, serviceId, doctorId: doctorId || null, requestedDateTime: D.iso(dateTime), source: "whatsapp", status: "confirmed",
        createdAt: D.iso(D.now()), patientName: name, patientPhone: phone,
      };
      st().reservations.push(r);
      if (note && note.trim()) st().notes[r.id] = note.trim();
      A.record("Reservasi WhatsApp diinput admin · Terjadwal", r.id);
      A.notify("newReservation", `Reservasi baru ${r.reservationCode}`, `${name} · WhatsApp · ${IdDate.dateTime(dateTime)}`);
      A.changed();
      return r;
    },
    setStatus(id, s, text) {
      const r = db.reservationById(id);
      if (!r) return;
      r.status = s;
      A.record(text, id);
      A.notify("changed", `Reservasi ${r.reservationCode} diubah`, text);
      A.changed();
    },
    cancel(id) { A.setStatus(id, "cancelled", "Reservasi dibatalkan admin"); },
    markNoShow(id) { A.setStatus(id, "noShow", "Ditandai tidak hadir (manual)"); },
    issue(patientId, reservationId) { const t = db.issueTicket(A.branchId, patientId, reservationId); A.lastTicketByBranch[A.branchId] = t.id; return t; },
    checkIn(rid) {
      const r = A.reservationById(rid);
      if (!r) fail("Reservasi tidak ditemukan.");
      const why = A.checkInBlock(r);
      if (why) fail(why);
      const t = A.issue(r.patientId, r.id);
      r.status = "checkedIn";
      A.record(`Check-in di resepsionis · tiket ${t.queueCode}`, r.id);
      A.notify("checkIn", `${r.patientName} check-in`, `Nomor antrean ${t.queueCode} · ${r.reservationCode}`);
      A.changed();
      return t;
    },
    walkIn({ name, phone, serviceId, doctorId }) {
      if (!A.settings.open) fail("Cabang sedang tutup sementara.");
      const p = A.patientFor(name, phone);
      const t = A.issue(p.id, null);
      st().ticketService[t.id] = serviceId;
      if (doctorId) st().ticketDoctor[t.id] = doctorId;
      A.record(`Walk-in check-in · tiket ${t.queueCode}`, t.id);
      A.notify("checkIn", `${name} check-in (walk-in)`, `Nomor antrean ${t.queueCode}`);
      A.changed();
      return t;
    },
    patientNameOf: (t) => st().patients[t.patientId]?.name || "-",
    serviceIdOf: (t) => db.reservationById(t.reservationId)?.serviceId || st().ticketService[t.id] || "service_general",
    doctorIdOf: (t) => db.doctorOf(t),
    queueTime: (id, s) => st().queueTimes[id]?.[s] || null,
    get queueOrdered() {
      const rank = { inTreatment: 0, called: 1, waiting: 2, skipped: 3, completed: 4 };
      return A.tickets.sort((a, b) => rank[a.status] - rank[b.status] || (a.status === "waiting" ? db.callOrder(a, b) : a.status === "completed" ? D.cmp(b.checkedInAt, a.checkedInAt) : D.cmp(a.checkedInAt, b.checkedInAt)));
    },
    countQueue: (s) => A.tickets.filter((t) => t.status === s).length,
    get nextWaiting() { return A.queueOrdered.find((t) => t.status === "waiting") || null; },
    ticketById: (id) => st().tickets.find((t) => t.id === id) || null,
    ALLOWED: { waiting: ["called", "skipped"], called: ["inTreatment", "skipped"], inTreatment: ["completed"], skipped: ["waiting"], completed: [] },
    queueBlock(t, to) {
      if (!A.ALLOWED[t.status].includes(to)) return `${t.queueCode} berstatus ${KG.queueLabel(t.status)}; tidak bisa diubah ke ${KG.queueLabel(to)}.`;
      if (to === "inTreatment") {
        const doc = A.doctorIdOf(t);
        const o = doc && A.tickets.find((o) => o.id !== t.id && o.status === "inTreatment" && A.doctorIdOf(o) === doc);
        if (o) return `${db.doctorById(doc)?.name} masih melayani ${o.queueCode}. Selesaikan dulu.`;
      }
      return null;
    },
    moveQueue(id, to) {
      const t = A.ticketById(id);
      if (!t) fail("Tiket tidak ditemukan.");
      const why = A.queueBlock(t, to);
      if (why) fail(why);
      t.status = to;
      (st().queueTimes[t.id] = st().queueTimes[t.id] || {})[to] = D.iso(D.now());
      const verb = { called: "dipanggil", inTreatment: "mulai dilayani", completed: "selesai dilayani", skipped: "dilewati", waiting: "dikembalikan ke antrean" }[to];
      A.record(`${t.queueCode} ${verb}`, t.id);
      if (t.reservationId) A.record(`Antrean ${t.queueCode} ${verb}`, t.reservationId);
      A.notify("queue", `Antrean ${t.queueCode} ${verb}`, `${A.patientNameOf(t)} · ${A.branchName}`);
      A.changed();
    },
    get queueLog() { const ids = new Set(st().tickets.map((t) => t.id)); return st().log.filter((e) => e.branchId === A.branchId && e.refId && ids.has(e.refId)).reverse(); },
    setDeskDoctor(id) { A.deskDoctorId = id; A.emit(); },
    get rooms() { return A.branchDoctors.filter((d) => A.isDoctorActive(d.id)); },
    servingBy: (doc) => A.tickets.find((t) => t.status === "inTreatment" && A.doctorIdOf(t) === doc) || null,
    calledFor: (doc) => A.queueOrdered.find((t) => t.status === "called" && A.doctorIdOf(t) === doc) || null,
    waitingFor: (doc) => A.tickets.filter((t) => t.status === "waiting" && A.doctorIdOf(t) === doc).length,
    get scannable() { return A.queueOrdered.filter((t) => t.status === "waiting" || t.status === "called"); },
    scanAtDesk(raw, doctorId) {
      const input = (raw || "").trim();
      if (!input) fail("Pindai QR di tiket antrean pasien.");
      let t;
      const id = KG.TicketQr.ticketId(input);
      if (id) { t = A.ticketById(id); if (!t) fail("Tiket tidak ditemukan."); }
      else { const c = input.toUpperCase(); t = A.tickets.filter((x) => x.queueCode === c).pop(); if (!t) fail(`QR atau nomor "${input}" tidak dikenali di ${A.branchName} hari ini.`); }
      if (t.branchId !== A.branchId) fail(`Tiket ${t.queueCode} untuk cabang ${branchName(t.branchId)}, bukan ${A.branchName}.`);
      if (!D.sameDay(t.checkedInAt, A.today)) fail(`Tiket ${t.queueCode} bukan untuk hari ini.`);
      if (t.status === "inTreatment") fail(`${t.queueCode} sudah sedang dilayani.`);
      if (t.status === "completed") fail(`${t.queueCode} sudah selesai dilayani.`);
      if (t.status === "skipped") fail(`${t.queueCode} dilewati. Kembalikan ke antrean dulu di halaman Antrean.`);
      const busy = A.servingBy(doctorId);
      if (busy) fail(`Selesaikan dulu ${busy.queueCode} sebelum memindai pasien berikutnya.`);
      const now = D.iso(D.now());
      st().ticketDoctor[t.id] = doctorId;
      t.status = "inTreatment";
      const times = (st().queueTimes[t.id] = st().queueTimes[t.id] || {});
      times.called = times.called || now;
      times.inTreatment = now;
      const doc = db.doctorById(doctorId)?.name || "dokter";
      A.record(`${t.queueCode} QR dipindai di meja ${doc} · mulai dilayani`, t.id);
      if (t.reservationId) A.record(`Antrean ${t.queueCode} mulai dilayani (${doc})`, t.reservationId);
      A.notify("queue", `${t.queueCode} mulai dilayani`, `${A.patientNameOf(t)} · ${doc}`);
      A.changed();
      return t;
    },
    scannableFor: (doc) => A.scannable.filter((t) => !A.doctorIdOf(t) || A.doctorIdOf(t) === doc),
    finishedBy: (doc) => A.tickets.filter((t) => t.status === "completed" && A.doctorIdOf(t) === doc).sort((a, b) => D.cmp(A.queueTime(b.id, "completed") || b.checkedInAt, A.queueTime(a.id, "completed") || a.checkedInAt)),
    recordTemplateFor: (t) => db.sampleRecordFor(t),
    finishExam(id, o) {
      const t = A.ticketById(id);
      if (!t) fail("Tiket tidak ditemukan.");
      if (t.status !== "inTreatment") fail(`${t.queueCode} tidak sedang diperiksa (${KG.queueLabel(t.status)}).`);
      if (A.doctorIdOf(t) !== o.doctorId) fail(`${t.queueCode} sedang diperiksa dokter lain.`);
      if (!o.diagnosis.trim()) fail("Diagnosis wajib diisi.");
      const now = D.iso(D.now());
      const rec = {
        id: db.nextId("rm"), patientId: t.patientId, visitAt: now, branchId: t.branchId, doctorId: o.doctorId, serviceId: A.serviceIdOf(t), ticketId: t.id,
        complaint: o.complaint.trim(), findings: [...o.findings].sort((a, b) => a.t - b.t), diagnosis: o.diagnosis.trim(), treatment: o.treatment.trim(),
        advice: o.advice.trim(), nextControl: o.nextControl ? D.iso(o.nextControl) : null,
      };
      st().records = st().records.filter((r) => r.ticketId !== t.id);
      st().records.push(rec);
      t.status = "completed";
      (st().queueTimes[t.id] = st().queueTimes[t.id] || {}).completed = now;
      const doc = db.doctorById(o.doctorId)?.name || "Dokter";
      A.record(`${t.queueCode} pemeriksaan selesai · ${doc}`, t.id);
      if (t.reservationId) A.record(`Pemeriksaan ${t.queueCode} selesai (${doc})`, t.reservationId);
      A.notify("queue", `Pemeriksaan ${t.queueCode} selesai`, `${A.patientNameOf(t)} · ${doc} · rekam medis tersimpan`);
      A.changed();
      return rec;
    },

    // ------------------------------------------------ pasien
    get branchPatients() {
      const seen = new Set([...st().reservations.map((r) => r.patientId), ...st().tickets.map((t) => t.patientId)]);
      const ids = new Set([...A.reservations.map((r) => r.patientId), ...A.tickets.map((t) => t.patientId), ...Object.keys(st().patients).filter((id) => !seen.has(id))]);
      return [...ids].map((id) => st().patients[id]).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
    },
    reservationsOf: (pid) => st().reservations.filter((r) => r.patientId === pid).sort((a, b) => D.cmp(b.requestedDateTime, a.requestedDateTime)),
    visitsOf: (pid) => [...st().tickets.filter((t) => t.patientId === pid).map((t) => ({ at: t.checkedInAt, branchId: t.branchId, serviceId: A.serviceIdOf(t), queueCode: t.queueCode })), ...(st().pastVisits[pid] || [])].sort((a, b) => D.cmp(b.at, a.at)),
    patientNote: (id) => st().patientNotes[id] || "",
    setPatientNote(id, text) { st().patientNotes[id] = text.trim(); A.record("Catatan administratif diperbarui", id); A.changed(); },
    recordsOf: (pid) => db.recordsOf(pid),
    updateRecord(u) {
      const i = st().records.findIndex((r) => r.id === u.id);
      if (i < 0) fail("Rekam medis tidak ditemukan.");
      if (!u.diagnosis.trim()) fail("Diagnosis wajib diisi.");
      st().records[i] = u;
      A.record(`Rekam medis ${IdDate.short(u.visitAt)} diperbarui`, u.patientId);
      A.changed();
    },
    deleteRecord(id) {
      const r = db.recordById(id);
      if (!r) fail("Rekam medis tidak ditemukan.");
      st().records = st().records.filter((x) => x.id !== id);
      A.record(`Rekam medis ${IdDate.short(r.visitAt)} dihapus`, r.patientId);
      A.changed();
    },
    canDeleteReservation: (r) => db.activeReservationOf(r.patientId)?.id !== r.id,
    deleteReservation(id) {
      const r = db.reservationById(id);
      if (!r) fail("Reservasi tidak ditemukan.");
      if (!A.canDeleteReservation(r)) fail(`${r.reservationCode} masih aktif. Batalkan dulu sebelum dihapus.`);
      st().reservations = st().reservations.filter((x) => x.id !== id);
      st().tickets = st().tickets.filter((t) => t.reservationId !== id);
      A.record(`Riwayat ${r.reservationCode} dihapus`, r.patientId);
      A.changed();
    },

    // ------------------------------------------------ dokter & jadwal
    get branchDoctors() { return db.doctorsFor(A.branchId); },
    isDoctorActive: (id) => db.doctorActive(id),
    setDoctorActive(id, on) {
      const s = st().inactiveDoctors;
      st().inactiveDoctors = on ? s.filter((x) => x !== id) : [...new Set([...s, id])];
      A.record(`${db.doctorById(id)?.name} ${on ? "diaktifkan" : "dinonaktifkan"}`, id);
      A.changed();
    },
    shiftsOf: (doc, branch) => st().shifts.filter((x) => x.doctorId === doc && (!branch || x.branchId === branch)).sort((a, b) => a.weekday - b.weekday || a.start - b.start),
    saveShift(x) {
      if (x.end <= x.start) fail("Jam selesai harus setelah jam mulai.");
      if (x.active) for (const o of st().shifts) {
        if (o.id === x.id || !o.active) continue;
        if (o.doctorId === x.doctorId && o.weekday === x.weekday && x.start < o.end && o.start < x.end) fail(`Bentrok dengan jadwal ${WD[o.weekday - 1]} ${hhmm(o.start)}–${hhmm(o.end)} di ${branchName(o.branchId)}.`);
      }
      const i = st().shifts.findIndex((o) => o.id === x.id);
      if (i < 0) st().shifts.push(x); else st().shifts[i] = x;
      A.record(`Jadwal ${WD[x.weekday - 1]} ${hhmm(x.start)}–${hhmm(x.end)} ${i < 0 ? "ditambahkan" : "diubah"}`, x.doctorId);
      A.changed();
    },
    removeShift(id) {
      const x = st().shifts.find((o) => o.id === id);
      if (!x) return;
      st().shifts = st().shifts.filter((o) => o.id !== id);
      A.record(`Jadwal ${WD[x.weekday - 1]} ${hhmm(x.start)}–${hhmm(x.end)} dihapus`, x.doctorId);
      A.changed();
    },
    newShiftId: () => db.nextId("sh"),
    leavesOf: (doc) => st().leaves.filter((l) => l.doctorId === doc).sort((a, b) => D.cmp(a.date, b.date)),
    addLeave(doc, date, note) {
      const d = D.dateOnly(date);
      if (st().leaves.some((l) => l.doctorId === doc && D.sameDay(l.date, d))) fail("Tanggal itu sudah tercatat libur.");
      st().leaves.push({ id: db.nextId("lv"), doctorId: doc, date: D.iso(d), note: note.trim() });
      A.record(`Libur ${IdDate.long(d)} dicatat`, doc);
      A.changed();
    },
    removeLeave(id) { st().leaves = st().leaves.filter((l) => l.id !== id); A.changed(); },
    upsertService(s) { const c = st().catalog.services, i = c.findIndex((x) => x.id === s.id); if (i < 0) c.push(s); else c[i] = s; },
    upsertDoctor(d) { const c = st().catalog.doctors, i = c.findIndex((x) => x.id === d.id); if (i < 0) c.push(d); else c[i] = d; },
    saveService({ id, name, type, description }) {
      const n = name.trim();
      if (n.length < 3) return "Nama layanan minimal 3 huruf.";
      if (!description.trim()) return "Deskripsi singkat wajib diisi.";
      if (db.services().some((x) => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) return `Layanan "${n}" sudah ada.`;
      const old = id ? db.serviceById(id) : null;
      A.upsertService(old ? { ...old, type, name: n, desc: description.trim() } : { id: db.nextId("service_c"), type, name: n, desc: description.trim(), art: null });
      A.record(old ? `Layanan diubah: ${n}` : `Layanan baru: ${n}`);
      A.changed();
      return null;
    },
    serviceInUse: (id) => st().reservations.some((r) => r.serviceId === id),
    deleteService(id) {
      if (A.serviceInUse(id)) return "Layanan sudah dipakai reservasi. Nonaktifkan saja agar riwayat tetap utuh.";
      if (db.services().length <= 1) return "Minimal harus ada satu layanan.";
      const name = db.serviceById(id)?.name;
      st().catalog.services = st().catalog.services.filter((x) => x.id !== id);
      st().servicesOff = st().servicesOff.filter((k) => !k.endsWith("|" + id));
      A.record(`Layanan dihapus: ${name}`);
      A.changed();
      return null;
    },
    saveDoctor(o) {
      let n = o.name.trim();
      if (n.length < 3) return "Nama dokter minimal 3 huruf.";
      if (!n.toLowerCase().startsWith("drg")) n = "drg. " + n;
      if (!o.specialty.trim()) return "Spesialisasi wajib diisi.";
      if (!o.branchIds.length) return "Pilih minimal satu cabang praktik.";
      if (!o.weekdays.length) return "Pilih minimal satu hari praktik.";
      if (!o.services.length) return "Pilih minimal satu kategori layanan.";
      const old = o.id ? db.doctorById(o.id) : null;
      const ordered = KG.BRANCHES.map((b) => b.id).filter((b) => o.branchIds.includes(b));
      const d = old ? { ...old } : { id: db.nextId("doc_c"), asset: null, photo: null, email: null, phone: null };
      Object.assign(d, { name: n, specialty: o.specialty.trim(), branchIds: ordered, weekdays: [...o.weekdays].sort((a, b) => a - b), services: [...o.services] });
      if (o.photo !== undefined || o.asset !== undefined) { d.photo = o.photo || null; d.asset = o.asset || null; }
      if (o.clearPhoto) { d.photo = null; d.asset = null; }
      if (old) { if (o.email !== undefined) d.email = o.email; if (o.phone !== undefined) d.phone = o.phone; }
      A.upsertDoctor(d);
      const changed = !old || !sameSet(old.weekdays, d.weekdays) || !sameList(old.branchIds, d.branchIds);
      if (changed) { st().shifts = st().shifts.filter((x) => x.doctorId !== d.id); KG.addShiftsFor(d); }
      A.record(old ? `Data dokter diubah: ${n}` : `Dokter baru: ${n}`, d.id);
      A.changed();
      return null;
    },
    doctorHasActiveWork(doc) {
      const today = A.today;
      return st().reservations.some((r) => r.doctorId === doc && (r.status === "confirmed" || r.status === "pending") && !D.before(r.requestedDateTime, today))
        || st().tickets.some((t) => st().ticketDoctor[t.id] === doc && (t.status === "called" || t.status === "inTreatment"));
    },
    deleteDoctor(id) {
      if (A.doctorHasActiveWork(id)) return "Dokter masih punya reservasi mendatang atau sedang melayani. Nonaktifkan dulu, atau pindahkan reservasinya.";
      const name = db.doctorById(id)?.name;
      st().catalog.doctors = st().catalog.doctors.filter((d) => d.id !== id);
      st().shifts = st().shifts.filter((x) => x.doctorId !== id);
      st().leaves = st().leaves.filter((x) => x.doctorId !== id);
      st().inactiveDoctors = st().inactiveDoctors.filter((x) => x !== id);
      A.record(`Dokter dihapus: ${name}`);
      A.changed();
      return null;
    },

    // ------------------------------------------------ persetujuan dokter
    requestVisible(r) {
      if (A.canSwitchBranch) return true;
      const cur = db.doctorById(r.doctor)?.branchIds || [];
      if (!cur.length) return true;
      return cur.includes(A.branchId) || r.branches.includes(A.branchId);
    },
    get pendingRequests() { return st().doctorRequests.filter((r) => r.status === "pending" && A.requestVisible(r)).sort((a, b) => D.cmp(a.at, b.at)); },
    get decidedRequests() { return [...st().doctorRequests].reverse().filter((r) => r.status !== "pending" && A.requestVisible(r)); },
    pendingRequestOf: (doc) => st().doctorRequests.find((r) => r.doctor === doc && r.status === "pending") || null,
    lastDecisionOf(doc) {
      let best = null;
      for (const r of st().doctorRequests) if (r.doctor === doc && r.status !== "pending" && (!best || !D.before(r.decidedAt, best.decidedAt))) best = r;
      return best;
    },
    shiftPlansOf: (doc) => st().shifts.filter((x) => x.doctorId === doc && x.active).map((x) => ({ weekday: x.weekday, branchId: x.branchId, start: x.start, end: x.end })).sort(cmpPlan),
    shiftPlansError(xs) {
      if (!xs.length) return "Tambahkan minimal satu jadwal praktik.";
      for (const x of xs) if (x.end <= x.start) return `Jadwal ${WD[x.weekday - 1]}: jam selesai harus setelah jam mulai.`;
      const s = [...xs].sort(cmpPlan);
      for (let k = 1; k < s.length; k++) {
        const a = s[k - 1], b = s[k];
        if (a.weekday === b.weekday && b.start < a.end) return `Jadwal ${WD[a.weekday - 1]} bentrok: ${hhmm(a.start)}–${hhmm(a.end)} dan ${hhmm(b.start)}–${hhmm(b.end)}.`;
      }
      return null;
    },
    submitDoctorChange(o) {
      const d = A.doctor;
      if (!A.isDoctor || !d) return "Hanya dokter yang bisa mengajukan.";
      const base = A.pendingRequestOf(d.id);
      let mail = (o.email ?? base?.email ?? d.email)?.trim().toLowerCase() || null;
      if (mail) { const e = V.email(mail); if (e) return e; }
      let tel = o.phone ?? base?.phone ?? d.phone;
      if (tel && !tel.trim()) tel = null;
      if (tel) { const e = V.phone(tel); if (e) return e; tel = V.normalizePhone(tel); }
      let n = (o.name ?? base?.name ?? d.name).trim();
      if (n.length < 3) return "Nama dokter minimal 3 huruf.";
      if (!n.toLowerCase().startsWith("drg")) n = "drg. " + n;
      const sp = (o.specialty ?? base?.specialty ?? d.specialty).trim();
      if (!sp) return "Spesialisasi wajib diisi.";
      const svc = o.services ?? base?.services ?? d.services;
      if (!svc.length) return "Pilih minimal satu kategori layanan.";
      const plan = o.shifts ?? base?.shifts;
      let br, days;
      if (plan) {
        const e = A.shiftPlansError(plan);
        if (e) return e;
        br = [...new Set(plan.map((x) => x.branchId))]; days = [...new Set(plan.map((x) => x.weekday))];
      } else { br = base?.branches ?? d.branchIds; days = base?.days ?? d.weekdays; }
      if (!br.length || !days.length) return "Atur jadwal praktik dulu (Profil Saya → Jadwal praktik).";
      const ordered = KG.BRANCHES.map((b) => b.id).filter((b) => br.includes(b));
      const photoCh = o.photoChanged ?? base?.photoChanged ?? false;
      const asset = o.photoChanged !== undefined ? o.asset ?? null : base?.asset ?? null;
      const photo = o.photoChanged !== undefined ? o.photo ?? null : base?.photo ?? null;
      const sameShifts = !plan || KG.shiftPlansLabel(plan) === KG.shiftPlansLabel(A.shiftPlansOf(d.id));
      const same = n === d.name && sp === d.specialty && sameList(ordered, d.branchIds) && sameSet(days, d.weekdays) && sameSet(svc, d.services) && sameShifts && mail === (d.email || null) && tel === (d.phone || null) && !photoCh;
      if (same) return "Belum ada perubahan untuk diajukan.";
      st().doctorRequests = st().doctorRequests.filter((m) => !(m.doctor === d.id && m.status === "pending"));
      st().doctorRequests.push({
        id: db.nextId("req"), doctor: d.id, at: D.iso(D.now()), status: "pending", name: n, specialty: sp, branches: ordered, days: [...days].sort((a, b) => a - b),
        services: [...svc], photoChanged: photoCh, asset, photo, shifts: sameShifts ? null : plan, email: mail, phone: tel, reason: null, decidedAt: null, decidedBy: null,
      });
      db.addNotice(null, "approval", `Perubahan profil ${d.name}`, "Menunggu persetujuan admin di menu Persetujuan.");
      A.record(`${d.name} mengajukan perubahan profil`, d.id);
      A.changed();
      return null;
    },
    cancelDoctorChange() {
      const d = A.doctor;
      if (!d) return;
      st().doctorRequests = st().doctorRequests.filter((m) => !(m.doctor === d.id && m.status === "pending"));
      A.record(`${d.name} membatalkan pengajuan perubahan profil`, d.id);
      A.changed();
    },
    get deciderName() { return A.staffName || KG.ROLE[A.role] || "Admin"; },
    approveDoctorChange(id) {
      if (A.isDoctor) return "Dokter tidak bisa menyetujui pengajuan.";
      const r = st().doctorRequests.find((x) => x.id === id);
      if (!r || r.status !== "pending") return "Pengajuan tidak ditemukan.";
      if (!db.doctorById(r.doctor)) return "Dokter sudah dihapus.";
      const e = A.saveDoctor({
        id: r.doctor, name: r.name, specialty: r.specialty, branchIds: r.branches, weekdays: r.days, services: r.services,
        ...(r.photoChanged ? { asset: r.asset, photo: r.photo, clearPhoto: !r.asset && !r.photo } : {}), email: r.email, phone: r.phone,
      });
      if (e) return e;
      if (r.shifts) {
        st().shifts = st().shifts.filter((x) => x.doctorId !== r.doctor);
        for (const p of r.shifts) st().shifts.push({ id: A.newShiftId(), doctorId: r.doctor, branchId: p.branchId, weekday: p.weekday, start: p.start, end: p.end, active: true });
      }
      Object.assign(r, { status: "approved", decidedAt: D.iso(D.now()), decidedBy: A.deciderName });
      A.record(`Perubahan profil ${r.name} disetujui`, r.doctor);
      A.changed();
      return null;
    },
    rejectDoctorChange(id, reason) {
      if (A.isDoctor) return "Dokter tidak bisa menolak pengajuan.";
      const r = st().doctorRequests.find((x) => x.id === id);
      if (!r || r.status !== "pending") return "Pengajuan tidak ditemukan.";
      if (reason.trim().length < 5) return "Tulis alasan penolakan (min. 5 karakter).";
      Object.assign(r, { status: "rejected", decidedAt: D.iso(D.now()), decidedBy: A.deciderName, reason: reason.trim() });
      A.record(`Perubahan profil ${r.name} ditolak`, r.doctor);
      A.changed();
      return null;
    },

    // ------------------------------------------------ denah
    get floorPlan() { return db.floorPlanOf(A.branchId); },
    get examAssignments() { return KG.FloorPlan.assignDoctors(A.floorPlan, A.rooms.map((d) => d.id)); },
    saveFloorPlan(plan) {
      if (!plan.rooms.length) return "Minimal harus ada satu ruangan.";
      if (plan.rooms.some((r) => !r.name.trim())) return "Nama ruangan tidak boleh kosong.";
      const docs = plan.rooms.filter((r) => r.type === "exam" && r.doctor).map((r) => r.doctor);
      if (new Set(docs).size !== docs.length) return "Satu dokter hanya boleh ditetapkan ke satu ruang dokter.";
      for (const r of plan.rooms) { r.name = r.name.trim(); if (r.type !== "exam") r.doctor = null; }
      st().floorPlans[A.branchId] = plan;
      A.record(`Denah ${A.branchName} diperbarui`);
      A.changed();
      return null;
    },

    // ------------------------------------------------ pasien & member
    get allPatients() { return Object.values(st().patients).sort((a, b) => a.name.localeCompare(b.name)); },
    get members() { return A.allPatients.filter((p) => p.tier === "member"); },
    nextMemberNumber() {
      const used = new Set(Object.values(st().patients).map((p) => p.memberNumber));
      for (let i = Object.keys(st().patients).length + 1; ; i++) {
        const n = `MBR-${D.p(A.today).getUTCFullYear()}-${String(i).padStart(4, "0")}`;
        if (!used.has(n)) return n;
      }
    },
    savePatient({ id, name, phone, tier = "umum", memberNumber, memberUntil }) {
      const e = V.fullName(name) || V.phone(phone);
      if (e) return e;
      const ph = V.normalizePhone(phone);
      if (Object.values(st().patients).some((p) => p.id !== id && p.phone === ph)) return `Nomor ${ph} sudah terdaftar untuk pasien lain.`;
      let no = null, until = null;
      if (tier === "member") {
        no = (memberNumber || "").trim().toUpperCase() || A.nextMemberNumber();
        if (Object.values(st().patients).some((p) => p.id !== id && p.memberNumber === no)) return `Nomor member ${no} sudah dipakai.`;
        const t = D.p(A.today);
        until = memberUntil ? D.p(memberUntil) : D.utc(t.getUTCFullYear() + 1, t.getUTCMonth() + 1, t.getUTCDate());
        if (D.before(until, A.today)) return "Masa berlaku member sudah lewat.";
      }
      const old = id ? st().patients[id] : null;
      const p = { id: old?.id || db.nextId("pt_c"), name: name.trim(), phone: ph, tier, memberNumber: no, memberUntil: until ? D.iso(until) : null };
      db.upsertPatient(p);
      const wasM = old?.tier === "member", isM = tier === "member";
      A.record(!old ? `Pasien baru: ${p.name}` : wasM !== isM ? (isM ? `${p.name} dijadikan member (${no})` : `Status member ${p.name} dicabut`) : `Data pasien diubah: ${p.name}`, p.id);
      A.changed();
      return null;
    },
    setMember(pid, o = {}) {
      const p = st().patients[pid];
      if (!p) return "Pasien tidak ditemukan.";
      return A.savePatient({ id: p.id, name: p.name, phone: p.phone, tier: "member", memberNumber: o.number ?? p.memberNumber, memberUntil: o.until ?? p.memberUntil });
    },
    revokeMember(pid) { const p = st().patients[pid]; if (p && p.tier === "member") A.savePatient({ id: p.id, name: p.name, phone: p.phone }); },
    deletePatient(id) {
      const p = st().patients[id];
      if (!p) return "Pasien tidak ditemukan.";
      const act = db.activeReservationOf(id);
      if (act) return `Pasien masih punya reservasi aktif (${act.reservationCode}). Batalkan dulu.`;
      const tids = new Set(st().tickets.filter((t) => t.patientId === id).map((t) => t.id));
      st().reservations = st().reservations.filter((r) => r.patientId !== id);
      st().tickets = st().tickets.filter((t) => !tids.has(t.id));
      st().records = st().records.filter((r) => r.patientId !== id);
      st().chats = st().chats.filter((m) => m.thread !== id);
      delete st().pastVisits[id]; delete st().patientNotes[id]; delete st().patients[id];
      A.record(`Pasien dihapus: ${p.name}`);
      A.changed();
      return null;
    },

    // ------------------------------------------------ layanan & pengaturan
    isServiceActive: (sid, b) => db.serviceActive(b || A.branchId, sid),
    get activeServices() { return db.services().filter((x) => A.isServiceActive(x.id)); },
    setServiceActive(sid, on) {
      const k = `${A.branchId}|${sid}`, s = st().servicesOff;
      st().servicesOff = on ? s.filter((x) => x !== k) : [...new Set([...s, k])];
      const name = db.serviceById(sid)?.name;
      A.record(`Layanan ${name} ${on ? "diaktifkan" : "dinonaktifkan"}`);
      A.notify("announcement", `Layanan ${name} ${on ? "aktif" : "nonaktif"}`, A.branchName);
      A.changed();
    },
    settingsOf: (id) => st().settings[id] || { address: "", whatsapp: "", open: true, cutoffBefore: 0 },
    get settings() { return A.settingsOf(A.branchId); },
    saveSettings(x) {
      const before = A.settings;
      st().settings[A.branchId] = x;
      A.record("Pengaturan cabang disimpan");
      if (before.open !== x.open) A.notify("announcement", x.open ? "Cabang dibuka kembali" : "Cabang tutup sementara", A.branchName);
      A.changed();
    },
    get settingsLog() { return st().log.filter((e) => e.branchId === A.branchId && !e.refId).reverse(); },
  });
  KG.AdminError = AdminError;
  db.listen(() => A.emit());
})();
