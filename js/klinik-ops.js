/* Web klinik — Reservasi, input WhatsApp, Check-in (port reservations_page, whatsapp_form, checkin_page). */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, D, IdDate, C, icon, esc, ui, K, W } = KG;
  const A = KG.admin;
  const V = KG.Validators;
  const render = () => KG.render();
  const svcName = K.svcName;
  const docLabel = (id) => db.doctorById(id)?.name || "Belum menentukan dokter";
  const guard = (r) => A.checkInBlock(r);

  // ================================================================ RESERVASI
  const RS = (W.rs = { q: "", status: null, source: null, service: null, date: "all", sort: "schedule", asc: true, page: 0 });
  const PER = 8;
  function filtered() {
    const q = RS.q.trim().toLowerCase(), digits = q.replace(/\D/g, "");
    const list = A.reservations.filter((r) => {
      if (RS.status && r.status !== RS.status) return false;
      if (RS.source && r.source !== RS.source) return false;
      if (RS.service && r.serviceId !== RS.service) return false;
      const same = D.sameDay(r.requestedDateTime, A.today);
      if (RS.date === "today" && !same) return false;
      if (RS.date === "upcoming" && (same || D.before(r.requestedDateTime, A.today))) return false;
      if (!q) return true;
      return r.patientName.toLowerCase().includes(q) || r.reservationCode.toLowerCase().includes(q) || (digits.length >= 3 && r.patientPhone.includes(digits));
    });
    const cmp = (a, b) => RS.sort === "code" ? a.reservationCode.localeCompare(b.reservationCode) : RS.sort === "name" ? a.patientName.localeCompare(b.patientName) : D.cmp(a.requestedDateTime, b.requestedDateTime);
    return list.sort((a, b) => (RS.asc ? cmp(a, b) : cmp(b, a)));
  }
  const drop = (label, value, options, onPick) => `<div class="mini-drop" aria-label="${esc(label)}">${C.dropdown({ value: value ?? "", onPick, options: options.map(([v, l]) => ({ value: v ?? "", label: l })), dense: true })}</div>`;
  KG.pages.reservations = function () {
    if (A.pendingSearch) { RS.q = A.pendingSearch; A.pendingSearch = ""; RS.page = 0; }
    const all = filtered(), pages = Math.max(1, Math.ceil(all.length / PER)), page = Math.min(RS.page, pages - 1);
    const rows = all.slice(page * PER, page * PER + PER);
    const sel = A.reservationById(A.selectedReservationId);
    const chip = (label, v) => C.chip({ label, on: RS.status === v, action: "rs.status", arg: v ?? "", filter: false });
    const filters = K.panel({ pad: "16px" }, `<div class="wrap ac gap8"><div style="width:300px">${C.field({ id: "rs-q", hint: "Nama, telepon, atau kode", preIcon: "search_rounded", value: RS.q, onInput: "rs.q", dense: true, force: RS.qForce, suffix: RS.q ? `<button class="ibtn sm" data-a="rs.qclear" data-tip="Hapus pencarian">${icon("close_rounded", 18)}</button>` : "" })}</div>
      ${chip("Semua", null)}${chip("Terjadwal", "confirmed")}${chip("Sudah check-in", "checkedIn")}${chip("Tidak hadir", "noShow")}${chip("Dibatalkan", "cancelled")}
      ${drop("Tanggal", RS.date, [["all", "Semua tanggal"], ["today", "Hari ini"], ["upcoming", "Mendatang"]], "rs.date")}
      ${drop("Sumber", RS.source, [[null, "Semua sumber"], ["mobileApp", "Aplikasi"], ["whatsapp", "WhatsApp"]], "rs.source")}
      ${drop("Layanan", RS.service, [[null, "Semua layanan"], ...db.services().map((x) => [x.id, x.name])], "rs.service")}
      <span class="bs">Cabang ${esc(A.branchName)}</span></div>`);
    RS.qForce = false;
    const cols = "3fr 4fr 2fr 3fr 3fr 3fr 3fr 2fr";
    const sortH = (label, key) => K.colHead(label, { action: "rs.sort", arg: key, on: RS.sort === key ? RS.asc : null });
    const table = rows.length
      ? `<div class="tscroll"><div class="rtable"><div class="trow thead" style="grid-template-columns:${cols}">${sortH("Kode", "code")}${sortH("Pasien", "name")}${K.colHead("Layanan")}${K.colHead("Dokter")}${sortH("Jadwal", "schedule")}${K.colHead("Sumber")}${K.colHead("Status")}${K.colHead("Aksi")}</div>
        ${rows.map((r) => `<div class="trow tap${r.id === A.selectedReservationId ? " sel" : ""}" style="grid-template-columns:${cols};min-height:56px" data-a="rs.sel" data-arg="${esc(r.id)}" data-k="r-${esc(r.id)}"><span class="ll cA ell">${esc(r.reservationCode)}</span><div style="min-width:0"><div class="ts ell">${esc(r.patientName)}</div><div class="bs ell">${esc(K.maskPhone(r.patientPhone))}</div></div><span class="bm ell">${esc(svcName(r.serviceId))}</span><span class="bs clamp2">${esc(r.doctorId ? docLabel(r.doctorId) : "Belum ditentukan")}</span><span class="bs">${IdDate.short(r.requestedDateTime)}<br>${IdDate.time(r.requestedDateTime)} WIB</span><div>${K.sourceBadge(r.source)}</div><div>${C.resBadge(r.status)}</div><div><button class="btn txt sm" data-a="rs.sel" data-arg="${esc(r.id)}">Detail</button></div></div>`).join("")}</div></div>`
      : `<div style="padding:32px">${C.empty({ icon: "search_off_rounded", title: "Tidak ada reservasi yang cocok", message: "Ubah kata kunci atau filter. Pasien walk-in tidak tercatat sebagai reservasi.", action: "rs.reset", actionLabel: "Hapus filter" })}</div>`;
    return `<div class="split"><div class="pg grow">${K.header("Reservasi", "Reservasi dari aplikasi dan WhatsApp langsung terjadwal tanpa konfirmasi admin, dan belum menghasilkan nomor antrean.", K.btn("Input Reservasi WhatsApp", "db.wa", { kind: "fill", icon: "add_rounded" }))}
      ${filters}<div class="sp16"></div>${K.panel({ pad: "0" }, table)}<div class="sp8"></div>
      <div class="row"><span class="bs">${all.length} reservasi · halaman ${page + 1} dari ${pages}</span><span class="grow"></span><button class="ibtn" data-a="rs.page" data-arg="-1" data-tip="Halaman sebelumnya"${page === 0 ? " disabled" : ""}>${icon("chevron_left_rounded")}</button><button class="ibtn" data-a="rs.page" data-arg="1" data-tip="Halaman berikutnya"${page >= pages - 1 ? " disabled" : ""}>${icon("chevron_right_rounded")}</button></div></div>
      ${sel ? detailPanel(sel) : ""}</div>`;
  };
  function detailPanel(r) {
    const ticket = A.ticketForReservation(r.id), g = guard(r), p = A.patient(r.patientId), log = A.logFor(r.id), note = A.noteFor(r.id);
    const info = (k, v) => `<div class="inforow"><span class="bs">${esc(k)}</span><span class="bm">${esc(v)}</span></div>`;
    const near = A.isNearby(r.id);
    const today = r.status === "confirmed" && D.sameDay(r.requestedDateTime, A.today);
    const soon = !D.before(D.add(A.today, D.DAY), r.requestedDateTime);
    return `<aside class="sidepanel slide-in" data-k="rsd-${esc(r.id)}"><div class="row"><div class="grow tl cA">${esc(r.reservationCode)}</div><button class="ibtn" data-a="rs.sel" data-arg="" data-tip="Tutup detail">${icon("close_rounded")}</button></div>
      <div class="wrap gap4">${C.resBadge(r.status)}${K.sourceBadge(r.source)}${p && p.tier === "member" ? C.badge("Member", "workspace_premium_rounded", "danger") : ""}</div><div class="sp16"></div>
      <div class="tm">${esc(r.patientName)}</div><div class="bs">${esc(r.patientPhone)}</div><hr class="divider" style="margin:16px 0">
      ${info("Cabang", KG.branchById(r.branchId)?.name || "-")}${info("Layanan", svcName(r.serviceId))}${info("Dokter", r.doctorId ? docLabel(r.doctorId) : "Belum ditentukan")}${info("Jadwal", IdDate.dateTime(r.requestedDateTime))}${info("Dibuat", IdDate.dateTime(r.createdAt))}${note ? info("Catatan", note) : ""}<div class="sp16"></div>
      ${ticket ? C.banner({ tone: "success", title: `Tiket antrean ${ticket.queueCode}`, message: `Dibuat saat check-in ${IdDate.time(ticket.checkedInAt)} WIB.` }) : C.banner({ tone: "info", title: "Belum ada nomor antrean", message: "Reservasi bukan tiket antrean. Nomor dibuat setelah check-in berhasil." })}
      ${today ? `<div class="sp8"></div><div class="row gap8">${icon(near ? "where_to_vote_rounded" : "location_searching_rounded", 18, "", `color:${near ? "var(--c-success)" : "var(--c-text-2)"}`)}<span class="bs grow">${near ? "Perangkat pasien terdeteksi di klinik." : "Pasien belum terdeteksi di klinik."}</span></div>` : ""}
      <div class="sp20"></div>${!g ? K.btn("Buka Check-in", "db.ci", { kind: "fill", icon: "how_to_reg_rounded", arg: "0", style: "width:100%" }) : !ticket ? `<div class="bs center">${esc(g)}</div>` : ""}
      ${r.status === "confirmed" ? `<div class="sp8"></div><div class="row gap8">${soon ? `<div class="grow">${K.btn("Tidak hadir", "rs.noshow", { arg: r.id, style: "width:100%" })}</div>` : ""}<div class="grow">${K.btn("Batalkan", "rs.cancel", { arg: r.id, style: "width:100%;color:var(--c-danger)" })}</div></div>` : ""}
      <div class="sp20"></div><div class="ts">Riwayat perubahan</div><div class="sp4"></div>
      ${log.map((e) => `<div class="row top gap8" style="padding:4px 0"><span style="padding-top:5px">${icon("circle", 8, "cA")}</span><span class="bs grow">${esc(e.text)}<br>${IdDate.dateTime(e.at)}</span></div>`).join("")}</aside>`;
  }
  KG.on({
    i: { "rs.q"(v) { RS.q = v; RS.page = 0; render(); } },
    c: {
      "rs.date"(v) { RS.date = v; RS.page = 0; render(); }, "rs.source"(v) { RS.source = v || null; RS.page = 0; render(); }, "rs.service"(v) { RS.service = v || null; RS.page = 0; render(); },
    },
    a: {
      "rs.qclear"() { RS.q = ""; RS.qForce = true; render(); },
      "rs.status"(v) { RS.status = v || null; RS.page = 0; render(); },
      "rs.sort"(k) { if (RS.sort === k) RS.asc = !RS.asc; else { RS.sort = k; RS.asc = true; } render(); },
      "rs.reset"() { Object.assign(RS, { q: "", status: null, source: null, service: null, date: "all", page: 0, qForce: true }); render(); },
      "rs.page"(d) { RS.page = Math.max(0, RS.page + +d); render(); },
      "rs.sel"(id) { A.selectReservation(id || null); },
      async "rs.noshow"(id) {
        const r = A.reservationById(id);
        if (await ui.confirm({ icon: "person_off_rounded", title: "Tandai tidak hadir?", message: `${r.patientName} (${r.reservationCode}) ditandai tidak hadir. Tindakan ini tidak dapat dibatalkan.`, confirmLabel: "Tandai tidak hadir", destructive: true })) { A.markNoShow(id); K.toast(`${r.reservationCode} ditandai tidak hadir.`); }
      },
      async "rs.cancel"(id) {
        const r = A.reservationById(id);
        if (await ui.confirm({ icon: "event_busy_rounded", title: "Batalkan reservasi?", message: `Reservasi ${r.reservationCode} atas nama ${r.patientName} dibatalkan dan tidak dapat check-in.`, confirmLabel: "Batalkan reservasi", cancelLabel: "Kembali", destructive: true })) { A.cancel(id); K.toast(`${r.reservationCode} dibatalkan.`); }
      },
    },
  });

  // ================================================================ INPUT WHATSAPP
  const docsFor = (sid) => { const s = db.serviceById(sid); return s ? db.doctorsFor(A.branchId, s.type).filter((d) => A.isDoctorActive(d.id)) : []; };
  KG.showWhatsAppForm = function () {
    const f = { name: "", phone: "", note: "", service: (A.activeServices[0] || db.services()[0]).id, doctor: null, date: A.today, minute: null, e: {} };
    const slots = () => { const r = KG.Config.ruleFor(f.date); if (!r) return []; const out = []; for (let m = r.doctorStart; m < r.doctorEnd; m += 30) out.push(m); return out; };
    const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;
    W.wa = f;
    return ui.modal((ctx) => {
      W.waCtx = ctx;
      if (!A.isServiceActive(f.service) && A.activeServices.length) { f.service = A.activeServices[0].id; f.doctor = null; }
      const docs = docsFor(f.service);
      if (f.doctor && !docs.some((d) => d.id === f.doctor)) f.doctor = null;
      const sl = slots();
      return `<div class="wa"><div class="row" style="padding:20px 12px 8px 24px"><div class="grow tl">Input Reservasi WhatsApp</div><button class="ibtn" data-close="" data-tip="Tutup">${icon("close_rounded")}</button></div>
        <div class="wa-body"><div class="wrap ac gap8">${K.sourceBadge("whatsapp")}<span class="ll">Cabang ${esc(A.branchName)}</span></div><div class="sp16"></div>
        <div class="row top gap16"><div class="grow">${C.field({ label: "Nama lengkap", value: f.name, onInput: "wa.in", key: "name", error: f.e.name, autofocus: true })}</div><div class="grow">${C.field({ label: "Nomor telepon", hint: "08xx-xxxx-xxxx", type: "tel", value: f.phone, onInput: "wa.in", key: "phone", error: f.e.phone })}</div></div><div class="sp16"></div>
        <div class="row top gap16"><div class="grow">${C.dropdown({ label: "Layanan", value: f.service, onPick: "wa.svc", options: A.activeServices.map((x) => ({ value: x.id, label: x.name })) })}</div><div class="grow">${C.dropdown({ label: "Dokter (opsional)", value: f.doctor ?? "", onPick: "wa.doc", options: [{ value: "", label: "Belum ditentukan" }, ...docs.map((d) => ({ value: d.id, label: d.name }))] })}</div></div><div class="sp16"></div>
        <div class="row top gap16"><div class="grow"><button type="button" class="field floating has-val dropdown datefld" data-a="wa.date" style="width:100%"><span class="field-box"><span class="dd-val">${esc(IdDate.long(f.date))}</span><span class="flabel">Tanggal diminta</span>${icon("calendar_month_rounded", 24, "sel-arrow")}</span></button></div>
          <div class="grow">${C.dropdown({ label: "Jam diminta", value: f.minute ?? "", onPick: "wa.min", error: f.e.minute, helper: sl.length ? "Belum ada jadwal dokter" : "Tidak ada jadwal di tanggal ini", options: sl.map((m) => ({ value: m, label: `${hm(m)} WIB` })) })}</div></div><div class="sp16"></div>
        ${C.field({ label: "Catatan administratif (opsional)", hint: "Contoh: minta diingatkan H-1. Bukan data medis.", multiline: true, rows: 2, maxLength: 200, counter: true, value: f.note, onInput: "wa.in", key: "note" })}<div class="sp16"></div>
        ${C.banner({ tone: "info", title: "Tidak membuat nomor antrean", message: "Reservasi tersimpan sebagai Terjadwal. Nomor antrean baru dibuat saat pasien check-in." })}</div>
        <hr class="divider"><div class="row" style="padding:16px;justify-content:flex-end;gap:8px"><button class="btn txt" data-close="">Batal</button>${K.btn("Simpan Reservasi", "wa.save", { kind: "fill", icon: "save_rounded" })}</div></div>`;
    }, { width: 640, cls: "wide" }).then((id) => {
      W.waCtx = null;
      if (!id) return;
      const saved = A.reservationById(id);
      A.go("reservations", { reservationId: id });
      K.toast(`Reservasi ${saved.reservationCode} tersimpan · Terjadwal. Belum ada nomor antrean.`);
    });
  };
  const waR = () => W.waCtx && W.waCtx.render();
  KG.on({
    i: { "wa.in"(v, el) { W.wa[el.dataset.k] = v; } },
    c: {
      "wa.svc"(v) { W.wa.service = v; W.wa.doctor = null; waR(); },
      "wa.doc"(v) { W.wa.doctor = v || null; waR(); },
      "wa.min"(v) { W.wa.minute = +v; W.wa.e.minute = null; waR(); },
    },
    a: {
      async "wa.date"() {
        const f = W.wa;
        const d = await ui.datePicker({ initial: f.date, first: A.today, last: D.add(A.today, (KG.Config.bookingWindowDays - 1) * D.DAY) });
        if (d) { f.date = D.dateOnly(d); f.minute = null; waR(); }
      },
      "wa.save"() {
        const f = W.wa;
        f.e = { name: V.fullName(f.name), phone: V.phone(f.phone), minute: f.minute === null ? "Pilih jam kunjungan." : null };
        if (Object.values(f.e).some(Boolean)) { waR(); return; }
        try {
          const r = A.addWhatsAppReservation({ name: f.name.trim(), phone: V.normalizePhone(f.phone), serviceId: f.service, doctorId: f.doctor, dateTime: D.add(f.date, f.minute * D.MIN), note: f.note });
          W.waCtx.close(r.id);
        } catch (e) { K.toast(e.message, true); }
      },
    },
  });

  // ================================================================ CHECK-IN
  const CI = (W.ci = { q: "", walk: { name: "", phone: "", note: "", service: null, doctor: null, e: {} } });
  KG.pages.checkIn = function () {
    const wide = innerWidth - 249 >= 1050;
    const work = A.checkInTab === 0 ? reservationCheckIn() : walkInForm();
    const ticket = ticketPanel();
    return `<div class="pg">${K.header("Check-in Resepsionis", "Pasien dengan reservasi terjadwal dapat check-in mandiri saat lokasinya terdeteksi di klinik, atau di meja resepsionis.", C.seg({ action: "ci.tab", value: A.checkInTab, items: [{ value: 0, icon: "event_available_rounded", label: "Check-in Reservasi" }, { value: 1, icon: "directions_walk_rounded", label: "Pendaftaran Walk-in" }] }))}
      ${wide ? `<div class="row top gap20"><div class="grow" style="min-width:0">${work}</div><div style="width:380px;flex:none">${ticket}</div></div>` : `${ticket}<div class="sp20"></div>${work}`}</div>`;
  };
  function reservationCheckIn() {
    const q = CI.q.trim().toLowerCase(), digits = q.replace(/\D/g, "");
    const list = A.todayReservations.filter((r) => !q || r.patientName.toLowerCase().includes(q) || r.reservationCode.toLowerCase().includes(q) || (digits.length >= 3 && r.patientPhone.includes(digits)));
    const other = q.length >= 6 ? A.findByCodeAnyBranch(q) : null;
    const otherReason = other && !list.includes(other) ? guard(other) : null;
    const row = (r) => {
      const t = A.ticketForReservation(r.id), g = guard(r), near = A.isNearby(r.id);
      const badge = t ? C.badge(`Sudah check-in · ${t.queueCode}`, "check_circle_rounded", "success") : r.status !== "confirmed" ? C.resBadge(r.status) : C.badge(near ? "Terjadwal · Di klinik" : "Terjadwal · Belum di klinik", near ? "where_to_vote_rounded" : "location_searching_rounded", near ? "info" : "neutral");
      const act = g ? `<span data-tip="${esc(g)}"><button class="btn out" disabled>${t ? "Sudah check-in" : "Tidak dapat"}</button></span>` : near ? K.btn("Check-in", "ci.go", { kind: "fill", arg: r.id }) : K.btn("Check-in di meja", "ci.go", { arg: r.id });
      return `<div class="cirow${t ? " done" : ""}" data-k="ci-${esc(r.id)}"><span class="tm tab" style="width:64px;flex:none">${IdDate.time(r.requestedDateTime)}</span><div class="grow" style="min-width:0"><div class="wrap ac gap4"><span class="ll cA">${esc(r.reservationCode)}</span>${badge}</div><div class="sp2"></div><div class="ts ell">${esc(r.patientName)} · ${esc(svcName(r.serviceId))}</div><div class="bs ell">${esc(K.maskPhone(r.patientPhone))} · ${esc(r.doctorId ? docLabel(r.doctorId) : "Dokter belum ditentukan")}</div></div><span class="hs8"></span>${act}</div>`;
    };
    return K.panel({ title: `Kunjungan Hari Ini · ${A.branchName}`, subtitle: `${list.length} reservasi · urut jam kunjungan`, pad: "0", trailing: `<div style="width:260px">${C.field({ id: "ci-q", hint: "Cari nama, telepon, kode", preIcon: "search_rounded", value: CI.q, onInput: "ci.q", dense: true })}</div>` },
      `${otherReason ? `<div style="padding:16px">${C.banner({ tone: "warning", title: `${other.reservationCode} tidak bisa check-in di sini`, message: otherReason })}</div>` : ""}
      ${!list.length && !otherReason ? `<div style="padding:32px">${C.empty({ compact: true, icon: "event_busy_rounded", title: "Tidak ada reservasi yang cocok", message: "Periksa ejaan atau gunakan Pendaftaran Walk-in untuk pasien tanpa reservasi." })}</div>` : ""}${list.map(row).join("")}`);
  }
  function walkInForm() {
    const f = CI.walk;
    if (!f.service || (!A.isServiceActive(f.service) && A.activeServices.length)) { f.service = (A.activeServices[0] || db.services()[0]).id; f.doctor = null; }
    const docs = docsFor(f.service);
    if (f.doctor && !docs.some((d) => d.id === f.doctor)) f.doctor = null;
    return K.panel({ title: `Pendaftaran Walk-in · ${A.branchName}`, subtitle: "Data minimum. Tiket antrean dibuat tanpa reservasi." }, `<div class="col st">
      <div class="row top gap16"><div class="grow">${C.field({ label: "Nama lengkap", value: f.name, onInput: "wk.in", key: "name", error: f.e.name, force: f.force })}</div><div class="grow">${C.field({ label: "Nomor telepon", type: "tel", value: f.phone, onInput: "wk.in", key: "phone", error: f.e.phone, force: f.force })}</div></div><div class="sp16"></div>
      <div class="row top gap16"><div class="grow">${C.dropdown({ label: "Layanan", value: f.service, onPick: "wk.svc", options: A.activeServices.map((x) => ({ value: x.id, label: x.name })) })}</div><div class="grow">${C.dropdown({ label: "Dokter (opsional)", value: f.doctor ?? "", onPick: "wk.doc", options: [{ value: "", label: "Belum ditentukan" }, ...docs.map((d) => ({ value: d.id, label: d.name }))] })}</div></div><div class="sp16"></div>
      ${C.field({ label: "Catatan administratif (opsional)", hint: "Bukan data medis", maxLength: 200, counter: true, value: f.note, onInput: "wk.in", key: "note", force: f.force })}
      <div class="row" style="justify-content:flex-end">${K.btn("Check-in Walk-in", "wk.go", { kind: "fill", icon: "how_to_reg_rounded" })}</div></div>`);
  }
  function ticketPanel() {
    const t = A.lastTicket;
    return K.panel({ title: "Tiket Antrean Terbit", subtitle: "Nomor hanya dibuat setelah check-in berhasil" }, t
      ? `<div class="col st pop-in" data-k="tk-${esc(t.id)}">${bigTicket(t)}<div class="sp16"></div>${K.btn("Cetak Tiket", "ci.print", { icon: "print_rounded", arg: t.id })}<div class="sp4"></div><div class="bs center">Tunjukkan nomor ini kepada pasien. Tidak terhubung ke printer sungguhan.</div></div>`
      : `<div data-k="tk-none">${C.empty({ compact: true, icon: "confirmation_number_outlined", title: "Belum ada tiket di sesi ini", message: "Lakukan check-in untuk menerbitkan nomor antrean." })}</div>`);
  }
  function bigTicket(t, receipt) {
    return `<div class="bigticket${receipt ? " receipt" : t.priority ? " prio" : ""}" aria-label="Nomor antrean ${esc(t.queueCode)}">${t.priority ? '<span class="bt-lane"></span>' : ""}<div class="bt-in"><div class="lm bt-kicker">${t.priority ? "TIKET PRIORITAS" : "TIKET ANTREAN"}</div><div class="bt-code tab">${esc(t.queueCode)}</div><div class="tm center">${esc(A.patientNameOf(t))}</div><div class="bs center bt-dim">${esc(svcName(A.serviceIdOf(t)))} · Cabang ${esc(KG.branchById(t.branchId)?.name || "")}</div><div class="sp8"></div><div class="bs bt-dim">Check-in ${IdDate.time(t.checkedInAt)} WIB · ${t.reservationId ? "Reservasi" : "Walk-in"}</div>${receipt ? "" : `<div class="sp8"></div>${C.queueBadge(t.status)}`}</div></div>`;
  }
  KG.bigTicket = bigTicket;
  KG.on({
    i: { "ci.q"(v) { CI.q = v; render(); }, "wk.in"(v, el) { CI.walk[el.dataset.k] = v; CI.walk.force = false; } },
    c: { "wk.svc"(v) { CI.walk.service = v; CI.walk.doctor = null; render(); }, "wk.doc"(v) { CI.walk.doctor = v || null; render(); } },
    a: {
      "ci.tab"(v) { A.go("checkIn", { tab: +v }); },
      async "ci.go"(id) {
        const r = A.reservationById(id);
        const ok = await ui.confirm({ icon: "how_to_reg_rounded", title: `Check-in ${r.patientName}?`, message: `${r.reservationCode}\n✓ Cabang ${KG.branchById(r.branchId).name} sesuai cabang aktif\n✓ Jadwal hari ini, ${IdDate.time(r.requestedDateTime)} WIB\n✓ Status Terjadwal, belum pernah check-in\n\nNomor antrean dibuat setelah konfirmasi ini.`, confirmLabel: "Check-in & buat tiket" });
        if (!ok) return;
        K.run(() => A.checkIn(id), (t) => `${r.patientName} check-in. Nomor antrean ${t.queueCode}.`);
      },
      async "wk.go"() {
        const f = CI.walk;
        f.e = { name: V.fullName(f.name), phone: V.phone(f.phone) };
        if (f.e.name || f.e.phone) { render(); return; }
        const ok = await ui.confirm({ icon: "directions_walk_rounded", title: "Check-in walk-in?", message: `${f.name.trim()} · ${svcName(f.service)}\nTiket antrean dibuat tanpa reservasi di cabang ${A.branchName}.`, confirmLabel: "Check-in & buat tiket" });
        if (!ok) return;
        const t = await K.run(() => A.walkIn({ name: f.name.trim(), phone: V.normalizePhone(f.phone), serviceId: f.service, doctorId: f.doctor }));
        if (!t) return;
        K.toast(`Walk-in check-in. Nomor antrean ${t.queueCode}.`);
        Object.assign(f, { name: "", phone: "", note: "", doctor: null, e: {}, force: true });
        render();
      },
      async "ci.print"(id) {
        const t = A.ticketById(id);
        const ok = await ui.alert({ title: "Pratinjau cetak", raw: true, plain: true, body: `<div style="width:300px">${bigTicket(t, true)}</div>`, actions: [{ label: "Tutup", value: "false" }, { label: "Cetak", value: "true", kind: "fill" }] });
        if (ok === true) K.toast(`Tiket ${t.queueCode} dikirim ke printer.`);
      },
    },
  });
})();

