/* Web klinik — Pasien, Member, form rekam medis (port patients_page, patient_edit_dialog, record_form, record_edit_dialog, members_page). */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, D, IdDate, C, icon, esc, ui, K, W } = KG;
  const A = KG.admin;
  const render = () => KG.render();
  KG.TOOTH_COLOR = KG.TOOTH_COLOR || { caries: "var(--c-brand-red)", filled: "var(--c-action)", missing: "var(--c-text-2)", crown: "var(--c-warning)", bracket: "var(--c-deep)", implant: "var(--c-brand-blue)", watch: "var(--c-warning)" };
  const tierBadge = (p) => p.tier === "member" ? C.badge("Member", "workspace_premium_rounded", "danger") : C.badge("Umum", "person_rounded", "neutral");

  // ================================================================ FORM REKAM MEDIS (dipakai admin & dokter)
  const RF = (W.rf = {});
  KG.recordFormState = (r) => ({
    complaint: r?.complaint || "", diagnosis: r?.diagnosis || "", treatment: r?.treatment || "", advice: r?.advice || "",
    findings: (r?.findings || []).map((f) => ({ id: Math.random().toString(36).slice(2), t: String(f.t), c: f.c, n: f.n || "" })), next: r?.nextControl || null, e: {}, force: true,
  });
  const validFdi = (n) => { const q = Math.floor(n / 10), i = n % 10; return q >= 1 && q <= 4 && i >= 1 && i <= 8; };
  // key: id form; f: state; visitAt; rerender: fn
  KG.recordForm = function (key, f, visitAt, rerender) {
    RF[key] = { f, visitAt, rerender };
    const fld = (k, label, err) => C.field({ label, multiline: true, rows: 2, value: f[k], onInput: "rf.in", key: `${key}|${k}`, error: err, force: f.force });
    const rows = f.findings.map((x) => `<div class="row top gap8 rf-find" data-k="rf-${x.id}"><div style="width:84px;flex:none">${C.field({ label: "Gigi", value: x.t, onInput: "rf.ft", key: `${key}|${x.id}`, inputmode: "numeric", maxLength: 2, error: f.e[x.id], dense: true, force: f.force })}</div>
      <div style="width:210px;flex:none" class="rf-cond">${C.dropdown({ label: "Kondisi", value: x.c, onPick: "rf.fc", key: `${key}|${x.id}`, dense: true, options: Object.entries(KG.TOOTH).map(([v, l]) => ({ value: v, label: l })) }).replace('class="dd-val', `class="dd-dot" style="background:${KG.TOOTH_COLOR[x.c]}"></span><span class="dd-val`)}</div>
      <div class="grow">${C.field({ label: "Catatan (opsional)", value: x.n, onInput: "rf.fn", key: `${key}|${x.id}`, dense: true, force: f.force })}</div><button class="ibtn" data-a="rf.del" data-arg="${key}|${x.id}" data-tip="Hapus temuan">${icon("remove_circle_outline_rounded")}</button></div>`).join("");
    const out = `<div class="col st rform">${fld("complaint", "Keluhan")}<div class="sp12"></div>${fld("diagnosis", "Diagnosis", f.e.diagnosis)}<div class="sp12"></div>${fld("treatment", "Tindakan")}<div class="sp12"></div>${fld("advice", "Saran dokter")}<div class="sp16"></div>
      <div class="row"><div class="ts grow">Temuan per gigi (FDI)</div><button class="btn txt" data-a="rf.add" data-arg="${key}">${icon("add_rounded", 20)}Tambah gigi</button></div>
      ${f.findings.length ? rows : '<div class="bs">Tidak ada temuan.</div>'}<div class="sp16"></div>
      <div class="row gap8">${icon("event_repeat_rounded", 20)}<span class="bm grow">${f.next ? `Kontrol berikutnya: ${IdDate.long(f.next)}` : "Kontrol berikutnya: tidak dijadwalkan"}</span><button class="btn txt" data-a="rf.next" data-arg="${key}">Pilih</button>${f.next ? `<button class="btn txt" data-a="rf.clear" data-arg="${key}">Kosongkan</button>` : ""}</div></div>`;
    f.force = false;
    return out;
  };
  KG.recordCollect = function (key) {
    const { f, rerender } = RF[key];
    f.e = {};
    if (!f.diagnosis.trim()) f.e.diagnosis = "Diagnosis wajib diisi.";
    for (const x of f.findings) {
      const n = parseInt(x.t.trim(), 10);
      if (!n || !validFdi(n)) f.e[x.id] = "11–48";
      else if (f.findings.filter((y) => y.t.trim() === String(n)).length > 1) f.e[x.id] = "Ganda";
    }
    if (Object.keys(f.e).length) { f.force = true; rerender(); return null; }
    return {
      complaint: f.complaint.trim(), diagnosis: f.diagnosis.trim(), treatment: f.treatment.trim(), advice: f.advice.trim(),
      findings: f.findings.map((x) => ({ t: parseInt(x.t, 10), c: x.c, n: x.n.trim() || null })).sort((a, b) => a.t - b.t), nextControl: f.next,
    };
  };
  const rfOf = (k) => { const [key, sub] = k.split("|"); return [RF[key], sub]; };
  KG.on({
    i: {
      "rf.in"(v, el) { const [r, k] = rfOf(el.dataset.k); r.f[k] = v; },
      "rf.ft"(v, el) { const [r, id] = rfOf(el.dataset.k); r.f.findings.find((x) => x.id === id).t = v.replace(/\D/g, "").slice(0, 2); },
      "rf.fn"(v, el) { const [r, id] = rfOf(el.dataset.k); r.f.findings.find((x) => x.id === id).n = v; },
    },
    c: { "rf.fc"(v, el) { const [r, id] = rfOf(el.closest("[data-k]").dataset.k); r.f.findings.find((x) => x.id === id).c = v; r.rerender(); } },
    a: {
      "rf.add"(key) { const r = RF[key]; r.f.findings.push({ id: Math.random().toString(36).slice(2), t: "", c: "watch", n: "" }); r.rerender(); },
      "rf.del"(arg) { const [r, id] = rfOf(arg); r.f.findings = r.f.findings.filter((x) => x.id !== id); r.rerender(); },
      async "rf.next"(key) {
        const r = RF[key], base = D.dateOnly(r.visitAt);
        const d = await ui.datePicker({ initial: r.f.next || D.add(base, 30 * D.DAY), first: base, last: D.add(base, 730 * D.DAY) });
        if (d) { r.f.next = D.iso(D.dateOnly(d)); r.rerender(); }
      },
      "rf.clear"(key) { RF[key].f.next = null; RF[key].rerender(); },
    },
  });

  KG.recordEditDialog = function (rec) {
    const f = KG.recordFormState(rec);
    let ctxRef = null;
    return ui.modal((ctx) => {
      ctxRef = ctx;
      return `<div class="d-title">Ubah rekam medis</div><div class="d-body plain" style="max-height:min(640px,70vh);overflow:auto"><div class="bs c2">${esc(rec.patientId.toUpperCase())} · ${IdDate.dateTime(rec.visitAt)} · ${esc(K.svcName(rec.serviceId))} · ${esc(K.docName(rec.doctorId))} · ${esc(KG.branchById(rec.branchId)?.name || "")}</div><div class="sp16"></div>${KG.recordForm("rfe", f, rec.visitAt, () => ctxRef.render())}</div>
        <div class="d-actions"><button class="btn txt" data-close="">Batal</button><button class="btn fill" data-a="rfe.save">Simpan perubahan</button></div>`;
    }, { width: 688, cls: "wide" }).then((v) => v);
  };
  KG.on({ a: { "rfe.save"() { const v = KG.recordCollect("rfe"); if (!v) return; const top = ui.top(); top.close({ ...v }); } } });

  // ================================================================ PASIEN
  const PS = (W.ps = { q: "", member: false, sel: null, phone: false, note: null });
  KG.pages.patients = function () {
    const q = PS.q.trim().toLowerCase(), all = A.branchPatients;
    const rows = all.filter((p) => (!PS.member || p.tier === "member") && (!q || p.name.toLowerCase().includes(q) || p.phone.includes(q) || p.id.toLowerCase().includes(q)));
    const sel = PS.sel && A.patient(PS.sel);
    if (PS.sel && !sel) PS.sel = null;
    const cols = "4fr 3fr 3fr 3fr 3fr 2fr 1fr";
    const table = rows.length ? `<div class="tscroll"><div style="min-width:820px"><div class="trow qhead" style="grid-template-columns:${cols}">${["Nama", "Telepon", "ID pasien", "Status", "Kunjungan terakhir", "Kunjungan", ""].map((h) => K.colHead(h)).join("")}</div>
      ${rows.map((p) => { const v = A.visitsOf(p.id); return `<div class="trow tap qrow${p.id === PS.sel ? " sel" : ""}" style="grid-template-columns:${cols}" data-a="ps.sel" data-arg="${esc(p.id)}" data-k="p-${esc(p.id)}"><span class="ts ell">${esc(p.name)}</span><span class="bm" style="white-space:nowrap">${esc(K.maskPhone(p.phone))}</span><span class="bs ell">${esc(p.id.toUpperCase())}</span><div>${tierBadge(p)}</div><span class="bm ell">${v.length ? IdDate.short(v[0].at) : "Belum pernah"}</span><span class="bm">${v.length}×</span><span style="text-align:right">${icon("chevron_right_rounded", 24, "c2")}</span></div>`; }).join("")}</div></div>`
      : `<div style="padding:24px">${C.empty({ icon: "person_search_rounded", title: "Pasien tidak ditemukan", message: "Periksa ejaan nama atau nomor telepon, atau matikan filter member." })}</div>`;
    return `<div class="split"><div class="pg grow">${K.header("Pasien", `Pasien yang pernah reservasi atau berkunjung ke ${A.branchName}. Buka pasien untuk melihat, mengubah, atau menghapus data, riwayat & rekam medisnya.`, K.btn("Tambah pasien", "ps.add", { kind: "fill", icon: "person_add_alt_1_rounded" }))}
      <div class="wrap ac gap8"><div style="width:320px">${C.field({ id: "ps-q", hint: "Cari nama, telepon, atau ID pasien", preIcon: "search_rounded", value: PS.q, onInput: "ps.q", dense: true })}</div>${C.chip({ label: "Hanya member", on: PS.member, action: "ps.member", filter: true })}<span class="bs">${rows.length} dari ${all.length} pasien</span></div><div class="sp16"></div>
      ${K.panel({ pad: "0" }, table)}</div>${sel ? patientDetail(sel) : ""}</div>`;
  };
  function patientDetail(p) {
    const res = A.reservationsOf(p.id), visits = A.visitsOf(p.id), recs = A.recordsOf(p.id);
    if (PS.note === null || PS.noteFor !== p.id) { PS.note = A.patientNote(p.id); PS.noteFor = p.id; }
    const dirty = PS.note.trim() !== A.patientNote(p.id);
    const info = (k, v) => `<div class="inforow"><span class="bs" style="width:96px;flex:none">${esc(k)}</span><span class="bm grow">${esc(v)}</span></div>`;
    const hr = '<hr class="divider" style="margin:12px 0">';
    return `<aside class="sidepanel slide-in" data-k="psd-${esc(p.id)}"><div class="row"><div class="tl grow">${esc(p.name)}</div><button class="ibtn" data-a="ps.sel" data-arg="" data-tip="Tutup detail">${icon("close_rounded")}</button></div><div class="sp8"></div>${tierBadge(p)}<div class="sp12"></div>
      <div class="wrap gap8">${K.btn("Ubah data", "ps.edit", { icon: "edit_outlined", arg: p.id })}<button class="btn txt" style="color:var(--c-danger)" data-a="ps.del" data-arg="${esc(p.id)}">${icon("delete_outline_rounded", 20)}Hapus pasien</button></div>
      ${p.tier === "member" ? '<div class="sp12"></div><div class="bs c2">Member mendapat nomor antrean jalur prioritas (kode P) saat check-in.</div>' : ""}<div class="sp16"></div>
      ${info("ID pasien", p.id.toUpperCase())}<div class="row"><div class="grow">${info("Telepon", PS.phone ? p.phone : K.maskPhone(p.phone))}</div><button class="btn txt sm" data-a="ps.phone">${PS.phone ? "Sembunyikan" : "Tampilkan"}</button></div>${hr}
      <div class="ts">Rekam medis (${recs.length})</div><div class="sp4"></div><div class="bs c2">Tampil di aplikasi pasien (Profil › Rekam medis dan Aktivitas › Riwayat).</div><div class="sp8"></div>
      ${recs.length ? recs.map((r) => `<div class="row top" style="padding:2px 0">${icon("medical_information_outlined", 20, "cA", "margin-top:2px")}<span class="hs8"></span><div class="grow"><div class="bm">${esc(r.diagnosis)}</div><div class="bs c2">${IdDate.short(r.visitAt)} · ${esc(K.svcName(r.serviceId))} · ${esc(K.docName(r.doctorId))}</div></div><button class="ibtn sm" data-a="ps.redit" data-arg="${esc(r.id)}" data-tip="Ubah rekam medis">${icon("edit_outlined", 20)}</button><button class="ibtn sm" data-a="ps.rdel" data-arg="${esc(r.id)}" data-tip="Hapus rekam medis">${icon("delete_outline_rounded", 20)}</button></div>`).join("") : '<div class="bs">Belum ada rekam medis.</div>'}${hr}
      <div class="ts">Riwayat reservasi</div><div class="sp8"></div>
      ${res.length ? res.map((r) => { const can = A.canDeleteReservation(r); return `<div class="row" style="padding:2px 0"><span class="bs grow">${esc(r.reservationCode)}<br>${IdDate.short(r.requestedDateTime)} · ${IdDate.time(r.requestedDateTime)}</span>${C.resBadge(r.status)}<span data-tip="${can ? `Hapus ${esc(r.reservationCode)} dari riwayat` : "Reservasi aktif tidak bisa dihapus"}"><button class="ibtn sm" data-a="ps.resdel" data-arg="${esc(r.id)}"${can ? "" : " disabled"}>${icon("delete_outline_rounded", 20)}</button></span></div>`; }).join("") : '<div class="bs">Belum ada reservasi.</div>'}${hr}
      <div class="ts">Riwayat check-in / kunjungan</div><div class="sp8"></div>
      ${visits.length ? visits.slice(0, 6).map((v) => `<div class="bs" style="padding:4px 0">${IdDate.short(v.at)} · ${esc(v.queueCode)} · ${esc(K.svcName(v.serviceId))} · ${esc(KG.branchById(v.branchId)?.name || "")}</div>`).join("") : '<div class="bs">Belum pernah check-in.</div>'}${hr}
      <div class="ts">Catatan administratif</div><div class="sp8"></div>${C.field({ hint: "Mis. preferensi jam kontak", helper: "Jangan menulis diagnosis, resep, atau data medis.", multiline: true, rows: 3, maxLength: 200, counter: true, value: PS.note, onInput: "ps.note", key: "ps-note-" + p.id })}
      <div class="row" style="justify-content:flex-end">${K.btn("Simpan catatan", "ps.notesave", { kind: "fill", arg: p.id, disabled: !dirty })}</div></aside>`;
  }

  // ---------------------------------------------------------------- dialog pasien
  KG.editPatientDialog = function (patient, asMember) {
    const t0 = D.p(A.today);
    const f = { name: patient?.name || "", phone: patient?.phone || "", number: patient?.memberNumber || A.nextMemberNumber(), tier: asMember ? "member" : patient?.tier || "umum", until: patient?.memberUntil || D.iso(D.utc(t0.getUTCFullYear() + 1, t0.getUTCMonth() + 1, t0.getUTCDate())), error: null };
    W.pd = f;
    return ui.modal((ctx) => {
      W.pdCtx = ctx;
      const member = f.tier === "member";
      return `<div class="d-title">${patient ? "Ubah data pasien" : asMember ? "Tambah member baru" : "Tambah pasien"}</div><div class="d-body plain"><div class="col st">
        ${C.field({ label: "Nama lengkap", value: f.name, onInput: "pd.in", key: "name", autofocus: true, autocapitalize: "words" })}<div class="sp16"></div>
        ${C.field({ label: "Nomor ponsel", hint: "0812xxxxxxxx", type: "tel", value: f.phone, onInput: "pd.in", key: "phone" })}<div class="sp16"></div>
        <div class="ll">Status</div><div class="sp8"></div><div>${C.seg({ action: "pd.tier", value: f.tier, items: [{ value: "umum", label: "Pasien umum" }, { value: "member", label: "Member", icon: "workspace_premium_rounded" }] })}</div>
        ${member ? `<div class="sp16"></div>${C.field({ label: "Nomor member", helper: "Terisi otomatis; boleh diganti", value: f.number, onInput: "pd.in", key: "number", autocapitalize: "characters" })}<div class="sp12"></div>
          <div class="row gap16" style="min-height:56px">${icon("event_available_rounded", 24, "c2")}<div class="grow"><div class="bl">Berlaku sampai</div><div class="bm c2">${IdDate.long(f.until)}</div></div><button class="btn txt" data-a="pd.until">Ubah tanggal</button></div>
          <div class="bs c2">Member mendapat nomor antrean prioritas (kode P) dan bisa memilih dokter di aplikasi.</div>` : ""}
        ${f.error ? `<div class="sp12"></div><div class="bm cD">${esc(f.error)}</div>` : ""}</div></div>
        <div class="d-actions"><button class="btn txt" data-close="false">Batal</button><button class="btn fill" data-a="pd.save" data-arg="${esc(patient?.id || "")}">${patient ? "Simpan perubahan" : "Tambah"}</button></div>`;
    }, { width: 528 }).then((ok) => {
      W.pdCtx = null;
      if (ok === true) K.toast(patient ? "Data pasien diperbarui." : "Pasien ditambahkan.");
      return ok === true;
    });
  };
  KG.on({
    i: { "pd.in"(v, el) { W.pd[el.dataset.k] = v; }, "ps.q"(v) { PS.q = v; render(); }, "ps.note"(v) { PS.note = v; render(); } },
    a: {
      "pd.tier"(v) { W.pd.tier = v; W.pdCtx.render(); },
      async "pd.until"() { const d = await ui.datePicker({ initial: W.pd.until, first: A.today, last: D.add(A.today, 365 * 5 * D.DAY), help: "Member berlaku sampai" }); if (d) { W.pd.until = D.iso(D.dateOnly(d)); W.pdCtx.render(); } },
      "pd.save"(id) {
        const f = W.pd;
        const err = A.savePatient({ id: id || null, name: f.name, phone: f.phone, tier: f.tier, memberNumber: f.number, memberUntil: f.until });
        if (err) { f.error = err; W.pdCtx.render(); return; }
        W.pdCtx.close(true);
      },
      "ps.add"() { KG.editPatientDialog(null, false); },
      "ps.sel"(id) { PS.sel = id || null; PS.phone = false; PS.note = null; render(); },
      "ps.member"() { PS.member = !PS.member; render(); },
      "ps.phone"() { PS.phone = !PS.phone; render(); },
      "ps.edit"(id) { KG.editPatientDialog(A.patient(id), false); },
      async "ps.del"(id) {
        const p = A.patient(id);
        if (!(await ui.confirm({ title: `Hapus pasien ${p.name}?`, message: "Data pasien, semua reservasi, antrean, rekam medis, dan chat-nya dihapus. Tidak bisa dikembalikan.", confirmLabel: "Hapus pasien", destructive: true }))) return;
        const err = A.deletePatient(id);
        K.toast(err || `Pasien ${p.name} dihapus.`, !!err);
        if (!err) { PS.sel = null; render(); }
      },
      async "ps.redit"(id) {
        const rec = db.recordById(id);
        const v = await KG.recordEditDialog(rec);
        if (!v) return;
        K.run(() => A.updateRecord({ ...rec, ...v }), "Rekam medis diperbarui.");
      },
      async "ps.rdel"(id) {
        const rec = db.recordById(id);
        if (!(await ui.confirm({ title: "Hapus rekam medis?", message: `Hasil pemeriksaan ${IdDate.long(rec.visitAt)} ("${rec.diagnosis}") akan hilang dari aplikasi pasien. Tindakan ini tidak bisa dibatalkan.`, confirmLabel: "Hapus", icon: "delete_outline_rounded", destructive: true }))) return;
        A.deleteRecord(id); K.toast("Rekam medis dihapus.");
      },
      async "ps.resdel"(id) {
        const r = A.reservationById(id);
        if (!(await ui.confirm({ title: `Hapus ${r.reservationCode} dari riwayat?`, message: "Reservasi dan data kunjungannya akan hilang dari riwayat pasien dan admin. Tindakan ini tidak bisa dibatalkan.", confirmLabel: "Hapus", icon: "delete_outline_rounded", destructive: true }))) return;
        K.run(() => A.deleteReservation(id), `${r.reservationCode} dihapus dari riwayat.`);
      },
      "ps.notesave"(id) { A.setPatientNote(id, PS.note); K.toast(`Catatan ${A.patient(id).name} disimpan.`); },
    },
  });

  // ================================================================ MEMBER
  const MB = (W.mb = { q: "" });
  KG.pages.members = function () {
    const q = MB.q.trim().toLowerCase();
    const rows = A.members.filter((p) => !q || p.name.toLowerCase().includes(q) || p.phone.includes(q) || (p.memberNumber || "").toLowerCase().includes(q));
    const expired = A.members.filter((p) => p.memberUntil && D.before(p.memberUntil, A.today)).length;
    const row = (p) => {
      const ex = p.memberUntil && D.before(p.memberUntil, A.today);
      return `<div class="row" style="padding:12px 20px" data-k="m-${esc(p.id)}">${icon("workspace_premium_rounded", 24, "", "color:var(--c-brand-red)")}<span class="hs16"></span><div style="flex:3;min-width:0"><div class="ts ell">${esc(p.name)}</div><div class="bs">${esc(K.maskPhone(p.phone))}</div></div><span class="bm" style="flex:2">${esc(p.memberNumber || "-")}</span>
        <span class="bs" style="flex:3;color:${ex ? "var(--c-danger)" : "var(--c-text-2)"}">${p.memberUntil ? `${ex ? "Kedaluwarsa" : "Berlaku s.d."} ${IdDate.short(p.memberUntil)}` : "Tanpa batas"}</span>
        <button class="ibtn" data-a="mb.edit" data-arg="${esc(p.id)}" data-tip="Ubah member ${esc(p.name)}">${icon("edit_outlined")}</button><button class="ibtn" style="color:var(--c-danger)" data-a="mb.revoke" data-arg="${esc(p.id)}" data-tip="Cabut member ${esc(p.name)}">${icon("person_remove_outlined")}</button></div>`;
    };
    return `<div class="pg">${K.header("Member", `Member berlaku di semua cabang: antrean jalur prioritas (kode P) dan bisa memilih dokter. ${A.members.length} member${expired ? `, ${expired} kedaluwarsa` : ""}.`, K.btn("Tambah member", "mb.add", { kind: "fill", icon: "workspace_premium_rounded" }))}
      <div style="width:360px">${C.field({ id: "mb-q", hint: "Cari nama, telepon, atau nomor member", preIcon: "search_rounded", value: MB.q, onInput: "mb.q", dense: true })}</div><div class="sp16"></div>
      ${K.panel({ pad: "0" }, rows.length ? rows.map(row).join('<hr class="divider">') : `<div style="padding:24px">${C.empty({ icon: "workspace_premium_outlined", title: "Belum ada member", message: "Tambah member dari pasien terdaftar atau baru." })}</div>`)}
      <div class="sp12"></div><div class="bs c2">Menghapus member hanya mencabut status member; data pasien & riwayatnya tetap ada. Hapus pasien dari menu Pasien.</div></div>`;
  };
  KG.on({
    i: { "mb.q"(v) { MB.q = v; render(); }, "mb.pq"(v) { W.mbp.q = v; W.mbp.picked = null; W.mbpCtx.render(); } },
    a: {
      "mb.edit"(id) { KG.editPatientDialog(A.patient(id), true); },
      async "mb.revoke"(id) {
        const p = A.patient(id);
        if (!(await ui.confirm({ title: `Cabut member ${p.name}?`, message: "Status kembali menjadi pasien umum: antrean tidak lagi prioritas. Data pasien & riwayat tetap ada.", confirmLabel: "Cabut member", destructive: true }))) return;
        A.revokeMember(id); K.toast(`Status member ${p.name} dicabut.`);
      },
      async "mb.add"() {
        const cands = A.allPatients.filter((p) => p.tier !== "member");
        W.mbp = { q: "", picked: null };
        const choice = await ui.modal((ctx) => {
          W.mbpCtx = ctx;
          const q = W.mbp.q.trim().toLowerCase();
          const list = cands.filter((p) => !q || p.name.toLowerCase().includes(q)).slice(0, 8);
          return `<div class="d-title">Tambah member</div><div class="d-body plain"><div class="col st">${C.field({ label: "Pasien terdaftar", hint: "Ketik nama pasien", value: W.mbp.q, onInput: "mb.pq", preIcon: "search_rounded", autofocus: true })}
            <div class="pick-list">${list.map((p) => `<button class="mitem${W.mbp.picked === p.id ? " sel" : ""}" data-a="mb.pick" data-arg="${esc(p.id)}"><span class="grow">${esc(p.name)}</span><span class="bs">${esc(K.maskPhone(p.phone))}</span></button>`).join("")}</div><div class="sp16"></div>
            <div><button class="btn txt" data-close="new">${icon("person_add_alt_1_rounded", 20)}Pasien belum terdaftar? Buat baru</button></div></div></div>
            <div class="d-actions"><button class="btn txt" data-close="">Batal</button><button class="btn fill" data-close="${esc(W.mbp.picked || "")}"${W.mbp.picked ? "" : " disabled"}>Lanjut</button></div>`;
        }, { width: 508 });
        if (!choice) return;
        if (choice === "new") KG.editPatientDialog(null, true);
        else KG.editPatientDialog(A.patient(choice), true);
      },
      "mb.pick"(id) { const p = A.patient(id); W.mbp.picked = id; W.mbp.q = p.name; W.mbpCtx.render(); },
    },
  });
})();

/* Dokter & Jadwal, dialog dokter (juga untuk pengajuan dokter), unggah foto, jadwal (port doctors_page, doctor_edit_dialog, photo_pick_web). */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, D, IdDate, C, icon, esc, ui, K, W } = KG;
  const A = KG.admin;
  const render = () => KG.render();
  const WD = KG.weekdayNames, hhmm = KG.hhmm;
  const DAYS = { 1: "Sen", 2: "Sel", 3: "Rab", 4: "Kam", 5: "Jum", 6: "Sab", 7: "Min" };
  const GALLERY = ["nadia", "arief", "laras", "bima", "siti", "hendra"].map((n) => `assets/doc_${n}.jpg`);
  const CAT = { general: "Umum", orthodontics: "Ortho", implant: "Implan" };
  const ava = (d, size, radius = 14) => `<div class="davatar" style="width:${size}px;height:${size}px;border-radius:${radius}px;font-size:${size * 0.32}px">${db.doctorPhoto(d) ? `<img class="fadeimg" src="${esc(db.doctorPhoto(d))}" alt="" onerror="this.remove()">` : esc(d.name.replace(/^drg\.\s*/i, "").split(" ").filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase())}</div>`;
  KG.docAvatar = ava;

  // ---------------------------------------------------------------- unggah foto persegi
  KG.pickSquarePhoto = () => new Promise((resolve) => {
    const input = Object.assign(document.createElement("input"), { type: "file", accept: "image/png,image/jpeg,image/webp" });
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return resolve(null);
      if (!file.type.startsWith("image/")) return resolve({ error: "Berkas bukan gambar (pakai JPG, PNG, WebP)." });
      if (file.size > 10 * 1024 * 1024) return resolve({ error: "Ukuran foto maksimal 10 MB." });
      const url = URL.createObjectURL(file);
      try {
        const img = new Image(); img.src = url;
        try { await img.decode(); } catch (e) { return resolve({ error: "Foto tidak bisa dibaca." }); }
        const w = img.naturalWidth, h = img.naturalHeight;
        if (w < 120 || h < 120) return resolve({ error: "Foto terlalu kecil (minimal 120×120 piksel)." });
        const side = Math.min(w, h), size = Math.min(480, side);
        const c = Object.assign(document.createElement("canvas"), { width: size, height: size });
        c.getContext("2d").drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
        resolve({ data: c.toDataURL("image/jpeg", 0.85) });
      } finally { URL.revokeObjectURL(url); }
    };
    input.oncancel = () => resolve(null);
    input.click();
  });

  // ---------------------------------------------------------------- dialog dokter
  KG.editDoctorDialog = function (doctor) {
    const asReq = A.isDoctor;
    const pend = doctor ? A.pendingRequestOf(doctor.id) : null;
    const pc = pend?.photoChanged || false;
    const f = {
      name: pend?.name ?? doctor?.name ?? "", specialty: pend?.specialty ?? doctor?.specialty ?? "Dokter gigi umum",
      branches: new Set([...(pend?.branches ?? doctor?.branchIds ?? []), ...(doctor ? [] : [A.branchId])]), days: new Set(pend?.days ?? doctor?.weekdays ?? []),
      services: new Set(pend?.services ?? doctor?.services ?? ["general"]), email: pend?.email ?? doctor?.email ?? "", phone: pend?.phone ?? doctor?.phone ?? "",
      changed: pc, asset: pc ? pend.asset : doctor?.asset ?? null, photo: pc ? pend.photo : doctor?.photo ?? null, busy: false, error: null, photoError: null,
    };
    W.dd = f;
    const chips = (label, opts, set, key) => `<div class="ll">${esc(label)}</div><div class="sp8"></div><div class="wrap gap8">${opts.map(([v, l]) => C.chip({ label: l, on: set.has(v), action: "dd.chip", arg: `${key}|${v}`, filter: true })).join("")}</div>`;
    return ui.modal((ctx) => {
      W.ddCtx = ctx;
      const prev = { name: f.name.trim() || "Dokter Baru", asset: f.asset, photo: f.photo };
      const has = f.asset || f.photo;
      return `<div class="d-title">${asReq ? "Ajukan perubahan profil" : doctor ? "Ubah dokter" : "Tambah dokter"}</div><div class="d-body plain" style="max-height:min(680px,70vh);overflow:auto"><div class="col st">
        <div class="ll">Foto dokter</div><div class="sp8"></div><div class="row top gap16">${ava(prev, 112, 36)}<div class="grow"><div class="wrap gap8"><button class="btn tonal" data-a="dd.upload"${f.busy ? " disabled" : ""}>${icon("upload_rounded", 20)}${f.busy ? "Memproses…" : "Unggah foto"}</button>${has ? `<button class="btn txt" data-a="dd.nophoto">${icon("hide_image_outlined", 20)}Hapus foto</button>` : ""}</div><div class="sp8"></div>
          <div class="bs c2">JPG/PNG/WebP, dipotong persegi otomatis. Tanpa foto, inisial yang tampil.</div>${f.photoError ? `<div class="bs cD">${esc(f.photoError)}</div>` : ""}<div class="sp12"></div><div class="bs">Atau pilih dari galeri klinik</div><div class="sp4"></div>
          <div class="wrap gap8">${GALLERY.map((a, i) => `<button class="gal${f.asset === a && !f.photo ? " on" : ""}" data-a="dd.gal" data-arg="${a}" aria-label="Foto galeri ${i + 1}"><img src="${a}" alt=""></button>`).join("")}</div></div></div><div class="sp20"></div>
        ${C.field({ label: "Nama dokter", hint: "Mis. drg. Rina Kartika", helper: 'Awalan "drg." ditambahkan otomatis', value: f.name, onInput: "dd.in", key: "name" })}<div class="sp16"></div>
        ${C.field({ label: "Spesialisasi", hint: "Mis. Spesialis ortodonti", value: f.specialty, onInput: "dd.in", key: "specialty" })}<div class="sp16"></div>
        ${chips("Kategori layanan yang ditangani", Object.entries(CAT), f.services, "services")}
        ${asReq ? `<div class="sp20"></div><div class="ts">Akun & kontak</div><div class="sp12"></div>${C.field({ label: "Email", type: "email", preIcon: "mail_outline_rounded", value: f.email, onInput: "dd.in", key: "email", spellcheck: false })}<div class="sp16"></div>
          ${C.field({ label: "Nomor telepon", hint: "0812xxxxxxxx", type: "tel", preIcon: "phone_outlined", value: f.phone, onInput: "dd.in", key: "phone" })}<div class="sp12"></div>
          <div class="row gap12"><button class="btn out" data-a="dd.pw"${A.currentUsername ? "" : " disabled"}>${icon("key_rounded", 20)}Ganti kata sandi</button><span class="bs c2 grow">${A.currentUsername ? "Kata sandi langsung berlaku tanpa persetujuan." : "Kata sandi akun ini dikelola klinik."}</span></div>` : ""}
        ${!asReq ? `<div class="sp16"></div>${chips("Cabang praktik", KG.BRANCHES.map((b) => [b.id, b.name]), f.branches, "branches")}<div class="sp16"></div>${chips("Hari praktik", Object.entries(DAYS).map(([k, v]) => [+k, v]), f.days, "days")}` : ""}<div class="sp8"></div>
        <div class="bs c2">${asReq ? "Perubahan profil, email, dan telepon dikirim ke admin klinik dan baru berlaku setelah disetujui. Cabang & jam praktik diatur di Atur jadwal praktik." : "Mengubah cabang atau hari praktik membuat ulang jadwal mingguan dokter ini."}</div>
        ${f.error ? `<div class="sp12"></div><div class="bm cD">${esc(f.error)}</div>` : ""}</div></div>
        <div class="d-actions"><button class="btn txt" data-close="false">Batal</button><button class="btn fill" data-a="dd.save" data-arg="${esc(doctor?.id || "")}">${asReq ? "Kirim untuk disetujui" : doctor ? "Simpan perubahan" : "Tambah"}</button></div>`;
    }, { width: 668, cls: "wide" }).then((ok) => {
      W.ddCtx = null;
      if (ok === true) K.toast(asReq ? "Perubahan dikirim. Menunggu persetujuan admin." : doctor ? "Data dokter diperbarui." : "Dokter ditambahkan.");
      return ok === true;
    });
  };
  const ddR = () => W.ddCtx && W.ddCtx.render();
  KG.on({
    i: { "dd.in"(v, el) { W.dd[el.dataset.k] = v; if (el.dataset.k === "name") ddR(); } },
    a: {
      "dd.chip"(arg) { const [k, v] = arg.split("|"); const set = W.dd[k], val = k === "days" ? +v : v; set.has(val) ? set.delete(val) : set.add(val); ddR(); },
      async "dd.upload"() { const f = W.dd; f.busy = true; f.photoError = null; ddR(); const r = await KG.pickSquarePhoto(); f.busy = false; if (r?.error) f.photoError = r.error; else if (r) { f.photo = r.data; f.asset = null; f.changed = true; } ddR(); },
      "dd.nophoto"() { Object.assign(W.dd, { asset: null, photo: null, changed: true }); ddR(); },
      "dd.gal"(a) { Object.assign(W.dd, { asset: a, photo: null, changed: true }); ddR(); },
      "dd.pw"() { KG.changePasswordDialog(); },
      "dd.save"(id) {
        const f = W.dd;
        let err;
        if (A.isDoctor) err = A.submitDoctorChange({ name: f.name, specialty: f.specialty, services: [...f.services], email: f.email, phone: f.phone, ...(f.changed ? { photoChanged: true, asset: f.asset, photo: f.photo } : {}) });
        else err = A.saveDoctor({ id: id || null, name: f.name, specialty: f.specialty, branchIds: [...f.branches], weekdays: [...f.days], services: [...f.services], ...(f.changed ? { asset: f.asset, photo: f.photo, clearPhoto: !f.asset && !f.photo } : {}) });
        if (err) { f.error = err; ddR(); return; }
        W.ddCtx.close(true);
      },
    },
  });

  // ---------------------------------------------------------------- halaman dokter
  const DS = (W.ds = { sel: null });
  const shiftSummary = (xs) => { const on = xs.filter((x) => x.active); return on.length ? on.map((x) => `${WD[x.weekday - 1].slice(0, 3)} ${hhmm(x.start)}–${hhmm(x.end)}`).join(", ") : "Belum ada jadwal di cabang ini"; };
  KG.pages.doctors = function () {
    const docs = A.branchDoctors, sel = docs.find((d) => d.id === DS.sel);
    const card = (d) => { const on = A.isDoctorActive(d.id); return `<button class="doccard${d.id === DS.sel ? " sel" : ""}" data-a="ds.sel" data-arg="${esc(d.id)}" data-k="dc-${esc(d.id)}"><span style="opacity:${on ? 1 : 0.45}">${ava(d, 56)}</span><span class="hs16"></span><span class="grow" style="min-width:0"><span class="ts d-b">${esc(d.name)}</span><span class="bs c2 d-b">${esc(d.specialty)}</span><span class="sp8 d-b"></span><span class="bm d-b clamp2">${esc(shiftSummary(A.shiftsOf(d.id, A.branchId)))}</span><span class="sp8 d-b"></span>${on ? C.badge("Aktif", "check_rounded", "success") : C.badge("Nonaktif", "pause_rounded", "neutral")}</span></button>`; };
    return `<div class="split"><div class="pg grow">${K.header("Dokter & Jadwal", `Dokter yang praktik di ${A.branchName}. Jadwal tiap cabang bisa berbeda.`, K.btn("Tambah dokter", "ds.add", { kind: "fill", icon: "person_add_alt_1_rounded" }))}<div class="sp20"></div>
      <div class="wrap gap16">${docs.map(card).join("")}</div></div>${sel ? doctorDetail(sel) : ""}</div>`;
  };
  function doctorDetail(d) {
    const on = A.isDoctorActive(d.id), shifts = A.shiftsOf(d.id), leaves = A.leavesOf(d.id);
    const hr = '<hr class="divider" style="margin:12px 0">';
    return `<aside class="sidepanel slide-in" style="width:400px" data-k="dsd-${esc(d.id)}"><div class="row top">${ava(d, 72)}<span class="hs16"></span><div class="grow"><div class="tl">${esc(d.name)}</div><div class="bm">${esc(d.specialty)}</div><div class="ls c2">${d.photo ? "Foto diunggah admin" : "Profil dokter"}</div></div><button class="ibtn" data-a="ds.sel" data-arg="" data-tip="Tutup detail">${icon("close_rounded")}</button></div><div class="sp12"></div>
      <div class="wrap gap8">${K.btn("Ubah data & foto", "ds.edit", { icon: "edit_outlined", arg: d.id })}<button class="btn txt" style="color:var(--c-danger)" data-a="ds.del" data-arg="${esc(d.id)}">${icon("delete_outline_rounded", 20)}Hapus</button></div><div class="sp12"></div>
      <div class="row sw-tile" style="min-height:64px"><div class="grow"><div class="bl">Status aktif</div><div class="bm c2">${on ? "Bisa dipilih di reservasi & walk-in" : "Tidak muncul di pilihan dokter"}</div></div>${C.sw({ on, onChange: "ds.active", arg: d.id, label: "Status aktif" })}</div>
      <div class="ts">Cabang praktik</div><div class="sp8"></div><div class="wrap gap8">${d.branchIds.map((b) => `<span class="chip static">${esc(KG.branchById(b)?.name || b)}</span>`).join("")}</div><div class="sp12"></div>
      <div class="ts">Layanan yang ditangani</div><div class="sp8"></div><div class="wrap gap8">${db.services().filter((x) => d.services.includes(x.type)).map((x) => `<span class="chip static">${esc(x.name)}</span>`).join("")}</div>${hr}
      <div class="row"><div class="ts grow">Jadwal mingguan</div><button class="btn txt" data-a="ds.shift" data-arg="${esc(d.id)}|">${icon("add_rounded", 20)}Tambah</button></div>
      ${shifts.length ? shifts.map((x) => { const here = x.branchId === A.branchId, ed = here || A.canSwitchBranch; return `<div class="shiftrow${here ? " here" : ""}" style="opacity:${x.active ? 1 : 0.5}"><span class="ts" style="width:64px;flex:none">${WD[x.weekday - 1]}</span><span class="bm grow">${hhmm(x.start)}–${hhmm(x.end)}${x.active ? "" : " · nonaktif"}<br>${esc(KG.branchById(x.branchId)?.name || "")}</span>${ed ? `<button class="ibtn sm" data-a="ds.shift" data-arg="${esc(d.id)}|${esc(x.id)}" data-tip="Ubah jadwal">${icon("edit_rounded", 20)}</button>` : ""}</div>`; }).join("") : '<div class="bs">Belum ada jadwal.</div>'}${hr}
      <div class="row"><div class="ts grow">Jadwal khusus / libur</div><button class="btn txt" data-a="ds.leave" data-arg="${esc(d.id)}">${icon("event_busy_rounded", 20)}Catat libur</button></div>
      ${leaves.length ? leaves.map((l) => `<div class="row" style="min-height:48px">${icon("event_busy_rounded", 24, "c2")}<span class="hs16"></span><div class="grow"><div class="bm">${IdDate.long(l.date)}</div><div class="bs">${esc(l.note || "Libur")}</div></div><button class="ibtn" data-a="ds.unleave" data-arg="${esc(l.id)}" data-tip="Hapus libur">${icon("delete_outline_rounded")}</button></div>`).join("") : '<div class="bs">Tidak ada libur tercatat.</div>'}</aside>`;
  }
  function shiftDialog(d, x) {
    const times = []; for (let m = 7 * 60; m <= 21 * 60; m += 30) times.push(m);
    const f = { day: x?.weekday ?? 1, start: x?.start ?? 17 * 60, end: x?.end ?? 18 * 60 + 30, branch: x?.branchId ?? A.branchId, active: x?.active ?? true, error: null };
    const branches = A.canSwitchBranch ? d.branchIds : [A.branchId];
    W.sh = f;
    return ui.modal((ctx) => {
      W.shCtx = ctx;
      return `<div class="d-title">${x ? "Ubah jadwal" : "Tambah jadwal"}</div><div class="d-body plain"><div class="col st"><div class="bm">${esc(d.name)}</div><div class="sp16"></div>
        ${C.dropdown({ label: "Hari", value: f.day, onPick: "sh.day", options: WD.map((n, i) => ({ value: i + 1, label: n })) })}<div class="sp12"></div>
        <div class="row gap12"><div class="grow">${C.dropdown({ label: "Jam mulai", value: f.start, onPick: "sh.start", options: times.map((m) => ({ value: m, label: hhmm(m) })) })}</div><div class="grow">${C.dropdown({ label: "Jam selesai", value: f.end, onPick: "sh.end", options: times.map((m) => ({ value: m, label: hhmm(m) })) })}</div></div><div class="sp12"></div>
        ${C.dropdown({ label: "Cabang", value: f.branch, onPick: "sh.branch", options: branches.map((b) => ({ value: b, label: KG.branchById(b)?.name || b })) })}
        <div class="row sw-tile" style="min-height:56px"><div class="bl grow">Jadwal aktif</div>${C.sw({ on: f.active, onChange: "sh.active", label: "Jadwal aktif" })}</div>
        ${f.error ? C.banner({ tone: "warning", icon: "error_outline_rounded", title: f.error }) : ""}</div></div>
        <div class="d-actions">${x ? `<button class="btn txt" style="color:var(--c-danger)" data-a="sh.del" data-arg="${esc(x.id)}">Hapus</button>` : ""}<button class="btn txt" data-close="">Batal</button><button class="btn fill" data-a="sh.save">Simpan jadwal</button></div>`;
    }, { width: 468 }).then(() => { W.shCtx = null; });
    // simpan diproses di handler
  }
  KG.on({
    c: {
      "sh.day"(v) { W.sh.day = +v; W.sh.error = null; W.shCtx.render(); }, "sh.start"(v) { W.sh.start = +v; W.sh.error = null; W.shCtx.render(); },
      "sh.end"(v) { W.sh.end = +v; W.sh.error = null; W.shCtx.render(); }, "sh.branch"(v) { W.sh.branch = v; W.sh.error = null; W.shCtx.render(); },
      "sh.active"(v) { W.sh.active = v; W.shCtx.render(); },
      async "ds.active"(v, el) {
        const d = db.doctorById(el.dataset.arg);
        if (!v && !(await ui.confirm({ title: `Nonaktifkan ${d.name}?`, message: "Dokter tidak bisa dipilih pada input reservasi WhatsApp dan walk-in. Reservasi yang sudah ada tetap.", confirmLabel: "Nonaktifkan", destructive: true }))) { el.checked = true; return; }
        A.setDoctorActive(d.id, v); K.toast(`${d.name} ${v ? "diaktifkan" : "dinonaktifkan"}.`);
      },
    },
    a: {
      "ds.sel"(id) { DS.sel = id || null; render(); },
      "ds.add"() { KG.editDoctorDialog(null); },
      "ds.edit"(id) { KG.editDoctorDialog(db.doctorById(id)); },
      async "ds.del"(id) {
        const d = db.doctorById(id);
        if (A.doctorHasActiveWork(id)) { K.toast(`${d.name} masih punya reservasi mendatang atau sedang melayani. Nonaktifkan saja.`, true); return; }
        if (!(await ui.confirm({ title: `Hapus ${d.name}?`, message: "Dokter, jadwal, dan catatan liburnya dihapus dari semua cabang. Riwayat rekam medis tetap tersimpan. Tidak bisa dikembalikan.", confirmLabel: "Hapus", destructive: true }))) return;
        const err = A.deleteDoctor(id);
        K.toast(err || `${d.name} dihapus.`, !!err);
        if (!err) { DS.sel = null; render(); }
      },
      "ds.shift"(arg) { const [did, sid] = arg.split("|"); W.shDoc = did; W.shId = sid || null; shiftDialog(db.doctorById(did), sid ? db.s.shifts.find((x) => x.id === sid) : null); },
      "sh.save"() {
        const f = W.sh, d = db.doctorById(W.shDoc), old = W.shId ? db.s.shifts.find((x) => x.id === W.shId) : null;
        try {
          A.saveShift({ ...(old || { id: A.newShiftId(), doctorId: d.id }), branchId: f.branch, weekday: f.day, start: f.start, end: f.end, active: f.active });
          W.shCtx.close(); K.toast(`Jadwal ${d.name} disimpan.`);
        } catch (e) { f.error = e.message; W.shCtx.render(); }
      },
      async "sh.del"(id) {
        const f = W.sh, d = db.doctorById(W.shDoc);
        if (!(await ui.confirm({ title: "Hapus jadwal ini?", message: `${WD[f.day - 1]} ${hhmm(f.start)}–${hhmm(f.end)} dihapus dari jadwal ${d.name}.`, confirmLabel: "Hapus", destructive: true }))) return;
        A.removeShift(id); W.shCtx.close(); K.toast("Jadwal dihapus.");
      },
      async "ds.leave"(id) {
        const d = db.doctorById(id);
        const p = await ui.datePicker({ first: A.today, last: D.add(A.today, 120 * D.DAY), help: `Tanggal libur ${d.name}` });
        if (!p) return;
        K.run(() => A.addLeave(id, p, "Libur"), `Libur ${IdDate.long(p)} dicatat.`);
      },
      "ds.unleave"(id) { A.removeLeave(id); },
    },
  });
})();

/* Layanan & Pengaturan Cabang (port services_page, settings_page). */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, IdDate, C, icon, esc, ui, K, W } = KG;
  const A = KG.admin;
  const render = () => KG.render();
  const CAT = KG.serviceCategoryLabel;
  const SVC_IC = { general: "medical_services_rounded", orthodontics: "mood_rounded", implant: "health_and_safety_rounded" };

  // ================================================================ LAYANAN
  KG.pages.services = function () {
    const card = (x) => {
      const on = A.isServiceActive(x.id);
      const docs = db.doctorsFor(A.branchId, x.type).filter((d) => A.isDoctorActive(d.id));
      const br = KG.BRANCHES.filter((b) => A.isServiceActive(x.id, b.id)).map((b) => b.name);
      const ic = `<div class="svc-ic">${icon(SVC_IC[x.type], 28)}</div>`;
      return `<div style="width:360px" data-k="sv-${esc(x.id)}">${K.panel({}, `<div class="row"><span style="opacity:${on ? 1 : 0.4}">${x.art ? `<img class="svc-art fadeimg" src="${esc(x.art)}" alt="" onerror="this.outerHTML='${ic.replace(/"/g, "&quot;")}'">` : ic}</span><span class="hs16"></span><div class="tm grow">${esc(x.name)}</div>${C.sw({ on, onChange: "sv.active", arg: x.id, label: `Aktif di ${A.branchName}` })}</div><div class="sp12"></div>
        <div class="bs c2">Kategori ${esc(CAT(x.type))}</div><div class="sp8"></div><div class="bm">${esc(x.desc)}</div><div class="sp12"></div>
        <div class="ll" style="color:${on ? "var(--c-success)" : "var(--c-text-2)"}">${on ? "Aktif di cabang ini" : "Nonaktif di cabang ini"}</div><hr class="divider" style="margin:12px 0">
        <div class="ts">Dokter penyedia di cabang ini</div><div class="sp4"></div><div class="bm">${esc(docs.length ? docs.map((d) => d.name).join(", ") : "Belum ada dokter aktif")}</div><div class="sp12"></div>
        <div class="ts">Cabang penyedia</div><div class="sp4"></div><div class="bs">${esc(br.join(", "))}</div><hr class="divider" style="margin:12px 0">
        <div class="row gap8">${K.btn("Ubah", "sv.edit", { icon: "edit_outlined", arg: x.id })}<button class="btn txt" style="color:var(--c-danger)" data-a="sv.del" data-arg="${esc(x.id)}">${icon("delete_outline_rounded", 20)}Hapus</button></div>`)}</div>`;
    };
    return `<div class="pg">${K.header("Layanan", `Layanan yang bisa dipilih pasien di ${A.branchName}. Harga, durasi, dan rincian tindakan tidak ditampilkan.`, K.btn("Tambah layanan", "sv.add", { kind: "fill", icon: "add_rounded" }))}
      <div class="wrap gap20">${db.services().map(card).join("")}</div></div>`;
  };
  function serviceDialog(x) {
    const f = (W.sv = { name: x?.name || "", desc: x?.desc || "", type: x?.type || "general", error: null });
    return ui.modal((ctx) => {
      W.svCtx = ctx;
      return `<div class="d-title">${x ? "Ubah layanan" : "Tambah layanan"}</div><div class="d-body plain"><div class="col st">
        ${C.field({ label: "Nama layanan", hint: "Mis. Scaling, Bleaching, Konsultasi", value: f.name, onInput: "sv.in", key: "name", autofocus: true })}<div class="sp16"></div>
        ${C.dropdown({ label: "Kategori", value: f.type, onPick: "sv.type", helper: "Menentukan dokter yang bisa menangani & ikon layanan", options: Object.keys(SVC_IC).map((t) => ({ value: t, label: CAT(t) })) })}<div class="sp16"></div>
        ${C.field({ label: "Deskripsi singkat untuk pasien", helper: "Tanpa harga, durasi, atau klaim medis", multiline: true, rows: 3, maxLength: 160, counter: true, value: f.desc, onInput: "sv.in", key: "desc" })}
        ${f.error ? `<div class="sp8"></div><div class="bm cD">${esc(f.error)}</div>` : ""}</div></div>
        <div class="d-actions"><button class="btn txt" data-close="false">Batal</button><button class="btn fill" data-a="sv.save" data-arg="${esc(x?.id || "")}">${x ? "Simpan perubahan" : "Tambah"}</button></div>`;
    }, { width: 528 }).then((ok) => { if (ok === true) K.toast(x ? "Layanan diperbarui." : "Layanan ditambahkan."); });
  }
  KG.on({
    i: { "sv.in"(v, el) { W.sv[el.dataset.k] = v; } },
    c: {
      "sv.type"(v) { W.sv.type = v; W.svCtx.render(); },
      async "sv.active"(v, el) {
        const x = db.serviceById(el.dataset.arg);
        if (!v && !(await ui.confirm({ title: `Nonaktifkan ${x.name}?`, message: `Layanan tidak bisa dipilih pada input reservasi WhatsApp dan walk-in di ${A.branchName}. Reservasi yang sudah ada tetap berlaku.`, confirmLabel: "Nonaktifkan", destructive: true }))) { el.checked = true; return; }
        A.setServiceActive(x.id, v); K.toast(`${x.name} ${v ? "diaktifkan" : "dinonaktifkan"} di ${A.branchName}.`);
      },
    },
    a: {
      "sv.add"() { serviceDialog(null); },
      "sv.edit"(id) { serviceDialog(db.serviceById(id)); },
      "sv.save"(id) { const f = W.sv; const err = A.saveService({ id: id || null, name: f.name, type: f.type, description: f.desc }); if (err) { f.error = err; W.svCtx.render(); return; } W.svCtx.close(true); },
      async "sv.del"(id) {
        const x = db.serviceById(id);
        if (A.serviceInUse(id)) { K.toast(`${x.name} sudah dipakai reservasi, jadi tidak bisa dihapus. Nonaktifkan saja.`, true); return; }
        if (!(await ui.confirm({ title: `Hapus layanan ${x.name}?`, message: "Layanan hilang dari semua cabang, aplikasi pasien, dan form reservasi. Tidak bisa dikembalikan.", confirmLabel: "Hapus", destructive: true }))) return;
        const err = A.deleteService(id); K.toast(err || `Layanan ${x.name} dihapus.`, !!err);
      },
    },
  });

  // ================================================================ PENGATURAN CABANG
  const CUT = { 0: "Sama dengan jam selesai dokter", 30: "30 menit sebelum selesai", 60: "60 menit sebelum selesai" };
  const SG = (W.sg = { branch: null });
  const draftOf = () => {
    if (SG.branch !== A.branchId) { const s = A.settings; Object.assign(SG, { branch: A.branchId, saved: { ...s }, address: s.address, wa: s.whatsapp, open: s.open, cutoff: s.cutoffBefore }); }
    return SG;
  };
  const waError = () => { const v = SG.wa.trim(); if (!v) return null; const n = v.replace(/\D/g, "").length; return n < 9 || n > 15 ? "Nomor tidak valid (9–15 digit)." : null; };
  const dirty = () => SG.address.trim() !== SG.saved.address || SG.wa.trim() !== SG.saved.whatsapp || SG.open !== SG.saved.open || SG.cutoff !== SG.saved.cutoffBefore;
  KG.pages.settings = function () {
    draftOf();
    const err = waError(), dt = dirty();
    const log = A.settingsLog.slice(0, 8);
    return `<div class="pg">${K.header("Pengaturan Cabang", `Data operasional ${A.branchName}.`, `<button class="btn out" data-a="sg.reset"${dt ? "" : " disabled"}>Batalkan perubahan</button>${K.btn("Simpan Pengaturan", "sg.save", { kind: "fill", icon: "save_rounded", disabled: !dt || !!err })}`)}
      ${SG.saved.open ? "" : C.banner({ tone: "warning", icon: "block_rounded", title: "Cabang sedang tutup sementara", message: "Check-in reservasi dan walk-in diblokir." }) + '<div class="sp16"></div>'}
      <div class="wrap gap20 top">
      <div style="width:520px">${K.panel({ title: "Identitas & kontak" }, `<div class="col st">${C.field({ label: "Nama cabang", value: A.branchName, helper: "Diubah oleh Admin Organisasi (tahap lanjut)", disabled: true, key: "sg-name" })}<div class="sp16"></div>
        ${C.field({ label: "Alamat", hint: "Belum diisi", multiline: true, rows: 2, value: SG.address, onInput: "sg.in", key: "address" })}<div class="sp16"></div>
        ${C.field({ label: "Nomor WhatsApp admin", hint: "Belum diisi", type: "tel", value: SG.wa, onInput: "sg.in", key: "wa", error: err })}<div class="sp12"></div>
        <div class="row sw-tile" style="padding:4px 0;min-height:64px"><div class="grow"><div class="bl">Status cabang</div><div class="bm c2">${SG.open ? "Buka · menerima check-in" : "Tutup sementara · check-in diblokir"}</div></div>${C.sw({ on: SG.open, onChange: "sg.open", label: "Status cabang" })}</div></div>`)}</div>
      <div style="width:520px">${K.panel({ title: "Jam operasional & antrean", subtitle: "Jadwal praktik umum cabang" }, `${KG.Config.generalSchedule.map((r) => `<div class="row top" style="padding:6px 0"><span class="ts" style="width:110px;flex:none">${esc(r.days)}</span><span class="bm grow">Dokter ${esc(r.doctorHours)}<br>Batas ambil nomor ${KG.hhmm(r.doctorEnd - SG.cutoff)}</span></div>`).join("")}<div class="sp16"></div>
        ${C.dropdown({ label: "Batas check-in / ambil nomor antrean", value: SG.cutoff, onPick: "sg.cut", options: Object.entries(CUT).map(([v, l]) => ({ value: +v, label: l })) })}<div class="sp20"></div>
        <div class="ts">Layanan tersedia</div><div class="sp8"></div><div class="wrap gap8">${db.services().map((x) => { const on = A.isServiceActive(x.id); return `<span class="chip static">${icon(on ? "check_rounded" : "block_rounded", 16, "", `color:${on ? "var(--c-success)" : "var(--c-disabled)"}`)}${esc(x.name)}</span>`; }).join("")}</div><div class="sp8"></div>
        <button class="btn txt" data-a="sh.go" data-arg="services">Kelola di halaman Layanan</button>`)}</div>
      <div style="width:520px">${K.panel({ title: "Riwayat perubahan" }, log.length ? log.map((e) => `<div class="row top" style="padding:4px 0"><span class="bs" style="width:56px;flex:none">${IdDate.time(e.at)}</span><span class="bs grow">${esc(e.text)}</span></div>`).join("") : '<div class="bs c2">Belum ada perubahan.</div>')}</div></div></div>`;
  };
  KG.on({
    i: { "sg.in"(v, el) { SG[el.dataset.k] = v; render(); } },
    c: { "sg.open"(v) { SG.open = v; render(); }, "sg.cut"(v) { SG.cutoff = +v; render(); } },
    a: {
      "sg.reset"() { SG.branch = null; render(); },
      async "sg.save"() {
        if (waError()) return;
        if (SG.saved.open && !SG.open && !(await ui.confirm({ title: `Tutup sementara ${A.branchName}?`, message: "Check-in dan walk-in di cabang ini diblokir sampai cabang dibuka kembali.", confirmLabel: "Tutup sementara", destructive: true }))) return;
        A.saveSettings({ ...SG.saved, address: SG.address.trim(), whatsapp: SG.wa.trim(), open: SG.open, cutoffBefore: SG.cutoff });
        SG.branch = null; K.toast(`Pengaturan ${A.branchName} disimpan.`);
      },
    },
  });
})();

