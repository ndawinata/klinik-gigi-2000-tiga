/* Runtime UI kecil: render + DOM diff, event, dialog, snackbar, menu,
 * date picker, ripple, tombol tekan, gambar memudar, dan generator QR. */
(function (root) {
  "use strict";
  const KG = (root.KG = root.KG || {});
  const doc = document;

  // ------------------------------------------------------------ util HTML
  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (KG.esc = (s) => (s === null || s === undefined ? "" : String(s).replace(/[&<>"']/g, (c) => ESC[c])));
  const attr = (o) => Object.entries(o || {}).filter(([, v]) => v !== false && v !== null && v !== undefined).map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${esc(v)}"`)).join("");
  KG.attr = attr;
  const icon = (KG.icon = function (name, size, cls, style) {
    const cp = KG.ICON_CP[name];
    if (!cp) console.warn("icon?", name);
    return `<i class="mi${cls ? " " + cls : ""}" aria-hidden="true"${size || style ? ` style="${size ? `font-size:${size}px;` : ""}${style || ""}"` : ""}>&#x${cp || "e000"};</i>`;
  });

  // ------------------------------------------------------------ DOM diff
  function sameNode(a, b) {
    if (a.nodeType !== b.nodeType) return false;
    if (a.nodeType !== 1) return true;
    if (a.tagName !== b.tagName) return false;
    const ka = a.getAttribute("data-k"), kb = b.getAttribute("data-k");
    return ka === kb;
  }
  function syncAttrs(a, b) {
    const focused = a === doc.activeElement;
    for (const at of [...a.attributes]) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
    for (const at of [...b.attributes]) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
    const tag = a.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
      if (a.type === "checkbox" || a.type === "radio") a.checked = b.hasAttribute("checked");
      else if (!focused || a.hasAttribute("data-force")) {
        const v = tag === "TEXTAREA" ? b.textContent : b.getAttribute("value") ?? "";
        if (tag === "SELECT") { if (b.querySelector("option[selected]")) a.value = b.querySelector("option[selected]").value; }
        else if (a.value !== v) a.value = v;
      }
    }
  }
  function morphNode(a, b) {
    if (a.nodeType === 3 || a.nodeType === 8) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    syncAttrs(a, b);
    if (a.hasAttribute("data-keep")) return;
    if (a.tagName === "TEXTAREA") return;
    morphChildren(a, b);
  }
  function morphChildren(pa, pb) {
    const oldKids = [...pa.childNodes];
    const keyed = new Map();
    for (const n of oldKids) if (n.nodeType === 1 && n.hasAttribute("data-k")) keyed.set(n.tagName + "#" + n.getAttribute("data-k"), n);
    const used = new Set();
    let cursor = 0;
    const newKids = [...pb.childNodes];
    let ref = pa.firstChild;
    for (const nb of newKids) {
      let match = null;
      if (nb.nodeType === 1 && nb.hasAttribute("data-k")) {
        const m = keyed.get(nb.tagName + "#" + nb.getAttribute("data-k"));
        if (m && !used.has(m)) match = m;
      } else {
        while (cursor < oldKids.length) {
          const cand = oldKids[cursor];
          if (used.has(cand) || (cand.nodeType === 1 && cand.hasAttribute("data-k"))) { cursor++; continue; }
          if (sameNode(cand, nb)) { match = cand; cursor++; }
          break;
        }
      }
      if (match) {
        used.add(match);
        if (match !== ref) pa.insertBefore(match, ref);
        else ref = ref.nextSibling;
        morphNode(match, nb);
      } else {
        const fresh = doc.importNode(nb, true);
        pa.insertBefore(fresh, ref);
      }
    }
    for (const n of oldKids) if (!used.has(n) && n.parentNode === pa) pa.removeChild(n);
  }
  const tpl = doc.createElement("template");
  KG.morph = function (el, html) {
    tpl.innerHTML = html;
    morphChildren(el, tpl.content);
    hookImages(el);
  };
  KG.html = function (el, html) { el.innerHTML = html; hookImages(el); };

  // gambar memudar saat dimuat (fadeInFrame)
  function hookImages(el) {
    for (const img of el.querySelectorAll("img.fadeimg:not(.loaded)")) {
      if (img.complete && img.naturalWidth) img.classList.add("loaded");
      else if (!img._hooked) { img._hooked = true; img.addEventListener("load", () => img.classList.add("loaded"), { once: true }); img.addEventListener("error", () => img.classList.add("loaded", "broken"), { once: true }); }
    }
  }
  KG.hookImages = hookImages;

  // ------------------------------------------------------------ event
  // data-a="aksi" (klik), data-i="nama" (input), data-c="nama" (change),
  // data-enter="aksi" (Enter di input), data-arg="..." (argumen).
  const handlers = (KG.handlers = { a: {}, i: {}, c: {}, enter: {}, long: {} });
  KG.on = function (map) {
    for (const [k, v] of Object.entries(map.a || {})) handlers.a[k] = v;
    for (const [k, v] of Object.entries(map.i || {})) handlers.i[k] = v;
    for (const [k, v] of Object.entries(map.c || {})) handlers.c[k] = v;
    for (const [k, v] of Object.entries(map.enter || {})) handlers.enter[k] = v;
    for (const [k, v] of Object.entries(map.long || {})) handlers.long[k] = v;
  };
  let longTimer = null, longFired = false;
  doc.addEventListener("click", (e) => {
    if (longFired) { longFired = false; e.preventDefault(); e.stopPropagation(); return; }
    const el = e.target.closest("[data-a]");
    if (!el || el.disabled || el.getAttribute("aria-disabled") === "true") return;
    const fn = handlers.a[el.dataset.a];
    if (fn) { e.preventDefault(); fn(el.dataset.arg, el, e); }
  });
  doc.addEventListener("input", (e) => {
    const el = e.target.closest("[data-i]");
    if (el && handlers.i[el.dataset.i]) handlers.i[el.dataset.i](el.type === "checkbox" ? el.checked : el.value, el, e);
  });
  doc.addEventListener("change", (e) => {
    const el = e.target.closest("[data-c]");
    if (el && handlers.c[el.dataset.c]) handlers.c[el.dataset.c](el.type === "checkbox" ? el.checked : el.value, el, e);
  });
  doc.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    const el = e.target.closest("[data-enter]");
    if (el && el.tagName !== "TEXTAREA" && handlers.enter[el.dataset.enter]) { e.preventDefault(); handlers.enter[el.dataset.enter](el.value, el, e); }
  });
  doc.addEventListener("submit", (e) => e.preventDefault());

  // ripple, tekan, tekan lama
  doc.addEventListener("pointerdown", (e) => {
    const r = e.target.closest(".ink, .btn, .chip, .lt.tap, .tap");
    if (r && !r.disabled) {
      const rect = r.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2.2;
      const sp = doc.createElement("span");
      sp.className = "ink-ripple";
      sp.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - rect.left - size / 2}px;top:${e.clientY - rect.top - size / 2}px`;
      r.appendChild(sp);
      setTimeout(() => sp.remove(), 600);
    }
    const p = e.target.closest(".pressable");
    if (p && !reduceMotion()) { p.classList.add("down"); const up = () => { p.classList.remove("down"); root.removeEventListener("pointerup", up); root.removeEventListener("pointercancel", up); }; root.addEventListener("pointerup", up); root.addEventListener("pointercancel", up); }
    const l = e.target.closest("[data-long]");
    if (l) {
      clearTimeout(longTimer);
      longFired = false;
      longTimer = setTimeout(() => { longFired = true; const fn = handlers.long[l.dataset.long]; if (fn) fn(l.dataset.arg, l); }, 550);
      const cancel = () => { clearTimeout(longTimer); root.removeEventListener("pointerup", cancel); root.removeEventListener("pointermove", mv); };
      const sx = e.clientX, sy = e.clientY;
      const mv = (ev) => { if (Math.abs(ev.clientX - sx) > 8 || Math.abs(ev.clientY - sy) > 8) cancel(); };
      root.addEventListener("pointerup", cancel);
      root.addEventListener("pointermove", mv);
    }
  });
  doc.addEventListener("contextmenu", (e) => { if (e.target.closest("[data-long]")) e.preventDefault(); });
  const reduceMotion = (KG.reduceMotion = () => root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // tooltip
  let tipEl = null, tipTimer = null;
  doc.addEventListener("pointerover", (e) => {
    const t = e.target.closest("[data-tip]");
    if (!t) return;
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => {
      if (!t.isConnected) return;
      tipEl = tipEl || Object.assign(doc.createElement("div"), { className: "tooltip" });
      doc.body.appendChild(tipEl);
      tipEl.textContent = t.dataset.tip;
      const r = t.getBoundingClientRect();
      tipEl.classList.add("on");
      const w = tipEl.offsetWidth;
      tipEl.style.left = Math.max(4, Math.min(innerWidth - w - 4, r.left + r.width / 2 - w / 2)) + "px";
      tipEl.style.top = (r.bottom + 6 + 24 > innerHeight ? r.top - 30 : r.bottom + 6) + "px";
    }, 500);
    const out = () => { clearTimeout(tipTimer); if (tipEl) tipEl.classList.remove("on"); t.removeEventListener("pointerleave", out); };
    t.addEventListener("pointerleave", out);
  });
  doc.addEventListener("pointerdown", () => { clearTimeout(tipTimer); if (tipEl) tipEl.classList.remove("on"); }, true);

  // ------------------------------------------------------------ komponen markup
  const C = (KG.C = {});
  C.badge = (label, ic, tone = "neutral") => `<span class="badge t-${tone}">${icon(ic, 15)}<span class="ell">${esc(label)}</span></span>`;
  C.resBadge = (s) => C.badge(...({
    pending: ["Menunggu konfirmasi", "schedule_rounded", "warning"],
    confirmed: ["Terjadwal", "check_circle_rounded", "success"],
    rejected: ["Ditolak", "block_rounded", "danger"],
    cancelled: ["Dibatalkan", "cancel_outlined", "neutral"],
    noShow: ["Tidak hadir", "event_busy_rounded", "danger"],
    checkedIn: ["Sudah check-in", "how_to_reg_rounded", "info"],
  }[s]));
  C.queueBadge = (s) => C.badge(...({
    waiting: ["Menunggu", "hourglass_top_rounded", "info"],
    called: ["Dipanggil", "campaign_rounded", "warning"],
    inTreatment: ["Sedang dilayani", "medical_services_rounded", "info"],
    completed: ["Selesai", "check_circle_rounded", "success"],
    skipped: ["Dilewati", "redo_rounded", "neutral"],
  }[s]));
  C.banner = (o) => {
    const def = { info: "info_outline_rounded", success: "check_circle_outline_rounded", warning: "error_outline_rounded", brand: "auto_awesome_rounded" };
    const tone = o.tone || "info";
    return `<div class="banner ${tone}${o.cls ? " " + o.cls : ""}"${o.attrs || ""}>${icon(o.icon || def[tone], 22)}<div class="grow"><div class="b-title">${esc(o.title)}</div>${o.message ? `<div class="b-msg">${o.raw ? o.message : esc(o.message)}</div>` : ""}${o.footnote ? `<div class="b-foot">${esc(o.footnote)}</div>` : ""}${o.extra || ""}</div></div>`;
  };
  C.empty = (o) => `<div class="empty${o.compact ? " compact" : ""}"><div class="e-ico">${icon(o.icon)}</div><div class="e-title">${esc(o.title)}</div><div class="e-msg">${esc(o.message)}</div>${o.action ? `<button class="btn out" data-a="${o.action}"${o.arg ? ` data-arg="${esc(o.arg)}"` : ""}>${esc(o.actionLabel)}</button>` : ""}</div>`;
  C.error = (action) => C.empty({ icon: "cloud_off_rounded", title: "Data belum bisa dimuat", message: "Periksa koneksi Anda, lalu coba lagi.", action, actionLabel: "Coba lagi" });
  C.skelList = (count = 4, h = 84) => `<div class="col gap12" aria-label="Memuat data">${Array.from({ length: count }, () => `<div class="skel" style="height:${h}px;border-radius:20px"></div>`).join("")}</div>`;
  C.mockTag = (label) => `<span class="mocktag">${esc(label)}</span>`;
  C.placeholder = (label, compact) => `<span class="placeholder${compact ? " bs" : ""}">${icon("hourglass_empty_rounded", compact ? 14 : 16)}<span>${esc(label)}</span></span>`;
  C.logo = (size = 96, cls = "") => `<img class="logo ${cls}" src="assets/logo-klinik-gigi-2000-tiga.png" width="${size}" height="${size}" alt="Logo Klinik Gigi 2000 Tiga" style="width:${size}px;height:${size}px;object-fit:contain">`;
  C.headerMark = () => `<div class="brandmark">${C.logo(46)}</div>`;
  C.divider = () => `<hr class="divider">`;
  // field teks bergaya Material (OutlineInputBorder + label mengambang)
  C.field = function (o) {
    const id = o.id || "f" + Math.random().toString(36).slice(2, 8);
    const tag = o.multiline ? "textarea" : "input";
    const val = o.value ?? "";
    const common = {
      id, name: o.name, type: o.multiline ? null : o.type || "text", placeholder: o.hint || " ", inputmode: o.inputmode,
      autocomplete: o.autocomplete || "off", "data-i": o.onInput, "data-c": o.onChange, "data-enter": o.onEnter,
      "data-k": o.key, maxlength: o.maxLength, rows: o.multiline ? o.rows || 3 : null, autofocus: o.autofocus,
      "aria-invalid": o.error ? "true" : null, readonly: o.readonly, disabled: o.disabled, spellcheck: o.spellcheck === false ? "false" : null,
      autocapitalize: o.autocapitalize, "data-force": o.force,
    };
    const input = o.multiline ? `<textarea${attr(common)}>${esc(val)}</textarea>` : `<input${attr(common)} value="${esc(val)}">`;
    const cls = ["field", o.label ? "floating" : "", o.preIcon ? "has-pre" : "", o.error ? "err" : "", o.dense ? "dense" : "", o.multiline ? "textarea" : "", o.disabled ? "disabled" : "", o.cls || ""].filter(Boolean).join(" ");
    return `<div class="${cls}"${o.wrapAttrs || ""}><div class="field-box${o.dense ? " dense" : ""}">${o.preIcon ? icon(o.preIcon, 24, "pre-ico") : ""}${input}${o.label ? `<label class="flabel" for="${id}">${esc(o.label)}</label>` : ""}${o.suffix ? `<span class="suf">${o.suffix}</span>` : ""}</div>${o.error ? `<div class="helper">${esc(o.error)}</div>` : o.helper ? `<div class="helper">${esc(o.helper)}</div>` : ""}${o.maxLength && o.counter ? `<div class="counter">${String(val).length}/${o.maxLength}</div>` : ""}</div>`;
  };
  // dropdown: tampil seperti field; pilihannya lewat menu
  C.dropdown = function (o) {
    const cur = o.options.find((x) => String(x.value) === String(o.value));
    const label = cur ? cur.label : "";
    const cls = ["field", "floating", "dropdown", label ? "has-val" : "", o.preIcon ? "has-pre" : "", o.dense ? "dense" : "", o.error ? "err" : "", o.disabled ? "disabled" : ""].filter(Boolean).join(" ");
    const enc = encodeURIComponent(JSON.stringify(o.options));
    return `<div class="${cls}"${o.key ? ` data-k="${esc(o.key)}"` : ""}><button type="button" class="field-box dd-btn${o.dense ? " dense" : ""}" data-a="__dd" data-dd="${esc(o.onPick)}" data-opts="${enc}" data-val="${esc(o.value ?? "")}"${o.disabled ? " disabled" : ""} aria-haspopup="listbox">${o.preIcon ? icon(o.preIcon, 24, "pre-ico") : ""}<span class="dd-val ell">${esc(label)}</span>${o.label ? `<span class="flabel">${esc(o.label)}</span>` : ""}${icon("arrow_drop_down", 24, "sel-arrow")}</button>${o.error ? `<div class="helper">${esc(o.error)}</div>` : o.helper ? `<div class="helper">${esc(o.helper)}</div>` : ""}</div>`;
  };
  handlers.a.__dd = async (_, el) => {
    const opts = JSON.parse(decodeURIComponent(el.dataset.opts));
    const v = await KG.ui.menu(el, opts.map((x) => ({ label: x.label, value: x.value, selected: String(x.value) === el.dataset.val, disabled: x.disabled })), { matchWidth: true, over: true });
    if (v === undefined) return;
    const fn = handlers.c[el.dataset.dd];
    if (fn) fn(v, el);
  };
  C.chip = (o) => `<button type="button" class="chip${o.filter ? " filter" : ""}${o.on ? " on" : ""}${o.disabled ? " dis" : ""}" data-a="${o.action}"${o.arg !== undefined ? ` data-arg="${esc(o.arg)}"` : ""} aria-pressed="${o.on ? "true" : "false"}">${o.filter && o.on ? icon("check", 18, "chk") : o.icon ? icon(o.icon, 18) : ""}<span>${esc(o.label)}</span></button>`;
  C.seg = (o) => `<div class="seg${o.block ? " block" : ""}" role="group">${o.items.map((it) => `<button type="button" class="${String(it.value) === String(o.value) ? "on" : ""}" data-a="${o.action}" data-arg="${esc(it.value)}" aria-pressed="${String(it.value) === String(o.value)}">${String(it.value) === String(o.value) && o.showSelectedIcon !== false ? icon("check", 18) : it.icon ? icon(it.icon, 18) : ""}${it.badge || ""}<span>${esc(it.label)}</span></button>`).join("")}</div>`;
  C.sw = (o) => `<label class="sw"><input type="checkbox" role="switch"${o.on ? " checked" : ""} data-c="${o.onChange}"${o.arg !== undefined ? ` data-arg="${esc(o.arg)}"` : ""}${o.disabled ? " disabled" : ""} aria-label="${esc(o.label || "")}"><span class="trk"></span><span class="thm"></span></label>`;
  C.cbx = (o) => `<span class="cbx"><input type="checkbox"${o.on ? " checked" : ""} data-c="${o.onChange}"${o.arg !== undefined ? ` data-arg="${esc(o.arg)}"` : ""} aria-label="${esc(o.label || "")}"><span class="box"></span></span>`;

  // ------------------------------------------------------------ overlay
  const ui = (KG.ui = {});
  let snackHost = null, snackTimer = null;
  ui.snack = function (msg, o = {}) {
    snackHost = snackHost || doc.body.appendChild(Object.assign(doc.createElement("div"), { className: "snackhost" }));
    if (o.width) snackHost.style.maxWidth = ""; // diatur per pemanggil
    clearTimeout(snackTimer);
    snackHost.innerHTML = "";
    const el = doc.createElement("div");
    el.className = "snack" + (o.error ? " err" : "");
    el.setAttribute("role", "status");
    if (o.width) el.style.maxWidth = o.width + "px";
    if (o.bg) el.style.background = o.bg;
    el.innerHTML = (o.icon ? icon(o.icon, 20, "", "color:#fff") : "") + `<span class="grow">${esc(msg)}</span>`;
    snackHost.appendChild(el);
    snackTimer = setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 200); }, o.duration || 4000);
  };
  ui.hideSnack = () => { if (snackHost) snackHost.innerHTML = ""; };

  // modal dasar: html isi dialog → Promise nilai saat ditutup
  const stack = [];
  ui.modal = function (build, opts = {}) {
    return new Promise((resolve) => {
      const scrim = doc.createElement("div");
      scrim.className = "scrim" + (opts.sheet ? " sheet-scrim" : "");
      const box = doc.createElement("div");
      box.className = opts.sheet ? "sheet" : "dialog " + (opts.cls || "");
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      if (opts.width) box.style.width = opts.width + "px";
      if (opts.maxWidth) box.style.maxWidth = opts.maxWidth + "px";
      scrim.appendChild(box);
      const prevFocus = doc.activeElement;
      let done = false;
      const ctx = {
        el: box, scrim,
        close(v) {
          if (done) return;
          done = true;
          stack.splice(stack.indexOf(ctx), 1);
          scrim.classList.add("out");
          setTimeout(() => { scrim.remove(); if (prevFocus && prevFocus.focus) try { prevFocus.focus({ preventScroll: true }); } catch (e) { /* */ } }, opts.sheet ? 250 : 150);
          resolve(v);
        },
        render() { KG.morph(box, (opts.sheet ? '<div class="handle"></div><div class="s-body">' : "") + build(ctx) + (opts.sheet ? "</div>" : "")); },
      };
      stack.push(ctx);
      ctx.render();
      doc.body.appendChild(scrim);
      scrim.addEventListener("pointerdown", (e) => { if (e.target === scrim && opts.dismissible !== false) scrim._down = true; });
      scrim.addEventListener("click", (e) => { if (e.target === scrim && scrim._down && opts.dismissible !== false) ctx.close(undefined); scrim._down = false; });
      box.addEventListener("click", (e) => {
        const c = e.target.closest("[data-close]");
        if (c) { e.preventDefault(); const raw = c.dataset.close; ctx.close(raw === "" ? undefined : raw === "true" ? true : raw === "false" ? false : raw); }
      });
      const af = box.querySelector("[autofocus]") || box.querySelector("input,textarea");
      setTimeout(() => { if (af && !opts.noAutofocus) af.focus(); else box.focus?.(); }, 30);
      if (opts.onOpen) opts.onOpen(ctx);
    });
  };
  doc.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && stack.length) { const top = stack[stack.length - 1]; top.close(undefined); }
  });
  ui.top = () => stack[stack.length - 1] || null;

  // AlertDialog
  ui.alert = function (o) {
    return ui.modal(() => `${o.icon ? `<div class="d-icon">${icon(o.icon, 24, "", o.iconColor ? `color:${o.iconColor}` : "")}</div>` : ""}<div class="d-title">${esc(o.title)}</div>${o.body !== undefined ? `<div class="d-body${o.plain ? " plain" : ""}">${o.raw ? o.body : esc(o.body)}</div>` : ""}<div class="d-actions">${(o.actions || []).map((a) => `<button class="btn ${a.kind || "txt"}${a.danger ? " danger" : ""}" data-close="${esc(a.value)}"${a.style ? ` style="${a.style}"` : ""}>${esc(a.label)}</button>`).join("")}</div>`, { width: o.width, cls: o.cls });
  };
  ui.confirm = async function (o) {
    const v = await ui.alert({
      title: o.title, body: o.message, icon: o.icon, iconColor: o.destructive ? "var(--c-danger)" : "var(--c-action)",
      actions: [{ label: o.cancelLabel || "Batal", value: "false" }, { label: o.confirmLabel, value: "true", kind: "fill", style: o.destructive ? "background:var(--c-danger)" : "" }],
    });
    return v === true;
  };

  // menu (PopupMenu / DropdownMenu)
  ui.menu = function (anchor, items, o = {}) {
    return new Promise((resolve) => {
      const r = anchor.getBoundingClientRect();
      const layer = doc.createElement("div");
      layer.style.cssText = "position:fixed;inset:0;z-index:1599";
      const m = doc.createElement("div");
      m.className = "menu";
      m.setAttribute("role", "menu");
      m.innerHTML = items.map((it, i) => it.divider ? `<hr class="divider" style="margin:8px 0">` : `<div class="mitem${it.selected ? " sel" : ""}${it.disabled ? " dis" : ""}" data-i="${i}" role="menuitem" tabindex="0">${it.icon ? icon(it.icon, 24, "", it.iconColor ? `color:${it.iconColor}` : "") : ""}<span class="grow">${it.html || esc(it.label)}</span>${it.trailing || ""}</div>`).join("");
      doc.body.append(layer, m);
      const w = o.matchWidth ? r.width : Math.max(m.offsetWidth, o.minWidth || 0);
      if (o.matchWidth) m.style.width = r.width + "px";
      if (o.minWidth) m.style.minWidth = o.minWidth + "px";
      let top = o.over ? r.top : r.bottom + 4;
      const h = m.offsetHeight;
      if (o.over) { const sel = m.querySelector(".mitem.sel"); if (sel) top = r.top - sel.offsetTop + (r.height - sel.offsetHeight) / 2; }
      if (top + h > innerHeight - 8) top = Math.max(8, (o.over ? innerHeight - 8 - h : r.top - h - 4));
      if (top < 8) top = 8;
      let left = o.alignRight ? r.right - (o.matchWidth ? r.width : m.offsetWidth) : r.left;
      left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, left));
      m.style.top = top + "px";
      m.style.left = left + "px";
      const close = (v) => { layer.remove(); m.remove(); resolve(v); };
      layer.addEventListener("pointerdown", () => close(undefined));
      m.addEventListener("click", (e) => { const it = e.target.closest(".mitem"); if (!it) return; const x = items[+it.dataset.i]; if (x.keepOpen) { x.onTap && x.onTap(); return; } close(x.value); });
      m.addEventListener("keydown", (e) => { if (e.key === "Escape") close(undefined); if (e.key === "Enter") e.target.click(); });
      void w;
    });
  };

  // date picker (showDatePicker)
  ui.datePicker = function (o) {
    const D = KG.D, IdDate = KG.IdDate;
    let sel = D.dateOnly(o.initial || D.now());
    let view = D.utc(sel.getUTCFullYear(), sel.getUTCMonth() + 1, 1);
    const first = D.dateOnly(o.first), last = D.dateOnly(o.last);
    const today = D.dateOnly(D.now());
    const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    return ui.modal((ctx) => {
      const y = view.getUTCFullYear(), mo = view.getUTCMonth();
      const startDow = (D.weekday(view) + 6) % 7; // 0 = Minggu (gaya Material, Minggu di kiri)
      const days = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
      let cells = ["M", "S", "S", "R", "K", "J", "S"].map((d) => `<div class="dp-dow">${d}</div>`).join("");
      const blank = (startDow + 1) % 7;
      for (let i = 0; i < blank; i++) cells += "<div></div>";
      for (let d = 1; d <= days; d++) {
        const dt = D.utc(y, mo + 1, d);
        const dis = D.before(dt, first) || D.before(last, dt) || (o.selectable && !o.selectable(dt));
        const cls = ["dp-day", D.sameDay(dt, sel) ? "sel" : "", D.sameDay(dt, today) ? "today" : ""].join(" ");
        cells += `<button class="${cls}" data-dp="${d}"${dis ? " disabled" : ""}>${d}</button>`;
      }
      const prevOk = !D.before(D.add(view, -1), first);
      const nextOk = !D.before(last, D.utc(y, mo + 2, 1));
      ctx.el._go = (d) => { sel = D.utc(y, mo + 1, d); ctx.render(); };
      ctx.el._nav = (k) => { view = D.utc(y, mo + 1 + k, 1); ctx.render(); };
      ctx.el._sel = () => sel;
      return `<div class="dp"><div class="dp-head"><div class="dp-help">${esc(o.help || "Pilih tanggal")}</div><div class="dp-sel">${esc(`${IdDate.dayShort(sel)}, ${sel.getUTCDate()} ${IdDate.monthShort(sel)}`)}</div></div><hr class="divider"><div class="dp-nav"><div class="dp-month">${months[mo]} ${y}</div><button class="ibtn" data-nav="-1"${prevOk ? "" : " disabled"} aria-label="Bulan sebelumnya">${icon("chevron_left")}</button><button class="ibtn" data-nav="1"${nextOk ? "" : " disabled"} aria-label="Bulan berikutnya">${icon("chevron_right")}</button></div><div class="dp-grid">${cells}</div><div class="d-actions" style="padding:8px 12px 12px"><button class="btn txt" data-close="">${esc(o.cancel || "Batal")}</button><button class="btn txt" data-dpok>${esc(o.ok || "Pilih")}</button></div></div>`;
    }, {
      cls: "dpw", noAutofocus: true,
      onOpen(ctx) {
        ctx.el.addEventListener("click", (e) => {
          const d = e.target.closest("[data-dp]"); if (d) ctx.el._go(+d.dataset.dp);
          const n = e.target.closest("[data-nav]"); if (n) ctx.el._nav(+n.dataset.nav);
          if (e.target.closest("[data-dpok]")) ctx.close(ctx.el._sel());
        });
      },
    });
  };

  // ------------------------------------------------------------ QR (byte, ECC L)
  KG.qr = (function () {
    const EXP = new Array(512), LOG = new Array(256);
    let x = 1;
    for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
    const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
    function rsGen(n) { let g = [1]; for (let i = 0; i < n; i++) { const ng = new Array(g.length + 1).fill(0); for (let j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]); } g = ng; } return g; }
    function rs(data, n) { const g = rsGen(n); const res = new Array(n).fill(0); for (const d of data) { const f = d ^ res[0]; res.shift(); res.push(0); for (let i = 0; i < n; i++) res[i] ^= mul(g[i + 1], f); } return res; }
    // [ecPerBlock, blocks1, data1, blocks2, data2] untuk ECC L, versi 1–10
    const TABLE = [null, [7, 1, 19, 0, 0], [10, 1, 34, 0, 0], [15, 1, 55, 0, 0], [20, 1, 80, 0, 0], [26, 1, 108, 0, 0], [18, 2, 68, 0, 0], [20, 2, 78, 0, 0], [24, 2, 97, 0, 0], [30, 2, 116, 0, 0], [18, 2, 68, 2, 69]];
    const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
    function encode(text) {
      const bytes = [...new TextEncoder().encode(text)];
      let ver = 1;
      for (; ver <= 10; ver++) { const t = TABLE[ver]; const cap = t[1] * t[2] + t[3] * t[4]; if (4 + (ver < 10 ? 8 : 16) + bytes.length * 8 <= cap * 8) break; }
      const t = TABLE[ver];
      const cap = t[1] * t[2] + t[3] * t[4];
      const bits = [];
      const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
      put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); for (const b of bytes) put(b, 8);
      put(0, Math.min(4, cap * 8 - bits.length));
      while (bits.length % 8) bits.push(0);
      const data = [];
      for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
      for (let p = 0; data.length < cap; p++) data.push(p % 2 ? 0x11 : 0xec);
      const blocks = [], ecs = [];
      let off = 0;
      for (let b = 0; b < t[1] + t[3]; b++) { const len = b < t[1] ? t[2] : t[4]; const blk = data.slice(off, off + len); off += len; blocks.push(blk); ecs.push(rs(blk, t[0])); }
      const out = [];
      const maxLen = Math.max(...blocks.map((b) => b.length));
      for (let i = 0; i < maxLen; i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
      for (let i = 0; i < t[0]; i++) for (const e of ecs) out.push(e[i]);
      const size = ver * 4 + 17;
      const M = Array.from({ length: size }, () => new Array(size).fill(null));
      const fn = Array.from({ length: size }, () => new Array(size).fill(false));
      const set = (r, c, v) => { M[r][c] = v; fn[r][c] = true; };
      const finder = (r0, c0) => { for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) { const rr = r0 + r, cc = c0 + c; if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue; const v = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)); set(rr, cc, v); } };
      finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
      for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
      const al = ALIGN[ver];
      for (const r of al) for (const c of al) { if (fn[r][c]) continue; for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1); }
      for (let i = 0; i < 9; i++) { if (!fn[8][i]) fn[8][i] = true; if (!fn[i][8]) fn[i][8] = true; }
      for (let i = 0; i < 8; i++) { fn[8][size - 1 - i] = true; fn[size - 1 - i][8] = true; }
      set(size - 8, 8, true);
      if (ver >= 7) {
        let rem = ver; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
        const vb = (ver << 12) | rem;
        for (let i = 0; i < 18; i++) { const bit = ((vb >> i) & 1) === 1; set(Math.floor(i / 3), size - 11 + (i % 3), bit); set(size - 11 + (i % 3), Math.floor(i / 3), bit); }
      }
      const dbits = [];
      for (const b of out) for (let i = 7; i >= 0; i--) dbits.push((b >> i) & 1);
      let k = 0;
      for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
          const c = right - j; const up = ((right + 1) & 2) === 0; const r = up ? size - 1 - vert : vert;
          if (!fn[r][c]) { M[r][c] = k < dbits.length ? dbits[k] === 1 : false; k++; }
        }
      }
      const masks = [(r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0, (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0];
      function withFormat(mask) {
        const G = M.map((row) => row.slice());
        for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (!fn[r][c] && masks[mask](r, c)) G[r][c] = !G[r][c];
        const fmt0 = (1 << 3) | mask; // ECC L = 01
        let rem = fmt0; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
        const fb = ((fmt0 << 10) | rem) ^ 0x5412;
        for (let i = 0; i <= 5; i++) G[8][i] = ((fb >> i) & 1) === 1;
        G[8][7] = ((fb >> 6) & 1) === 1; G[8][8] = ((fb >> 7) & 1) === 1; G[7][8] = ((fb >> 8) & 1) === 1;
        for (let i = 9; i < 15; i++) G[14 - i][8] = ((fb >> i) & 1) === 1;
        for (let i = 0; i < 8; i++) G[size - 1 - i][8] = ((fb >> i) & 1) === 1;
        for (let i = 8; i < 15; i++) G[8][size - 15 + i] = ((fb >> i) & 1) === 1;
        G[size - 8][8] = true;
        return G;
      }
      function penalty(G) {
        let p = 0;
        for (let r = 0; r < size; r++) { let run = 1; for (let c = 1; c < size; c++) { if (G[r][c] === G[r][c - 1]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
        for (let c = 0; c < size; c++) { let run = 1; for (let r = 1; r < size; r++) { if (G[r][c] === G[r - 1][c]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
        for (let r = 0; r < size - 1; r++) for (let c = 0; c < size - 1; c++) { const v = G[r][c]; if (v === G[r][c + 1] && v === G[r + 1][c] && v === G[r + 1][c + 1]) p += 3; }
        let dark = 0; for (const row of G) for (const v of row) if (v) dark++;
        p += Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
        return p;
      }
      let best = null, bestP = Infinity;
      for (let mk = 0; mk < 8; mk++) { const G = withFormat(mk); const pp = penalty(G); if (pp < bestP) { bestP = pp; best = G; } }
      return best;
    }
    function svg(text, size, color) {
      const G = encode(text);
      const n = G.length;
      let d = "";
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (G[r][c]) d += `M${c} ${r}h1v1h-1z`;
      return `<svg class="qr" viewBox="0 0 ${n} ${n}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="Kode QR tiket" style="background:#fff"><path fill="${color || "#20283A"}" d="${d}"/></svg>`;
    }
    return { encode, svg };
  })();
})(window);
