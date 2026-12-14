/* Data klinik bersama untuk aplikasi pasien & web klinik.
 * Hanya di memori; tab yang terbuka di peramban yang sama saling sinkron
 * lewat BroadcastChannel (tanpa server, tanpa penyimpanan). */
(function (root) {
  "use strict";
  const KG = (root.KG = root.KG || {});

  // ---------------------------------------------------------------- waktu
  // Semua waktu = jam dinding WIB, disimpan di komponen UTC sebuah Date
  // (sama seperti DateTime.utc di versi Flutter) dan diserialisasi ISO.
  const MIN = 60000, HOUR = 3600000, DAY = 86400000;
  const D = (KG.D = {
    MIN, HOUR, DAY,
    now() { return new Date(Date.now() + 7 * HOUR); },
    p(s) { return s instanceof Date ? s : new Date(s); },
    iso(d) { return D.p(d).toISOString(); },
    utc(y, m, d, h = 0, mi = 0) { return new Date(Date.UTC(y, m - 1, d, h, mi)); },
    dateOnly(d) { d = D.p(d); return D.utc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); },
    add(d, ms) { return new Date(D.p(d).getTime() + ms); },
    sameDay(a, b) { a = D.p(a); b = D.p(b); return a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth() && a.getUTCDate() === b.getUTCDate(); },
    weekday(d) { const w = D.p(d).getUTCDay(); return w === 0 ? 7 : w; },
    hour(d) { return D.p(d).getUTCHours(); },
    minute(d) { return D.p(d).getUTCMinutes(); },
    before(a, b) { return D.p(a).getTime() < D.p(b).getTime(); },
    cmp(a, b) { return D.p(a).getTime() - D.p(b).getTime(); },
  });
  const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
  const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const pad = (n) => String(n).padStart(2, "0");
  const IdDate = (KG.IdDate = {
    dayName: (d) => DAYS[D.weekday(d) - 1],
    dayShort: (d) => IdDate.dayName(d).slice(0, 3),
    monthName: (d) => MONTHS[D.p(d).getUTCMonth()],
    monthShort: (d) => IdDate.monthName(d).slice(0, 3),
    long: (d) => `${IdDate.dayName(d)}, ${D.p(d).getUTCDate()} ${IdDate.monthName(d)} ${D.p(d).getUTCFullYear()}`,
    short: (d) => `${IdDate.dayShort(d)}, ${D.p(d).getUTCDate()} ${IdDate.monthShort(d)}`,
    time: (d) => `${pad(D.hour(d))}.${pad(D.minute(d))}`,
    dateTime: (d) => `${IdDate.long(d)} · ${IdDate.time(d)} WIB`,
  });
  KG.weekdayNames = DAYS;
  KG.hhmm = (m) => `${pad(Math.floor(m / 60))}.${pad(m % 60)}`;
  KG.greeting = function (at) {
    const h = D.hour(at || D.now());
    if (h >= 4 && h < 11) return "Selamat pagi";
    if (h >= 11 && h < 15) return "Selamat siang";
    if (h >= 15 && h < 18) return "Selamat sore";
    return "Selamat malam";
  };

  // --------------------------------------------------------------- konfigurasi
  const RULES = [
    { days: "Senin–Jumat", weekdays: [1, 2, 3, 4, 5], doctorStart: 17 * 60, doctorEnd: 18 * 60 + 30, doctorHours: "17.00–18.30", clinicInfo: "Buka 16.30 · batas ambil nomor 18.30" },
    { days: "Sabtu", weekdays: [6], doctorStart: 10 * 60, doctorEnd: 16 * 60, doctorHours: "10.00–16.00", clinicInfo: "Buka 10.00–15.00 · batas ambil nomor 15.00" },
    { days: "Minggu", weekdays: [7], doctorStart: 10 * 60, doctorEnd: 13 * 60, doctorHours: "10.00–13.00", clinicInfo: "Buka 10.00–15.00 · batas ambil nomor 14.00" },
  ];
  const Config = (KG.Config = {
    clinicId: "clinic_2000_tiga",
    clinicName: "Klinik Gigi 2000 Tiga",
    freeReservationNote: "Reservasi layanan Umum, Ortho, dan Implan tidak dipungut biaya.",
    generalSchedule: RULES,
    ruleFor: (d) => RULES.find((r) => r.weekdays.includes(D.weekday(d))) || null,
    visitLabel(d, opts = {}) {
      const day = opts.short ? IdDate.short(d) : IdDate.long(d);
      const h = opts.hours !== undefined && opts.hours !== null ? opts.hours : Config.ruleFor(d)?.doctorHours;
      return !h ? day : `${day} · jam praktik dokter ${h} WIB`;
    },
    bookingWindowDays: 14,
    mockMinutesPerPatient: 15,
    queuePrefix: "A",
    memberQueuePrefix: "P",
    checkInAnywhere: true,
    memberPriorityNote: "Member masuk jalur prioritas: dipanggil lebih dulu daripada antrean umum setelah check-in.",
  });

  const BRANCHES = (KG.BRANCHES = [
    { id: "branch_cempaka_putih", name: "Cempaka Putih", shortCode: "CPT", address: "Jl. Cempaka Putih Raya No. 21, Jakarta Pusat", whatsappNumber: "+62 811-0000-2001" },
    { id: "branch_bekasi", name: "Bekasi", shortCode: "BKS", address: "Jl. Ahmad Yani No. 88, Bekasi Selatan, Kota Bekasi", whatsappNumber: "+62 811-0000-2002" },
    { id: "branch_serpong", name: "Serpong", shortCode: "SRP", address: "Ruko Golden Boulevard Blok C-7, BSD, Tangerang Selatan", whatsappNumber: "+62 811-0000-2003" },
    { id: "branch_tembalang", name: "Tembalang", shortCode: "TBL", address: "Jl. Banjarsari Raya No. 12, Tembalang, Semarang", whatsappNumber: "+62 811-0000-2004" },
    { id: "branch_yogyakarta", name: "Yogyakarta", shortCode: "YGY", address: "Jl. Kaliurang Km 5 No. 40, Sleman, Yogyakarta", whatsappNumber: "+62 811-0000-2005" },
    { id: "branch_sagan", name: "Sagan", shortCode: "SGN", address: "Jl. Prof. Herman Yohanes No. 9, Sagan, Yogyakarta", whatsappNumber: "+62 811-0000-2006" },
  ]);
  const BASE_SERVICES = [
    { id: "service_general", type: "general", name: "Umum", art: "assets/service_general.jpg", desc: "Perawatan gigi umum. Kebutuhan Anda diperiksa langsung oleh dokter." },
    { id: "service_orthodontics", type: "orthodontics", name: "Ortho", art: "assets/service_orthodontics.jpg", desc: "Layanan ortodonti untuk susunan gigi. Rencana ditentukan dokter." },
    { id: "service_implant", type: "implant", name: "Implan", art: "assets/service_implant.jpg", desc: "Layanan implan gigi. Pemeriksaan awal dilakukan oleh dokter." },
  ];
  const BASE_DOCTORS = [
    { id: "doc_nadia", email: "nadia.putri@klinik2000tiga.id", phone: "081271100101", name: "drg. Nadia Putri", specialty: "Dokter gigi umum", branchIds: ["branch_cempaka_putih", "branch_bekasi", "branch_serpong"], weekdays: [1, 3, 5, 6], services: ["general"], asset: "assets/doc_nadia.jpg" },
    { id: "doc_arief", email: "arief.wicaksono@klinik2000tiga.id", phone: "081271100102", name: "drg. Arief Wicaksono, Sp.Ort", specialty: "Spesialis ortodonti", branchIds: ["branch_serpong", "branch_cempaka_putih", "branch_sagan"], weekdays: [1, 2, 4, 6, 7], services: ["orthodontics", "general"], asset: "assets/doc_arief.jpg" },
    { id: "doc_laras", email: "laras.anindita@klinik2000tiga.id", phone: "081271100103", name: "drg. Laras Anindita", specialty: "Dokter gigi umum", branchIds: ["branch_yogyakarta", "branch_sagan", "branch_tembalang"], weekdays: [2, 3, 5, 6, 7], services: ["general"], asset: "assets/doc_laras.jpg" },
    { id: "doc_bima", email: "bima.prasetyo@klinik2000tiga.id", phone: "081271100104", name: "drg. Bima Prasetyo", specialty: "Dokter gigi umum", branchIds: ["branch_bekasi", "branch_tembalang", "branch_serpong"], weekdays: [1, 2, 4, 7], services: ["general"], asset: "assets/doc_bima.jpg" },
    { id: "doc_siti", email: "siti.rahmawati@klinik2000tiga.id", phone: "081271100105", name: "drg. Siti Rahmawati, Sp.Pros", specialty: "Spesialis prostodonti (implan)", branchIds: ["branch_cempaka_putih", "branch_yogyakarta", "branch_bekasi"], weekdays: [2, 4, 6], services: ["implant", "general"], asset: "assets/doc_siti.jpg" },
    { id: "doc_hendra", email: "hendra.gunawan@klinik2000tiga.id", phone: "081271100106", name: "drg. Hendra Gunawan, Sp.Ort", specialty: "Spesialis ortodonti", branchIds: ["branch_tembalang", "branch_yogyakarta", "branch_bekasi"], weekdays: [3, 5, 6], services: ["orthodontics", "implant"], asset: "assets/doc_hendra.jpg" },
  ];
  KG.demo = {
    patientName: "Rina Pratiwi", patientPhone: "081200000000",
    memberName: "Dimas Ardiansyah", memberPhone: "081200000001", memberNumber: "M23-0001-0427",
  };
  KG.serviceCategoryLabel = (t) => ({ general: "Umum", orthodontics: "Ortho", implant: "Implan" }[t] || t);
  KG.QUEUE_LABEL = { waiting: "Menunggu", called: "Dipanggil", inTreatment: "Sedang Dilayani", completed: "Selesai", skipped: "Dilewati" };
  KG.queueLabel = (s) => KG.QUEUE_LABEL[s];
  KG.TOOTH = {
    caries: "Karies", filled: "Tambalan", missing: "Hilang/dicabut", crown: "Mahkota",
    bracket: "Bracket", implant: "Implan", watch: "Perlu dipantau",
  };
  KG.PUSH_KIND = { promo: "Promo", holiday: "Jadwal libur", reminder: "Reminder jadwal", info: "Info klinik" };
  KG.PUSH_AUDIENCE = { all: "Semua pasien", members: "Member saja", general: "Pasien umum", upcoming: "Pasien dengan reservasi mendatang" };
  KG.TicketQr = {
    encode: (t) => `KG2T|${t.id}|${t.queueCode}|${t.branchId}`,
    ticketId(raw) {
      const p = String(raw).trim().split("|");
      return p.length === 4 && p[0] === "KG2T" ? p[1] : null;
    },
  };
  KG.techThread = (b) => `tech:${b}`;
  KG.branchById = (id) => BRANCHES.find((b) => b.id === id) || null;

  // ----------------------------------------------------------------- denah
  const FloorPlan = (KG.FloorPlan = {
    columns: 4,
    defaults(examRooms = 3) {
      const rooms = [];
      for (let i = 1; i <= examRooms; i++) rooms.push({ id: `r_exam${i}`, name: `Ruang Dokter ${i}`, type: "exam", span: 1, doctor: null });
      rooms.push({ id: "r_waiting", name: "Ruang Tunggu", type: "waiting", span: 4, doctor: null });
      return { rooms };
    },
    assignDoctors(plan, doctorIds) {
      const exams = plan.rooms.filter((r) => r.type === "exam");
      const fixed = new Set(exams.filter((r) => r.doctor && doctorIds.includes(r.doctor)).map((r) => r.doctor));
      const free = doctorIds.filter((d) => !fixed.has(d));
      let k = 0;
      const out = {};
      for (const r of exams) out[r.id] = r.doctor && doctorIds.includes(r.doctor) ? r.doctor : (k < free.length ? free[k++] : null);
      return out;
    },
    roomTypeLabel: (t) => (t === "exam" ? "Ruang dokter" : "Ruang tunggu"),
  });

  // ------------------------------------------------------------------ db
  const CHANNEL = "kg2t_demo";
  const listeners = new Set();
  let state = null;
  let lastSaved = null;
  let muted = false;
  const channel = "BroadcastChannel" in root ? new BroadcastChannel(CHANNEL) : null;

  function emptyState() {
    return {
      v: 1, rev: 0, seedDay: null, id: 0, seq: {},
      reservations: [], tickets: [], patients: {}, notices: [], log: [],
      nearby: [], notes: {}, queueTimes: {}, pastVisits: {}, patientNotes: {},
      shifts: [], leaves: [], inactiveDoctors: [], servicesOff: [],
      staff: {}, doctorRequests: [], floorPlans: {}, settings: {},
      ticketService: {}, ticketDoctor: {}, records: [], pushes: [], chats: [],
      catalog: { services: clone(BASE_SERVICES), doctors: clone(BASE_DOCTORS) },
    };
  }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  const db = (KG.db = {
    get s() { return state; },
    listen(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    now: D.now,
    nextId(prefix) { return `${prefix}${state.id++}`; },
    commit() {
      if (muted) return;
      let raw = JSON.stringify(state);
      if (raw !== lastSaved) {
        state.rev++;
        raw = JSON.stringify(state);
        lastSaved = raw;
        if (channel) channel.postMessage("S:" + raw);
      }
      emit();
    },
    reset() {
      const next = state.rev + 1;
      muted = true;
      const staff = state.staff;
      state = emptyState();
      state.staff = staff;
      seedDemoClinic();
      state.seedDay = D.iso(D.dateOnly(D.now()));
      muted = false;
      state.rev = next;
      db.commit();
    },
    exportJson: () => JSON.stringify(state),

    // katalog
    services: () => state.catalog.services,
    doctors: () => state.catalog.doctors,
    serviceById: (id) => state.catalog.services.find((x) => x.id === id) || null,
    doctorById: (id) => (id ? state.catalog.doctors.find((x) => x.id === id) || null : null),
    doctorsFor(branchId, type) {
      return state.catalog.doctors.filter((d) => d.branchIds.includes(branchId) && (!type || d.services.includes(type)));
    },
    doctorPhoto: (d) => (d ? d.photo || d.asset || null : null),

    nextReservationCode(branchId) {
      const short = KG.branchById(branchId)?.shortCode || "XXX";
      const key = `rsv_${branchId}`;
      const n = (state.seq[key] ?? 500) + 1;
      state.seq[key] = n;
      return `KG-${short}-${String(n).padStart(4, "0")}`;
    },
    nextQueueCode(branchId, priority) {
      const key = `${priority ? "p" : "a"}_${branchId}`;
      const n = (state.seq[key] ?? (priority ? 2 : 14)) + 1;
      state.seq[key] = n;
      return `${priority ? Config.memberQueuePrefix : Config.queuePrefix}-${String(n).padStart(3, "0")}`;
    },
    upsertPatient(p) {
      const old = state.patients[p.id];
      if (old && old.name === p.name && old.phone === p.phone && old.tier === p.tier && old.memberNumber === p.memberNumber && old.memberUntil === p.memberUntil) return;
      state.patients[p.id] = p;
    },
    isMember: (p) => !!p && p.tier === "member",
    addLog(branchId, text, refId) { state.log.push({ at: D.iso(D.now()), branchId, text, refId: refId ?? null }); },
    addNotice(branchId, kind, title, body) {
      state.notices.push({ id: db.nextId("n"), branchId, kind, title, body, at: D.iso(D.now()), read: false });
    },
    branchOpen: (b) => state.settings[b]?.open ?? true,
    serviceActive: (b, s) => !state.servicesOff.includes(`${b}|${s}`),
    doctorActive: (d) => !state.inactiveDoctors.includes(d),
    defaultShifts() {
      const out = [];
      for (const d of state.catalog.doctors) {
        if (!d.branchIds.length) continue;
        [...d.weekdays].sort((a, b) => a - b).forEach((wd, i) => {
          const rule = RULES.find((r) => r.weekdays.includes(wd));
          if (rule) out.push({ id: `default_${d.id}_${wd}`, doctorId: d.id, branchId: d.branchIds[i % d.branchIds.length], weekday: wd, start: rule.doctorStart, end: rule.doctorEnd, active: true });
        });
      }
      return out;
    },
    practiceOn(branchId, date, opts = {}) {
      const src = state.shifts.length ? state.shifts : db.defaultShifts();
      const wd = D.weekday(date);
      return src.filter((x) => x.active && x.branchId === branchId && x.weekday === wd &&
        (!opts.doctorId || x.doctorId === opts.doctorId) && db.doctorActive(x.doctorId) &&
        (!opts.type || (db.doctorById(x.doctorId)?.services.includes(opts.type) ?? false)))
        .sort((a, b) => a.start - b.start);
    },
    practiceHours(doctorId, branchId, date) {
      if (!doctorId) return null;
      const xs = db.practiceOn(branchId, date, { doctorId });
      return xs.length ? xs.map((x) => `${KG.hhmm(x.start)}–${KG.hhmm(x.end)}`).join(", ") : null;
    },
    isActiveTicket: (t) => t.status === "waiting" || t.status === "called" || t.status === "inTreatment",
    activeReservationOf(patientId) {
      const today = D.dateOnly(D.now());
      const list = state.reservations.filter((r) => {
        if (r.patientId !== patientId) return false;
        if (r.status === "pending" || r.status === "confirmed") return !D.before(r.requestedDateTime, today);
        if (r.status === "checkedIn") return state.tickets.some((t) => t.reservationId === r.id && db.isActiveTicket(t));
        return false;
      }).sort((a, b) => D.cmp(a.requestedDateTime, b.requestedDateTime));
      return list[0] || null;
    },
    reservationById: (id) => (id ? state.reservations.find((r) => r.id === id) || null : null),
    ticketById: (id) => state.tickets.find((t) => t.id === id) || null,
    doctorOf: (t) => state.ticketDoctor[t.id] ?? db.reservationById(t.reservationId)?.doctorId ?? null,
    issueTicket(branchId, patientId, reservationId) {
      const priority = db.isMember(state.patients[patientId]);
      const t = {
        id: db.nextId("t"), branchId, patientId, reservationId: reservationId ?? null,
        queueCode: db.nextQueueCode(branchId, priority), checkedInAt: D.iso(D.now()),
        status: "waiting", priority,
      };
      state.tickets.push(t);
      state.queueTimes[t.id] = { waiting: t.checkedInAt };
      return t;
    },
    queueNo: (t) => parseInt(t.queueCode.split("-").pop(), 10) || 0,
    callOrder(a, b) {
      if (a.priority !== b.priority) return a.priority ? -1 : 1;
      return db.queueNo(a) - db.queueNo(b);
    },
    peopleAhead(t) {
      if (t.status !== "waiting") return 0;
      return state.tickets.filter((o) => o.id !== t.id && o.branchId === t.branchId &&
        (o.status === "waiting" || o.status === "called") && db.callOrder(o, t) < 0).length;
    },
    floorPlanOf(branchId) {
      return state.floorPlans[branchId] || FloorPlan.defaults(Math.min(12, Math.max(1, db.doctorsFor(branchId).length)));
    },

    // rekam medis
    recordsOf: (pid) => state.records.filter((r) => r.patientId === pid).sort((a, b) => D.cmp(b.visitAt, a.visitAt)),
    recordById: (id) => state.records.find((r) => r.id === id) || null,
    recordForTicket: (tid) => state.records.find((r) => r.ticketId === tid) || null,
    addRecordForTicket(t) {
      const ex = db.recordForTicket(t.id);
      if (ex) return ex;
      const r = db.sampleRecordFor(t);
      state.records.push(r);
      return r;
    },
    sampleRecordFor(t) {
      const serviceId = state.ticketService[t.id] ?? db.reservationById(t.reservationId)?.serviceId ?? "service_general";
      const type = db.serviceById(serviceId)?.type;
      const at = D.now();
      const base = { id: db.nextId("rm"), patientId: t.patientId, visitAt: D.iso(at), branchId: t.branchId, doctorId: db.doctorOf(t), serviceId, ticketId: t.id };
      if (type === "orthodontics") {
        return Object.assign(base, {
          complaint: "Kontrol rutin behel.",
          findings: [...[13, 11, 21, 22, 23, 33, 32, 31, 41, 42, 43].map((n) => ({ t: n, c: "bracket", n: null })), { t: 12, c: "bracket", n: "Rotasi ringan membaik" }],
          diagnosis: "Maloklusi kelas I, crowding ringan anterior (perbaikan).",
          treatment: "Penggantian karet, aktivasi kawat rahang atas & bawah.",
          advice: "Sikat gigi dengan sikat ortho, hindari makanan keras/lengket. Kontrol 4 minggu lagi.",
          nextControl: D.iso(D.add(at, 28 * DAY)),
        });
      }
      if (type === "implant") {
        return Object.assign(base, {
          complaint: "Konsultasi pengganti gigi yang hilang.",
          findings: [{ t: 46, c: "missing", n: "Dicabut ±1 tahun lalu" }, { t: 36, c: "filled", n: null }],
          diagnosis: "Kehilangan gigi 46; tulang cukup untuk implan.",
          treatment: "Pemeriksaan klinis, evaluasi rontgen panoramik.",
          advice: "Jadwalkan tahap pemasangan implan; jaga kebersihan mulut.",
          nextControl: D.iso(D.add(at, 14 * DAY)),
        });
      }
      return Object.assign(base, {
        complaint: "Gigi belakang kiri bawah ngilu saat minum dingin.",
        findings: [{ t: 36, c: "filled", n: "Tambalan komposit baru" }, { t: 47, c: "watch", n: "Karies email awal" }, { t: 18, c: "missing", n: null }],
        diagnosis: "Karies dentin gigi 36 (sudah ditambal).",
        treatment: "Penambalan komposit gigi 36, pembersihan karang gigi.",
        advice: "Sikat gigi 2× sehari dengan pasta berfluoride, kurangi minuman manis. Kontrol 6 bulan lagi.",
        nextControl: D.iso(D.add(at, 180 * DAY)),
      });
    },

    // push
    audienceMatch(p, patientId) {
      const member = db.isMember(state.patients[patientId]);
      const branchOk = !p.branchId || state.reservations.some((r) => r.patientId === patientId && r.branchId === p.branchId) ||
        state.tickets.some((t) => t.patientId === patientId && t.branchId === p.branchId);
      if (!branchOk) return false;
      switch (p.audience) {
        case "all": return true;
        case "members": return member;
        case "general": return !member;
        case "upcoming": return state.reservations.some((r) => r.patientId === patientId && r.status === "confirmed" && !D.before(r.requestedDateTime, D.now()));
      }
      return false;
    },
    pushesFor(pid) {
      const now = D.now();
      return state.pushes.filter((p) => !D.before(now, p.sendAt) && db.audienceMatch(p, pid)).sort((a, b) => D.cmp(b.sendAt, a.sendAt));
    },
    estimateRecipients(audience, branchId) {
      return Object.keys(state.patients).filter((id) => db.audienceMatch({ audience, branchId }, id)).length;
    },
    sendPush({ kind, title, body, audience, branchId, author, sendAt }) {
      const p = { id: db.nextId("push"), kind, title, body, audience, branchId: branchId ?? null, createdAt: D.iso(D.now()), sendAt: D.iso(sendAt || D.now()), recipients: db.estimateRecipients(audience, branchId), author, readBy: [] };
      state.pushes.push(p);
      db.commit();
      return p;
    },
    markPushRead(pushId, pid) {
      const p = state.pushes.find((x) => x.id === pushId);
      if (p && !p.readBy.includes(pid)) { p.readBy.push(pid); db.commit(); }
    },

    // chat
    thread: (id) => state.chats.filter((m) => m.thread === id).sort((a, b) => D.cmp(a.at, b.at)),
    patientThreads() {
      const last = {};
      for (const m of state.chats) {
        if (m.thread.startsWith("tech:")) continue;
        if (!last[m.thread] || D.before(last[m.thread], m.at)) last[m.thread] = m.at;
      }
      return Object.keys(last).sort((a, b) => D.cmp(last[b], last[a]));
    },
    unreadIn: (th, forStaff) => state.chats.filter((m) => m.thread === th && !m.read && m.fromStaff !== forStaff).length,
    markThreadRead(th, byStaff) {
      let changed = false;
      for (const m of state.chats) if (m.thread === th && !m.read && m.fromStaff !== byStaff) { m.read = true; changed = true; }
      if (changed) db.commit();
    },
    postChat(thread, { fromStaff, sender, text, auto = false }) {
      const m = { id: db.nextId("msg"), thread, fromStaff, sender, text, at: D.iso(D.now()), auto, read: false };
      state.chats.push(m);
      db.commit();
      return m;
    },
    replyDelay: 1400,
    patientSend(pid, name, text) {
      const first = !db.thread(pid).some((m) => m.fromStaff);
      db.postChat(pid, { fromStaff: false, sender: name, text });
      const reply = clinicAutoReply(text, first);
      if (reply) setTimeout(() => db.postChat(pid, { fromStaff: true, sender: "Admin Klinik", text: reply, auto: true }), db.replyDelay);
    },
    techSend(branchId, adminName, text) {
      const th = KG.techThread(branchId);
      db.postChat(th, { fromStaff: false, sender: adminName, text });
      const reply = techReply(text);
      setTimeout(() => db.postChat(th, { fromStaff: true, sender: "Admin Teknis · Rina", text: reply }), db.replyDelay);
    },
  });

  function clinicAutoReply(text, first) {
    const q = text.toLowerCase();
    if (q.includes("jadwal") || q.includes("ubah") || q.includes("reschedule")) return "Untuk mengubah jadwal, batalkan reservasi lama lalu buat reservasi baru di menu Reservasi. Bila butuh bantuan, admin cabang akan membantu di chat ini.";
    if (q.includes("biaya") || q.includes("harga")) return "Reservasi tidak dipungut biaya. Biaya tindakan dijelaskan dokter setelah pemeriksaan.";
    if (q.includes("lokasi") || q.includes("alamat")) return "Alamat setiap cabang ada di menu Cabang. Tekan kartu cabang untuk melihat detail dan petunjuk arah.";
    if (q.includes("antre") || q.includes("antri")) return "Nomor antrean dibuat saat check-in. Posisi antrean terlihat di halaman tiket.";
    if (first) return "Terima kasih, pesan Anda sudah kami terima. Admin klinik akan membalas pada jam operasional (08.00–20.00 WIB).";
    return null;
  }
  function techReply(text) {
    const q = text.toLowerCase();
    if (q.includes("printer") || q.includes("cetak") || q.includes("tiket")) return 'Untuk printer tiket: pastikan kabel USB terpasang dan kertas thermal 58 mm terisi, lalu coba "Cetak Tiket" lagi. Kalau masih gagal, kirim foto lampu indikatornya ya.';
    if (q.includes("scan") || q.includes("qr") || q.includes("pemindai")) return "Untuk pemindai QR: klik kolom pindai di Meja Dokter sampai kursor aktif, lalu pindai lagi. Scanner USB bekerja seperti keyboard.";
    if (q.includes("login") || q.includes("akun") || q.includes("password")) return "Reset akun admin dilakukan oleh tim teknis. Kami cek dulu, mohon tunggu ±10 menit. Jangan kirim password lewat chat.";
    if (q.includes("lambat") || q.includes("error") || q.includes("gagal")) return "Terima kasih laporannya. Boleh sebutkan halaman dan jam kejadiannya? Kami cek log sistemnya.";
    return "Halo, tim teknis di sini. Pesan sudah kami terima dan sedang kami tindak lanjuti.";
  }

  function emit() { for (const fn of [...listeners]) { try { fn(); } catch (e) { console.error(e); } } }

  // ----------------------------------------------------------------- seed
  const NAMES = ["Rina Kusuma", "Adi Pratama", "Siti Rahmawati", "Budi Santoso", "Dewi Lestari", "Hendra Wijaya", "Maya Anggraini", "Fajar Nugroho", "Lina Marlina", "Rizky Ramadhan", "Putri Ayu", "Agus Setiawan", "Nadia Safitri", "Yoga Permana", "Indah Purnama", "Dimas Saputra"];
  function strHash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
  const S = () => state;
  function record(text, refId, branch) { S().log.push({ at: D.iso(D.now()), branchId: branch, text, refId: refId ?? null }); }
  function addShiftsFor(d) {
    [...d.weekdays].sort((a, b) => a - b).forEach((wd, i) => {
      const rule = RULES.find((r) => r.weekdays.includes(wd));
      S().shifts.push({ id: `sh${S().id++}`, doctorId: d.id, branchId: d.branchIds[i % d.branchIds.length], weekday: wd, start: rule.doctorStart, end: rule.doctorEnd, active: true });
    });
  }
  KG.addShiftsFor = addShiftsFor;
  function patientFor(name, phone) {
    const found = Object.values(S().patients).find((p) => p.phone === phone);
    if (found) return found;
    const p = { id: `pt${S().id++}`, name, phone, tier: "umum", memberNumber: null, memberUntil: null };
    S().patients[p.id] = p;
    return p;
  }
  KG.patientFor = patientFor;

  function seedAdmin() {
    const st = S();
    const now = D.now();
    const day = D.dateOnly(now);
    BRANCHES.forEach((b, k) => {
      const rule = Config.ruleFor(day) || RULES[0];
      const start = rule.doctorStart;
      const count = 11 + (k % 3);
      const services = st.catalog.services;
      for (let i = 0; i < count; i++) {
        const name = NAMES[(k * 5 + i) % NAMES.length];
        const phone = `0812${31000000 + k * 1000 + i * 37}`;
        const member = i === 2;
        const p = { id: `pt${b.id}_${i}`, name, phone, tier: member ? "member" : "umum",
          memberNumber: member ? `MBR-2026-${(strHash(phone) % 9000) + 1000}` : null,
          memberUntil: member ? D.iso(D.utc(2027, 6 + (i % 6), 1)) : null };
        st.patients[p.id] = p;
        const at = D.add(day, (start + Math.floor(i / 2) * 30) * MIN);
        const svc = services[i % services.length];
        const docs = db.doctorsFor(b.id, svc.type);
        const r = {
          id: `r${st.id++}`, reservationCode: db.nextReservationCode(b.id), clinicId: Config.clinicId,
          branchId: b.id, patientId: p.id, serviceId: svc.id,
          doctorId: !docs.length || i % 4 === 3 ? null : docs[0].id,
          requestedDateTime: D.iso(at), source: i % 3 === 1 ? "whatsapp" : "mobileApp", status: "confirmed",
          createdAt: D.iso(D.add(now, -((30 - i * 3) * HOUR + i * 7 * MIN))), patientName: name, patientPhone: phone,
        };
        st.reservations.push(r);
        if (i < 7) {
          const status = ["completed", "completed", "completed", "inTreatment", "called", "waiting", "waiting"][i];
          const t = db.issueTicket(b.id, p.id, r.id);
          const done = status === "completed";
          const checkedIn = done ? D.add(now, -(150 - i * 35) * MIN) : D.add(at, -(10 - i) * MIN);
          t.checkedInAt = D.iso(checkedIn);
          t.status = status;
          const branchDocs = db.doctorsFor(b.id);
          if (branchDocs.length && status !== "waiting") {
            const doc = status === "inTreatment" ? branchDocs[0] : status === "called" ? branchDocs[1 % branchDocs.length] : branchDocs[(k + i) % branchDocs.length];
            st.ticketDoctor[t.id] = doc.id;
          }
          if (done) db.addRecordForTicket(t);
          r.status = "checkedIn";
          record(`Check-in · tiket ${t.queueCode}`, r.id, b.id);
        } else if (i === count - 1) r.status = "cancelled";
        else if (i === count - 2 && k % 2 === 0) r.status = "noShow";
        else if (i % 2 === 0) st.nearby.push(r.id);
        st.log.push({ at: r.createdAt, branchId: b.id, text: r.source === "whatsapp" ? "Reservasi WhatsApp diinput admin · Terjadwal" : "Reservasi dari aplikasi · otomatis Terjadwal", refId: r.id });
      }
      for (let d = 1; d <= 2; d++) {
        const name = NAMES[(k * 3 + d + 7) % NAMES.length];
        const phone = `0813${52000000 + k * 100 + d}`;
        const p = patientFor(name, phone);
        const next = D.add(day, d * DAY);
        const rr = Config.ruleFor(next);
        st.reservations.push({
          id: `r${st.id++}`, reservationCode: db.nextReservationCode(b.id), clinicId: Config.clinicId, branchId: b.id,
          patientId: p.id, serviceId: st.catalog.services[d % 3].id, doctorId: null,
          requestedDateTime: D.iso(D.add(next, rr.doctorStart * MIN)), source: "mobileApp", status: "confirmed",
          createdAt: D.iso(D.add(now, -(20 * d + k) * MIN)), patientName: name, patientPhone: phone,
        });
      }
      const last = st.reservations[st.reservations.length - 1];
      st.notices.push({ id: `n${st.id++}`, branchId: b.id, kind: "newReservation", title: "Reservasi baru dari aplikasi", body: `${last.patientName} · ${IdDate.dateTime(last.requestedDateTime)}`, at: D.iso(D.add(now, -12 * MIN)), read: false });
      st.notices.push({ id: `n${st.id++}`, branchId: b.id, kind: "queue", title: "Antrean berjalan", body: "Pasien dipanggil ke Ruang Dokter 1.", at: D.iso(D.add(now, -40 * MIN)), read: true });
    });
    st.notices.push({ id: `n${st.id++}`, branchId: null, kind: "announcement", title: "Pengumuman operasional", body: "Mohon cek ulang jadwal praktik dokter minggu ini.", at: D.iso(D.add(now, -3 * HOUR)), read: false });
  }

  function seedOps() {
    const st = S();
    const now = D.now();
    for (const t of st.tickets) {
      const m = (st.queueTimes[t.id] = { waiting: t.checkedInAt });
      if (t.status !== "waiting") m.called = D.iso(D.add(t.checkedInAt, 4 * MIN));
      if (t.status === "inTreatment" || t.status === "completed") m.inTreatment = D.iso(D.add(t.checkedInAt, 6 * MIN));
      if (t.status === "completed") m.completed = D.iso(D.add(t.checkedInAt, 21 * MIN));
    }
    let n = 0;
    for (const p of Object.values(st.patients)) {
      const branch = st.reservations.find((r) => r.patientId === p.id)?.branchId;
      const count = n % 4;
      for (let j = 0; j < count; j++) {
        const at = D.add(D.dateOnly(now), -(21 * (j + 1) + (n % 9)) * DAY + 17 * HOUR);
        (st.pastVisits[p.id] = st.pastVisits[p.id] || []).push({ at: D.iso(at), branchId: branch, serviceId: st.catalog.services[(n + j) % 3].id, queueCode: `A-0${10 + ((n + j) % 40)}` });
      }
      if (n % 5 === 1) st.patientNotes[p.id] = "Lebih nyaman dihubungi via WhatsApp sore hari.";
      n++;
    }
    BASE_DOCTORS.forEach(addShiftsFor);
    st.leaves.push({ id: `lv${st.id++}`, doctorId: st.catalog.doctors[0].id, date: D.iso(D.add(D.dateOnly(now), 6 * DAY)), note: "Cuti" });
    for (const b of BRANCHES) st.settings[b.id] = { address: b.address || "", whatsapp: b.whatsappNumber || "", open: true, cutoffBefore: 0 };
  }

  function demoReservations(pid, member) {
    const now = D.now();
    const at = (off, h, m = 0) => { const d = D.add(now, off * DAY); return D.utc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), h, m); };
    const firstSlot = (off) => { const d = D.add(now, off * DAY); const s = Config.ruleFor(d)?.doctorStart ?? 17 * 60; return at(off, Math.floor(s / 60), s % 60); };
    const make = (id, code, branchId, serviceId, when, status, doctorId) => ({
      id, reservationCode: code, clinicId: Config.clinicId, branchId, patientId: pid, serviceId,
      requestedDateTime: D.iso(when), source: "mobileApp", status, createdAt: D.iso(D.add(when, -3 * DAY)),
      doctorId: doctorId ?? null, patientName: member ? KG.demo.memberName : KG.demo.patientName,
      patientPhone: member ? KG.demo.memberPhone : KG.demo.patientPhone,
    });
    return [
      make(member ? "member_today" : "demo_today", member ? "KG-SRP-0415" : "KG-SRP-0412", "branch_serpong", "service_orthodontics", firstSlot(0), "confirmed", "doc_arief"),
      make(member ? "member_past" : "demo_past", member ? "KG-SRP-0301" : "KG-SRP-0298", "branch_serpong", member ? "service_orthodontics" : "service_general", at(-62, 10), "checkedIn", member ? "doc_arief" : "doc_nadia"),
      make(member ? "member_cancelled" : "demo_cancelled", member ? "KG-BKS-0388" : "KG-BKS-0391", "branch_bekasi", "service_general", at(-8, 11), "cancelled"),
    ];
  }
  KG.demoReservations = demoReservations;

  function seedDemoExtras() {
    const st = S();
    const now = D.now();
    const ago = (days) => D.add(D.utc(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate(), 10), -days * DAY);
    const T = (t, c, n) => ({ t, c, n: n ?? null });
    st.records.push(
      { id: "rm_demo_1", patientId: "patient_demo", visitAt: D.iso(ago(62)), branchId: "branch_serpong", doctorId: "doc_nadia", serviceId: "service_general",
        complaint: "Gusi berdarah saat sikat gigi.", findings: [T(31, "watch", "Karang gigi"), T(41, "watch", "Karang gigi"), T(26, "filled")],
        diagnosis: "Gingivitis ringan akibat karang gigi.", treatment: "Scaling (pembersihan karang gigi) seluruh rahang.",
        advice: "Gunakan benang gigi setiap malam. Kontrol 6 bulan lagi.", nextControl: D.iso(D.add(ago(62), 180 * DAY)), ticketId: null },
      { id: "rm_demo_2", patientId: "patient_demo", visitAt: D.iso(ago(240)), branchId: "branch_serpong", doctorId: "doc_bima", serviceId: "service_general",
        complaint: "Gigi geraham kanan atas berlubang.", findings: [T(26, "caries", "Karies email-dentin"), T(18, "missing")],
        diagnosis: "Karies dentin gigi 26.", treatment: "Penambalan komposit gigi 26.", advice: "Kurangi makanan manis, sikat gigi 2× sehari.", nextControl: null, ticketId: null },
    );
    [30, 58, 120].forEach((days, i) => {
      const f = [13, 12, 11, 21, 22, 23, 33, 32, 31, 41, 42].map((n) => T(n, "bracket"));
      if (i === 2) f.push(T(43, "watch", "Crowding"));
      st.records.push({ id: `rm_member_${i + 1}`, patientId: "patient_member", visitAt: D.iso(ago(days)), branchId: "branch_serpong", doctorId: "doc_arief", serviceId: "service_orthodontics",
        complaint: i === 2 ? "Gigi depan berjejal." : "Kontrol rutin behel.", findings: f,
        diagnosis: i === 2 ? "Maloklusi kelas I dengan crowding anterior." : "Perawatan ortodonti berjalan baik.",
        treatment: i === 2 ? "Pemasangan behel metal rahang atas & bawah." : "Penggantian karet dan aktivasi kawat.",
        advice: "Hindari makanan keras/lengket. Kontrol 4 minggu sekali.", nextControl: D.iso(D.add(ago(days), 28 * DAY)), ticketId: null });
    });
    const push = (id, kind, title, body, audience, branchId, when, recipients, author) => ({ id, kind, title, body, audience, branchId, createdAt: D.iso(when), sendAt: D.iso(when), recipients, author, readBy: [] });
    st.pushes.push(
      push("push_seed_1", "promo", "Scaling hemat akhir tahun", "Diskon 20% scaling di semua cabang sampai 31 Desember.", "all", null, ago(2), 2, "Admin Organisasi"),
      push("push_seed_2", "holiday", "Libur Natal", "Cabang Serpong tutup 25 Desember. Buka kembali 26 Desember.", "all", "branch_serpong", ago(1), 2, "Admin Cabang Serpong"),
    );
    const msg = (th, staff, who, text, min) => ({ id: `msg_seed_${st.chats.length}`, thread: th, fromStaff: staff, sender: who, text, at: D.iso(D.add(now, -min * MIN)), auto: false, read: true });
    st.chats.push(msg("patient_demo", false, KG.demo.patientName, "Halo, apakah cabang Serpong buka hari Minggu?", 1500));
    st.chats.push(msg("patient_demo", true, "Admin Klinik", "Halo Kak, cabang Serpong buka hari Minggu pukul 10.00–15.00.", 1490));
    st.chats.push(msg(KG.techThread("branch_serpong"), false, "Admin Cabang", "Printer tiket sempat tidak merespons pagi ini.", 600));
    st.chats.push(msg(KG.techThread("branch_serpong"), true, "Admin Teknis · Rina", "Sudah kami cek dari jarak jauh, driver printer diperbarui. Silakan dicoba lagi.", 590));
  }

  function seedDemoOperations() {
    const st = S();
    const now = D.now();
    const minutesAgo = (m) => D.add(now, -m * MIN);
    let n = 0;
    const msg = (th, staff, who, text, min, read = true) => ({ id: `msg_ops_${n++}`, thread: th, fromStaff: staff, sender: who, text, at: D.iso(minutesAgo(min)), auto: false, read });
    const pid = (i) => `ptbranch_serpong_${i}`;
    const pname = (i) => st.patients[pid(i)]?.name || "Pasien";
    st.chats.push(
      msg(pid(5), false, pname(5), "Selamat sore, apakah saya perlu puasa sebelum cabut gigi?", 95),
      msg(pid(5), true, "Admin Serpong", "Tidak perlu puasa, Kak. Cukup makan seperti biasa dan bawa obat rutin bila ada.", 90),
      msg(pid(5), false, pname(5), "Baik, terima kasih.", 88),
      msg(pid(6), false, pname(6), "Saya sudah check-in, kira-kira masih berapa lama ya?", 14, false),
      msg(pid(1), false, pname(1), "Apakah bisa minta surat keterangan dokter setelah pemeriksaan?", 240),
      msg(pid(1), true, "Admin Serpong", "Bisa, Kak. Silakan minta ke dokter saat pemeriksaan, nanti kami siapkan di resepsionis.", 232),
      msg(KG.techThread("branch_bekasi"), false, "Admin Bekasi", "Pemindai QR di meja dokter 2 tidak terbaca.", 180),
      msg(KG.techThread("branch_bekasi"), true, "Admin Teknis · Dimas", "Coba cabut dan pasang ulang kabel USB-nya. Bila masih gagal, kami kirim pengganti besok pagi.", 170),
      msg(KG.techThread("branch_cempaka_putih"), false, "Admin Cempaka Putih", "Notifikasi reservasi baru tidak muncul di komputer resepsionis.", 60, false),
    );
    const push = (id, kind, title, body, audience, branch, daysAgo, recipients, author) => ({ id, kind, title, body, audience, branchId: branch, createdAt: D.iso(D.add(now, -daysAgo * DAY)), sendAt: D.iso(D.add(now, -daysAgo * DAY)), recipients, author, readBy: [] });
    st.pushes.push(
      push("push_ops_1", "reminder", "Jangan lupa kontrol behel", "Jadwal kontrol behel Anda bulan ini sudah bisa dipesan di aplikasi.", "upcoming", "branch_serpong", 3, 18, "Admin Cabang Serpong"),
      push("push_ops_2", "info", "Ruang tunggu baru di Bekasi", "Ruang tunggu cabang Bekasi kini lebih luas dan dilengkapi area bermain anak.", "all", "branch_bekasi", 5, 64, "Admin Cabang Bekasi"),
      push("push_ops_3", "promo", "Member: bleaching hemat", "Khusus member, potongan 15% untuk bleaching sampai akhir bulan.", "members", null, 8, 41, "Admin Organisasi"),
    );
    const today = D.dateOnly(now);
    st.leaves.push(
      { id: "lv_ops_1", doctorId: "doc_arief", date: D.iso(D.add(today, 3 * DAY)), note: "Seminar ortodonti" },
      { id: "lv_ops_2", doctorId: "doc_siti", date: D.iso(D.add(today, 9 * DAY)), note: "Cuti tahunan" },
    );
    if (!Object.keys(st.staff).length) {
      for (const [u, name, branch, mustChange] of [
        ["admin.bekasi", "Sari Wulandari", "branch_bekasi", false],
        ["admin.cempaka", "Yusuf Maulana", "branch_cempaka_putih", false],
        ["admin.sagan", "Putri Anggraini", "branch_sagan", true],
      ]) st.staff[u] = { password: "demo123", role: "branch", name, branch, doctor: null, email: null, mustChange };
    }
    const plan = (day, branch, start, end) => ({ weekday: day, branchId: branch, start, end });
    const laras = db.doctorById("doc_laras"), bima = db.doctorById("doc_bima"), nadia = db.doctorById("doc_nadia");
    const req = (o) => Object.assign({ photoChanged: false, asset: null, photo: null, shifts: null, reason: null, decidedAt: null, decidedBy: null }, o);
    if (laras) st.doctorRequests.push(req({
      id: "req_ops_1", doctor: laras.id, at: D.iso(minutesAgo(75)), status: "pending", name: laras.name, specialty: laras.specialty,
      branches: laras.branchIds, days: [...laras.weekdays, 6], services: laras.services, email: laras.email, phone: laras.phone,
      shifts: [...[...laras.weekdays].sort((a, b) => a - b).map((wd, i) => plan(wd, laras.branchIds[i % laras.branchIds.length], 17 * 60, 21 * 60)), plan(6, laras.branchIds[0], 9 * 60, 13 * 60)],
    }));
    if (bima) st.doctorRequests.push(req({
      id: "req_ops_2", doctor: bima.id, at: D.iso(minutesAgo(30)), status: "pending", name: bima.name, specialty: "Dokter gigi umum (estetik)",
      branches: bima.branchIds, days: bima.weekdays, services: bima.services, email: "bima.prasetyo.drg@gmail.com", phone: bima.phone,
    }));
    if (nadia) st.doctorRequests.push(req({
      id: "req_ops_3", doctor: nadia.id, at: D.iso(D.add(now, -2 * DAY)), status: "approved", name: nadia.name, specialty: nadia.specialty,
      branches: nadia.branchIds, days: nadia.weekdays, services: nadia.services, email: nadia.email, phone: nadia.phone,
      decidedAt: D.iso(D.add(now, -2 * DAY + HOUR)), decidedBy: "Admin Organisasi",
    }));
    for (const title of ["Perubahan profil drg. Laras Anindita", "Perubahan profil drg. Bima Prasetyo"]) {
      db.addNotice(null, "approval", title, "Menunggu persetujuan admin di menu Persetujuan.");
    }
  }

  function seedDemoClinic() {
    seedAdmin();
    seedOps();
    for (const member of [false, true]) {
      const id = member ? "patient_member" : "patient_demo";
      db.upsertPatient({
        id, name: member ? KG.demo.memberName : KG.demo.patientName, phone: member ? KG.demo.memberPhone : KG.demo.patientPhone,
        tier: member ? "member" : "umum", memberNumber: member ? KG.demo.memberNumber : null,
        memberUntil: member ? D.iso(D.utc(2027, 12, 31)) : null,
      });
      for (const r of demoReservations(id, member)) if (!db.reservationById(r.id)) state.reservations.push(r);
    }
    seedDemoExtras();
    seedDemoOperations();
  }

  // --------------------------------------------------------- start & sinkron
  function boot() {
    muted = true;
    state = emptyState();
    seedDemoClinic();
    state.seedDay = D.iso(D.dateOnly(D.now()));
    state.rev = 0;
    muted = false;
    lastSaved = JSON.stringify(state);
    if (channel) {
      channel.onmessage = (e) => {
        const msg = e.data;
        if (typeof msg !== "string") return;
        if (msg === "H") { channel.postMessage("S:" + (lastSaved || JSON.stringify(state))); return; }
        if (!msg.startsWith("S:")) return;
        const raw = msg.slice(2);
        if (!raw || raw === lastSaved) return;
        let theirs;
        try { theirs = JSON.parse(raw); } catch (err) { return; }
        if ((theirs.rev || 0) < state.rev) { channel.postMessage("S:" + (lastSaved || JSON.stringify(state))); return; }
        lastSaved = raw;
        state = theirs;
        emit();
      };
      channel.postMessage("H");
    }
  }
  boot();
})(window);
