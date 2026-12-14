/* Shared helpers for the static demo. No network, no framework. */
(function (root) {
  const KG = (root.KG = root.KG || {});

  const ICONS = {
    home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/>',
    pin: '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.2"/>',
    cal: '<path d="M7 3v3M17 3v3"/><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/>',
    user: '<circle cx="12" cy="8" r="3.2"/><path d="M5 19.2c1.4-3 3.7-4.5 7-4.5s5.6 1.5 7 4.5"/>',
    bell: '<path d="M6 9.2a6 6 0 1 1 12 0c0 6.3 2 6.3 2 6.3H4s2 0 2-6.3"/><path d="M10 18.8a2 2 0 0 0 4 0"/>',
    chat: '<path d="M6 17.2 3.5 20.5l4.4-1.6A8.2 8.2 0 1 0 6 17.2z"/>',
    chev: '<path d="m9 5 7 7-7 7"/>',
    back: '<path d="M15 5 8 12l7 7"/><path d="M8 12h11"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
    ticket: '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h11A2.5 2.5 0 0 1 20 8.5V11a2 2 0 0 0 0 4v2.5A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5V15a2 2 0 0 0 0-4z"/>',
    users: '<circle cx="9" cy="8.5" r="3"/><path d="M3.8 19c1.1-2.7 3-4 5.2-4s4.1 1.3 5.2 4"/><circle cx="17" cy="9" r="2.3"/><path d="M16 15.1c1.3-.4 2.5-.3 3.6.5 1 .8 1.6 2 1.9 3.4"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/>',
    map: '<path d="m9 4-5 2v14l5-2 6 2 5-2V4l-5 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    star: '<path d="m12 3.6 2.3 4.8 5.3.7-3.8 3.7.9 5.3L12 15.7 7.3 18.1l.9-5.3L4.4 9.1l5.3-.7z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12.5 4.2 4.2L19 7.2"/>',
    x: '<path d="m6 6 12 12M18 6 6 18"/>',
    tool: '<path d="M14.5 6.5a3.5 3.5 0 0 0-4.8 4.9L5 16.1 7.9 19l4.7-4.7a3.5 3.5 0 0 0 1.9-7.8z"/>',
    clip: '<path d="M8 4h8l1.2 2H20v14H4V6h2.8z"/><path d="m9 13 2 2 4-4"/>',
    mega: '<path d="M5 10v4l3 .8 9 3.7V6.5L8 9.2 5 10z"/><path d="M8 15.2c.3 1.8.4 2.8 1.6 3.3"/>',
    walk: '<circle cx="14" cy="5" r="1.7"/><path d="m7 21 3.2-6.2 2.2 2.1L16 21"/><path d="m10.2 14.8 2.3-4.2 4.2 2.2 2.3 2"/>',
    logout: '<path d="M10 7V5H5v14h5v-2"/><path d="M10 12h9"/><path d="m16 9 3 3-3 3"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>',
    qr: '<rect x="4" y="4" width="6" height="6" rx=".6"/><rect x="14" y="4" width="6" height="6" rx=".6"/><rect x="4" y="14" width="6" height="6" rx=".6"/><path d="M14 14h2v2h-2zM18 14h2v4h-4M14 18h2v2"/>',
    steth: '<path d="M6 4v5a4 4 0 0 0 8 0V4"/><path d="M6 4h2M12 4h2"/><path d="M10 13v1.5A3.5 3.5 0 0 0 13.5 18H16"/><circle cx="18" cy="18" r="2"/>',
    tooth: '<path d="M12 3.2c2.2 0 3.2 1.6 4.2 3.2 1 1.8.7 3 1.1 4.8.4 2-.3 3.8-1.2 5.4-.5 1-1.3 2.6-1.9 3.5-.3.5-1 .3-1.3-.4-.4-.9-.9-1.5-1.2-1.5s-.8.6-1.2 1.5c-.3.7-1 .9-1.3.4-.6-.9-1.4-2.5-1.9-3.5-.9-1.6-1.6-3.4-1.2-5.4.4-1.8.1-3 1.1-4.8C8.8 4.8 9.8 3.2 12 3.2z"/>',
  };

  const STATUS = {
    scheduled: ["Terjadwal", "info"],
    checked_in: ["Check-in", "info"],
    done: ["Selesai", "ok"],
    cancelled: ["Dibatalkan", "danger"],
    no_show: ["Tidak hadir", "danger"],
    skipped: ["Dilewati", "muted"],
    waiting: ["Menunggu", "info"],
    called: ["Dipanggil", "warn"],
    serving: ["Dilayani", "brand"],
  };

  KG.esc = function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));
  };

  KG.icon = function icon(name) {
    return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
  };

  KG.badge = function badge(status) {
    const item = STATUS[status] || [status || "—", "muted"];
    return `<span class="badge tone-${item[1]}">${KG.esc(item[0])}</span>`;
  };

  KG.statusLabel = function statusLabel(status) {
    return (STATUS[status] || [status || "—"])[0];
  };

  KG.banner = function banner(tone, title, text) {
    return `<div class="banner tone-${tone}"><p class="banner-title">${KG.esc(title)}</p><p>${KG.esc(text)}</p></div>`;
  };

  KG.greeting = function greeting(date = new Date()) {
    const h = date.getHours();
    if (h < 11) return "Selamat pagi";
    if (h < 15) return "Selamat siang";
    if (h < 18) return "Selamat sore";
    return "Selamat malam";
  };

  KG.toast = function toast(message) {
    let box = document.querySelector(".toaster");
    if (!box) {
      box = document.createElement("div");
      box.className = "toaster";
      box.setAttribute("aria-live", "polite");
      document.body.appendChild(box);
    }
    const item = document.createElement("p");
    item.className = "toast";
    item.textContent = message;
    box.appendChild(item);
    setTimeout(() => item.remove(), 3400);
  };

  KG.qrMark = function qrMark(text) {
    let hash = 2166136261;
    const cells = [];
    for (let y = 0; y < 21; y += 1) {
      for (let x = 0; x < 21; x += 1) {
        const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
        let on = false;
        if (finder) {
          const lx = x > 13 ? x - 14 : x;
          const ly = y > 13 ? y - 14 : y;
          on = lx === 0 || ly === 0 || lx === 6 || ly === 6 || (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4);
        } else {
          hash = Math.imul(hash ^ (text.charCodeAt((x + y) % text.length) + x * 13 + y), 16777619);
          on = (hash >>> 0) % 3 !== 0;
        }
        cells.push(`<i class="${on ? "on" : ""}"></i>`);
      }
    }
    return `<div class="qr" aria-hidden="true">${cells.join("")}</div>`;
  };
})(typeof window !== "undefined" ? window : globalThis);
