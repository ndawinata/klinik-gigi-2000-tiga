/* Sesi pasien + reservasi milik pasien (port SessionController &
 * LocalPatientReservations). Status sesi per tab, data klinik bersama. */
(function (root) {
  "use strict";
  const KG = root.KG;
  const { db, D, Config } = KG;

  const DEMO_PASSWORD = "demo123";
  const DEMO_ACCOUNTS = { pasien: "demoPatient", member: "demoMember" };
  const BLOCK_MSG = {
    notConfirmed: "Check-in hanya untuk reservasi yang aktif.",
    rejectedOrCancelled: "Reservasi ini tidak aktif sehingga tidak dapat check-in.",
    notVisitDay: "Check-in hanya dapat dilakukan pada tanggal kunjungan.",
    alreadyCheckedIn: "Anda sudah check-in untuk reservasi ini.",
    activeTicketExists: "Anda masih memiliki tiket antrean aktif di cabang ini.",
    branchClosed: "Cabang sedang tutup sementara. Silakan hubungi admin cabang.",
  };
  KG.BLOCK_MSG = BLOCK_MSG;
  const delay = (ms = 450) => new Promise((r) => setTimeout(r, ms));
  KG.delay = delay;

  class Reservations {
    constructor(o) {
      this.patientId = o.patientId;
      this.patientName = o.patientName || "";
      this.patientPhone = o.patientPhone || "";
      this.tier = o.tier || "umum";
      this.failNextLoad = false;
      this.register(this.patientName, this.patientPhone);
      db.commit();
    }
    register(name, phone) {
      const old = db.s.patients[this.patientId];
      if (!name && old) return;
      if (old) { db.upsertPatient({ ...old, name, phone }); return; }
      db.upsertPatient({ id: this.patientId, name: name || "Pasien aplikasi", phone, tier: this.tier, memberNumber: null, memberUntil: null });
    }
    get reservations() {
      return db.s.reservations.filter((r) => r.patientId === this.patientId).sort((a, b) => D.cmp(b.requestedDateTime, a.requestedDateTime));
    }
    get tickets() {
      return db.s.tickets.filter((t) => t.patientId === this.patientId).map((t) => ({ ...t, peopleAhead: db.peopleAhead(t) })).sort((a, b) => D.cmp(b.checkedInAt, a.checkedInAt));
    }
    async load() {
      await delay();
      if (this.failNextLoad) { this.failNextLoad = false; throw new Error("Gagal memuat aktivitas."); }
    }
    reservationById(id) { const r = db.reservationById(id); return r && r.patientId === this.patientId ? r : null; }
    ticketById(id) { return this.tickets.find((t) => t.id === id) || null; }
    ticketForReservation(rid) { return this.tickets.find((t) => t.reservationId === rid) || null; }
    get activeReservation() { return db.activeReservationOf(this.patientId); }
    pickRandomDoctor(branchId, serviceId, at) {
      const type = db.serviceById(serviceId)?.type;
      const onDay = [...new Set(db.practiceOn(branchId, at, { type }).map((x) => x.doctorId))];
      const pool = onDay.length ? onDay : db.doctorsFor(branchId, type).filter((d) => db.doctorActive(d.id)).map((d) => d.id);
      return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
    }
    async submit(o) {
      await delay();
      const existing = this.activeReservation;
      if (existing) throw new Error(`Anda sudah punya reservasi aktif (${existing.reservationCode}). Batalkan dulu untuk membuat reservasi baru.`);
      this.register(o.patientName, o.patientPhone);
      let doctorId = o.doctorId || null;
      if (this.tier !== "member") doctorId = this.pickRandomDoctor(o.branchId, o.serviceId, o.requestedDateTime);
      let when = D.p(o.requestedDateTime);
      const shift = db.practiceOn(o.branchId, when, { doctorId })[0];
      if (doctorId && shift) when = D.utc(when.getUTCFullYear(), when.getUTCMonth() + 1, when.getUTCDate(), Math.floor(shift.start / 60), shift.start % 60);
      const r = {
        id: db.nextId("rsv"), reservationCode: db.nextReservationCode(o.branchId), clinicId: Config.clinicId, branchId: o.branchId,
        patientId: this.patientId, serviceId: o.serviceId, doctorId, requestedDateTime: D.iso(when), source: "mobileApp", status: "confirmed",
        createdAt: D.iso(D.now()), patientName: o.patientName, patientPhone: o.patientPhone,
      };
      db.s.reservations.push(r);
      db.addLog(o.branchId, "Reservasi dibuat pasien via aplikasi", r.id);
      db.addNotice(o.branchId, "newReservation", "Reservasi baru dari aplikasi", `${o.patientName} · ${r.reservationCode}`);
      db.commit();
      return r;
    }
    replace(r) { const i = db.s.reservations.findIndex((x) => x.id === r.id); if (i >= 0) db.s.reservations[i] = r; }
    async cancel(id) {
      const r = this.reservationById(id);
      if (!r || (r.status !== "pending" && r.status !== "confirmed")) return;
      await delay();
      this.replace({ ...r, status: "cancelled" });
      db.addLog(r.branchId, "Reservasi dibatalkan pasien", r.id);
      db.addNotice(r.branchId, "changed", "Reservasi dibatalkan pasien", `${r.patientName} · ${r.reservationCode}`);
      db.commit();
    }
    checkInBlock(r) {
      if (this.ticketForReservation(r.id) || r.status === "checkedIn") return "alreadyCheckedIn";
      if (["cancelled", "rejected", "noShow"].includes(r.status)) return "rejectedOrCancelled";
      if (r.status === "pending") return "notConfirmed";
      if (!D.sameDay(r.requestedDateTime, D.now())) return "notVisitDay";
      if (!db.branchOpen(r.branchId)) return "branchClosed";
      return null;
    }
    issue(branchId, reservationId) {
      this.register(this.patientName, this.patientPhone);
      const t = db.issueTicket(branchId, this.patientId, reservationId);
      return { ...t, peopleAhead: db.peopleAhead(t) };
    }
    async checkIn(id) {
      const r = this.reservationById(id);
      if (!r) throw new Error(BLOCK_MSG.notConfirmed);
      let b = this.checkInBlock(r);
      if (b) throw new Error(BLOCK_MSG[b]);
      await delay();
      b = this.checkInBlock(this.reservationById(id));
      if (b) throw new Error(BLOCK_MSG[b]);
      const t = this.issue(r.branchId, r.id);
      this.replace({ ...this.reservationById(id), status: "checkedIn" });
      db.addLog(r.branchId, `Check-in mandiri (lokasi terverifikasi) · tiket ${t.queueCode}`, r.id);
      db.addNotice(r.branchId, "checkIn", `${r.patientName} check-in via aplikasi`, `Nomor antrean ${t.queueCode} · ${r.reservationCode}`);
      db.commit();
      return t;
    }
    walkInBlock(branchId) {
      if (!db.branchOpen(branchId)) return "branchClosed";
      return this.tickets.some((t) => t.branchId === branchId && db.isActiveTicket(t)) ? "activeTicketExists" : null;
    }
    async walkIn(branchId) {
      let b = this.walkInBlock(branchId);
      if (b) throw new Error(BLOCK_MSG[b]);
      await delay();
      b = this.walkInBlock(branchId);
      if (b) throw new Error(BLOCK_MSG[b]);
      const t = this.issue(branchId, null);
      db.addLog(branchId, `Walk-in via aplikasi · tiket ${t.queueCode}`, t.id);
      db.addNotice(branchId, "checkIn", `${db.s.patients[this.patientId]?.name || "Pasien"} check-in (walk-in aplikasi)`, `Nomor antrean ${t.queueCode}`);
      db.commit();
      return t;
    }
    demoSetReservationStatus(id, s) {
      const r = this.reservationById(id);
      if (!r || this.ticketForReservation(id)) return;
      this.replace({ ...r, status: s });
      db.commit();
    }
    demoMoveToToday(id) {
      const r = this.reservationById(id);
      if (!r) return;
      const n = D.now(), t = D.p(r.requestedDateTime);
      this.replace({ ...r, requestedDateTime: D.iso(D.utc(n.getUTCFullYear(), n.getUTCMonth() + 1, n.getUTCDate(), t.getUTCHours(), t.getUTCMinutes())) });
      db.commit();
    }
    demoSetQueueStatus(tid, s) {
      const t = db.s.tickets.find((x) => x.id === tid);
      if (!t) return;
      t.status = s;
      (db.s.queueTimes[tid] = db.s.queueTimes[tid] || {})[s] = D.iso(D.now());
      if (s === "completed") db.addRecordForTicket(t);
      db.commit();
    }
  }

  // -------------------------------------------------------------- sesi
  const listeners = new Set();
  const S = (KG.session = {
    account: null, profileBase: null, reservations: null, onboardingDone: false,
    registered: {}, current: null, notifyReminder: true, notifyQueue: true,
    listen(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    emit() { for (const f of listeners) f(); },
    get isSignedIn() { return !!S.account; },
    get profile() {
      const p = S.profileBase;
      const a = p && db.s.patients[p.id];
      if (!p || !a) return p;
      return { ...p, tier: a.tier, memberNumber: a.tier === "member" ? a.memberNumber || p.memberNumber : null };
    },
    get isMember() { return S.profile?.tier === "member"; },
    completeOnboarding() { S.onboardingDone = true; S.emit(); },
    usernameError(v) {
      const s = (v || "").trim().toLowerCase();
      if (!s) return "Username wajib diisi.";
      if (!/^[a-z0-9._]{4,20}$/.test(s)) return "4–20 karakter: huruf kecil, angka, titik, atau garis bawah.";
      return null;
    },
    passwordError(v) {
      const s = v || "";
      if (s.length < 6) return "Kata sandi minimal 6 karakter.";
      if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return "Gabungkan huruf dan angka.";
      return null;
    },
    usernameTaken(u) { u = u.trim().toLowerCase(); return u in DEMO_ACCOUNTS || u in S.registered; },
    register(o) {
      const u = o.username.trim().toLowerCase();
      if (S.usernameTaken(u)) return `Username "${u}" sudah dipakai.`;
      const mail = o.email.trim().toLowerCase();
      if (Object.values(S.registered).some((a) => a.email === mail)) return `Email ${mail} sudah terdaftar.`;
      const acc = { username: u, password: o.password, fullName: o.fullName.trim(), phone: o.phone.trim(), email: mail };
      S.registered[u] = acc;
      S.signInRegistered(acc);
      return null;
    },
    signInWithPassword(user, pass) {
      const demo = DEMO_ACCOUNTS[user.trim().toLowerCase()];
      if (demo && pass === DEMO_PASSWORD) { S.signIn(demo); return null; }
      const acc = S.registered[user.trim().toLowerCase()];
      if (acc && acc.password === pass) { S.signInRegistered(acc); return null; }
      return "Username atau kata sandi salah.";
    },
    signInRegistered(acc) {
      S.account = "registered";
      S.current = acc;
      S.onboardingDone = true;
      const id = `patient_u_${acc.username}`;
      S.profileBase = { id, fullName: acc.fullName, phoneNumber: acc.phone, email: acc.email, tier: "umum", memberNumber: null };
      S.reservations = new Reservations({ patientId: id, patientName: acc.fullName, patientPhone: acc.phone });
      S.emit();
    },
    signIn(account) {
      S.current = null;
      S.account = account;
      S.onboardingDone = true;
      const d = KG.demo;
      if (account === "guest") {
        S.profileBase = { id: "patient_guest", fullName: "Tamu", phoneNumber: "", tier: "umum" };
        S.reservations = new Reservations({ patientId: "patient_guest" });
      } else if (account === "demoPatient") {
        S.profileBase = { id: "patient_demo", fullName: d.patientName, phoneNumber: d.patientPhone, tier: "umum" };
        S.reservations = new Reservations({ patientId: "patient_demo", patientName: d.patientName, patientPhone: d.patientPhone });
        S.seedDemo("patient_demo", false);
      } else if (account === "demoMember") {
        S.profileBase = { id: "patient_member", fullName: d.memberName, phoneNumber: d.memberPhone, tier: "member", memberNumber: d.memberNumber };
        S.reservations = new Reservations({ patientId: "patient_member", patientName: d.memberName, patientPhone: d.memberPhone, tier: "member" });
        S.seedDemo("patient_member", true);
      }
      S.emit();
    },
    seedDemo(pid, member) {
      let added = false;
      for (const r of KG.demoReservations(pid, member)) if (!db.reservationById(r.id)) { db.s.reservations.push(r); added = true; }
      if (added) db.commit();
    },
    updateProfile(p) {
      const acc = S.current;
      const mail = p.email ? p.email.trim().toLowerCase() : null;
      if (acc) {
        if (!mail) return "Email wajib diisi.";
        if (Object.values(S.registered).some((a) => a.username !== acc.username && a.email === mail)) return `Email ${mail} sudah dipakai akun lain.`;
        S.current = { ...acc, fullName: p.fullName, phone: p.phoneNumber, email: mail };
        S.registered[acc.username] = S.current;
      }
      S.profileBase = { ...S.profileBase, fullName: p.fullName, phoneNumber: p.phoneNumber, email: mail || null };
      const old = db.s.patients[S.profileBase.id];
      if (old) { db.upsertPatient({ ...old, name: p.fullName, phone: p.phoneNumber }); db.commit(); }
      if (S.reservations) { S.reservations.patientName = p.fullName; S.reservations.patientPhone = p.phoneNumber; }
      S.emit();
      return null;
    },
    get canChangePassword() { return !!S.current; },
    changePassword(o) {
      const acc = S.current;
      if (!acc) return "Kata sandi akun ini dikelola klinik.";
      if (acc.password !== o.current) return "Kata sandi saat ini salah.";
      const err = S.passwordError(o.next);
      if (err) return err;
      if (o.next === o.current) return "Kata sandi baru harus berbeda dari kata sandi lama.";
      if (o.next !== o.confirm) return "Kata sandi baru tidak sama.";
      S.current = { ...acc, password: o.next };
      S.registered[acc.username] = S.current;
      S.emit();
      return null;
    },
    setNotifications(o) {
      if (o.reminder !== undefined) S.notifyReminder = o.reminder;
      if (o.queue !== undefined) S.notifyQueue = o.queue;
      S.emit();
    },
    signOut() { S.account = null; S.current = null; S.profileBase = null; S.reservations = null; S.emit(); },
  });

  // Validasi bersama (port Validators)
  const V = (KG.Validators = {
    normalizePhone: (v) => (v || "").replace(/[\s\-().]/g, ""),
    fullName(v) {
      const s = (v || "").trim();
      if (!s) return "Nama lengkap wajib diisi.";
      if (s.length < 3) return "Nama terlalu pendek (min. 3 huruf).";
      if (!/^[A-Za-z\u00C0-\u00FF .'\-]+$/.test(s)) return "Nama hanya boleh berisi huruf, spasi, titik, atau tanda petik.";
      return null;
    },
    phone(v) {
      const s = V.normalizePhone(v);
      if (!s) return "Nomor telepon wajib diisi.";
      if (!/^(\+62|62|0)8\d{7,11}$/.test(s)) return "Gunakan nomor ponsel Indonesia, mis. 0812xxxxxxxx.";
      return null;
    },
    email(v) { return (v || "").trim() ? V.optionalEmail(v) : "Email wajib diisi."; },
    optionalEmail(v) {
      const s = (v || "").trim();
      if (!s) return null;
      return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s) ? null : "Format email tidak valid.";
    },
  });
})(window);