/* Push Notifikasi (port push_page). */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, D, IdDate, C, icon, esc, ui, K, W } = KG;
  const A = KG.admin;
  const render = () => KG.render();
  const TPL = {
    promo: ["Promo scaling akhir bulan", "Diskon 20% scaling di cabang pilihan Anda. Berlaku sampai akhir bulan, kuota terbatas."],
    holiday: ["Jadwal libur klinik", "Klinik tutup pada tanggal merah. Reservasi di hari tersebut akan dihubungi admin untuk dijadwalkan ulang."],
    reminder: ["Pengingat jadwal kunjungan", "Jangan lupa jadwal kunjungan Anda. Datang 10 menit lebih awal dan check-in di aplikasi."],
    info: ["Info klinik", "Kini Anda bisa chat langsung dengan admin klinik dari aplikasi."],
  };
  const KIND_IC = { promo: "local_offer_rounded", holiday: "event_busy_rounded", reminder: "alarm_rounded", info: "campaign_rounded" };
  const PU = (W.pu = { init: false });
  const useTpl = () => { [PU.title, PU.body] = TPL[PU.kind]; if (PU.kind === "reminder") PU.audience = "upcoming"; };
  const init = () => { if (PU.init) return; Object.assign(PU, { init: true, kind: "promo", audience: "all", branch: A.canSwitchBranch ? null : A.branchId, now: true, at: null }); useTpl(); };
  KG.resetPushForm = () => { PU.init = false; };
  const error = () => !PU.title.trim() ? "Judul wajib diisi." : !PU.body.trim() ? "Isi pesan wajib diisi." : !PU.now && !PU.at ? "Pilih waktu kirim." : null;
  const branchName = (b) => (b == null ? "Semua cabang" : KG.branchById(b)?.name || b);

  // pemilih jam sederhana (pengganti showTimePicker)
  KG.timePicker = (initial = { h: 8, m: 0 }) => {
    const t = (W.tp = { ...initial });
    return ui.modal((ctx) => {
      W.tpCtx = ctx;
      return `<div class="d-title">Pilih waktu</div><div class="d-body plain"><div class="row gap12"><div class="grow">${C.dropdown({ label: "Jam", value: t.h, onPick: "tp.h", options: Array.from({ length: 24 }, (_, i) => ({ value: i, label: String(i).padStart(2, "0") })) })}</div><div class="grow">${C.dropdown({ label: "Menit", value: t.m, onPick: "tp.m", options: [0, 15, 30, 45].map((m) => ({ value: m, label: String(m).padStart(2, "0") })) })}</div></div></div>
        <div class="d-actions"><button class="btn txt" data-close="">Batal</button><button class="btn fill" data-a="tp.ok">OK</button></div>`;
    }, { width: 360 });
  };
  KG.on({ c: { "tp.h"(v) { W.tp.h = +v; W.tpCtx.render(); }, "tp.m"(v) { W.tp.m = +v; W.tpCtx.render(); } }, a: { "tp.ok"() { W.tpCtx.close({ ...W.tp }); } } });