/* Antrean hari ini + Mode Layar (port queue_page). */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, IdDate, C, icon, esc, ui, K, W } = KG;
  const A = KG.admin;
  const render = () => KG.render();
  const Q = (W.q = { q: "", status: null, doctor: null, service: null });
  const docName = (t) => db.doctorById(A.doctorIdOf(t))?.name || "Dokter jaga";

  KG.queueAct = async function (id, to) {
    const t = A.ticketById(id);
    const name = A.patientNameOf(t);
    const why = A.queueBlock(t, to);
    if (why) { K.toast(why, true); return; }
    const conf = {
      completed: [`Selesaikan ${t.queueCode}?`, `${name} ditandai selesai dilayani. Tiket keluar dari antrean aktif.`, "Selesaikan", false],
      skipped: [`Lewati ${t.queueCode}?`, `${name} dilewati karena tidak ada di ruang tunggu. Tiket bisa dikembalikan ke antrean nanti.`, "Lewati", true],
      waiting: [`Kembalikan ${t.queueCode}?`, `${name} kembali ke daftar menunggu sesuai urutan check-in.`, "Kembalikan", false],
    }[to];
    if (conf && !(await ui.confirm({ title: conf[0], message: conf[1], confirmLabel: conf[2], destructive: conf[3] }))) return;
    const msg = { called: `${t.queueCode} dipanggil. Arahkan ${name} ke ruang dokter.`, inTreatment: `${t.queueCode} mulai dilayani.`, completed: `${t.queueCode} selesai dilayani.`, skipped: `${t.queueCode} dilewati.`, waiting: `${t.queueCode} kembali ke antrean.` }[to];
    K.run(() => A.moveQueue(id, to), msg);
  };
  const act = (t, to, label, kind = "fill") => `<button class="btn ${kind} sm" data-a="q.act" data-arg="${esc(t.id + "|" + to)}">${esc(label)}</button>`;
  const skip = (t) => `<button class="ibtn" data-a="q.act" data-arg="${esc(t.id)}|skipped" data-tip="Lewati ${esc(t.queueCode)}">${icon("redo_rounded")}</button>`;
  function actions(t) {
    if (t.status === "completed") return `<span class="bm c2">Selesai</span>`;
    const [label, to] = { waiting: ["Panggil", "called"], called: ["Mulai layani", "inTreatment"], inTreatment: ["Selesaikan", "completed"], skipped: ["Kembalikan", "waiting"] }[t.status];
    return `<div class="row">${act(t, to, label, t.status === "skipped" ? "out" : "fill")}${t.status === "waiting" || t.status === "called" ? skip(t) : ""}</div>`;
  }
  KG.pages.queue = function () {
    const all = A.queueOrdered;
    const qq = Q.q.trim().toLowerCase();
    const rows = all.filter((t) => (!Q.status || t.status === Q.status) && (!Q.doctor || A.doctorIdOf(t) === Q.doctor) && (!Q.service || A.serviceIdOf(t) === Q.service) && (!qq || t.queueCode.toLowerCase().includes(qq) || A.patientNameOf(t).toLowerCase().includes(qq)));
    const running = all.filter((t) => t.status === "inTreatment" || t.status === "called");
    const next = A.nextWaiting;
    const wide = innerWidth - 249 >= 1240;
    const card = (st, ic, accent) => `<div style="width:var(--qc-w)">${K.summary({ label: KG.queueLabel(st), value: A.countQueue(st), note: Q.status === st ? "Filter aktif" : "Klik untuk filter", icon: ic, accent, action: "q.fstat", arg: st })}</div>`;
    const counters = `<div class="wrap gap16 qcounters">${card("waiting", "hourglass_top_rounded", "var(--c-info)")}${card("called", "campaign_rounded", "var(--c-warning)")}${card("inTreatment", "medical_services_rounded", "var(--c-action)")}${card("completed", "check_circle_rounded", "var(--c-success)")}${card("skipped", "redo_rounded", "var(--c-text-2)")}</div>`;
    const runningCard = (t) => {
      const serving = t.status === "inTreatment", since = A.queueTime(t.id, t.status);
      return `<div class="runcard${serving ? " serving" : ""}${t.priority ? " prio" : ""}" data-k="run-${esc(t.id)}"><div class="row"><span class="lm grow rc-sub">${serving ? "Sedang dilayani" : "Dipanggil"}</span>${since ? `<span class="ls rc-sub">sejak ${IdDate.time(since)}</span>` : ""}</div><div class="sp2"></div><div class="ds rc-code">${esc(t.queueCode)}</div><div class="ts ell">${esc(A.patientNameOf(t))}</div><div class="bs rc-sub ell">${esc(docName(t))}</div><div class="sp8"></div>
        <div class="row">${serving ? `<button class="btn fill white grow" data-a="q.act" data-arg="${esc(t.id)}|completed">Selesaikan</button>` : `<button class="btn fill grow" data-a="q.act" data-arg="${esc(t.id)}|inTreatment">Mulai layani</button>${skip(t)}`}</div></div>`;
    };
    const runPanel = K.panel({ title: "Sedang berjalan", subtitle: "Pasien yang dipanggil dan sedang dilayani" }, running.length ? `<div class="wrap gap16">${running.map(runningCard).join("")}</div>` : `<div class="bm c2">Belum ada pasien yang dipanggil. Gunakan "Panggil Berikutnya".</div>`);
    const drop = (label, v, opts, pick) => `<div style="width:200px">${C.dropdown({ label, value: v ?? "", onPick: pick, dense: true, options: opts.map(([a, b]) => ({ value: a ?? "", label: b })) })}</div>`;
    const anyF = Q.status || Q.doctor || Q.service || Q.q;
    const filters = `<div class="wrap ac gap8"><div style="width:280px">${C.field({ id: "q-q", hint: "Cari nama atau nomor antrean", preIcon: "search_rounded", value: Q.q, onInput: "q.q", dense: true, force: Q.force })}</div>
      ${drop("Dokter", Q.doctor, [[null, "Semua dokter"], ...A.branchDoctors.map((d) => [d.id, d.name])], "q.doc")}${drop("Layanan", Q.service, [[null, "Semua layanan"], ...db.services().map((x) => [x.id, x.name])], "q.svc")}
      ${drop("Status", Q.status, [[null, "Semua status"], ...["waiting", "called", "inTreatment", "completed", "skipped"].map((s) => [s, KG.queueLabel(s)])], "q.st")}${anyF ? `<button class="btn txt" data-a="q.reset">Reset filter</button>` : ""}</div>`;
    Q.force = false;
    const cols = "2fr 4fr 3fr 3fr 2fr 3fr 4fr";
    const table = K.panel({ pad: "0" }, rows.length
      ? `<div class="trow qhead" style="grid-template-columns:${cols}">${["Nomor", "Pasien", "Layanan", "Dokter", "Check-in", "Status", "Aksi"].map((h) => K.colHead(h)).join("")}</div>` + rows.map((x) => {
        const done = x.status === "completed" || x.status === "skipped";
        return `<div class="trow qrow${x.status === "inTreatment" ? " rowhl" : ""}" style="grid-template-columns:${cols}" data-k="q-${esc(x.id)}"><div class="row">${x.priority ? '<span class="plane"></span>' : ""}<span class="ts w8 ell${done ? " c2" : ""}">${esc(x.queueCode)}</span></div><span class="bm ell">${esc(A.patientNameOf(x) + (x.reservationId ? "" : " · walk-in"))}</span><span class="bm ell">${esc(K.svcName(A.serviceIdOf(x)))}</span><span class="bm ell">${esc(docName(x))}</span><span class="bm">${IdDate.time(x.checkedInAt)}</span><div>${C.queueBadge(x.status)}</div><div>${actions(x)}</div></div>`;
      }).join("")
      : `<div style="padding:32px">${C.empty(A.tickets.length ? { icon: "inbox_rounded", title: "Tidak ada antrean yang cocok", message: "Ubah atau reset filter untuk melihat antrean lain." } : { icon: "inbox_rounded", title: "Belum ada antrean hari ini", message: "Nomor antrean muncul setelah pasien check-in.", action: "db.ci", arg: "0", actionLabel: "Buka Check-in" })}</div>`);
    const log = A.queueLog.slice(0, 14);
    const logPanel = K.panel({ title: "Log aktivitas antrean", subtitle: "Tercatat otomatis (mock)" }, log.length ? log.map((e) => `<div class="row top" style="padding:6px 0"><span class="lm c2" style="width:48px;flex:none">${IdDate.time(e.at)}</span><span class="bs grow">${esc(e.text)}</span></div>`).join("") : `<div class="bm c2">Belum ada aktivitas.</div>`);
    const main = `${K.header("Antrean Hari Ini", `${A.branchName} · ${IdDate.long(A.today)}. Nomor antrean hanya dibuat setelah check-in. Kode P = jalur prioritas member.`,
      K.btn("Denah", "sh.go", { icon: "map_rounded", arg: "floorPlan" }) + K.btn("Mode Layar", "q.display", { icon: "tv_rounded" }) + K.btn(next ? `Panggil Berikutnya · ${next.queueCode}` : "Tidak ada yang menunggu", "q.act", { kind: "fill", icon: "campaign_rounded", arg: next ? `${next.id}|called` : "", disabled: !next }))}
      ${counters}<div class="sp20"></div>${runPanel}<div class="sp20"></div>${filters}<div class="sp16"></div>${table}${wide ? "" : `<div class="sp20"></div>${logPanel}`}`;
    return `<div class="split"><div class="pg grow">${main}</div>${wide ? `<div class="logcol">${logPanel}</div>` : ""}</div>`;
  };
  KG.on({
    i: { "q.q"(v) { Q.q = v; render(); } },
    c: { "q.doc"(v) { Q.doctor = v || null; render(); }, "q.svc"(v) { Q.service = v || null; render(); }, "q.st"(v) { Q.status = v || null; render(); } },
    a: {
      "q.act"(arg) { const [id, to] = arg.split("|"); KG.queueAct(id, to); },
      "q.fstat"(st) { Q.status = Q.status === st ? null : st; render(); },
      "q.reset"() { Object.assign(Q, { q: "", status: null, doctor: null, service: null, force: true }); render(); },
      "q.display"() { showDisplay(); },
    },
  });
  function showDisplay() {
    const el = document.createElement("div");
    el.className = "qdisplay fade-in";
    const draw = () => {
      const all = A.queueOrdered;
      const now = all.filter((x) => x.status === "called" || x.status === "inTreatment");
      const waiting = all.filter((x) => x.status === "waiting").slice(0, 6);
      KG.morph(el, `<div class="row"><div class="hm" style="color:#fff">Antrean ${esc(A.branchName)}</div><span class="grow"></span><span class="ll" style="color:rgb(255 255 255 / .7)">Mode layar</span><span class="hs16"></span><button class="ibtn tonal" data-x="close" data-tip="Tutup mode layar">${icon("close_rounded")}</button></div><div class="sp48"></div>
        <div class="row top grow" style="gap:48px;min-height:0"><div style="flex:3"><div class="tl" style="color:rgb(255 255 255 / .7)">Silakan menuju ruang dokter</div><div class="sp20"></div>${now.length ? `<div class="wrap" style="gap:32px">${now.map((x) => `<div class="dcode${x.priority ? " prio" : ""}" data-k="d-${esc(x.id)}"><div class="dl dc-code">${esc(x.queueCode)}</div><div class="tm">${esc(docName(x))}</div></div>`).join("")}</div>` : `<div class="hs-t" style="color:#fff">Belum ada nomor dipanggil</div>`}</div>
        <div style="flex:2"><div class="tl" style="color:rgb(255 255 255 / .7)">Berikutnya</div><div class="sp20"></div>${waiting.map((x) => `<div class="hl-t" style="color:#fff;font-weight:700;margin-bottom:8px">${esc(x.queueCode)}</div>`).join("") || `<div class="hl-t" style="color:rgb(255 255 255 / .54)">—</div>`}</div></div>
        <div class="bm" style="color:rgb(255 255 255 / .7)">Nomor P adalah jalur prioritas member. Nama pasien tidak ditampilkan di layar ini.</div>`);
    };
    draw();
    document.body.appendChild(el);
    const off = A.listen(draw);
    const close = () => { off(); el.classList.add("out"); setTimeout(() => el.remove(), 200); document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    el.addEventListener("click", (e) => { if (e.target.closest('[data-x="close"]')) close(); });
  }
})();

