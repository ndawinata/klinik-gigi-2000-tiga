/* Ruang Dokter & Profil Saya (port doctor_desk_page, doctor_profile_page, schedule_editor_dialog). */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, IdDate, C, icon, esc, ui, K, W } = KG;
  const A = KG.admin;
  const render = () => KG.render();
  const WD = KG.weekdayNames, hhmm = KG.hhmm;
  const DK = (W.dk = { profile: null, error: null, forms: {}, examError: null });
  const ava = (d, s) => KG.docAvatar(d, s);
  const brL = (ids) => (!ids || !ids.length ? "Belum ada" : ids.map((id) => KG.branchById(id)?.name || id).join(", "));
  const dayL = (ds) => (!ds || !ds.length ? "Belum ada" : [...ds].sort((a, b) => a - b).map((d) => ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"][d - 1]).join(", "));
  const svcL = (xs) => (!xs || !xs.length ? "-" : xs.map(KG.serviceCategoryLabel).join(", "));

  KG.doctorShell = function () {
    const d = A.doctor;
    if (!d) return "";
    if (DK.profile === null || DK.for !== d.id) { DK.profile = !d.branchIds.length; DK.for = d.id; }
    const pend = !!A.pendingRequestOf(d.id);
    const bar = `<header class="dbar"><img src="assets/logo-klinik-gigi-2000-tiga.png" alt="Klinik Gigi 2000 Tiga" width="36" height="36"><span class="hs12"></span><span class="tm">Ruang Dokter</span>
      ${DK.profile ? `<span class="hs16"></span><button class="btn txt sm" data-a="dk.back">${icon("arrow_back_rounded", 18)}Kembali ke pemeriksaan</button>` : ""}<span class="hs16"></span>
      <span class="bs c2 grow ell">${esc(A.branchName)} · ${IdDate.long(A.today)}</span>
      <button class="dk-me" data-a="dk.profile" data-tip="Buka Profil Saya"><span class="dk-ava">${ava(d, 36)}${pend ? '<i class="dk-dot"></i>' : ""}</span><span class="dk-who"><span class="ts ell d-b">${esc(d.name)}</span><span class="bs c2 ell d-b">${esc(d.specialty)}</span></span>${icon("expand_more_rounded", 18)}</button>
      ${A.currentUsername ? `<button class="ibtn" data-a="dk.pw" data-tip="Ganti kata sandi">${icon("key_rounded")}</button>` : ""}<span class="hs8"></span><button class="btn out sm" data-a="dk.out">${icon("logout_rounded", 18)}Keluar</button></header>`;
    let body;
    if (DK.profile) body = profilePage(d);
    else if (!d.branchIds.length) body = `<div class="dk-center">${C.empty({ icon: "event_busy_rounded", title: "Profil praktik belum aktif", message: "Atur jadwal praktik di Profil Saya. Setelah disetujui admin, antrean pasien muncul di sini.", action: "dk.profile", actionLabel: "Buka Profil Saya" })}</div>`;
    else body = workspace(d);
    return `<div class="dshell">${bar}<main class="dbody" data-k="${DK.profile ? "dp" : "dw"}">${body}</main></div>`;
  };

  // ---------------------------------------------------------------- meja periksa
  function workspace(d) {
    const serving = A.servingBy(d.id);
    let main;
    if (!serving) {
      main = `<div data-k="scan" class="swap-in">${K.panel({ title: "Siap memeriksa pasien berikutnya", subtitle: "Pindai QR di tiket antrean pasien" }, `<div class="scanbox">${icon("qr_code_scanner_rounded", 88)}</div>
        ${C.field({ id: "dk-scan", label: "Hasil scan QR / nomor antrean", hint: "Pindai QR, atau ketik mis. A-015 lalu Enter", preIcon: "qr_code_2_rounded", value: "", onEnter: "dk.scan", error: DK.error, autofocus: true, autocomplete: "off", spellcheck: false, force: true })}<div class="sp8"></div>
        <div class="bs c2">Setelah QR dipindai, status pasien menjadi Sedang Diperiksa dan form rekam medis terbuka.</div>`)}</div>`;
    } else main = `<div data-k="ex-${esc(serving.id)}" class="swap-in">${examPanel(serving, d)}</div>`;
    const list = A.scannableFor(d.id), fin = A.finishedBy(d.id);
    const side = `${K.panel({ title: `Antrean untuk Anda (${list.length})`, subtitle: serving ? "Selesaikan pemeriksaan saat ini dulu" : "Urut sesuai nomor antrean" }, list.length ? list.map((x) => `<div class="row gap8" style="padding:4px 0" data-k="dq-${esc(x.id)}"><span class="ts" style="width:60px;flex:none;font-weight:800;${x.priority ? "color:var(--c-brand-red)" : ""}">${esc(x.queueCode)}</span><span class="bm grow ell">${esc(A.patientNameOf(x))}</span>${C.queueBadge(x.status)}<button class="btn out sm" style="padding:0 10px;min-width:0;height:36px;gap:4px" data-a="dk.scanT" data-arg="${esc(x.id)}"${serving ? " disabled" : ""}>${icon("qr_code_2_rounded", 18)}Pindai</button></div>`).join("") : '<div class="bm c2">Tidak ada pasien menunggu.</div>')}<div class="sp16"></div>
      ${K.panel({ title: `Selesai hari ini (${fin.length})` }, fin.length ? fin.map((x) => `<div class="bm clamp2" style="padding:3px 0">${esc(x.queueCode)} · ${esc(A.patientNameOf(x))} · ${esc(db.recordForTicket(x.id)?.diagnosis || "tanpa rekam medis")}</div>`).join("") : '<div class="bm c2">Belum ada pemeriksaan selesai.</div>')}`;
    return `<div class="dwork"><aside class="dside">${side}</aside><section class="dmain">${main}</section></div>`;
  }
  function examPanel(tk, d) {
    const since = A.queueTime(tk.id, "inTreatment");
    const svc = db.serviceById(A.serviceIdOf(tk))?.name || "-";
    const hist = A.recordsOf(tk.patientId);
    const note = tk.reservationId ? A.noteFor(tk.reservationId) : null;
    const f = DK.forms[tk.id] || (DK.forms[tk.id] = KG.recordFormState(null));
    return `<div class="exhead${tk.priority ? " prio" : ""}"><div style="font-size:36px;line-height:44px;font-weight:800">${esc(tk.queueCode)}</div><div class="tl">${esc(A.patientNameOf(tk))}</div><div class="bm" style="color:rgb(255 255 255 / .7)">${esc(svc)}${tk.reservationId ? "" : " · walk-in"}${tk.priority ? " · jalur prioritas member" : ""}${since ? ` · diperiksa sejak ${IdDate.time(since)}` : ""}</div></div><div class="sp16"></div>
      ${K.panel({ title: "Riwayat rekam medis pasien", subtitle: hist.length ? `${hist.length} pemeriksaan sebelumnya` : "Kunjungan pertama" }, hist.length ? hist.slice(0, 3).map((r) => `<div class="bm" style="padding:3px 0">${IdDate.short(r.visitAt)} · ${esc(r.diagnosis)} (${esc(K.docName(r.doctorId))})</div>`).join("") : `<div class="bm">${note ? `Catatan reservasi: ${esc(note)}` : "Belum ada rekam medis sebelumnya."}</div>`)}<div class="sp16"></div>
      ${K.panel({ title: "Rekam medis kunjungan ini", subtitle: "Diagnosis wajib diisi sebelum pemeriksaan diselesaikan", trailing: `<button class="btn txt" data-a="dk.tpl" data-arg="${esc(tk.id)}">${icon("auto_fix_high_rounded", 18)}Isi template ${esc(svc)}</button>` }, KG.recordForm("dk-" + tk.id, f, A.today, render))}<div class="sp16"></div>
      ${DK.examError ? `<div class="bm cD">${esc(DK.examError)}</div><div class="sp12"></div>` : ""}
      <button class="btn fill" style="height:56px;width:100%" data-a="dk.finish" data-arg="${esc(tk.id)}">${icon("task_alt_rounded")}Selesaikan Pemeriksaan</button>`;
  }
  function scan(raw) {
    try {
      const t = A.scanAtDesk(raw, A.doctorId);
      DK.error = null; DK.examError = null;
      K.toast(`${t.queueCode} mulai diperiksa.`);
    } catch (e) { if (!(e instanceof KG.AdminError)) throw e; DK.error = e.message; render(); }
    const el = document.getElementById("dk-scan");
    if (el) el.value = "";
  }

  // ---------------------------------------------------------------- profil saya
  function profilePage(d) {
    const pend = A.pendingRequestOf(d.id), last = A.lastDecisionOf(d.id), plans = A.shiftPlansOf(d.id), on = A.isDoctorActive(d.id);
    const info = (l, v) => `<div class="row top" style="padding:8px 0"><span class="bm c2" style="width:170px;flex:none">${esc(l)}</span><span class="bm grow pre">${esc(v)}</span></div>`;
    let banner = "";
    if (pend) banner = C.banner({ tone: "warning", icon: "hourglass_top_rounded", title: "Menunggu persetujuan admin", message: `Diajukan ${IdDate.dateTime(pend.at)}${pend.shifts ? `. Jadwal baru: ${KG.shiftPlansLabel(pend.shifts, "; ")}` : ""}${pend.photoChanged ? ". Foto baru" : ""}. Profil & jadwal di bawah belum berubah sampai disetujui.` }) + `<div class="sp8"></div><div><button class="btn txt" style="color:var(--c-danger)" data-a="dk.cancelReq">${icon("undo_rounded", 20)}Batalkan pengajuan</button></div><div class="sp16"></div>`;
    else if (last) { const ok = last.status === "approved"; banner = C.banner({ tone: ok ? "info" : "warning", icon: ok ? "check_circle_outline_rounded" : "info_outline_rounded", title: ok ? "Perubahan terakhir disetujui" : "Perubahan terakhir ditolak", message: `${last.decidedBy} · ${IdDate.dateTime(last.decidedAt)}${last.reason ? `. Alasan: ${last.reason}` : ""}` }) + '<div class="sp16"></div>'; }
    const contactNote = pend && (pend.email !== (d.email || null) || pend.phone !== (d.phone || null)) ? `<div class="bs" style="color:var(--c-warning);padding-top:8px">Diajukan: ${esc(pend.email || "-")} · ${esc(pend.phone || "-")} (menunggu persetujuan)</div>` : "";
    return `<div class="pg"><div class="dprof">${K.header("Profil Saya", "Profil praktik yang tampil ke pasien. Setiap perubahan harus disetujui admin klinik.", `${K.btn("Ubah profil", "dk.edit", { icon: "edit_outlined" })}${K.btn("Atur jadwal praktik", "dk.sched", { kind: "fill", icon: "edit_calendar_rounded" })}`)}
      ${banner}${K.panel({}, `<div class="row gap20">${ava(d, 88)}<div class="grow"><div class="tl">${esc(d.name)}</div><div class="bm">${esc(d.specialty)}</div><div class="sp4"></div><div class="lm" style="color:var(--c-${on ? "success" : "danger"})">${on ? "Aktif" : "Dinonaktifkan admin"}</div></div></div><hr class="divider" style="margin:12px 0">
        ${info("Kategori layanan", svcL(d.services))}${info("Cabang praktik", brL(d.branchIds))}${info("Hari praktik", dayL(d.weekdays))}${info("Jadwal praktik", KG.shiftPlansLabel(plans))}`)}<div class="sp16"></div>
      ${K.panel({ title: "Akun & kontak" }, `${info("Username", A.currentUsername || "-")}${info("Email", d.email || "Belum diisi")}${info("Nomor telepon", d.phone || "Belum diisi")}${contactNote}<div class="sp8"></div><div class="bs c2">Ubah email, telepon, dan kata sandi lewat tombol Ubah profil di atas.</div>`)}</div></div>`;
  }
  function scheduleDialog() {
    const d = A.doctor;
    const times = []; for (let m = 7 * 60; m <= 22 * 60; m += 30) times.push(m);
    const src = A.pendingRequestOf(d.id)?.shifts || A.shiftPlansOf(d.id);
    const S = (W.sch = { rows: src.map((x) => ({ k: Math.random().toString(36).slice(2), weekday: x.weekday, branchId: x.branchId, start: x.start, end: x.end })), error: null });
    const tf = (r, key, label) => `<div style="width:104px;flex:none">${C.dropdown({ label, value: times.includes(r[key]) ? r[key] : "", onPick: "sch.pick", key: `${r.k}|${key}`, dense: true, options: times.map((m) => ({ value: m, label: hhmm(m) })) })}</div>`;
    return ui.modal((ctx) => {
      W.schCtx = ctx;
      return `<div class="d-title">Jadwal praktik mingguan</div><div class="d-body plain" style="max-height:min(640px,70vh);overflow:auto"><div class="bs c2">Atur hari, cabang, dan jam praktik. Satu hari boleh lebih dari satu baris (mis. pagi & sore di cabang berbeda) asal jamnya tidak bentrok.</div><div class="sp16"></div>
        ${S.rows.length ? "" : '<div class="bm" style="padding:16px 0">Belum ada jadwal. Tambahkan jadwal praktik.</div>'}
        ${S.rows.map((r, i) => `<div class="row gap8" style="margin-bottom:12px" data-k="sr-${r.k}"><div style="width:120px;flex:none">${C.dropdown({ label: "Hari", value: r.weekday, onPick: "sch.pick", key: `${r.k}|weekday`, dense: true, options: WD.map((n, j) => ({ value: j + 1, label: n })) })}</div>
          <div class="grow" style="min-width:0">${C.dropdown({ label: "Cabang", value: r.branchId, onPick: "sch.pick", key: `${r.k}|branchId`, dense: true, options: KG.BRANCHES.map((b) => ({ value: b.id, label: b.name })) })}</div>${tf(r, "start", "Mulai")}${tf(r, "end", "Selesai")}
          <button class="ibtn" data-a="sch.del" data-arg="${r.k}" data-tip="Hapus jadwal ${i + 1}">${icon("delete_outline_rounded")}</button></div>`).join("")}
        <div><button class="btn txt" data-a="sch.add">${icon("add_rounded", 20)}Tambah jadwal</button></div><div class="sp8"></div><div class="bs c2">Jadwal baru berlaku setelah disetujui admin klinik.</div>
        ${S.error ? `<div class="sp8"></div><div class="bm cD">${esc(S.error)}</div>` : ""}</div>
        <div class="d-actions"><button class="btn txt" data-close="false">Batal</button><button class="btn fill" data-a="sch.send">Kirim untuk disetujui</button></div>`;
    }, { width: 768, cls: "wide" }).then((ok) => { W.schCtx = null; if (ok === true) K.toast("Jadwal dikirim. Menunggu persetujuan admin."); });
  }

  KG.on({
    enter: { "dk.scan"(v, el) { scan((el || document.getElementById("dk-scan"))?.value || ""); } },
    c: {
      "sch.pick"(v, el) { const [k, key] = el.closest("[data-k]").dataset.k.split("|"); const r = W.sch.rows.find((x) => x.k === k); r[key] = key === "branchId" ? v : +v; W.schCtx.render(); },
    },
    a: {
      "dk.back"() { DK.profile = false; render(); },
      "dk.profile"() { DK.profile = true; render(); },
      "dk.pw"() { KG.changePasswordDialog(); },
      async "dk.out"() { DK.profile = null; DK.forms = {}; A.signOut(); },
      "dk.scanT"(id) { scan(KG.TicketQr.encode(A.ticketById(id))); },
      "dk.tpl"(id) {
        const tk = A.ticketById(id), r = A.recordTemplateFor(tk), f = KG.recordFormState(r);
        f.force = true; DK.forms[id] = f; render();
      },
      async "dk.finish"(id) {
        const tk = A.ticketById(id);
        const v = KG.recordCollect("dk-" + id);
        if (!v) { DK.examError = "Lengkapi isian yang ditandai merah."; render(); return; }
        DK.examError = null;
        if (!(await ui.confirm({ title: `Selesaikan pemeriksaan ${tk.queueCode}?`, message: `Rekam medis "${v.diagnosis}" disimpan dan langsung tampil di aplikasi pasien. Antrean ${tk.queueCode} menjadi Selesai.`, confirmLabel: "Selesaikan", icon: "task_alt_rounded" }))) return;
        try {
          A.finishExam(id, { doctorId: A.doctorId, ...v });
          delete DK.forms[id];
          K.toast(`Pemeriksaan ${tk.queueCode} selesai. Rekam medis tersimpan.`);
          setTimeout(() => document.getElementById("dk-scan")?.focus(), 50);
        } catch (e) { if (!(e instanceof KG.AdminError)) throw e; DK.examError = e.message; render(); }
      },
      "dk.edit"() { KG.editDoctorDialog(A.doctor); },
      "dk.sched"() { scheduleDialog(); },
      async "dk.cancelReq"() {
        if (!(await ui.confirm({ title: "Batalkan pengajuan?", message: "Profil tetap seperti sekarang.", confirmLabel: "Batalkan pengajuan", cancelLabel: "Kembali", destructive: true }))) return;
        A.cancelDoctorChange(); K.toast("Pengajuan dibatalkan.");
      },
      "sch.add"() {
        const S = W.sch, used = new Set(S.rows.map((r) => r.weekday));
        const day = [1, 2, 3, 4, 5, 6, 7].find((w) => !used.has(w)) || 1;
        const rule = KG.Config.generalSchedule.find((r) => r.weekdays.includes(day));
        const branch = S.rows.length ? S.rows[S.rows.length - 1].branchId : A.doctor.branchIds[0] || KG.BRANCHES[0].id;
        S.rows.push({ k: Math.random().toString(36).slice(2), weekday: day, branchId: branch, start: rule?.doctorStart ?? 17 * 60, end: rule?.doctorEnd ?? 21 * 60 });
        W.schCtx.render();
      },
      "sch.del"(k) { W.sch.rows = W.sch.rows.filter((r) => r.k !== k); W.schCtx.render(); },
      "sch.send"() {
        const S = W.sch;
        const err = A.submitDoctorChange({ shifts: S.rows.map(({ weekday, branchId, start, end }) => ({ weekday, branchId, start, end })) });
        if (err) { S.error = err; W.schCtx.render(); return; }
        W.schCtx.close(true);
      },
    },
  });
})();