async function pickTime() {
    const now = D.now();
    const d = await ui.datePicker({ initial: D.add(D.dateOnly(now), D.DAY), first: D.dateOnly(now), last: D.add(now, 60 * D.DAY) });
    if (!d) return;
    const tm = await KG.timePicker();
    if (!tm) return;
    const p = D.p(d);
    PU.at = D.iso(D.utc(p.getUTCFullYear(), p.getUTCMonth() + 1, p.getUTCDate(), tm.h, tm.m)); render();
  }
  KG.pages.push = function () {
    init();
    const est = db.estimateRecipients(PU.audience, PU.branch), err = error();
    const hist = db.s.pushes.filter((p) => A.canSwitchBranch || p.branchId == null || p.branchId === A.branchId).sort((a, b) => D.cmp(b.createdAt, a.createdAt));
    const form = K.panel({ title: "Buat notifikasi", subtitle: "Muncul di lonceng notifikasi aplikasi pasien." }, `<div class="col st">
      <div class="ll">Jenis</div><div class="sp8"></div><div class="wrap gap8">${Object.entries(KG.PUSH_KIND).map(([k, l]) => C.chip({ label: l, on: PU.kind === k, action: "pu.kind", arg: k })).join("")}</div><div class="sp16"></div>
      ${C.field({ label: "Judul", value: PU.title, onInput: "pu.in", key: "title", maxLength: 60, counter: true, force: PU.force })}<div class="sp8"></div>
      ${C.field({ label: "Isi pesan", value: PU.body, onInput: "pu.in", key: "body", maxLength: 180, counter: true, multiline: true, rows: 3, force: PU.force })}<div class="sp8"></div>
      <div class="row gap12 top"><div class="grow">${C.dropdown({ label: "Penerima", value: PU.audience, onPick: "pu.aud", options: Object.entries(KG.PUSH_AUDIENCE).map(([v, l]) => ({ value: v, label: l })) })}</div>
        <div class="grow">${A.canSwitchBranch ? C.dropdown({ label: "Cabang", value: PU.branch ?? "", onPick: "pu.br", options: [{ value: "", label: "Semua cabang" }, ...KG.BRANCHES.map((b) => ({ value: b.id, label: b.name }))] }) : C.field({ label: "Cabang", value: A.branchName, disabled: true, key: "pu-b" })}</div></div><div class="sp16"></div>
      <div class="ll">Waktu kirim</div><div class="sp8"></div><div class="row gap12">${C.seg({ action: "pu.now", value: PU.now ? "1" : "0", items: [{ value: "1", label: "Sekarang" }, { value: "0", label: "Jadwalkan" }] })}${PU.now ? "" : `<button class="btn txt" data-a="pu.pick">${icon("event_rounded", 20)}${PU.at ? IdDate.dateTime(PU.at) : "Pilih waktu"}</button>`}</div><div class="sp20"></div>
      <div class="row gap8">${icon("groups_rounded", 24, "c2")}<span class="bm grow">Perkiraan ${est} penerima.</span>${K.btn(PU.now ? "Kirim Notifikasi" : "Jadwalkan", "pu.send", { kind: "fill", icon: PU.now ? "send_rounded" : "schedule_send_rounded", disabled: !!err })}</div></div>`);
    PU.force = false;
    const preview = K.panel({ title: "Pratinjau di ponsel" }, `<div class="push-prev"><div class="push-card"><img src="assets/logo-klinik-gigi-2000-tiga.png" alt="" width="36" height="36"><div class="grow" style="min-width:0"><div class="ls c2">Klinik Gigi 2000 Tiga · ${PU.now ? "sekarang" : "terjadwal"}</div><div class="ts">${esc(PU.title || "Judul notifikasi")}</div><div class="bm clamp3">${esc(PU.body || "Isi pesan")}</div></div></div></div>`);
    const list = K.panel({ title: "Riwayat notifikasi", subtitle: `${hist.length} notifikasi`, pad: "0" }, hist.length ? hist.map((p) => `<div class="row top push-row" data-k="pu-${esc(p.id)}"><span class="push-ic">${icon(KIND_IC[p.kind], 20)}</span><div class="grow" style="min-width:0"><div class="ts">${esc(p.title)}</div><div class="bm c2">${esc(KG.PUSH_KIND[p.kind])} · ${esc(KG.PUSH_AUDIENCE[p.audience])} · ${esc(branchName(p.branchId))}<br>${IdDate.dateTime(p.sendAt)} · ${p.recipients} penerima · ${p.readBy.length} dibaca</div></div><span class="chip static">${D.before(D.now(), p.sendAt) ? "Terjadwal" : "Terkirim"}</span></div>`).join("") : '<div style="padding:20px" class="bm">Belum ada notifikasi.</div>');
    return `<div class="pg">${K.header("Push Notifikasi", "Kirim promo, jadwal libur, dan reminder jadwal ke aplikasi pasien.")}<div class="push-grid"><div>${form}</div><div class="col st gap20">${preview}${list}</div></div></div>`;
  };
  KG.on({
    i: { "pu.in"(v, el) { PU[el.dataset.k] = v; render(); } },
    c: { "pu.aud"(v) { PU.audience = v; render(); }, "pu.br"(v) { PU.branch = v || null; render(); } },
    a: {
      "pu.kind"(k) { PU.kind = k; useTpl(); PU.force = true; render(); },
      "pu.now"(v) { PU.now = v === "1"; render(); if (!PU.now && !PU.at) pickTime(); },
      "pu.pick"() { pickTime(); },

      async "pu.send"() {
        if (error()) return;
        const n = db.estimateRecipients(PU.audience, PU.branch);
        if (!(await ui.confirm({ icon: "send_rounded", title: PU.now ? "Kirim notifikasi sekarang?" : "Jadwalkan notifikasi?", message: `"${PU.title.trim()}" ke ${KG.PUSH_AUDIENCE[PU.audience].toLowerCase()} (${PU.branch == null ? "semua cabang" : branchName(PU.branch)}), perkiraan ${n} penerima di aplikasi pasien.`, confirmLabel: PU.now ? "Kirim" : "Jadwalkan" }))) return;
        db.sendPush({ kind: PU.kind, title: PU.title.trim(), body: PU.body.trim(), audience: PU.audience, branchId: PU.branch, author: `${KG.ROLE[A.role] || "Admin"} ${A.branchName}`, sendAt: PU.now ? null : PU.at });
        K.toast(PU.now ? "Notifikasi terkirim." : "Notifikasi dijadwalkan.");
        PU.now = true; PU.at = null; render();
      },
    },
  });
})();