/* Denah klinik + editor denah (port floor_plan_page, floor_plan_editor). */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, C, icon, esc, ui, K, W } = KG;
  const A = KG.admin;
  const COLS = 4;
  const ROOM_ICON = { exam: "medical_services_rounded", waiting: "weekend_rounded" };
  const ROOM_LABEL = { exam: "Ruang dokter", waiting: "Ruang tunggu" };
  const grid = (rooms, h, tile, minW = 0) => rooms.length
    ? `<div class="fgrid" style="--fh:${h}px;--fmin:${minW}px">${rooms.map((r) => `<div class="fcell" style="--span:${Math.min(COLS, Math.max(1, r.span || 1))}" data-k="fr-${esc(r.id)}">${tile(r)}</div>`).join("")}</div>`
    : `<div class="bm" style="padding:16px">Belum ada ruangan.</div>`;
  const room = (o, body) => `<${o.action ? "button" : "div"} class="froom${o.muted ? " muted" : ""}${o.cls ? " " + o.cls : ""}"${o.action ? ` data-a="${o.action}"` : ""}><div class="ll fr-title">${esc(o.title)}</div><div class="sp4"></div><div class="fr-body${o.scroll === false ? "" : " scroll"}">${body}</div></${o.action ? "button" : "div"}>`;
  function liveRoom(r) {
    if (r.type === "exam") {
      const d = db.doctorById(A.examAssignments[r.id]);
      if (!d) return room({ title: r.name, muted: true }, `<span class="bm">Belum ada dokter bertugas</span>`);
      const serving = A.servingBy(d.id), called = A.calledFor(d.id), shown = serving || called, busy = !!serving;
      return room({ title: r.name, cls: busy ? "busy" : called ? "called" : "", scroll: false, action: "sh.go\" data-arg=\"queue" }, `<div class="col" style="height:100%"><div class="bs fr-sub ell">${esc(d.name)}</div><span class="grow"></span>
        ${shown ? `<div class="row">${shown.priority ? '<span class="plane tall"></span>' : ""}<span class="hl-t w8 fr-code ell">${esc(shown.queueCode)}</span></div><div class="lm fr-sub">${busy ? "Sedang dilayani" : "Dipanggil"}</div>` : `<div class="tm fr-sub">Kosong</div>`}<span class="grow"></span>
        <div><span class="pill lm">${A.waitingFor(d.id)} menunggu dokter ini</span></div></div>`);
    }
    const assigned = new Set(Object.values(A.examAssignments).filter(Boolean));
    const waiting = A.tickets.filter((t) => t.status === "waiting");
    const next = A.queueOrdered.filter((t) => t.status === "waiting").slice(0, 8);
    const called = A.queueOrdered.filter((t) => t.status === "called" && !assigned.has(A.doctorIdOf(t)));
    return room({ title: r.name, cls: "wait" }, `<div class="row top"><div><div class="dm w8" style="color:var(--c-deep-blue)">${waiting.length}</div><div class="bm">pasien menunggu</div><div class="sp4"></div><div class="bs c2">${waiting.filter((t) => t.priority).length} prioritas · ${A.waitingFor(null)} tanpa dokter khusus</div></div><span class="hs32"></span>
      <div class="grow"><div class="lm c2">Urutan berikutnya</div><div class="sp4"></div><div class="wrap gap4">${next.map((x) => `<span class="qchip${x.priority ? " prio" : ""}">${esc(x.queueCode)}</span>`).join("") || '<span class="tm">—</span>'}</div>
      ${called.length ? `<div class="sp8"></div><div class="bs" style="color:var(--c-warning)">Dipanggil, menuju ruang dokter: ${esc(called.map((x) => x.queueCode).join(", "))}</div>` : ""}</div></div>`);
  }
  const legend = (c, l) => `<span class="row gap6"><span class="lg-sq" style="background:${c}"></span><span class="bs">${esc(l)}</span></span>`;
  KG.pages.floorPlan = function () {
    return `<div class="pg">${K.header("Denah Klinik", `Ketersediaan ruang dokter dan jumlah antrean di ${A.branchName}, diperbarui langsung dari antrean.`, K.btn("Kelola Antrean", "sh.go", { icon: "confirmation_number_rounded", arg: "queue" }) + K.btn("Edit denah", "fp.edit", { kind: "fill", icon: "edit_location_alt_rounded" }))}
      ${K.panel({ pad: "16px" }, grid(A.floorPlan.rooms, 220, liveRoom, 220))}<div class="sp16"></div>
      <div class="wrap" style="gap:4px 24px">${legend("var(--c-action)", "Sedang dilayani")}${legend("var(--c-warning)", "Pasien dipanggil")}${legend("var(--c-border)", "Ruang kosong")}${legend("var(--c-brand-red)", "Jalur prioritas member")}</div></div>`;
  };

  // ---------------------------------------------------------------- editor
  let E = null;
  function openEditor() {
    E = { plan: JSON.parse(JSON.stringify(A.floorPlan)), dirty: false, error: null, seq: 0 };
    const el = document.createElement("div");
    el.className = "fsdialog slide-up";
    const draw = () => {
      const docs = A.rooms;
      const rows = E.plan.rooms.map((r, i) => `<div class="fe-row" draggable="false" data-idx="${i}" data-k="fe-${esc(r.id)}"><div class="row gap4"><span class="drag" data-drag="${i}" data-tip="Seret untuk mengubah urutan">${icon("drag_indicator_rounded", 24, "c2")}</span>${icon(ROOM_ICON[r.type], 24, "cA")}<span class="hs8"></span>
          <div style="flex:3">${C.field({ label: "Nama", value: r.name, onInput: "fe.name", key: r.id, dense: true })}</div><span class="hs4"></span><div style="flex:3">${C.dropdown({ label: "Jenis", value: r.type, onPick: "fe.type", key: r.id + "|t", dense: true, options: Object.entries(ROOM_LABEL).map(([v, l]) => ({ value: v, label: l })) })}</div>
          <button class="ibtn" data-a="fe.del" data-arg="${esc(r.id)}" data-tip="Hapus ${esc(r.name)}" style="color:var(--c-danger)">${icon("delete_outline_rounded")}</button></div><div class="sp4"></div>
        <div class="row gap4"><span style="width:72px;flex:none"></span><div style="width:110px">${C.dropdown({ label: "Lebar", value: r.span, onPick: "fe.span", key: r.id + "|s", dense: true, options: [1, 2, 3, 4].map((w) => ({ value: w, label: `${w} kolom` })) })}</div>
          ${r.type === "exam" ? `<span class="hs4"></span><div class="grow">${C.dropdown({ label: "Dokter bertugas", value: docs.some((d) => d.id === r.doctor) ? r.doctor : "", onPick: "fe.doc", key: r.id + "|d", dense: true, options: [{ value: "", label: "Otomatis" }, ...docs.map((d) => ({ value: d.id, label: d.name }))] })}</div>` : ""}</div><hr class="divider" style="margin:8px 0 0"></div>`).join("");
      const preview = (r) => `<div class="ptile${r.type === "exam" ? " exam" : ""}">${icon(ROOM_ICON[r.type], 20, "cA")}<span class="grow"></span><div class="ll clamp2">${esc(r.name || "(tanpa nama)")}</div><div class="bs ell">${ROOM_LABEL[r.type]}</div></div>`;
      KG.morph(el, `<header class="fs-bar"><button class="ibtn" data-x="close" data-tip="Tutup">${icon("close_rounded")}</button><span class="hs8"></span><div class="tl grow">Edit denah · ${esc(A.branchName)}</div><button class="btn fill" data-x="save">${icon("check_rounded", 20)}Simpan denah</button></header>
        <div class="fs-body"><div class="fe-left">${K.panel({ title: "Ruangan", subtitle: "Seret untuk mengubah urutan (kiri ke kanan, lalu baris berikutnya). Lebar = jumlah kolom dari 4.", pad: "0" }, `${E.plan.rooms.length ? "" : '<div class="bm" style="padding:24px">Belum ada ruangan.</div>'}<div class="fe-list">${rows}</div><div style="padding:8px"><button class="btn txt" data-x="add">${icon("add_rounded", 20)}Tambah ruang dokter</button></div>`)}
          ${E.error ? `<div class="sp8"></div><div class="bm cD">${esc(E.error)}</div>` : ""}</div>
          <div class="fe-right"><div class="tm">Pratinjau denah</div><div class="sp8"></div><div class="fe-prev">${grid(E.plan.rooms, 110, preview)}</div></div></div>`);
    };
    E.draw = draw;
    draw();
    document.body.appendChild(el);
    E.el = el;
    const close = async (saved) => {
      if (!saved && E.dirty && !(await ui.confirm({ title: "Buang perubahan denah?", message: "Perubahan yang belum disimpan akan hilang.", confirmLabel: "Buang", destructive: true }))) return;
      document.removeEventListener("keydown", onKey);
      el.classList.add("out");
      setTimeout(() => el.remove(), 250);
      E = null;
      if (saved) K.toast(`Denah ${A.branchName} disimpan.`);
    };
    const onKey = (e) => { if (e.key === "Escape" && !KG.ui.top()) close(false); };
    document.addEventListener("keydown", onKey);
    el.addEventListener("click", (e) => {
      const x = e.target.closest("[data-x]");
      if (!x) return;
      if (x.dataset.x === "close") close(false);
      if (x.dataset.x === "add") { E.plan.rooms.push({ id: `r_new_${Date.now()}_${E.seq++}`, name: `Ruang Dokter ${E.plan.rooms.filter((r) => r.type === "exam").length + 1}`, type: "exam", span: 1, doctor: null }); touch(); }
      if (x.dataset.x === "save") { const err = A.saveFloorPlan(E.plan); if (err) { E.error = err; draw(); } else close(true); }
    });
    // seret urutan (pointer)
    el.addEventListener("pointerdown", (e) => {
      const h = e.target.closest("[data-drag]");
      if (!h) return;
      e.preventDefault();
      const from = +h.dataset.drag;
      const rowsEls = [...el.querySelectorAll(".fe-row")];
      const row = rowsEls[from];
      row.classList.add("dragging");
      let to = from;
      const move = (ev) => {
        to = rowsEls.findIndex((r) => { const b = r.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
        if (to < 0) to = rowsEls.length - 1; else if (to > from) to -= 1;
        rowsEls.forEach((r, i) => r.classList.toggle("drop-before", i === (to >= from ? to + 1 : to) && i !== from));
      };
      const up = () => {
        removeEventListener("pointermove", move); removeEventListener("pointerup", up);
        row.classList.remove("dragging"); rowsEls.forEach((r) => r.classList.remove("drop-before"));
        if (to !== from) { const [m] = E.plan.rooms.splice(from, 1); E.plan.rooms.splice(to, 0, m); touch(); }
      };
      addEventListener("pointermove", move); addEventListener("pointerup", up);
    });
  }
  const roomOf = (key) => E.plan.rooms.find((r) => r.id === key.split("|")[0]);
  function touch() { E.dirty = true; E.error = null; E.draw(); }
  KG.on({
    i: { "fe.name"(v, el) { roomOf(el.dataset.k).name = v; E.dirty = true; E.error = null; } },
    c: {
      "fe.type"(v, el) { roomOf(el.closest("[data-k]").dataset.k).type = v; touch(); },
      "fe.span"(v, el) { roomOf(el.closest("[data-k]").dataset.k).span = +v; touch(); },
      "fe.doc"(v, el) { roomOf(el.closest("[data-k]").dataset.k).doctor = v || null; touch(); },
    },
    a: {
      "fp.edit"() { openEditor(); },
      "fe.del"(id) { E.plan.rooms = E.plan.rooms.filter((r) => r.id !== id); touch(); },
    },
  });
})();
