/* Aplikasi pasien — aktivitas, detail reservasi, tiket antrean, rekam medis, profil, chat. */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, D, IdDate, Config, C, icon, esc, ui, route, ready, H, appBar, rs, branchName, serviceName, visitLabel } = KG;
  const S = KG.session;
  const go = (p, o) => KG.go(p, o);
  const render = () => KG.render();
  const $ = (s) => document.querySelector(s);
  const doctorLabel = (r) => (r.doctorId ? db.doctorById(r.doctorId)?.name || "Dokter bertugas" : "Ditentukan di klinik");

  // ================================================================ AKTIVITAS
  const FILTERS = [["all", "Semua"], ["confirmed", "Terjadwal"], ["queue", "Antrean"], ["history", "Riwayat"]];
  const today0 = () => D.dateOnly(D.now());
  const matches = (f, r) => ({
    all: true,
    confirmed: r.status === "confirmed",
    queue: r.status === "checkedIn" && !D.before(r.requestedDateTime, today0()),
    history: ["rejected", "cancelled", "noShow"].includes(r.status) || (r.status === "checkedIn" && D.before(r.requestedDateTime, today0())),
  }[f]);
  const sectionLabel = (ic, text) => `<div class="row gap8">${icon(ic, 18, "c2")}<div class="grow ts ell">${esc(text)}</div></div>`;
  function recordCard(r, fromActivity) {
    const d = D.p(r.visitAt);
    return `<div class="card flat pressable tap" data-a="nav.go" data-arg="${fromActivity ? "/aktivitas/rekam-medis/" : "/profil/rekam-medis/"}${esc(r.id)}" role="button" style="padding:16px"><div class="row gap16"><div class="datebadge"><div class="tl w8">${d.getUTCDate()}</div><div class="ls">${IdDate.monthShort(d)} ${d.getUTCFullYear() % 100}</div></div><div class="grow"><div class="ts">${esc(r.diagnosis)}</div><div class="bs mt2">${esc(serviceName(r.serviceId))} · ${esc(db.doctorById(r.doctorId)?.name || "-")}</div><div class="bs">Cabang ${esc(branchName(r.branchId))}</div></div>${icon("chevron_right_rounded", 24, "c2")}</div></div>`;
  }
  KG.recordCard = recordCard;
  route("/aktivitas", () => {
    if (!ready("act")) return { appBar: appBar("Aktivitas"), body: `<div style="padding:20px">${C.skelList(3, 160)}</div>` };
    const f = KG.P.st.actF || "all";
    const repo = rs(), all = repo.reservations;
    const records = f === "history" ? db.recordsOf(S.profile?.id || "") : [];
    const items = all.filter((r) => matches(f, r));
    const walkIns = repo.tickets.filter((t) => !t.reservationId);
    const showWalk = walkIns.length && (f === "all" || f === "queue");
    if (!all.length && !walkIns.length && !records.length && f !== "history") {
      return { appBar: appBar("Aktivitas"), body: `<div class="fill-center">${C.empty({ icon: "receipt_long_rounded", title: "Belum ada aktivitas", message: "Permintaan reservasi dan kunjungan Anda akan tampil di sini, lengkap dengan statusnya.", action: "home.reserve", actionLabel: "Buat Reservasi" })}</div>` };
    }
    let list = "";
    if (showWalk) list += walkIns.map((t) => H.queueMini(t, "home.ticket") + '<div class="sp12"></div>').join("");
    if (records.length) {
      list += sectionLabel("folder_shared_outlined", `Rekam medis · ${records.length} pemeriksaan`) + '<div class="sp8"></div>' + records.map((r) => recordCard(r, true) + '<div class="sp12"></div>').join("");
      if (items.length) list += '<div class="sp12"></div>' + sectionLabel("history_rounded", "Reservasi sebelumnya") + '<div class="sp8"></div>';
    }
    if (!items.length && !showWalk && !records.length) list += C.empty({ compact: true, icon: "filter_list_off_rounded", title: "Tidak ada aktivitas", message: `Belum ada reservasi dengan status "${FILTERS.find((x) => x[0] === f)[1]}".` });
    else list += items.map((r) => H.reservationCard(r, "act.open") + '<div class="sp12"></div>').join("");
    return {
      appBar: appBar("Aktivitas"),
      body: `<div style="padding:8px 20px 32px"><div class="hscroll" style="gap:8px;padding:0">${FILTERS.map(([k, l]) => C.chip({ label: l, on: f === k, action: "act.f", arg: k })).join("")}</div><div class="sp16"></div><div data-k="act-${f}" class="fadein">${list}</div></div>`,
    };
  }, 3);
  KG.on({ a: { "act.f"(k) { KG.P.st.actF = k; render(); }, "act.open"(id) { go(`/aktivitas/reservasi/${id}`); } } });

  // ================================================================ DETAIL RESERVASI
  KG.reservationDetail = function (id, embedded) {
    const repo = rs(), r = repo.reservationById(id);
    if (!r) return { appBar: appBar(""), body: C.empty({ icon: "search_off_rounded", title: "Reservasi tidak ditemukan", message: "Data reservasi ini tidak tersedia di akun ini.", action: "nav.go", arg: "/aktivitas", actionLabel: "Ke Aktivitas" }) };
    const ticket = repo.ticketForReservation(r.id), block = repo.checkInBlock(r);
    const busy = KG.P.st.ciBusy;
    let panel = "";
    if (r.status === "pending") panel = C.banner({ tone: "warning", icon: "schedule_rounded", title: "Sedang diproses", message: "Reservasi ini belum merupakan nomor antrean." });
    else if (r.status === "confirmed") {
      const steps = ["Datang ke cabang pada tanggal kunjungan.", 'Tekan "Check-in Sekarang" pada hari kunjungan. Bisa juga lapor ke resepsionis.', "Nomor antrean tampil; tunggu hingga dipanggil."];
      panel = `${C.banner({ tone: "success", title: "Reservasi terjadwal", message: "Nomor antrean diberikan setelah Anda tiba dan melakukan check-in di klinik." })}<div class="sp16"></div>
        <div style="padding:16px;border-radius:20px;background:var(--c-subtle)"><div class="ts">Instruksi kedatangan</div>${steps.map((s, i) => `<div class="row top gap12" style="padding-top:12px"><span class="numdot">${i + 1}</span><div class="grow bm">${esc(s)}</div></div>`).join("")}</div><div class="sp16"></div>${block ? "" : '<div class="sp16"></div>'}
        <button class="btn fill block" data-a="rd.checkin" data-arg="${esc(r.id)}"${!block && !busy ? "" : " disabled"}>${busy ? `<span class="spinner sm"></span>` : icon("how_to_reg_rounded")}Check-in Sekarang</button>
        ${block ? `<div class="sp8"></div><div class="bs center">${esc(block === "notVisitDay" ? `Check-in tersedia pada ${IdDate.long(r.requestedDateTime)}.` : KG.BLOCK_MSG[block])}</div>` : ""}`;
    } else if (r.status === "checkedIn") panel = C.banner({ tone: "brand", icon: "confirmation_number_rounded", title: "Anda sudah check-in", message: "Pantau nomor antrean Anda di tiket antrean." }) + (ticket ? '<div class="sp16"></div>' + H.queueMini(ticket, "home.ticket") : "");
    else {
      const msg = { rejected: "Cabang tidak dapat melayani jadwal ini. Silakan pilih jadwal lain.", noShow: "Reservasi ditandai tidak hadir sesuai kebijakan klinik." }[r.status] || "Reservasi ini sudah dibatalkan.";
      panel = C.banner({ tone: "warning", icon: "info_outline_rounded", title: "Reservasi tidak aktif", message: msg }) + `<div class="sp16"></div><button class="btn fill block" data-a="home.reserve">Buat reservasi baru</button>`;
    }
    return {
      key: embedded ? "/reservasi#detail" : undefined,
      appBar: appBar(embedded ? "Reservasi Anda" : "Detail Reservasi", { back: embedded ? null : "/aktivitas" }),
      body: `<div style="padding:8px 20px 40px">
        ${embedded ? C.banner({ icon: "event_available_rounded", title: "Anda sudah punya reservasi aktif", message: "Satu pasien hanya bisa memiliki satu reservasi. Batalkan reservasi ini bila ingin membuat yang baru." }) + '<div class="sp16"></div>' : ""}
        <div class="card" style="padding:16px"><div class="wrap sb ac gap8"><div data-long="rd.demo" data-arg="${esc(r.id)}"><div class="ls">KODE RESERVASI</div><div class="code" style="font-size:22px;line-height:1.27" data-hero="rsv-${esc(r.id)}">${esc(r.reservationCode)}</div></div>${C.resBadge(r.status)}</div><hr class="divider" style="margin:12px 0">
          ${H.detailRow("location_on_rounded", "Cabang", branchName(r.branchId))}${H.detailRow("medical_services_rounded", "Layanan", serviceName(r.serviceId))}${H.detailRow("badge_outlined", "Dokter", doctorLabel(r))}${H.detailRow("calendar_month_rounded", "Tanggal & waktu", visitLabel(r))}${H.detailRow("person_outline_rounded", "Atas nama", r.patientName || "-")}</div>
        <div class="sp16"></div>${panel}<div class="sp24"></div>
        <button class="btn out block" data-a="nav.go" data-arg="/profil/chat">${icon("chat_bubble_outline_rounded")}Chat admin klinik</button>
        ${r.status === "pending" || r.status === "confirmed" ? `<div class="sp8"></div><button class="btn txt block" style="color:var(--c-danger)" data-a="rd.cancel" data-arg="${esc(r.id)}">Batalkan reservasi</button>` : ""}
      </div>`,
    };
  };
  route("/aktivitas/reservasi/:id", (id) => KG.reservationDetail(id, false), 3);
  async function demoSheet(title, actions) {
    const v = await ui.modal(() => `<div style="padding:0 20px 20px"><div class="row gap8">${icon("tune_rounded", 22, "", "color:var(--c-warning)")}<div class="grow tl">${esc(title)}</div></div><div class="bs mt4">Pilih status baru.</div><div class="sp8"></div>${actions.map((a, i) => `<button class="lt${a.selected ? " sel" : ""}" data-close="${i}">${icon(a.icon, 24, "cA")}<span class="grow ts" style="text-align:left">${esc(a.label)}</span>${a.selected ? icon("check_rounded", 24, "cA") : ""}</button>`).join("")}</div>`, { sheet: true });
    if (v !== undefined) actions[+v].fn();
  }
  KG.on({
    long: {
      "rd.demo"(id) {
        const repo = rs(), r = repo.reservationById(id);
        demoSheet("Ubah status reservasi", [["confirmed", "Terjadwal", "check_circle_rounded"], ["rejected", "Ditolak", "block_rounded"], ["noShow", "Tidak hadir (no-show)", "event_busy_rounded"]].map(([s, l, ic]) => ({ label: l, icon: ic, selected: r.status === s, fn: () => repo.demoSetReservationStatus(id, s) })).concat([{ label: "Jadikan kunjungan hari ini", icon: "today_rounded", fn: () => repo.demoMoveToToday(id) }]));
      },
      "tk.demo"(id) {
        const repo = rs(), t = repo.ticketById(id);
        demoSheet("Ubah status antrean", [["waiting", "Menunggu", "hourglass_top_rounded"], ["called", "Dipanggil", "campaign_rounded"], ["inTreatment", "Sedang dilayani", "medical_services_rounded"], ["completed", "Selesai", "check_circle_rounded"]].map(([s, l, ic]) => ({ label: l, icon: ic, selected: t.status === s, fn: () => repo.demoSetQueueStatus(id, s) })));
      },
    },
    a: {
      async "rd.checkin"(id) {
        const repo = rs(), r = repo.reservationById(id);
        const ok = await ui.confirm({ icon: "how_to_reg_rounded", title: "Check-in sekarang?", message: `Check-in ke cabang ${branchName(r.branchId)}. Nomor antrean dibuat setelah konfirmasi ini.`, confirmLabel: "Check-in" });
        if (!ok) return;
        KG.P.st.ciBusy = true; render();
        try { const t = await repo.checkIn(id); KG.P.st.ciBusy = false; go(`/aktivitas/tiket/${t.id}`, { anim: "fade" }); }
        catch (e) { KG.P.st.ciBusy = false; render(); KG.snack(KG.BLOCK_MSG[e.reason] || e.message); }
      },
      async "rd.cancel"(id) {
        const r = rs().reservationById(id);
        const ok = await ui.confirm({ icon: "cancel_outlined", destructive: true, title: "Batalkan reservasi?", message: `Permintaan ${r.reservationCode} akan dibatalkan. Anda dapat membuat reservasi baru kapan saja.`, confirmLabel: "Batalkan", cancelLabel: "Kembali" });
        if (ok) await rs().cancel(id);
      },
    },
  });

  // ================================================================ TIKET ANTREAN
  const TL = [["waiting", "Menunggu"], ["called", "Dipanggil"], ["inTreatment", "Dilayani"], ["completed", "Selesai"]];
  function myRoom(t) {
    const doc = db.s.ticketDoctor[t.id] || (t.reservationId ? db.reservationById(t.reservationId)?.doctorId : null);
    const plan = db.floorPlanOf(t.branchId);
    if (!doc) return { plan, id: null };
    const ids = db.doctorsFor(t.branchId).filter((d) => db.doctorActive(d.id)).map((d) => d.id);
    const a = KG.FloorPlan.assignDoctors(plan, ids.includes(doc) ? ids : [...ids, doc]);
    const id = Object.keys(a).find((k) => a[k] === doc) || null;
    return { plan, id };
  }
  const qrSvg = (t, size) => KG.qr.svg(KG.TicketQr.encode(t), size, "#20283a");
  route("/aktivitas/tiket/:id", (id) => {
    const repo = rs(), t = repo.ticketById(id);
    const ab = appBar("Tiket Antrean", { back: "/aktivitas" });
    if (!t) return { appBar: ab, body: C.empty({ icon: "confirmation_number_outlined", title: "Belum ada tiket antrean", message: "Tiket antrean dibuat setelah Anda check-in di klinik.", action: "nav.go", arg: "/aktivitas", actionLabel: "Ke Aktivitas" }) };
    const r = t.reservationId ? repo.reservationById(t.reservationId) : null;
    const scannable = t.status === "waiting" || t.status === "called";
    const note = { waiting: "Tunjukkan QR ini di meja dokter saat dipanggil.", called: "Tunjukkan QR ini di meja dokter saat dipanggil.", inTreatment: "QR sudah dipindai. Anda sedang dilayani.", completed: "Kunjungan selesai. QR tidak berlaku lagi.", skipped: "Nomor dilewati. Hubungi resepsionis untuk kembali ke antrean." }[t.status];
    const cur = TL.findIndex((s) => s[0] === t.status);
    const { plan, id: mine } = myRoom(t);
    const myName = plan.rooms.find((x) => x.id === mine)?.name || "ruang dokter";
    let panel;
    if (t.status === "waiting") {
      const ahead = t.peopleAhead ?? 0, mins = ahead * Config.mockMinutesPerPatient;
      panel = `<div class="card flat row gap16" style="padding:16px" aria-label="${ahead ? `${ahead} antrean lagi sebelum Anda` : "Anda antrean berikutnya"}"><div class="aheadbox">${ahead ? `<span class="roll" data-k="ah-${ahead}">${ahead}</span>` : icon("directions_walk_rounded", 32)}</div><div class="grow"><div class="tm">${ahead ? `${ahead} antrean lagi sebelum Anda` : "Anda antrean berikutnya"}</div><div class="wrap ac gap8 mt2"><span class="bs">${ahead ? `Tunggu ±${mins} menit` : "Sebentar lagi nomor Anda dipanggil."}</span>${C.mockTag("Perkiraan")}</div><div class="bs c2">${t.priority ? "Jalur prioritas member." : "Antrean member dipanggil lebih dulu."}</div></div></div>`;
    } else if (t.status === "called") panel = C.banner({ tone: "warning", icon: "campaign_rounded", title: "Nomor Anda dipanggil", message: `Silakan menuju ${myName} sesuai arahan petugas. Bila belum siap, sampaikan ke resepsionis.` });
    else if (t.status === "inTreatment") panel = C.banner({ icon: "medical_services_rounded", title: "Sedang dilayani", message: "Anda sedang ditangani dokter." });
    else if (t.status === "completed") {
      const rec = db.recordForTicket(t.id);
      panel = C.banner({ tone: "success", title: "Kunjungan selesai", message: "Terima kasih telah berkunjung ke Klinik Gigi 2000 Tiga." }) + '<div class="sp16"></div>' + (rec ? `<button class="btn out block" data-a="nav.go" data-arg="/profil/rekam-medis/${esc(rec.id)}">${icon("folder_shared_outlined")}Lihat hasil pemeriksaan</button><div class="sp8"></div>` : "") + `<button class="btn fill block" data-a="home.reserve">Buat reservasi berikutnya</button>`;
    } else panel = C.banner({ tone: "warning", title: "Nomor dilewati", message: "Silakan hubungi resepsionis untuk dipanggil ulang." });
    const stub = (l, v) => `<div class="grow"><div class="ls" style="letter-spacing:1.2px">${l}</div><div class="ts mt2">${esc(v)}</div></div>`;
    return {
      appBar: ab,
      body: `<div style="padding:8px 20px 40px" class="qticket">
        <div class="qt-top${t.priority ? " prio" : ""}"><div class="row"><div class="grow ls" style="color:rgba(255,255,255,.85);letter-spacing:1.6px">${t.priority ? "TIKET PRIORITAS" : "TIKET ANTREAN"}</div>${icon("airplane_ticket_rounded", 22)}</div>
          ${t.priority ? `<div class="sp12"></div><div class="row jc"><span class="prio-lane"><span class="bar"></span>${icon("workspace_premium_rounded", 16)}<span class="lm w7">Jalur prioritas member</span></span></div>` : ""}
          <div class="sp16"></div><div class="qt-code" data-long="tk.demo" data-arg="${esc(t.id)}" aria-label="Nomor antrean ${esc(t.queueCode)}" data-hero="queue-${esc(t.id)}">${esc(t.queueCode)}</div><div class="sp8"></div>
          <div class="bm center" style="color:#fff">${esc(Config.clinicName)} · Cabang ${esc(branchName(t.branchId))}</div><div class="sp16"></div><div class="row jc"><span class="qt-badge">${C.queueBadge(t.status)}</span></div></div>
        <div class="qt-stub"><div class="qt-stub-in"><div class="row top">${stub("LAYANAN", r ? serviceName(r.serviceId) : "Walk-in")}${stub("CHECK-IN", IdDate.time(t.checkedInAt) + " WIB")}${stub("SUMBER", r ? "Reservasi" : "Walk-in")}</div><div class="sp12"></div>${stub("DOKTER", r ? doctorLabel(r) : "Ditentukan di klinik")}<div class="sp16"></div><div class="dash"></div><div class="sp16"></div>
          <div class="row gap16"><button class="qrbox${scannable ? "" : " off"}" data-a="tk.qr" data-arg="${esc(t.id)}" aria-label="QR tiket ${esc(t.queueCode)}"${scannable ? "" : " disabled"}>${qrSvg(t, 104)}</button><div class="grow"><div class="ls c2" style="letter-spacing:1px">QR MEJA DOKTER</div><div class="bm mt2">${note}</div>${scannable ? `<div class="sp8"></div><button class="btn txt slim" data-a="tk.qr" data-arg="${esc(t.id)}">${icon("zoom_in_rounded", 20)}Perbesar QR</button>` : ""}</div></div></div></div>
        <div class="sp24"></div><div class="qt-rest">
          <div class="row timeline" aria-label="Status antrean: ${TL[Math.max(0, cur)][1]}">${TL.map(([, l], i) => `<div class="grow col ac"><span class="tl-dot${i <= cur ? " on" : ""}">${i < cur ? icon("check_rounded", 16) : i === cur ? '<span class="pip"></span>' : ""}</span><span class="ls ell mt2${i === cur ? " now" : ""}">${l}</span></div>`).join("")}</div>
          <div class="sp16"></div>${panel}<div class="sp16"></div>
          <div class="card" style="padding:16px"><div class="row gap12">${icon("map_outlined", 24, "cA")}<div class="grow tm">Denah klinik</div></div><div class="sp12"></div>
            <div class="minimap" aria-label="Denah klinik: ${esc(plan.rooms.map((x) => x.name).join(", "))}.">${plan.rooms.map((x) => `<div class="mm-tile${x.type === "waiting" ? " wait" : ""}${x.id === mine ? " mine" : ""}" style="flex-basis:${25 * Math.min(4, Math.max(1, x.span))}%"><div class="in"><div class="fit">${icon(x.type === "exam" ? "chair_alt_rounded" : "weekend_rounded", 18)}<span class="ls">${esc(x.name)}</span>${x.id === mine ? '<span class="ls w7">Ruang Anda</span>' : ""}</div></div></div>`).join("")}</div></div>
        </div></div>`,
      after: fitAll,
    };
  }, 3);
  function fitAll() {
    for (const f of document.querySelectorAll(".fit")) {
      f.style.transform = "";
      const box = f.parentNode, w = box.clientWidth - 16, h = box.clientHeight - 16;
      const k = Math.min(1, w / f.scrollWidth, h / f.scrollHeight);
      if (k < 1) f.style.transform = `scale(${k})`;
    }
  }
  KG.fitAll = fitAll;
  window.addEventListener("resize", fitAll);
  KG.on({
    a: {
      "tk.qr"(id) {
        const t = rs().ticketById(id);
        if (!t) return;
        const size = Math.max(200, Math.min(340, innerWidth - 96));
        ui.modal(() => `<div class="qr-pop"><div class="hm w8" style="color:${t.priority ? "var(--c-deep)" : "var(--c-action)"}">${esc(t.queueCode)}</div><div class="bs">Cabang ${esc(branchName(t.branchId))}</div><div class="sp16"></div><div aria-label="QR tiket ${esc(t.queueCode)}, ukuran besar" role="img">${qrSvg(t, size)}</div><div class="sp16"></div><div class="bm center">Arahkan QR ini ke pemindai di meja dokter. Naikkan kecerahan layar bila sulit terbaca.</div><div class="sp12"></div><button class="btn fill block" data-close="">Tutup</button></div>`, { cls: "qr-dialog" });
      },
    },
  });

  // ================================================================ REKAM MEDIS
  route("/profil/rekam-medis", () => {
    const list = db.recordsOf(S.profile?.id || "");
    return {
      appBar: appBar("Rekam Medis", { back: "/profil" }),
      body: list.length ? `<div style="padding:20px"><div class="bs">Ringkasan hasil pemeriksaan dari dokter. Bukan dokumen medis resmi.</div><div class="sp16"></div>${list.map((r) => recordCard(r, false) + '<div class="sp12"></div>').join("")}</div>` : C.empty({ icon: "folder_shared_outlined", title: "Belum ada rekam medis", message: "Hasil pemeriksaan gigi muncul di sini setelah kunjungan Anda selesai." }),
    };
  }, 4);
  const TOOTH_COLOR = { caries: "var(--c-brand-red)", filled: "var(--c-action)", missing: "var(--c-text-2)", crown: "var(--c-warning)", bracket: "var(--c-deep)", implant: "var(--c-brand-blue)", watch: "var(--c-warning)" };
  KG.TOOTH_COLOR = TOOTH_COLOR;
  function odontogram(findings) {
    const by = {};
    for (const f of findings) if (!by[f.t] || by[f.t].c === "watch") by[f.t] = f;
    const tooth = (n, top) => {
      const f = by[n], col = f && TOOTH_COLOR[f.c], hollow = !f || f.c === "watch" || f.c === "missing";
      const body = `<div class="tooth${top ? " up" : " dn"}" style="${f ? `border:1.6px solid ${col};` : ""}${f && !hollow ? `background:color-mix(in srgb, ${col} 85%, transparent);` : ""}">${f?.c === "missing" ? icon("close_rounded", 14, "c2") : f?.c === "bracket" ? '<span class="brk"></span>' : ""}</div>`;
      const lbl = `<span class="tnum${f ? " has" : ""}">${n}</span>`;
      return `<div class="grow col ac"${f ? ` data-tip="Gigi ${n}: ${esc(KG.TOOTH[f.c])}${f.n ? " — " + esc(f.n) : ""}" tabindex="0"` : ""}>${top ? lbl + body : body + lbl}</div>`;
    };
    const row = (arr, top) => `<div class="row">${arr.map((n, i) => (i === 8 ? '<span class="midline"></span>' : "") + tooth(n, top)).join("")}</div>`;
    const U = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28], L = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
    return `<div class="odonto" aria-label="Odontogram, ${Object.keys(by).length} gigi dengan catatan"><div class="ls center">Rahang atas</div><div class="sp4"></div>${row(U, true)}<hr class="divider" style="margin:8px 0">${row(L, false)}<div class="sp4"></div><div class="ls center">Rahang bawah</div></div>`;
  }
  KG.odontogram = odontogram;
  function legend(findings) {
    const used = new Set(findings.map((f) => f.c));
    return `<div class="wrap gap16" style="row-gap:8px">${Object.keys(KG.TOOTH).filter((c) => used.has(c)).map((c) => `<span class="row gap4"><span class="lg-sw" style="border-color:${TOOTH_COLOR[c]};background:${c === "watch" || c === "missing" ? "var(--c-surface)" : TOOTH_COLOR[c]}"></span><span class="bs">${KG.TOOTH[c]}</span></span>`).join("")}</div>`;
  }
  KG.toothLegend = legend;
  function recordDetail(id, back) {
    const r = db.recordById(id);
    const ab = appBar("Hasil Pemeriksaan", { back });
    if (!r) return { appBar: ab, body: C.empty({ icon: "search_off_rounded", title: "Rekam medis tidak ditemukan", message: "Data mungkin sudah dimuat ulang." }) };
    const sec = (ic, t, b) => `<div class="row top gap12" style="padding-bottom:16px">${icon(ic, 22, "cA")}<div class="grow"><div class="ts">${t}</div><div class="bm mt2 pre">${esc(b)}</div></div></div>`;
    return {
      appBar: ab,
      body: `<div style="padding:20px">
        <div class="card flat" style="padding:16px">${H.detailRow("event_rounded", "Tanggal kunjungan", IdDate.dateTime(r.visitAt))}${H.detailRow("badge_outlined", "Dokter", db.doctorById(r.doctorId)?.name || "-")}${H.detailRow("location_on_rounded", "Cabang · Layanan", `${branchName(r.branchId)} · ${serviceName(r.serviceId)}`)}</div><div class="sp16"></div>
        <div class="card flat" style="padding:16px"><div class="tm">Odontogram</div><div class="bs">Peta gigi (penomoran FDI). Ketuk gigi berwarna untuk detail.</div><div class="sp16"></div>${odontogram(r.findings)}<div class="sp16"></div>${legend(r.findings)}</div><div class="sp16"></div>
        ${sec("record_voice_over_outlined", "Keluhan", r.complaint)}
        ${sec("fact_check_outlined", "Temuan pemeriksaan", r.findings.length ? r.findings.map((f) => `• Gigi ${f.t}: ${KG.TOOTH[f.c]}${f.n ? " — " + f.n : ""}`).join("\n") : "Tidak ada temuan khusus.")}
        ${sec("medical_information_outlined", "Diagnosis", r.diagnosis)}${sec("healing_outlined", "Tindakan", r.treatment)}${sec("tips_and_updates_outlined", "Saran dokter", r.advice)}
        ${r.nextControl ? sec("event_repeat_rounded", "Kontrol berikutnya", `Sekitar ${IdDate.long(r.nextControl)}. Buat reservasi mendekati tanggal tersebut.`) : ""}
        <div class="sp8"></div><div class="bs c2">Ringkasan ini untuk informasi pasien. Dokumen rekam medis resmi tersimpan di klinik.</div></div>`,
    };
  }
  route("/profil/rekam-medis/:id", (id) => recordDetail(id, "/profil/rekam-medis"), 4);
  route("/aktivitas/rekam-medis/:id", (id) => recordDetail(id, "/aktivitas"), 3);
  KG.P.st.actF = KG.P.st.actF || "all";

  // ================================================================ PROFIL
  route("/profil", () => {
    const p = S.profile, guest = S.account === "guest";
    const tile = (ic, label, action, arg, danger) => `<button class="lt" data-a="${action}"${arg ? ` data-arg="${arg}"` : ""}>${icon(ic, 24, "", `color:${danger ? "var(--c-danger)" : "var(--c-action)"}`)}<span class="grow ts" style="text-align:left${danger ? ";color:var(--c-danger)" : ""}">${label}</span>${danger ? "" : icon("chevron_right_rounded", 24, "c2")}</button>`;
    const group = (tiles) => `<div class="card menu-group">${tiles.join('<hr class="divider" style="margin:0 16px 0 56px">')}</div>`;
    return {
      appBar: appBar("Profil"),
      body: `<div style="padding:8px 20px 40px">
        ${p && S.isMember ? H.memberCard(p) + '<div class="sp16"></div>' : ""}
        <div class="card row gap12" style="padding:16px"><div class="cav" style="width:56px;height:56px"><span class="tl">${esc((p?.fullName || "?")[0].toUpperCase())}</span></div><div class="grow"><div class="tm">${esc(p?.fullName || "-")}</div><div class="bs">${esc(p?.phoneNumber || "Nomor telepon belum diisi")}</div>${p?.email ? `<div class="bs">${esc(p.email)}</div>` : ""}<div class="ls cA mt2">${guest ? "Mode tamu · pasien umum" : S.isMember ? "Member · antrean prioritas" : "Pasien umum"}</div></div><button class="ibtn" data-a="nav.go" data-arg="/profil/ubah" data-tip="Ubah profil">${icon("edit_outlined")}</button></div>
        <div class="sp24"></div>${group([tile("folder_shared_outlined", "Rekam medis", "nav.go", "/profil/rekam-medis"), tile("chat_bubble_outline_rounded", "Chat admin klinik", "nav.go", "/profil/chat"), tile("person_outline_rounded", "Ubah profil", "nav.go", "/profil/ubah"), tile("notifications_none_rounded", "Pengaturan notifikasi", "nav.go", "/profil/notifikasi")])}
        <div class="sp16"></div>${group([tile("help_outline_rounded", "FAQ", "nav.go", "/profil/faq"), tile("info_outline_rounded", "Tentang klinik", "nav.go", "/profil/tentang")])}
        <div class="sp16"></div>${group([tile("logout_rounded", "Keluar", "pf.out", "", true)])}
        <div class="sp16"></div><div class="row jc"><button class="btn txt" data-a="pf.theme">${icon("dark_mode_outlined", 20)}Ganti tema terang/gelap</button></div>
      </div>`,
    };
  }, 4);
  KG.on({
    a: {
      async "pf.out"() {
        const ok = await ui.confirm({ icon: "logout_rounded", title: "Keluar dari akun?", message: "Anda perlu masuk lagi untuk melihat reservasi dan antrean.", confirmLabel: "Keluar" });
        if (!ok) return;
        KG.Draft.reset(); S.signOut(); go("/masuk", { anim: "fade" });
      },
      "pf.theme"() { if (window.themeToggle) window.themeToggle(); },
    },
  });

  route("/profil/ubah", () => {
    const p = S.profile || {}, reg = S.canChangePassword;
    const f = (KG.P.form.pf = KG.P.form.pf || { name: p.fullName === "Tamu" ? "" : p.fullName || "", phone: p.phoneNumber || "", email: p.email || "", e: {} });
    return {
      appBar: appBar("Ubah Profil", { back: "/profil" }),
      body: `<form class="col st" style="padding:20px" onsubmit="return false">
        ${C.field({ label: "Nama lengkap", preIcon: "person_outline_rounded", value: f.name, onInput: "pf.name", error: f.e.name, autocomplete: "name", autocapitalize: "words" })}<div class="sp16"></div>
        ${C.field({ label: "Nomor telepon", hint: "0812xxxxxxxx", preIcon: "phone_outlined", type: "tel", value: f.phone, onInput: "pf.phone", error: f.e.phone, autocomplete: "tel" })}<div class="sp16"></div>
        ${C.field({ label: reg ? "Email" : "Email (opsional)", preIcon: "mail_outline_rounded", type: "email", value: f.email, onInput: "pf.email", onEnter: "pf.save", error: f.e.email, autocomplete: "email", spellcheck: false })}<div class="sp32"></div>
        <button class="btn fill" data-a="pf.save">Simpan</button><div class="sp32"></div><hr class="divider"><div class="sp12"></div>
        <div class="ts">Keamanan akun</div><div class="sp8"></div><button class="btn out" data-a="pf.pass"${reg ? "" : " disabled"}>${icon("key_rounded")}Ganti kata sandi</button><div class="sp8"></div>
        <div class="bs c2">${reg ? "Minimal 6 karakter, gabungan huruf dan angka." : "Kata sandi akun ini dikelola klinik."}</div></form>`,
    };
  }, 4);
  KG.onEnter["/profil/ubah"] = () => { KG.P.form.pf = null; };
  KG.on({
    i: { "pf.name"(v) { KG.P.form.pf.name = v; }, "pf.phone"(v) { KG.P.form.pf.phone = v; }, "pf.email"(v) { KG.P.form.pf.email = v; } },
    enter: { "pf.save"() { pfSave(); } },
    a: {
      "pf.save"() { pfSave(); },
      async "pf.pass"() {
        const st = { cur: "", next: "", again: "", obscure: true, error: null };
        const ok = await ui.modal((ctx) => {
          KG.P.pwCtx = { ctx, st };
          const eye = `<button type="button" class="ibtn" data-a="pw.eye" data-tip="${st.obscure ? "Tampilkan kata sandi" : "Sembunyikan kata sandi"}">${icon(st.obscure ? "visibility_outlined" : "visibility_off_outlined")}</button>`;
          const fld = (k, l, af) => C.field({ label: l, type: st.obscure ? "password" : "text", value: st[k], onInput: "pw." + k, suffix: eye, autofocus: af, autocomplete: k === "cur" ? "current-password" : "new-password" });
          return `<div class="d-title">Ganti kata sandi</div><div class="d-body plain col st gap12" style="padding-top:8px">${fld("cur", "Kata sandi saat ini", true)}${fld("next", "Kata sandi baru")}${fld("again", "Ulangi kata sandi baru")}${st.error ? `<div class="bm cD">${esc(st.error)}</div>` : ""}</div><div class="d-actions"><button class="btn txt" data-close="false">Batal</button><button class="btn fill" data-a="pw.save">Simpan</button></div>`;
        }, { width: 400 });
        KG.P.pwCtx = null;
        if (ok === true) KG.snack("Kata sandi diganti.");
      },
      "pw.eye"() { const c = KG.P.pwCtx; c.st.obscure = !c.st.obscure; c.ctx.render(); },
      "pw.save"() {
        const c = KG.P.pwCtx;
        const err = S.changePassword({ current: c.st.cur, next: c.st.next, confirm: c.st.again });
        if (err) { c.st.error = err; c.ctx.render(); return; }
        c.ctx.close(true);
      },
    },
  });
  KG.on({ i: { "pw.cur"(v) { KG.P.pwCtx.st.cur = v; }, "pw.next"(v) { KG.P.pwCtx.st.next = v; }, "pw.again"(v) { KG.P.pwCtx.st.again = v; } } });
  function pfSave() {
    const f = KG.P.form.pf, V = KG.Validators, reg = S.canChangePassword;
    f.e = { name: V.fullName(f.name), phone: V.phone(f.phone), email: reg ? V.email(f.email) : V.optionalEmail(f.email) };
    if (f.e.name || f.e.phone || f.e.email) { render(); return; }
    const err = S.updateProfile({ ...S.profile, fullName: f.name.trim(), phoneNumber: V.normalizePhone(f.phone), email: f.email.trim() || null });
    if (err) { KG.snack(err); return; }
    KG.P.form.pf = null;
    go("/profil");
    setTimeout(() => KG.snack("Profil disimpan."), 30);
  }

  route("/profil/notifikasi", () => ({
    appBar: appBar("Notifikasi", { back: "/profil" }),
    body: `<div style="padding:20px"><div class="card menu-group">
      <label class="lt sw-tile"><div class="grow"><div class="tm">Pengingat reservasi</div><div class="bm c2">Sehari sebelum jadwal kunjungan</div></div>${C.sw({ on: S.notifyReminder, onChange: "nt.rem", label: "Pengingat reservasi" })}</label>
      <hr class="divider" style="margin:0 16px">
      <label class="lt sw-tile"><div class="grow"><div class="tm">Status antrean</div><div class="bm c2">Saat nomor Anda hampir dipanggil</div></div>${C.sw({ on: S.notifyQueue, onChange: "nt.q", label: "Status antrean" })}</label></div></div>`,
  }), 4);
  KG.on({ c: { "nt.rem"(v) { S.setNotifications({ reminder: v }); }, "nt.q"(v) { S.setNotifications({ queue: v }); } } });

  const FAQ = [
    ["Apakah reservasi dikenakan biaya?", "Tidak. Berdasarkan informasi resmi klinik (Taplink), reservasi layanan Umum, Ortho, dan Implan tidak dipungut biaya."],
    ["Apakah reservasi otomatis memberikan nomor antrean?", "Tidak. Reservasi langsung terkonfirmasi sebagai jadwal kunjungan; nomor antrean dibuat saat check-in."],
    ["Kapan nomor antrean diberikan?", "Setelah Anda datang ke cabang dan melakukan check-in pada hari kunjungan."],
    ["Bagaimana jika ingin mengubah jadwal?", "Batalkan reservasi lama lalu buat yang baru, atau tanyakan lewat menu Chat admin klinik."],
  ];
  route("/profil/faq", () => ({
    appBar: appBar("FAQ", { back: "/profil" }),
    body: `<div style="padding:20px">${FAQ.map(([q, a], i) => `<details class="card faq"${KG.P.st["faq" + i] ? " open" : ""} data-k="faq${i}"><summary data-a="faq.t" data-arg="${i}"><span class="grow ts">${esc(q)}</span>${icon("expand_more_rounded", 24, "chev")}</summary><div class="bm faq-a">${esc(a)}</div></details><div class="sp12"></div>`).join("")}</div>`,
  }), 4);
  KG.on({ a: { "faq.t"(i, el) { setTimeout(() => { KG.P.st["faq" + i] = el.parentNode.open; }, 0); } } });

  route("/profil/tentang", () => ({
    appBar: appBar("Tentang Klinik", { back: "/profil" }),
    body: `<div style="padding:20px" class="col st"><div class="row jc">${C.logo(160)}</div><div class="sp16"></div><h2 class="hs center" style="margin:0">${esc(Config.clinicName)}</h2><div class="sp24"></div>
      <div class="card" style="padding:16px"><div class="ts">Cabang</div><div class="sp8"></div><div class="bm">${esc(KG.BRANCHES.map((b) => b.name).join(" · "))}</div><div class="sp16"></div><div class="ts">Layanan</div><div class="sp8"></div><div class="bm">${esc(db.services().map((s) => s.name).join(" · "))}</div></div><div class="sp16"></div>
      ${C.banner({ tone: "success", icon: "volunteer_activism_rounded", title: "Reservasi tanpa biaya", message: Config.freeReservationNote })}</div>`,
  }), 4);

  // ================================================================ CHAT
  const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  KG.chatThread = function (msgs, o) {
    let last = null;
    const list = msgs.length ? `<div class="chat-list" data-k="cl">${msgs.map((m) => {
      const d = D.p(m.at), day = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
      const chip = day !== last ? `<div class="daychip" data-k="dc-${esc(day)}"><span>${day}</span></div>` : "";
      last = day;
      const mine = m.fromStaff === o.mineIsStaff, t = IdDate.time(m.at);
      return chip + `<div class="bub-row${mine ? " mine" : ""}" data-k="${esc(m.id)}"><div class="bubble${mine ? " mine" : ""}">${mine ? "" : `<div class="ls cA">${esc(m.auto ? m.sender + " · balasan otomatis" : m.sender)}</div>`}<div class="bm pre">${esc(m.text)}</div><div class="btime">${mine && m.read ? t + " · dibaca" : t}</div></div></div>`;
    }).join("")}</div>` : `<div class="chat-empty"><div class="bm c2 center">${esc(o.emptyText)}</div></div>`;
    return `<div class="chat">${list}${o.quick?.length ? `<div class="quick">${o.quick.map((q) => `<button class="chip" data-a="${o.onQuick}" data-arg="${esc(q)}">${esc(q)}</button>`).join("")}</div>` : ""}<hr class="divider" style="margin:0"><div class="composer">${C.field({ id: o.inputId, hint: o.hint || "Tulis pesan…", value: "", multiline: true, rows: 1, onEnter: o.onSend, onInput: o.onInput, dense: true, cls: "grow" })}<button class="ibtn filled" data-a="${o.onSend}" data-tip="Kirim" aria-label="Kirim">${icon("send_rounded")}</button></div></div>`;
  };
  KG.chatScroll = function (force) {
    const l = document.querySelector(".chat-list");
    if (!l) return;
    const n = l.children.length;
    if (force || l._n !== n) { l._n = n; l.scrollTo({ top: l.scrollHeight, behavior: l._init && !KG.reduceMotion() ? "smooth" : "auto" }); l._init = true; }
  };
  route("/profil/chat", () => {
    const id = S.profile?.id || "patient_guest";
    const msgs = db.thread(id);
    if (db.unreadIn(id, false) > 0) setTimeout(() => db.markThreadRead(id, false), 0);
    return {
      appBar: appBar("", { back: "/profil", lead: "" }).replace('<div class="ab-title"></div>', `<div class="row gap12 grow" style="min-width:0"><div class="cav" style="width:36px;height:36px">${icon("support_agent_rounded", 20)}</div><div class="grow" style="min-width:0"><div class="tm">Admin Klinik</div><div class="bs ell">Membalas di jam operasional</div></div></div>`),
      raw: KG.chatThread(msgs, { mineIsStaff: false, onSend: "pc.send", onQuick: "pc.quick", inputId: "pc-in", emptyText: "Tanyakan jadwal, layanan, atau reservasi Anda. Admin klinik akan membalas di sini.", quick: ["Ubah jadwal reservasi", "Berapa biaya scaling?", "Lokasi cabang", "Cara ambil antrean"] }),
      after: () => KG.chatScroll(),
    };
  }, 4);
  function pcSend(text) {
    const inp = $("#pc-in");
    const v = (text ?? inp?.value ?? "").trim();
    if (!v) return;
    db.patientSend(S.profile?.id || "patient_guest", S.profile?.fullName || "Tamu", v);
    if (inp && text === undefined) { inp.value = ""; inp.focus(); }
  }
  KG.on({ enter: { "pc.send"() { pcSend(); } }, a: { "pc.send"() { pcSend(); }, "pc.quick"(q) { pcSend(q); } } });

})();