/* Chat Pasien & Bantuan Teknis (port chat_pages; tampilan percakapan sama dengan aplikasi pasien). */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, D, IdDate, C, icon, esc, K, W } = KG;
  const A = KG.admin;
  const render = () => KG.render();
  const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const thread = (msgs, o) => {
    let last = null;
    const list = msgs.length ? `<div class="chat-list" data-k="cl">${msgs.map((m) => {
      const d = D.p(m.at), day = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
      const chip = day !== last ? `<div class="daychip" data-k="dc-${esc(day)}"><span>${day}</span></div>` : "";
      last = day;
      const mine = m.fromStaff === o.mineIsStaff, t = IdDate.time(m.at);
      return chip + `<div class="bub-row${mine ? " mine" : ""}" data-k="${esc(m.id)}"><div class="bubble${mine ? " mine" : ""}">${mine ? "" : `<div class="ls cA">${esc(m.auto ? m.sender + " · balasan otomatis" : m.sender)}</div>`}<div class="bm pre">${esc(m.text)}</div><div class="btime">${mine && m.read ? t + " · dibaca" : t}</div></div></div>`;
    }).join("")}</div>` : `<div class="chat-empty"><div class="bm c2 center">${esc(o.emptyText || "Belum ada pesan.")}</div></div>`;
    return `<div class="chat">${list}${o.quick?.length ? `<div class="quick">${o.quick.map((q) => `<button class="chip" data-a="${o.onQuick}" data-arg="${esc(q)}">${esc(q)}</button>`).join("")}</div>` : ""}<hr class="divider" style="margin:0"><div class="composer">${C.field({ id: o.inputId, hint: o.hint || "Tulis pesan…", value: "", multiline: true, rows: 1, onEnter: o.onSend, dense: true, cls: "grow" })}<button class="ibtn filled" data-a="${o.onSend}" data-tip="Kirim" aria-label="Kirim">${icon("send_rounded")}</button></div></div>`;
  };
  const scroll = () => requestAnimationFrame(() => {
    const l = document.querySelector(".chat-list");
    if (!l) return;
    const n = l.children.length;
    if (l._n !== n) { l.scrollTo({ top: l.scrollHeight, behavior: l._init && !KG.reduceMotion() ? "smooth" : "auto" }); l._n = n; l._init = true; }
  });
  const chatH = (minus) => `${Math.max(420, window.innerHeight - minus)}px`;
  const initial = (n) => esc((n || "?").slice(0, 1));

  // ================================================================ CHAT PASIEN
  const CP = (W.cp = { open: null });
  KG.pages.patientChat = function () {
    const ths = db.patientThreads();
    const open = CP.open && ths.includes(CP.open) ? CP.open : ths[0] || null;
    if (open && db.unreadIn(open, true) > 0) setTimeout(() => db.markThreadRead(open, true), 0);
    const inbox = K.panel({ title: "Percakapan", subtitle: `${ths.length} pasien`, pad: "0" }, ths.length ? ths.map((th) => {
      const p = A.patient(th), name = p?.name || th, mem = p?.tier === "member", msgs = db.thread(th), last = msgs[msgs.length - 1], un = db.unreadIn(th, true);
      return `<button class="thtile${th === open ? " sel" : ""}" data-a="cp.open" data-arg="${esc(th)}" data-k="th-${esc(th)}"><span class="cav" style="background:${mem ? "var(--c-brand-red-light)" : "var(--c-subtle)"};color:var(--c-text)">${initial(name)}</span><span class="grow" style="min-width:0"><span class="bl ell d-b">${esc(mem ? `${name} · Member` : name)}</span><span class="bm c2 ell d-b">${last.fromStaff ? "Anda: " : ""}${esc(last.text)}</span></span>${un > 0 ? `<span class="nbadge">${un}</span>` : `<span class="ls c2">${IdDate.time(last.at)}</span>`}</button>`;
    }).join("") : '<div style="padding:20px" class="bm">Belum ada chat dari pasien.</div>');
    let conv;
    if (!open) conv = `<div style="height:${chatH(240)}">${K.panel({}, '<div class="bm center" style="padding-top:180px">Pilih percakapan di kiri.</div>')}</div>`;
    else {
      const p = A.patient(open), today = D.dateOnly(D.now());
      const up = db.s.reservations.filter((r) => r.patientId === open && !D.before(r.requestedDateTime, today));
      const sub = [p && K.maskPhone(p.phone), p?.tier === "member" && "Member", up.length && `Reservasi ${up[0].reservationCode} · ${IdDate.dateTime(up[0].requestedDateTime)}`].filter(Boolean).join(" · ");
      conv = `<div class="chatbox" style="height:${chatH(240)}" data-k="cv-${esc(open)}"><div class="row chat-head"><span class="cav">${initial(p?.name || open)}</span><div class="grow" style="min-width:0"><div class="tm">${esc(p?.name || open)}</div><div class="bm c2 ell">${esc(sub)}</div></div></div><hr class="divider" style="margin:0">
        ${thread(db.thread(open), { mineIsStaff: true, onSend: "cp.send", onQuick: "cp.quick", inputId: "cp-in", hint: "Balas pasien…", quick: ["Baik, kami bantu cek jadwalnya.", "Silakan buat reservasi ulang di aplikasi.", "Terima kasih, sampai jumpa di klinik."] })}</div>`;
    }
    CP.cur = open;
    setTimeout(scroll, 0);
    return `<div class="pg">${K.header("Chat Pasien", "Balas pertanyaan pasien dari aplikasi. Hindari membahas diagnosis lewat chat.")}<div class="chat-grid"><div>${inbox}</div><div style="min-width:0">${conv}</div></div></div>`;
  };
  const cpSend = (text) => {
    const inp = document.getElementById("cp-in"), v = (text ?? inp?.value ?? "").trim();
    if (!v || !CP.cur) return;
    db.postChat(CP.cur, { fromStaff: true, sender: `Admin ${A.branchName}`, text: v });
    if (inp && text === undefined) { inp.value = ""; inp.focus(); }
  };

  // ================================================================ BANTUAN TEKNIS
  KG.pages.techSupport = function () {
    const th = KG.techThread(A.branchId);
    if (db.unreadIn(th, false) > 0) setTimeout(() => db.markThreadRead(th, false), 0);
    setTimeout(scroll, 0);
    const chat = `<div class="chatbox" style="height:${chatH(340)}"><div class="row chat-head"><span class="cav" style="background:var(--c-deep);color:#fff">${icon("engineering_rounded", 24)}</span><div class="grow"><div class="tm">Admin Teknis</div><div class="bm c2">Online · rata-rata membalas &lt; 5 menit</div></div></div><hr class="divider" style="margin:0">
      ${thread(db.thread(th), { mineIsStaff: false, onSend: "ts.send", onQuick: "ts.quick", inputId: "ts-in", hint: "Jelaskan kendala teknis…", quick: ["Printer tiket tidak mencetak", "Pemindai QR tidak terbaca", "Lupa password akun admin", "Aplikasi terasa lambat"] })}</div>`;
    const status = K.panel({ title: "Status sistem" }, ["Aplikasi pasien", "Admin klinik", "Printer tiket", "Notifikasi"].map((n) => `<div class="row" style="min-height:40px">${icon("check_circle_rounded", 24, "", "color:var(--c-success)")}<span class="hs16"></span><span class="bm grow">${n}</span><span class="bs">Normal</span></div>`).join(""));
    return `<div class="pg">${K.header("Bantuan Teknis", "Chat dengan tim teknis untuk kendala aplikasi, printer, atau pemindai.")}<div class="tech-grid"><div style="min-width:0">${chat}</div><div>${status}</div></div></div>`;
  };
  const tsSend = (text) => {
    const inp = document.getElementById("ts-in"), v = (text ?? inp?.value ?? "").trim();
    if (!v) return;
    db.techSend(A.branchId, `${KG.ROLE[A.role] || "Admin"} ${A.branchName}`, v);
    if (inp && text === undefined) { inp.value = ""; inp.focus(); }
  };
  KG.on({
    enter: { "cp.send"() { cpSend(); }, "ts.send"() { tsSend(); } },
    a: { "cp.open"(th) { CP.open = th; render(); }, "cp.send"() { cpSend(); }, "cp.quick"(q) { cpSend(q); }, "ts.send"() { tsSend(); }, "ts.quick"(q) { tsSend(q); } },
  });
})();

