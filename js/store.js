/* In-browser clinic data. Shared by both pages through localStorage. */
(function (root) {
  const KG = (root.KG = root.KG || {});
  const KEY = "kg2t-demo-v1";

  const RULES = [
    { days: [1, 2, 3, 4, 5], label: "Senin–Jumat", hours: "17.00–18.30", start: 17 * 60, end: 18 * 60 + 30, info: "Buka 16.30 · batas ambil nomor 18.30" },
    { days: [6], label: "Sabtu", hours: "10.00–16.00", start: 10 * 60, end: 16 * 60, info: "Buka 10.00–15.00 · batas ambil nomor 15.00" },
    { days: [7], label: "Minggu", hours: "10.00–13.00", start: 10 * 60, end: 13 * 60, info: "Buka 10.00–15.00 · batas ambil nomor 14.00" },
  ];

  const CATALOG = {
    branches: [
      { id: "branch_cempaka_putih", name: "Cempaka Putih", short: "CPT", address: "Jl. Cempaka Putih Raya No. 21, Jakarta Pusat", whatsapp: "+62 811-0000-2001" },
      { id: "branch_bekasi", name: "Bekasi", short: "BKS", address: "Jl. Ahmad Yani No. 88, Bekasi Selatan, Kota Bekasi", whatsapp: "+62 811-0000-2002" },
      { id: "branch_serpong", name: "Serpong", short: "SRP", address: "Ruko Golden Boulevard Blok C-7, BSD, Tangerang Selatan", whatsapp: "+62 811-0000-2003" },
      { id: "branch_tembalang", name: "Tembalang", short: "TBL", address: "Jl. Banjarsari Raya No. 12, Tembalang, Semarang", whatsapp: "+62 811-0000-2004" },
      { id: "branch_yogyakarta", name: "Yogyakarta", short: "YGY", address: "Jl. Kaliurang Km 5 No. 40, Sleman, Yogyakarta", whatsapp: "+62 811-0000-2005" },
      { id: "branch_sagan", name: "Sagan", short: "SGN", address: "Jl. Prof. Herman Yohanes No. 9, Sagan, Yogyakarta", whatsapp: "+62 811-0000-2006" },
    ],
    services: [
      { id: "service_general", type: "general", name: "Umum", photo: "service_general.jpg", blurb: "Perawatan gigi umum. Kebutuhan Anda diperiksa langsung oleh dokter." },
      { id: "service_orthodontics", type: "orthodontics", name: "Ortho", photo: "service_orthodontics.jpg", blurb: "Layanan ortodonti untuk susunan gigi. Rencana ditentukan dokter." },
      { id: "service_implant", type: "implant", name: "Implan", photo: "service_implant.jpg", blurb: "Layanan implan gigi. Pemeriksaan awal dilakukan oleh dokter." },
    ],
    doctors: [
      { id: "doc_nadia", name: "drg. Nadia Putri", specialty: "Dokter gigi umum", username: "dokter.nadia", photo: "doc_nadia.jpg", branchIds: ["branch_cempaka_putih", "branch_bekasi", "branch_serpong"], weekdays: [1, 3, 5, 6], services: ["general"] },
      { id: "doc_arief", name: "drg. Arief Wicaksono, Sp.Ort", specialty: "Spesialis ortodonti", username: "dokter.arief", photo: "doc_arief.jpg", branchIds: ["branch_serpong", "branch_cempaka_putih", "branch_sagan"], weekdays: [1, 2, 4, 6, 7], services: ["orthodontics", "general"] },
      { id: "doc_laras", name: "drg. Laras Anindita", specialty: "Dokter gigi umum", username: "dokter.laras", photo: "doc_laras.jpg", branchIds: ["branch_yogyakarta", "branch_sagan", "branch_tembalang"], weekdays: [2, 3, 5, 6, 7], services: ["general"] },
      { id: "doc_bima", name: "drg. Bima Prasetyo", specialty: "Dokter gigi umum", username: "dokter.bima", photo: "doc_bima.jpg", branchIds: ["branch_bekasi", "branch_tembalang", "branch_serpong"], weekdays: [1, 2, 4, 7], services: ["general"] },
      { id: "doc_siti", name: "drg. Siti Rahmawati, Sp.Pros", specialty: "Spesialis prostodonti (implan)", username: "dokter.siti", photo: "doc_siti.jpg", branchIds: ["branch_cempaka_putih", "branch_yogyakarta", "branch_bekasi"], weekdays: [2, 4, 6], services: ["implant", "general"] },
      { id: "doc_hendra", name: "drg. Hendra Gunawan, Sp.Ort", specialty: "Spesialis ortodonti", username: "dokter.hendra", photo: "doc_hendra.jpg", branchIds: ["branch_tembalang", "branch_yogyakarta", "branch_bekasi"], weekdays: [3, 5, 6], services: ["orthodontics", "implant"] },
    ],
  };

  const PATIENTS = {
    pasien: { password: "demo123", patientId: "patient_demo", name: "Rina Pratiwi", phone: "081200000000", tier: "umum" },
    member: { password: "demo123", patientId: "patient_member", name: "Dimas Ardiansyah", phone: "081200000001", tier: "member" },
  };

  const STAFF = [
    { username: "admin.serpong", password: "demo123", role: "branch", name: "Admin Cabang Serpong", branchId: "branch_serpong" },
    { username: "admin.pusat", password: "demo123", role: "org", name: "Admin Organisasi", branchId: "branch_serpong" },
    ...CATALOG.doctors.map((d) => ({
      username: d.username,
      password: "demo123",
      role: "doctor",
      name: d.name,
      doctorId: d.id,
      branchId: d.branchIds.includes("branch_serpong") ? "branch_serpong" : d.branchIds[0],
    })),
  ];

  const WD = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
  const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

  function isoWd(date) {
    const d = date instanceof Date ? date : new Date(date);
    return d.getDay() === 0 ? 7 : d.getDay();
  }

function parseDay(value) {
  if (value instanceof Date) return new Date(value.getFullYear(), value.getMonth(), value.getDate(), 12, 0, 0, 0);
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
  return new Date(value);
}

function dayKey(value) {
  const d = value instanceof Date ? value : new Date(value);
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${m}-${day}`;
  }

  function dateAt(dayOffset, minutes) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(0, 0, 0, 0);
    d.setMinutes(minutes);
    return d.toISOString();
  }

  function uid(prefix) {
    return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
  }

  function scheduleOf(value) {
    const wd = isoWd(value || new Date());
    return RULES.find((rule) => rule.days.includes(wd)) || RULES[0];
  }

  function branchRaw(id) {
    return CATALOG.branches.find((b) => b.id === id) || null;
  }

  function serviceRaw(id) {
    return CATALOG.services.find((s) => s.id === id) || null;
  }

  let state = null;
  const listeners = new Set();
  let bc = null;

  function read() {
    try {
      const raw = root.localStorage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (data && data.v === 1 && Array.isArray(data.patients)) return data;
    } catch {
      /* ignore broken storage */
    }
    return null;
  }

  function persist() {
    root.localStorage.setItem(KEY, JSON.stringify(state));
    try {
      bc?.postMessage({ rev: state.rev });
    } catch {
      /* private mode */
    }
  }

  function emit() {
    for (const fn of [...listeners]) fn(state);
  }

  function reload() {
    const incoming = read();
    if (!incoming || incoming.rev === state.rev) return;
    state = incoming;
    emit();
  }

function update(fn) {
  const prev = state;
  const draft = JSON.parse(JSON.stringify(state));
  state = draft;
  let ok = false;
  try {
    ok = fn(draft) !== false;
  } catch (error) {
    state = prev;
    throw error;
  }
  if (!ok) {
    state = prev;
    return;
  }
  state.rev = (prev.rev || 1) + 1;
  persist();
  emit();
}

  function log(s, branchId, text, refId) {
    s.logs.unshift({ at: new Date().toISOString(), branchId, text, refId });
    if (s.logs.length > 180) s.logs.length = 180;
  }

  function issueCode(s, branchId, priority, when) {
    const key = `${branchId}:${dayKey(when || new Date())}`;
    if (!s.counters[key]) s.counters[key] = { A: 1, P: 1 };
    const kind = priority ? "P" : "A";
    const n = s.counters[key][kind]++;
    return `${kind}-${String(n).padStart(2, "0")}`;
  }

  function nextCode(s, branchId) {
    s.codeSeq += 1;
    const branch = branchRaw(branchId);
    return `KG-${branch ? branch.short : "KG"}-${String(s.codeSeq).padStart(4, "0")}`;
  }

  function doctorMerged(id) {
    const base = CATALOG.doctors.find((d) => d.id === id);
    if (!base) return null;
    return { ...base, ...(state.doctorPatches[id] || {}) };
  }

  function doctors() {
    return CATALOG.doctors.map((d) => doctorMerged(d.id));
  }

  function isActive(res) {
    if (!res || ["cancelled", "no_show", "done", "skipped"].includes(res.status)) return false;
    const ticket = state.tickets.find((t) => t.reservationId === res.id);
    if (ticket && ["done", "skipped"].includes(ticket.status)) return false;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    if (new Date(res.at) < start && !ticket) return false;
    return res.status === "scheduled" || res.status === "checked_in";
  }

  function patientTouches(patientId, branchId) {
    if (!branchId) return true;
    return state.reservations.some((r) => r.patientId === patientId && r.branchId === branchId)
      || state.tickets.some((t) => t.patientId === patientId && t.branchId === branchId);
  }

  function seedTicket(s, res, status, doctorId, minutesAgo, priority) {
    const ticket = {
      id: `tk_${res.id}`,
      branchId: res.branchId,
      patientId: res.patientId,
      reservationId: res.id,
      code: issueCode(s, res.branchId, priority, res.at),
      status,
      priority: !!priority,
      doctorId: doctorId || null,
      checkedInAt: new Date(Date.now() - minutesAgo * 60000).toISOString(),
    };
    s.tickets.push(ticket);
    res.status = status === "done" ? "done" : "checked_in";
    return ticket;
  }

  function seedRecord(s, partial) {
    s.records.push({
      findings: [],
      advice: "Kontrol sesuai anjuran dokter.",
      ...partial,
    });
  }

  function fresh() {
    const s = {
      v: 1,
      rev: 1,
      codeSeq: 5100,
      patients: [
        { id: "patient_demo", name: "Rina Pratiwi", phone: "081200000000", tier: "umum", email: "rina.pratiwi@example.com" },
        { id: "patient_member", name: "Dimas Ardiansyah", phone: "081200000001", tier: "member", email: "dimas.ardiansyah@example.com", memberNumber: "M23-0001-0427", memberUntil: "2027-12-31" },
      ],
      accounts: [],
      reservations: [],
      tickets: [],
      records: [],
      chats: [],
      pushes: [],
      pushReads: { patient_demo: ["push_seed_1"] },
      logs: [],
      counters: {},
      settings: {},
      leaves: [
        { doctorId: "doc_arief", date: dayKey(dateAt(3, 0)), reason: "Seminar ortodonti" },
        { doctorId: "doc_siti", date: dayKey(dateAt(9, 0)), reason: "Cuti tahunan" },
      ],
      doctorPatches: {},
      requests: [
        {
          id: "req_laras",
          doctorId: "doc_laras",
          at: new Date(Date.now() - 75 * 60000).toISOString(),
          status: "pending",
          summary: "Mengajukan tambahan jam praktik Sabtu pagi.",
          currentText: "Spesialis: Dokter gigi umum",
          proposedText: "Jam Sabtu pagi di Yogyakarta, 10.00–13.00",
          patch: null,
        },
        {
          id: "req_bima",
          doctorId: "doc_bima",
          at: new Date(Date.now() - 30 * 60000).toISOString(),
          status: "pending",
          summary: "Mengubah spesialisasi.",
          currentText: "Dokter gigi umum",
          proposedText: "Dokter gigi umum (estetik)",
          patch: { specialty: "Dokter gigi umum (estetik)" },
        },
      ],
    };

    for (const b of CATALOG.branches) {
      s.settings[b.id] = { open: true, address: b.address, whatsapp: b.whatsapp };
    }

    const start = scheduleOf(new Date()).start;
    const makeRes = (fields) => {
      const res = {
        source: "app",
        status: "scheduled",
        createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
        doctorId: null,
        ...fields,
      };
      s.reservations.push(res);
      return res;
    };

    makeRes({
      id: "demo_today",
      code: "KG-SRP-0412",
      branchId: "branch_serpong",
      patientId: "patient_demo",
      serviceId: "service_orthodontics",
      doctorId: "doc_arief",
      at: dateAt(0, start),
      name: "Rina Pratiwi",
      phone: "081200000000",
    });
    makeRes({
      id: "member_today",
      code: "KG-SRP-0415",
      branchId: "branch_serpong",
      patientId: "patient_member",
      serviceId: "service_orthodontics",
      doctorId: "doc_arief",
      at: dateAt(0, start),
      name: "Dimas Ardiansyah",
      phone: "081200000001",
    });
    makeRes({
      id: "demo_past",
      code: "KG-SRP-0298",
      branchId: "branch_serpong",
      patientId: "patient_demo",
      serviceId: "service_general",
      doctorId: "doc_nadia",
      at: dateAt(-62, 10 * 60),
      status: "done",
      name: "Rina Pratiwi",
      phone: "081200000000",
    });
    makeRes({
      id: "member_past",
      code: "KG-SRP-0301",
      branchId: "branch_serpong",
      patientId: "patient_member",
      serviceId: "service_orthodontics",
      doctorId: "doc_arief",
      at: dateAt(-30, 10 * 60),
      status: "done",
      name: "Dimas Ardiansyah",
      phone: "081200000001",
    });
    makeRes({
      id: "demo_cancelled",
      code: "KG-BKS-0391",
      branchId: "branch_bekasi",
      patientId: "patient_demo",
      serviceId: "service_general",
      at: dateAt(-8, 11 * 60),
      status: "cancelled",
      name: "Rina Pratiwi",
      phone: "081200000000",
    });

    const story = [
      ["pt_dewi", "Dewi Lestari", "081230001001", "umum", "service_general", "doc_nadia", "done", 140],
      ["pt_budi", "Budi Santoso", "081230001002", "umum", "service_general", "doc_bima", "done", 110],
      ["pt_maya", "Maya Anggraini", "081230001003", "umum", "service_general", "doc_nadia", "serving", 40],
      ["pt_fajar", "Fajar Nugroho", "081230001004", "umum", "service_general", "doc_bima", "called", 28],
      ["pt_lina", "Lina Marlina", "081230001005", "umum", "service_general", null, "waiting", 18],
      ["pt_putri", "Putri Ayu", "081230001006", "member", "service_orthodontics", "doc_arief", "waiting", 12],
    ];
    for (const [id, name, phone, tier, serviceId, doctorId, status, ago] of story) {
      s.patients.push({
        id,
        name,
        phone,
        tier,
        memberNumber: tier === "member" ? "MBR-2026-2201" : null,
        memberUntil: tier === "member" ? "2027-06-30" : null,
      });
      const res = makeRes({
        id: `rs_${id}`,
        code: nextCode(s, "branch_serpong"),
        branchId: "branch_serpong",
        patientId: id,
        serviceId,
        doctorId,
        at: dateAt(0, start),
        name,
        phone,
        createdAt: new Date(Date.now() - ago * 60000).toISOString(),
      });
      const ticket = seedTicket(s, res, status, doctorId, ago, tier === "member");
      if (status === "done") {
        seedRecord(s, {
          id: `rm_${ticket.id}`,
          ticketId: ticket.id,
          patientId: id,
          branchId: "branch_serpong",
          doctorId,
          serviceId,
          visitAt: ticket.checkedInAt,
          complaint: "Kontrol rutin.",
          diagnosis: "Tidak ada keluhan akut.",
          treatment: "Pemeriksaan dan pembersihan area yang dikeluhkan.",
          advice: "Jaga kebersihan gigi. Kontrol bila ada keluhan.",
        });
      }
    }

    CATALOG.branches.forEach((b, index) => {
      if (b.id === "branch_serpong") return;
      const doc = CATALOG.doctors.find((d) => d.branchIds.includes(b.id));
      const serviceId = doc && doc.services.includes("general")
        ? "service_general"
        : doc && doc.services.includes("orthodontics")
          ? "service_orthodontics"
          : "service_implant";
      const people = [
        [`${b.short}_a`, "Raka Pratama", "done", 90],
        [`${b.short}_b`, "Nina Kartika", "waiting", 20],
        [`${b.short}_c`, "Eko Saputra", null, 0],
      ];
      people.forEach(([suffix, name, status], n) => {
        const pid = `pt_${suffix}`;
        const phone = `0813${String(52000000 + index * 100 + n)}`;
        s.patients.push({ id: pid, name: `${name}`, phone, tier: "umum" });
        const res = makeRes({
          id: `rs_${suffix}`,
          code: nextCode(s, b.id),
          branchId: b.id,
          patientId: pid,
          serviceId,
          doctorId: doc ? doc.id : null,
          at: dateAt(n === 2 ? 1 : 0, scheduleOf(dateAt(n === 2 ? 1 : 0, 0)).start),
          name,
          phone,
        });
        if (status) seedTicket(s, res, status, status === "waiting" ? null : doc && doc.id, status === "done" ? 80 : 15, false);
      });
    });

    seedRecord(s, {
      id: "rm_demo_1",
      patientId: "patient_demo",
      branchId: "branch_serpong",
      doctorId: "doc_nadia",
      serviceId: "service_general",
      visitAt: dateAt(-62, 10 * 60),
      complaint: "Gusi berdarah saat sikat gigi.",
      diagnosis: "Gingivitis ringan akibat karang gigi.",
      treatment: "Scaling seluruh rahang.",
      advice: "Gunakan benang gigi setiap malam. Kontrol 6 bulan lagi.",
      findings: [
        { tooth: 31, condition: "watch", note: "Karang gigi" },
        { tooth: 41, condition: "watch", note: "Karang gigi" },
        { tooth: 26, condition: "filled", note: "" },
      ],
    });
    seedRecord(s, {
      id: "rm_demo_2",
      patientId: "patient_demo",
      branchId: "branch_serpong",
      doctorId: "doc_bima",
      serviceId: "service_general",
      visitAt: dateAt(-240, 10 * 60),
      complaint: "Gigi geraham kanan atas berlubang.",
      diagnosis: "Karies dentin gigi 26.",
      treatment: "Penambalan komposit gigi 26.",
      advice: "Kurangi makanan manis. Sikat gigi dua kali sehari.",
      findings: [
        { tooth: 26, condition: "caries", note: "Karies email-dentin" },
        { tooth: 18, condition: "missing", note: "" },
      ],
    });
    seedRecord(s, {
      id: "rm_member_1",
      patientId: "patient_member",
      branchId: "branch_serpong",
      doctorId: "doc_arief",
      serviceId: "service_orthodontics",
      visitAt: dateAt(-30, 10 * 60),
      complaint: "Kontrol rutin behel.",
      diagnosis: "Perawatan ortodonti berjalan baik.",
      treatment: "Penggantian karet dan aktivasi kawat.",
      advice: "Hindari makanan keras. Kontrol 4 minggu lagi.",
      findings: [11, 12, 21, 22, 31, 32, 41, 42].map((tooth) => ({ tooth, condition: "bracket", note: "" })),
    });

    const ago = (mins) => new Date(Date.now() - mins * 60000).toISOString();
    s.chats.push(
      { id: "c1", thread: "patient_demo", fromStaff: false, sender: "Rina Pratiwi", text: "Halo, apakah cabang Serpong buka hari Minggu?", at: ago(1500), read: true },
      { id: "c2", thread: "patient_demo", fromStaff: true, sender: "Admin Klinik", text: "Halo Kak, cabang Serpong buka hari Minggu pukul 10.00–15.00.", at: ago(1490), read: true },
      { id: "c3", thread: "pt_lina", fromStaff: false, sender: "Lina Marlina", text: "Saya sudah check-in, kira-kira masih berapa lama ya?", at: ago(14), read: false },
      { id: "c4", thread: "tech:branch_serpong", fromStaff: false, sender: "Admin Cabang", text: "Printer tiket sempat tidak merespons pagi ini.", at: ago(600), read: true },
      { id: "c5", thread: "tech:branch_serpong", fromStaff: true, sender: "Admin Teknis", text: "Sudah kami cek dari jarak jauh, driver printer diperbarui. Silakan dicoba lagi.", at: ago(590), read: true },
    );
    s.pushes.push(
      { id: "push_seed_1", title: "Scaling hemat akhir tahun", body: "Diskon 20% scaling di semua cabang sampai 31 Desember.", audience: "all", branchId: null, at: dateAt(-2, 10 * 60), author: "Admin Organisasi" },
      { id: "push_seed_2", title: "Libur Natal", body: "Cabang Serpong tutup 25 Desember. Buka kembali 26 Desember.", audience: "all", branchId: "branch_serpong", at: dateAt(-1, 9 * 60), author: "Admin Cabang Serpong" },
      { id: "push_seed_3", title: "Member: bleaching hemat", body: "Khusus member, potongan 15% untuk bleaching sampai akhir bulan.", audience: "member", branchId: null, at: dateAt(-8, 11 * 60), author: "Admin Organisasi" },
    );
    return s;
  }

  try {
    bc = new root.BroadcastChannel("kg2t-demo");
    bc.onmessage = () => reload();
  } catch {
    bc = null;
  }
  root.addEventListener?.("storage", (event) => {
    if (event.key === KEY) reload();
  });

  state = read() || fresh();
  if (!read()) persist();

  function fail(result, error) {
    result.ok = false;
    result.error = error;
    return false;
  }

  KG.rules = RULES;
  KG.on = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };
  KG.snapshot = () => state;
  KG.reset = () => {
    state = fresh();
    persist();
    emit();
  };
  KG.parseDay = parseDay;
  KG.dayKey = dayKey;
  KG.isToday = (value) => dayKey(value) === dayKey(new Date());
  KG.sameDay = (a, b) => dayKey(a) === dayKey(b);
  KG.schedule = scheduleOf;
  KG.weekdayName = (n) => WD[n] || "";
  KG.fmtDate = (value, short = false) => {
    const d = new Date(value);
    const months = short ? MONTHS_SHORT : MONTHS;
    const year = short ? "" : ` ${d.getFullYear()}`;
    return `${DAYS[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]}${year}`;
  };
  KG.fmtTime = (value) => {
    const d = new Date(value);
    return `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
  };
  KG.visitLabel = (value) => `${KG.fmtDate(value)} · jam praktik dokter ${scheduleOf(value).hours} WIB`;
  KG.maskPhone = (phone) => {
    const digits = String(phone || "");
    if (digits.length < 7) return digits;
    return `${digits.slice(0, 4)}****${digits.slice(-3)}`;
  };
  KG.branches = () => CATALOG.branches.map((b) => ({ ...b, ...(state.settings[b.id] || {}), open: state.settings[b.id]?.open !== false }));
  KG.branch = (id) => KG.branches().find((b) => b.id === id) || null;
  KG.services = () => CATALOG.services;
  KG.service = (id) => serviceRaw(id);
  KG.doctors = () => doctors();
  KG.doctor = (id) => doctorMerged(id);
  KG.patient = (id) => state.patients.find((p) => p.id === id) || null;
  KG.patients = () => state.patients;
  KG.staffDirectory = () => STAFF;
  KG.shifts = (doctorId) => {
    const doc = doctorMerged(doctorId);
    if (!doc) return [];
    return [...doc.weekdays].sort((a, b) => a - b).map((wd, index) => ({
      wd,
      name: WD[wd],
      branchId: doc.branchIds[index % doc.branchIds.length],
      hours: (RULES.find((rule) => rule.days.includes(wd)) || RULES[0]).hours,
    }));
  };
  KG.doctorsFor = (branchId, serviceId, date) => {
    const svc = serviceRaw(serviceId);
    if (!svc) return [];
    const wd = isoWd(date);
    const key = dayKey(date);
    return doctors().filter((d) => d.branchIds.includes(branchId) && d.services.includes(svc.type) && d.weekdays.includes(wd) && !state.leaves.some((leave) => leave.doctorId === d.id && leave.date === key));
  };
  KG.doctorsAt = (branchId, serviceId) => {
    const type = serviceId ? serviceRaw(serviceId)?.type : null;
    return doctors().filter((d) => d.branchIds.includes(branchId) && (!type || d.services.includes(type)));
  };
  KG.reservations = () => state.reservations;
  KG.ticket = (id) => state.tickets.find((t) => t.id === id) || null;
  KG.ticketFor = (reservationId) => state.tickets.find((t) => t.reservationId === reservationId) || null;
  KG.activeReservation = (patientId) => state.reservations.find((r) => r.patientId === patientId && isActive(r)) || null;
  KG.isActive = isActive;
  KG.logsFor = (refId) => state.logs.filter((entry) => entry.refId === refId);
  KG.recordsFor = (patientId) => state.records.filter((r) => r.patientId === patientId).sort((a, b) => b.visitAt.localeCompare(a.visitAt));
  KG.recordForTicket = (ticketId) => state.records.find((r) => r.ticketId === ticketId) || null;
  KG.peopleAhead = (ticket) => {
    const list = state.tickets
      .filter((t) => t.branchId === ticket.branchId && KG.isToday(t.checkedInAt) && ["waiting", "called", "serving"].includes(t.status))
      .sort((a, b) => (a.priority === b.priority ? a.checkedInAt.localeCompare(b.checkedInAt) : a.priority ? -1 : 1));
    const index = list.findIndex((t) => t.id === ticket.id);
    return index < 0 ? 0 : index;
  };
  KG.queue = (branchId) => {
    const order = { serving: 0, called: 1, waiting: 2, skipped: 3, done: 4 };
    return state.tickets
      .filter((t) => t.branchId === branchId && KG.isToday(t.checkedInAt))
      .sort((a, b) => {
        const diff = (order[a.status] ?? 9) - (order[b.status] ?? 9);
        if (diff) return diff;
        if (a.priority !== b.priority) return a.priority ? -1 : 1;
        return a.checkedInAt.localeCompare(b.checkedInAt);
      });
  };
  KG.roomName = (branchId, doctorId) => {
    const docs = doctors().filter((d) => d.branchIds.includes(branchId));
    const index = docs.findIndex((d) => d.id === doctorId);
    return index < 0 ? "Ruang Dokter" : `Ruang Dokter ${index + 1}`;
  };
  KG.rooms = (branchId) => {
    const docs = doctors().filter((d) => d.branchIds.includes(branchId));
    const tickets = state.tickets.filter((t) => t.branchId === branchId && KG.isToday(t.checkedInAt));
    const rooms = docs.map((doc, index) => {
      const mine = tickets.filter((t) => t.doctorId === doc.id);
      const serving = mine.find((t) => t.status === "serving");
      const called = mine.find((t) => t.status === "called");
      return {
        id: doc.id,
        name: `Ruang Dokter ${index + 1}`,
        doctor: doc,
        mode: serving ? "melayani" : called ? "dipanggil" : "kosong",
        waiting: mine.filter((t) => t.status === "waiting").length,
        code: (serving || called)?.code || "",
      };
    });
    const lounge = tickets.filter((t) => !t.doctorId && (t.status === "waiting" || t.status === "called"));
    rooms.push({ id: "wait", name: "Ruang Tunggu", doctor: null, mode: "tunggu", waiting: lounge.length, code: lounge[0]?.code || "" });
    return rooms;
  };
  KG.pushesFor = (patient) => {
    if (!patient) return [];
    return state.pushes
      .filter((push) => (!push.branchId || patientTouches(patient.id, push.branchId)) && audienceOk(push, patient))
      .sort((a, b) => b.at.localeCompare(a.at));
  };
  function audienceOk(push, patient) {
    if (push.audience === "member") return patient.tier === "member";
    if (push.audience === "umum") return patient.tier !== "member";
    if (push.audience === "upcoming") return !!KG.activeReservation(patient.id);
    return true;
  }
  KG.unreadPushes = (patient) => {
    if (!patient) return 0;
    const seen = new Set(state.pushReads[patient.id] || []);
    return KG.pushesFor(patient).filter((push) => !seen.has(push.id)).length;
  };
  KG.chats = (thread) => state.chats.filter((m) => m.thread === thread).sort((a, b) => a.at.localeCompare(b.at));
  KG.unreadThread = (thread, readerIsStaff) => state.chats.filter((m) => m.thread === thread && m.fromStaff !== readerIsStaff && !m.read).length;
  KG.inbox = (branchId) => {
    const threads = [];
    for (const msg of state.chats) {
      if (msg.thread.startsWith("tech:")) continue;
      if (branchId && !patientTouches(msg.thread, branchId)) continue;
      if (!threads.includes(msg.thread)) threads.push(msg.thread);
    }
    return threads;
  };
  KG.unreadInbox = (branchId) => KG.inbox(branchId).filter((thread) => KG.unreadThread(thread, true) > 0).length;
  KG.requestsFor = (branchId, isOrg) => state.requests.filter((req) => {
    if (isOrg) return true;
    const doc = CATALOG.doctors.find((d) => d.id === req.doctorId);
    return !!doc && doc.branchIds.includes(branchId);
  });
  KG.techThread = (branchId) => `tech:${branchId}`;

  KG.loginPatient = (username, password) => {
    const key = String(username || "").trim().toLowerCase();
    const pass = String(password || "");
    const builtin = PATIENTS[key];
    if (builtin && builtin.password === pass) {
      return { ok: true, session: { guest: false, patientId: builtin.patientId, name: builtin.name, phone: builtin.phone, tier: builtin.tier, username: key } };
    }
    const account = state.accounts.find((item) => item.username === key && item.password === pass);
    if (!account) return { ok: false, error: "Username atau kata sandi tidak sesuai." };
    const patient = KG.patient(account.patientId);
    return { ok: true, session: { guest: false, patientId: account.patientId, name: patient?.name || account.name, phone: patient?.phone || account.phone, tier: "umum", username: key } };
  };

  KG.registerPatient = (fields) => {
    const username = String(fields.username || "").trim().toLowerCase();
    const password = String(fields.password || "");
    const name = String(fields.name || "").trim();
    const phone = String(fields.phone || "").trim();
    const email = String(fields.email || "").trim();
    if (!/^[a-z0-9._]{4,20}$/.test(username)) return { ok: false, error: "Username 4–20 karakter: huruf kecil, angka, titik, atau garis bawah." };
    if (PATIENTS[username] || STAFF.some((s) => s.username === username) || state.accounts.some((a) => a.username === username)) {
      return { ok: false, error: "Username sudah dipakai." };
    }
    if (password.length < 6 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
      return { ok: false, error: "Kata sandi minimal 6 karakter dan memuat huruf serta angka." };
    }
    if (password !== fields.confirm) return { ok: false, error: "Ulangan kata sandi tidak sama." };
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) return { ok: false, error: "Nomor ponsel belum lengkap." };
    let result = { ok: false, error: "Gagal mendaftar." };
    update((s) => {
      const patient = { id: uid("pt"), name, phone, email, tier: "umum" };
      s.patients.push(patient);
      s.accounts.push({ username, password, patientId: patient.id, name, phone, email });
      result = { ok: true, session: { guest: false, patientId: patient.id, name, phone, tier: "umum", username } };
      return true;
    });
    return result;
  };

  KG.loginStaff = (username, password) => {
    const key = String(username || "").trim().toLowerCase();
    const found = STAFF.find((item) => item.username === key && item.password === password);
    if (!found) return { ok: false, error: "Username atau kata sandi tidak sesuai." };
    return {
      ok: true,
      session: {
        username: found.username,
        role: found.role,
        name: found.name,
        branchId: found.branchId,
        doctorId: found.doctorId || null,
      },
    };
  };

  KG.createReservation = (input) => {
    let result = { ok: false, error: "Reservasi gagal." };
    update((s) => {
      const patient = s.patients.find((p) => p.id === input.patientId);
      if (!patient && !input.inline) return fail(result, "Data pasien tidak ditemukan.");
      const ownerId = patient ? patient.id : null;
      if (ownerId && s.reservations.some((r) => r.patientId === ownerId && isActive(r))) {
        return fail(result, "Masih ada reservasi aktif. Batalkan dulu untuk membuat yang baru.");
      }
      if (!input.branchId || !input.serviceId || !input.date) return fail(result, "Lengkapi cabang, layanan, dan tanggal.");
      const when = parseDay(input.date);
      if (Number.isNaN(when.getTime())) return fail(result, "Tanggal tidak valid.");
      if (dayKey(when) < dayKey(new Date())) return fail(result, "Tanggal kunjungan sudah lewat.");
      const pool = KG.doctorsFor(input.branchId, input.serviceId, when);
      if (!pool.length) return fail(result, "Tidak ada dokter yang praktik untuk layanan ini pada tanggal tersebut.");
      let doctorId = input.doctorId || null;
      if (input.member) {
        if (!pool.some((d) => d.id === doctorId)) return fail(result, "Dokter tidak praktik pada tanggal ini.");
      } else {
        doctorId = pool[Math.floor(Math.random() * pool.length)].id;
      }
      const name = patient?.name || String(input.name || "").trim();
      const phone = patient?.phone || String(input.phone || "").trim();
      if (!name || phone.replace(/\D/g, "").length < 10) return fail(result, "Nama dan nomor ponsel wajib diisi.");
      let patientId = ownerId;
      if (!patientId) {
        const created = { id: uid("pt"), name, phone, tier: "umum" };
        s.patients.push(created);
        patientId = created.id;
      }
      const atDate = new Date(when.getFullYear(), when.getMonth(), when.getDate(), 0, 0, 0, 0);
      atDate.setMinutes(scheduleOf(atDate).start);
      const res = {
        id: uid("rs"),
        code: nextCode(s, input.branchId),
        branchId: input.branchId,
        patientId,
        serviceId: input.serviceId,
        doctorId,
        at: atDate.toISOString(),
        status: "scheduled",
        source: input.source || "app",
        createdAt: new Date().toISOString(),
        name,
        phone,
      };
      s.reservations.push(res);
      log(s, input.branchId, `Reservasi dari aplikasi · ${res.code} terjadwal`, res.id);
      result = { ok: true, reservation: res, patientId };
      return true;
    });
    return result;
  };

  function mutateCheckIn(s, res, result) {
    if (!res) return fail(result, "Reservasi tidak ditemukan.");
    if (res.status !== "scheduled") return fail(result, "Reservasi ini tidak bisa check-in.");
    if (!KG.isToday(res.at)) return fail(result, "Check-in hanya bisa pada hari kunjungan.");
    if (s.settings[res.branchId]?.open === false) return fail(result, "Cabang sedang tutup sementara.");
    if (s.tickets.some((t) => t.reservationId === res.id)) return fail(result, "Reservasi ini sudah check-in.");
    const patient = s.patients.find((p) => p.id === res.patientId);
    const priority = patient?.tier === "member";
    const ticket = {
      id: uid("tk"),
      branchId: res.branchId,
      patientId: res.patientId,
      reservationId: res.id,
      code: issueCode(s, res.branchId, priority, new Date()),
      status: "waiting",
      priority,
      doctorId: res.doctorId || null,
      checkedInAt: new Date().toISOString(),
    };
    s.tickets.push(ticket);
    res.status = "checked_in";
    log(s, res.branchId, `Check-in · tiket ${ticket.code}`, res.id);
    result.ok = true;
    result.ticket = ticket;
    result.error = "";
    return true;
  }

  KG.checkIn = (reservationId) => {
    const result = { ok: false, error: "Check-in gagal.", ticket: null };
    update((s) => mutateCheckIn(s, s.reservations.find((r) => r.id === reservationId), result));
    return result;
  };

  KG.walkIn = (input) => {
    const result = { ok: false, error: "Walk-in gagal.", ticket: null, patientId: null };
    update((s) => {
      const branch = branchRaw(input.branchId);
      if (!branch) return fail(result, "Cabang tidak ditemukan.");
      if (s.settings[branch.id]?.open === false) return fail(result, "Cabang sedang tutup sementara.");
      const name = String(input.name || "").trim();
      const phone = String(input.phone || "").trim();
      if (!name || phone.replace(/\D/g, "").length < 10) return fail(result, "Nama dan nomor ponsel wajib diisi.");
      if (!serviceRaw(input.serviceId)) return fail(result, "Pilih layanan.");
      let patient = input.patientId ? s.patients.find((p) => p.id === input.patientId) : s.patients.find((p) => p.phone.replace(/\D/g, "") === phone.replace(/\D/g, ""));
      if (patient && s.reservations.some((r) => r.patientId === patient.id && isActive(r))) {
        return fail(result, "Pasien masih punya reservasi aktif.");
      }
      if (!patient) {
        patient = { id: uid("pt"), name, phone, tier: input.member ? "member" : "umum", memberNumber: input.member ? `MBR-${dayKey(new Date()).slice(2, 4)}-${String(s.patients.length).padStart(4, "0")}` : null };
        s.patients.push(patient);
      }
      const pool = KG.doctorsFor(branch.id, input.serviceId, new Date());
      const res = {
        id: uid("rs"),
        code: nextCode(s, branch.id),
        branchId: branch.id,
        patientId: patient.id,
        serviceId: input.serviceId,
        doctorId: pool[0]?.id || null,
        at: new Date().toISOString(),
        status: "scheduled",
        source: "walkin",
        createdAt: new Date().toISOString(),
        name: patient.name,
        phone: patient.phone,
      };
      s.reservations.push(res);
      const ok = mutateCheckIn(s, res, result);
      if (ok === false) return false;
      result.patientId = patient.id;
      log(s, branch.id, `Walk-in · ${res.code}`, res.id);
      return true;
    });
    return result;
  };

  KG.addWhatsApp = (input) => {
    const created = KG.createReservation({
      ...input,
      source: "whatsapp",
      member: false,
      patientId: null,
      inline: true,
    });
    return created;
  };

  KG.cancelReservation = (id) => {
    const result = { ok: false, error: "Tidak bisa dibatalkan." };
    update((s) => {
      const res = s.reservations.find((r) => r.id === id);
      if (!res || res.status !== "scheduled") return fail(result, "Hanya reservasi terjadwal yang bisa dibatalkan.");
      res.status = "cancelled";
      log(s, res.branchId, `Reservasi ${res.code} dibatalkan`, res.id);
      result.ok = true;
      return true;
    });
    return result;
  };

  KG.markNoShow = (id) => {
    const result = { ok: false, error: "Gagal memperbarui." };
    update((s) => {
      const res = s.reservations.find((r) => r.id === id);
      if (!res || res.status !== "scheduled" || !KG.isToday(res.at)) return fail(result, "Hanya reservasi hari ini yang belum check-in.");
      res.status = "no_show";
      log(s, res.branchId, `Ditandai tidak hadir · ${res.code}`, res.id);
      result.ok = true;
      return true;
    });
    return result;
  };

  KG.queueAct = (ticketId, next) => {
    const result = { ok: false, error: "Status antrean tidak berubah." };
    const allowed = { waiting: ["called", "skipped"], called: ["serving", "skipped"], serving: ["done"], skipped: ["waiting"], done: [] };
    update((s) => {
      const ticket = s.tickets.find((t) => t.id === ticketId);
      if (!ticket) return fail(result, "Tiket tidak ditemukan.");
      if (!(allowed[ticket.status] || []).includes(next)) return fail(result, "Perpindahan status ini tidak tersedia.");
      if (next === "called" && !ticket.doctorId) {
        const res = s.reservations.find((r) => r.id === ticket.reservationId);
        const doc = doctors().find((d) => d.branchIds.includes(ticket.branchId));
        ticket.doctorId = res?.doctorId || doc?.id || null;
      }
      ticket.status = next;
      const res = s.reservations.find((r) => r.id === ticket.reservationId);
      if (res) {
        if (next === "done") res.status = "done";
        else if (next === "skipped") res.status = "skipped";
        else res.status = "checked_in";
      }
      const labels = { called: "dipanggil", serving: "mulai dilayani", done: "selesai", skipped: "dilewati", waiting: "kembali menunggu" };
      log(s, ticket.branchId, `${ticket.code} ${labels[next] || next}`, res?.id || ticket.id);
      result.ok = true;
      result.ticket = ticket;
      return true;
    });
    return result;
  };

  KG.doctorScan = (doctorId, branchId, rawCode) => {
    const result = { ok: false, error: "Nomor antrean tidak ditemukan.", ticket: null };
    const code = String(rawCode || "").trim().toUpperCase();
    update((s) => {
      const ticket = s.tickets.find((t) => t.code.toUpperCase() === code && t.branchId === branchId && KG.isToday(t.checkedInAt));
      if (!ticket) {
        const other = s.tickets.find((t) => t.code.toUpperCase() === code);
        if (other && other.branchId !== branchId) return fail(result, "Tiket ini untuk cabang lain.");
        if (other && !KG.isToday(other.checkedInAt)) return fail(result, "Tiket ini bukan untuk hari ini.");
        return fail(result, "Nomor antrean tidak ditemukan di cabang ini.");
      }
      if (["done", "skipped"].includes(ticket.status)) return fail(result, "Antrean ini sudah selesai atau dilewati.");
      if (ticket.status === "serving" && ticket.doctorId === doctorId) {
        result.ok = true;
        result.ticket = ticket;
        return false;
      }
      if (ticket.status === "serving" && ticket.doctorId && ticket.doctorId !== doctorId) {
        return fail(result, "Pasien sedang diperiksa dokter lain.");
      }
      const busy = s.tickets.find((t) => t.doctorId === doctorId && t.status === "serving" && t.id !== ticket.id);
      if (busy) return fail(result, "Selesaikan pemeriksaan yang sedang berjalan dulu.");
      ticket.status = "serving";
      ticket.doctorId = doctorId;
      const res = s.reservations.find((r) => r.id === ticket.reservationId);
      if (res) res.status = "checked_in";
      log(s, branchId, `${ticket.code} sedang dilayani`, res?.id || ticket.id);
      result.ok = true;
      result.ticket = ticket;
      return true;
    });
    return result;
  };

  KG.completeExam = (doctorId, ticketId, fields) => {
    const result = { ok: false, error: "Pemeriksaan belum selesai." };
    update((s) => {
      const ticket = s.tickets.find((t) => t.id === ticketId);
      if (!ticket || ticket.status !== "serving" || ticket.doctorId !== doctorId) {
        return fail(result, "Tidak ada pasien yang sedang Anda periksa.");
      }
      const diagnosis = String(fields.diagnosis || "").trim();
      if (!diagnosis) return fail(result, "Diagnosis wajib diisi.");
      const res = s.reservations.find((r) => r.id === ticket.reservationId);
      ticket.status = "done";
      if (res) res.status = "done";
      const record = {
        id: uid("rm"),
        ticketId: ticket.id,
        patientId: ticket.patientId,
        branchId: ticket.branchId,
        doctorId,
        serviceId: res?.serviceId || "service_general",
        visitAt: new Date().toISOString(),
        complaint: String(fields.complaint || "").trim(),
        diagnosis,
        treatment: String(fields.treatment || "").trim(),
        advice: String(fields.advice || "").trim(),
        findings: fields.findings || [],
      };
      s.records.unshift(record);
      log(s, ticket.branchId, `${ticket.code} selesai · rekam medis tersimpan`, res?.id || ticket.id);
      result.ok = true;
      result.record = record;
      return true;
    });
    return result;
  };

  KG.updateRecord = (id, fields) => {
    const result = { ok: false, error: "Rekam medis tidak ditemukan." };
    update((s) => {
      const record = s.records.find((r) => r.id === id);
      if (!record) return false;
      if (fields.diagnosis != null) record.diagnosis = String(fields.diagnosis).trim();
      if (fields.treatment != null) record.treatment = String(fields.treatment).trim();
      if (fields.advice != null) record.advice = String(fields.advice).trim();
      result.ok = true;
      return true;
    });
    return result;
  };

  KG.updatePatient = (id, fields) => {
    const result = { ok: false, error: "Pasien tidak ditemukan." };
    update((s) => {
      const patient = s.patients.find((p) => p.id === id);
      if (!patient) return false;
      if (fields.name) patient.name = String(fields.name).trim();
      if (fields.phone) patient.phone = String(fields.phone).trim();
      result.ok = true;
      result.patient = patient;
      return true;
    });
    return result;
  };

  KG.setBranchOpen = (branchId, open) => {
    update((s) => {
      if (!s.settings[branchId]) return false;
      s.settings[branchId].open = !!open;
      log(s, branchId, open ? "Cabang dibuka kembali" : "Cabang tutup sementara", branchId);
      return true;
    });
  };

  KG.addChat = (thread, fromStaff, sender, text) => {
    const body = String(text || "").trim();
    if (!body) return { ok: false, error: "Pesan masih kosong." };
    update((s) => {
      s.chats.push({
        id: uid("msg"),
        thread,
        fromStaff: !!fromStaff,
        sender,
        text: body,
        at: new Date().toISOString(),
        read: false,
      });
      return true;
    });
    return { ok: true };
  };

  KG.markThread = (thread, readerIsStaff) => {
    update((s) => {
      let changed = false;
      for (const msg of s.chats) {
        if (msg.thread === thread && msg.fromStaff !== readerIsStaff && !msg.read) {
          msg.read = true;
          changed = true;
        }
      }
      return changed ? true : false;
    });
  };

  KG.sendPush = (input) => {
    const title = String(input.title || "").trim();
    const body = String(input.body || "").trim();
    if (!title || !body) return { ok: false, error: "Judul dan isi notifikasi wajib diisi." };
    update((s) => {
      s.pushes.unshift({
        id: uid("push"),
        title,
        body,
        audience: input.audience || "all",
        branchId: input.branchId || null,
        at: new Date().toISOString(),
        author: input.author || "Admin",
      });
      return true;
    });
    return { ok: true };
  };

  KG.markPushesRead = (patientId) => {
    update((s) => {
      const patient = s.patients.find((p) => p.id === patientId);
      if (!patient) return false;
      const next = KG.pushesFor(patient).map((push) => push.id);
      const prev = s.pushReads[patientId] || [];
      if (next.length === prev.length && next.every((id, index) => id === prev[index])) return false;
      s.pushReads[patientId] = next;
      return true;
    });
  };

  KG.addRequest = (input) => {
    const summary = String(input.summary || "").trim();
    if (!summary) return { ok: false, error: "Isi perubahan yang diajukan." };
    let result = { ok: false };
    update((s) => {
      if (s.requests.some((req) => req.doctorId === input.doctorId && req.status === "pending")) {
        result = { ok: false, error: "Masih ada pengajuan yang menunggu." };
        return false;
      }
      const doc = doctorMerged(input.doctorId);
      s.requests.unshift({
        id: uid("req"),
        doctorId: input.doctorId,
        at: new Date().toISOString(),
        status: "pending",
        summary,
        currentText: doc?.specialty || "",
        proposedText: summary,
        patch: input.patch || null,
      });
      result = { ok: true };
      return true;
    });
    return result;
  };

  KG.decideRequest = (id, status, by) => {
    update((s) => {
      const req = s.requests.find((item) => item.id === id);
      if (!req || req.status !== "pending") return false;
      req.status = status;
      req.decidedBy = by;
      req.decidedAt = new Date().toISOString();
      if (status === "approved" && req.patch) {
        s.doctorPatches[req.doctorId] = { ...(s.doctorPatches[req.doctorId] || {}), ...req.patch };
      }
      return true;
    });
  };

  KG.displayName = (patientId, fallback) => KG.patient(patientId)?.name || fallback || "Pasien";
})(typeof window !== "undefined" ? window : globalThis);