/* Persetujuan & Akun Staf (port approvals_page, staff_page). */
(function () {
  "use strict";
  const KG = window.KG;
  const { db, IdDate, C, icon, esc, ui, K, W } = KG;
  const A = KG.admin;
  const ava = (d, s) => KG.docAvatar(d, s);
  const brL = (ids) => (!ids || !ids.length ? "Belum ada" : ids.map((id) => KG.branchById(id)?.name || id).join(", "));
  const dayL = (ds) => (!ds || !ds.length ? "Belum ada" : [...ds].sort((a, b) => a - b).map((d) => ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"][d - 1]).join(", "));
  const svcL = (xs) => (!xs || !xs.length ? "-" : xs.map(KG.serviceCategoryLabel).join(", "));

  // ================================================================ PERSETUJUAN
  KG.pages.approvals = function () {
    const pend = A.pendingRequests, dec = A.decidedRequests.slice(0, 10);
    const card = (r) => {
      const d = db.doctorById(r.doctor);
      const cur = A.shiftPlansOf(r.doctor);
      const rows = [
        ["Nama", d?.name ?? "-", r.name], ["Spesialisasi", d?.specialty ?? "-", r.specialty],
        ["Kategori layanan", svcL(d?.services), svcL(r.services)], ["Cabang praktik", brL(d?.branchIds), brL(r.branches)],
        ["Hari praktik", dayL(d?.weekdays), dayL(r.days)], ["Email", d?.email || "-", r.email || "-"], ["Nomor telepon", d?.phone || "-", r.phone || "-"],
        ["Jadwal praktik", KG.shiftPlansLabel(cur), r.shifts ? KG.shiftPlansLabel(r.shifts) : KG.shiftPlansLabel(cur)],
      ];
      const prop = { name: r.name, asset: r.photoChanged ? r.asset : d?.asset, photo: r.photoChanged ? r.photo : d?.photo };
      return `<div data-k="rq-${esc(r.id)}">${K.panel({}, `<div class="row gap16">${d ? ava(d, 48) : ""}<div class="grow"><div class="tm">${esc(d?.name || r.name)}</div><div class="bs c2">Diajukan ${IdDate.dateTime(r.at)}</div></div>
        <button class="btn txt" style="color:var(--c-danger)" data-a="ap.reject" data-arg="${esc(r.id)}">${icon("close_rounded", 20)}Tolak</button>${K.btn("Setujui", "ap.approve", { kind: "fill", icon: "check_rounded", arg: r.id })}</div><div class="sp16"></div>
        <div class="cmp"><div class="cmp-row head"><span></span><span>Saat ini</span><span>Diajukan</span></div>${rows.map(([a, b, c]) => `<div class="cmp-row${b !== c ? " chg" : ""}"><span>${esc(a)}</span><span class="pre">${esc(b)}</span><span class="pre">${esc(c)}</span></div>`).join("")}</div>
        ${r.photoChanged ? `<div class="sp16"></div><div class="row gap12"><span class="ll">Foto</span>${d ? ava(d, 56) : ""}<span style="padding:0 12px" class="c2">${icon("arrow_forward_rounded")}</span>${ava(prop, 56)}${!r.asset && !r.photo ? '<span class="bs">Foto dihapus</span>' : ""}</div>` : ""}`)}</div><div class="sp16"></div>`;
    };
    return `<div class="pg">${K.header("Persetujuan", "Perubahan profil praktik dari dokter (cabang, hari praktik, layanan, foto) baru berlaku setelah disetujui admin.")}
      ${pend.length ? pend.map(card).join("") : K.panel({}, C.empty({ icon: "fact_check_outlined", title: "Tidak ada pengajuan menunggu", message: "Pengajuan baru dari dokter akan muncul di sini dan di notifikasi." })) + '<div class="sp16"></div>'}
      ${dec.length ? `<div class="sp8"></div><h2 class="tm">Riwayat keputusan</h2><div class="sp12"></div>${K.panel({ pad: "0" }, dec.map((r) => { const ok = r.status === "approved"; return `<div class="row top" style="padding:12px 16px;gap:16px">${icon(ok ? "check_circle_rounded" : "cancel_rounded", 24, "", `color:var(--c-${ok ? "success" : "danger"})`)}<div class="grow"><div class="bl">${esc(r.name)}</div><div class="bm c2">${ok ? "Disetujui" : "Ditolak"} oleh ${esc(r.decidedBy)} · ${IdDate.dateTime(r.decidedAt)}${r.reason ? `<br>Alasan: ${esc(r.reason)}` : ""}</div></div></div>`; }).join('<hr class="divider">'))}` : ""}</div>`;
  };
  KG.on({
    i: { "ap.rs"(v) { W.ap.reason = v; } },
    a: {
      async "ap.approve"(id) {
        const r = db.s.doctorRequests.find((x) => x.id === id);
        if (!(await ui.confirm({ title: `Setujui perubahan ${r.name}?`, message: "Profil dokter langsung diperbarui di web klinik dan aplikasi pasien. Bila cabang/hari praktik berubah, jadwal mingguan dibuat ulang.", confirmLabel: "Setujui", icon: "check_rounded" }))) return;
        const err = A.approveDoctorChange(id); K.toast(err || `Perubahan ${r.name} disetujui.`, !!err);
      },
      async "ap.reject"(id) {
        const r = db.s.doctorRequests.find((x) => x.id === id);
        W.ap = { reason: "", error: null, id };
        const ok = await ui.modal((ctx) => { W.apCtx = ctx; return `<div class="d-title">Tolak perubahan ${esc(r.name)}?</div><div class="d-body plain">${C.field({ label: "Alasan (dikirim ke dokter)", hint: "Mis. Jadwal Rabu bentrok dengan cabang lain.", multiline: true, rows: 3, value: W.ap.reason, onInput: "ap.rs", error: W.ap.error, autofocus: true, force: true })}</div>
          <div class="d-actions"><button class="btn txt" data-close="false">Batal</button><button class="btn fill danger" data-a="ap.rjok">Tolak</button></div>`; }, { width: 488 });
        if (ok === true) K.toast(`Pengajuan ${r.name} ditolak.`);
      },
      "ap.rjok"() { const err = A.rejectDoctorChange(W.ap.id, W.ap.reason); if (err) { W.ap.error = err; W.apCtx.render(); return; } W.apCtx.close(true); },
    },
  });

  // ================================================================ AKUN STAF
  KG.showTempPassword = (u, pw) => ui.modal(() => `<div class="d-icon">${icon("key_rounded", 24, "cA")}</div><div class="d-title center">Kata sandi sementara</div><div class="d-body plain"><div class="lm">Username</div><div class="sp4"></div><div class="tm" style="user-select:all">${esc(u)}</div><div class="sp12"></div><div class="lm">Kata sandi sementara</div><div class="sp4"></div><div class="hs" style="letter-spacing:1.5px;font-variant-numeric:tabular-nums;user-select:all">${esc(pw)}</div><div class="sp12"></div><div class="bm">Berikan ke staf secara langsung. Kata sandi ini hanya ditampilkan sekali dan wajib diganti saat login pertama.</div></div>
    <div class="d-actions"><button class="btn txt" data-a="st.copy" data-arg="${esc(u)}|${esc(pw)}">${icon("copy_rounded", 20)}Salin</button><button class="btn fill" data-close="">Selesai</button></div>`, { width: 468 });
  KG.pages.staff = function () {
    const acc = A.staffAccounts;
    const row = (a) => { const doc = a.role === "doctor"; return `<div class="row" style="padding:12px 20px;gap:16px" data-k="sa-${esc(a.username)}">${icon(doc ? "medical_services_rounded" : "badge_rounded", 24, "cA")}<div style="flex:3;min-width:0"><div class="ts ell">${esc(a.name)}</div><div class="bs ell">${esc([a.username, a.email].filter(Boolean).join(" · "))}</div></div>
      <span class="bm" style="flex:3">${doc ? "Dokter" : `Admin Klinik · ${esc(KG.branchById(a.branch)?.name || "-")}`}</span><span class="lm" style="flex:2;color:var(--c-${a.mustChange ? "warning" : "success"})">${a.mustChange ? "Menunggu ganti sandi" : "Aktif"}</span>
      <button class="ibtn" data-a="st.reset" data-arg="${esc(a.username)}" data-tip="Reset kata sandi ${esc(a.username)}">${icon("lock_reset_rounded")}</button><button class="ibtn" style="color:var(--c-danger)" data-a="st.del" data-arg="${esc(a.username)}" data-tip="Hapus akun ${esc(a.username)}">${icon("delete_outline_rounded")}</button></div>`; };
    return `<div class="pg">${K.header("Akun Staf", "Buat akun admin klinik untuk tiap cabang. Staf menerima kata sandi sementara dan wajib menggantinya saat login pertama.", K.btn("Buat akun admin klinik", "st.add", { kind: "fill", icon: "person_add_alt_1_rounded" }))}
      ${K.panel({ pad: "0" }, acc.length ? acc.map(row).join('<hr class="divider">') : `<div style="padding:24px">${C.empty({ icon: "badge_outlined", title: "Belum ada akun staf", message: "Buat akun admin klinik, lalu berikan username dan kata sandi sementaranya ke staf." })}</div>`)}</div>`;
  };
  KG.on({
    i: { "st.in"(v, el) { W.sa[el.dataset.k] = v; } },
    c: { "st.br"(v) { W.sa.branch = v; W.saCtx.render(); } },
    a: {
      async "st.add"() {
        W.sa = { name: "", user: "", branch: A.branchId, error: null };
        const res = await ui.modal((ctx) => { W.saCtx = ctx; const f = W.sa; return `<div class="d-title">Buat akun admin klinik</div><div class="d-body plain"><div class="col st">
          ${C.field({ label: "Nama lengkap", value: f.name, onInput: "st.in", key: "name", autofocus: true, autocapitalize: "words" })}<div class="sp16"></div>
          ${C.field({ label: "Username", hint: "Mis. admin.rina", helper: "4–20 karakter: huruf kecil, angka, . atau _", value: f.user, onInput: "st.in", key: "user", spellcheck: false, autocapitalize: "none" })}<div class="sp16"></div>
          ${C.dropdown({ label: "Cabang", value: f.branch, onPick: "st.br", options: KG.BRANCHES.map((b) => ({ value: b.id, label: b.name })) })}<div class="sp12"></div>
          <div class="bm">Kata sandi sementara dibuat otomatis dan ditampilkan sekali setelah akun dibuat.</div>${f.error ? `<div class="sp8"></div><div class="bm cD">${esc(f.error)}</div>` : ""}</div></div>
          <div class="d-actions"><button class="btn txt" data-close="">Batal</button><button class="btn fill" data-a="st.create">Buat akun</button></div>`; }, { width: 508 });
        if (res) KG.showTempPassword(res.u, res.pw);
      },
      "st.create"() { const f = W.sa; const r = A.createAdminAccount({ fullName: f.name, username: f.user, branchId: f.branch }); if (r.error) { f.error = r.error; W.saCtx.render(); return; } W.saCtx.close({ u: f.user.trim().toLowerCase(), pw: r.password }); },
      async "st.reset"(u) {
        const a = A.staffOf(u);
        if (!(await ui.confirm({ title: `Reset kata sandi ${a.name}?`, message: "Kata sandi lama tidak berlaku lagi. Staf masuk dengan kata sandi sementara baru lalu wajib menggantinya.", confirmLabel: "Reset" }))) return;
        const r = A.resetStaffPassword(u);
        if (r.error) { K.toast(r.error, true); return; }
        KG.showTempPassword(u, r.password);
      },
      async "st.del"(u) {
        const a = A.staffOf(u), doc = a.role === "doctor";
        if (!(await ui.confirm({ title: `Hapus akun ${u}?`, message: doc ? "Dokter tidak bisa masuk lagi. Data dokter & jadwalnya tetap ada di Dokter & Jadwal." : "Staf tidak bisa masuk lagi dengan akun ini.", confirmLabel: "Hapus akun", destructive: true }))) return;
        const err = A.deleteStaffAccount(u); K.toast(err || `Akun ${u} dihapus.`, !!err);
      },
      async "st.copy"(arg) { const [u, pw] = arg.split("|"); try { await navigator.clipboard.writeText(`Username: ${u}\nKata sandi: ${pw}`); } catch (e) { /* abaikan */ } K.toast("Disalin ke clipboard."); },
    },
  });
})();
