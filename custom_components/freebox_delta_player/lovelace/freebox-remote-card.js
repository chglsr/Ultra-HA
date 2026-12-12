/*
 * Freebox Player Delta - remote card
 * Bundled with the freebox_delta_player integration and auto-registered,
 * so no HACS front-end card is required.
 *
 * Soft-UI / neumorphic design (Devialet style), adapts to the Home Assistant
 * theme (light / dark) automatically. Directional pad is tap AND swipe.
 * The "Applications" button opens an in-card gallery to launch apps on the box.
 *
 * This file is intentionally ASCII-only: all accented / special characters
 * are written as \uXXXX escapes so the card renders correctly even if the
 * script is served without an explicit UTF-8 charset.
 *
 * Minimal config:
 *   type: custom:freebox-remote-card
 *   remote: remote.freebox_player_delta_remote
 *   media_player: media_player.freebox_player_delta
 *   name: Salon            # optional header title
 *   theme: auto            # optional: auto (default) | light | dark
 */

// SVG icon paths (filled, 24x24).
const ICON = {
  power: "M13 3h-2v10h2zM7.05 6.34 5.64 4.93A9 9 0 1 0 18.37 4.93l-1.42 1.41a7 7 0 1 1-9.9 0z",
  up: "M7.4 15.4 12 10.8l4.6 4.6L18 14l-6-6-6 6z",
  down: "M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z",
  left: "M15.4 16.6 10.8 12l4.6-4.6L14 6l-6 6 6 6z",
  right: "M8.6 16.6 13.2 12 8.6 7.4 10 6l6 6-6 6z",
  back: "M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z",
  guide: "M4 5h16v3H4zM4 11h10v2H4zM4 16h16v2H4z",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  mute: "M4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73 4.27 3zM16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zM12 4 9.91 6.09 12 8.18V4z",
  prev: "M6 6h2v12H6zm3.5 6 8.5 6V6z",
  next: "M16 6h2v12h-2zM6 6v12l8.5-6z",
  playpause: "M9 16V8h2v8H9zm4 0V8l6 4z",
  tv: "M3 5h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm6 15h6v-1H9z",
};
const svg = (d, cls) => `<svg viewBox="0 0 24 24"${cls ? ` class="${cls}"` : ""}><path fill="currentColor" d="${d}"/></svg>`;

// Apps shown in the gallery. "source" must match a media_player source option.
const APPS = [
  { source: "Free TV", html: `${svg(ICON.tv, "lgic")}<span class="lb" style="color:#1a7fe0">Free TV</span>` },
  { source: "Netflix", html: `<span class="lb" style="color:#e50914;font-weight:800;letter-spacing:.5px">NETFLIX</span>` },
  { source: "YouTube", html: `<span class="ytbox"><svg viewBox="0 0 24 24"><path fill="#fff" d="M10 8.5v7l6-3.5z"/></svg></span><span class="lb">YouTube</span>` },
  { source: "Prime Video", html: `<span class="lb pv">prime<br>video</span>` },
  { source: "Disney+", html: `<span class="lb" style="font-style:italic;font-weight:800;letter-spacing:.2px">Disney+</span>` },
  { source: "Canal+", html: `<span class="lb">CANAL+</span>`, tile: "canal" },
];

// Non-ASCII labels as escapes.
const T = {
  needRemote: 'D\u00e9finis "remote: remote.xxx" dans la carte.',
  sep: "\u00b7",
  minus: "\u2212",
  channel: "cha\u00eene",
  play: "\u25b6 lecture",
  pause: "\u23f8 pause",
  standby: "En veille",
  on: "Allum\u00e9",
  hint: "tap \u00b7 ou glisser",
  apps: "Applications",
  cardName: "Freebox Player Delta \u2014 T\u00e9l\u00e9commande",
  cardDesc: "T\u00e9l\u00e9commande (pav\u00e9 glissable + galerie d'apps) pour le Freebox Player Delta.",
};

class FreeboxRemoteCard extends HTMLElement {
  setConfig(config) {
    if (!config.remote) throw new Error(T.needRemote);
    this._config = config;
    this._built = false;
  }
  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._build();
    this._applyTheme();
    this._update();
  }
  getCardSize() { return 18; }

  _press(key) {
    if (!this._hass) return;
    this._hass.callService("remote", "send_command", {
      entity_id: this._config.remote, command: key,
    });
  }
  _app(source) {
    if (!this._hass || !this._config.media_player) return;
    this._hass.callService("media_player", "select_source", {
      entity_id: this._config.media_player, source,
    });
  }
  _on(id, key) {
    this._root.getElementById(id).addEventListener("click", () => this._press(key));
  }

  _applyTheme() {
    if (!this._card) return;
    let dark;
    const mode = (this._config.theme || "auto").toLowerCase();
    if (mode === "dark") dark = true;
    else if (mode === "light") dark = false;
    else if (this._hass && this._hass.themes && typeof this._hass.themes.darkMode === "boolean")
      dark = this._hass.themes.darkMode;
    else dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    this._card.classList.toggle("dark", !!dark);
  }

  _build() {
    this._built = true;
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host{display:block}
        .card{
          --nb:#e8ebf1; --sl:#ffffff; --sd:#c5c9d2;
          --tx:#5b6472; --mut:#9aa1ad; --accent:#f0a41e;
          background:var(--nb);border-radius:28px;padding:20px 18px 22px;
          position:relative;overflow:hidden;color:var(--tx);
        }
        .card.dark{
          --nb:#1b1d23; --sl:#26282f; --sd:#0c0d11;
          --tx:#c6cbd4; --mut:#7b818d; --accent:#f0a41e;
        }
        .soft{background:var(--nb);box-shadow:6px 6px 12px var(--sd),-6px -6px 12px var(--sl)}
        .inset{box-shadow:inset 4px 4px 8px var(--sd),inset -4px -4px 8px var(--sl)}
        button{border:0;background:transparent;cursor:pointer;font:inherit;color:inherit;-webkit-tap-highlight-color:transparent}
        .soft:active{box-shadow:inset 4px 4px 8px var(--sd),inset -4px -4px 8px var(--sl)}
        svg{width:24px;height:24px;display:block}

        .head{display:flex;align-items:center;gap:12px;margin-bottom:16px}
        .now{flex:1;border-radius:22px;padding:12px 16px;display:flex;align-items:center;gap:9px;
          min-height:22px;font-size:14px}
        .now .dot{width:9px;height:9px;border-radius:50%;background:#2ec27e;box-shadow:0 0 6px #2ec27e;flex:0 0 auto}
        .now b{color:var(--tx);font-weight:700}.now .sub{color:var(--mut)}
        .pwr{width:52px;height:52px;flex:0 0 auto;border-radius:50%;display:flex;align-items:center;justify-content:center}
        .pwr svg{color:var(--accent)}

        .appsbtn{width:100%;height:58px;border-radius:24px;display:flex;align-items:center;justify-content:center;
          gap:12px;font-size:17px;font-weight:700;color:var(--tx);margin-bottom:18px}
        .appsbtn svg{width:22px;height:22px;color:var(--mut)}

        .num{display:flex;flex-direction:column;gap:14px;padding:0 6px;margin-bottom:14px}
        .num .r{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
        .k{aspect-ratio:1;border-radius:50%;display:flex;align-items:center;justify-content:center;
          font-size:21px;font-weight:600;color:var(--tx)}
        .k svg{color:var(--tx)}
        .num .r.last .k{transform:translateY(14px)}
        .num .r.last .zero{transform:none}

        .pad{position:relative;width:230px;max-width:86%;aspect-ratio:1;margin:8px auto 16px;border-radius:50%;
          touch-action:none;user-select:none;-webkit-user-select:none}
        .pad .ar{position:absolute;color:var(--mut);pointer-events:none}
        .pad .ar svg{width:22px;height:22px}
        .pad .up{top:14px;left:50%;transform:translateX(-50%)}
        .pad .dn{bottom:14px;left:50%;transform:translateX(-50%)}
        .pad .lf{left:16px;top:50%;transform:translateY(-50%)}
        .pad .rt{right:16px;top:50%;transform:translateY(-50%)}
        .pad .ok{position:absolute;inset:0;margin:auto;width:40%;height:40%;border-radius:50%;
          background:var(--nb);box-shadow:inset 4px 4px 8px var(--sd),inset -4px -4px 8px var(--sl);
          display:flex;align-items:center;justify-content:center;font-weight:700;font-size:16px;
          color:var(--tx);pointer-events:none}
        .pad .hint{position:absolute;left:50%;top:50%;transform:translate(-50%,46px);
          font-size:10px;color:var(--mut);pointer-events:none;letter-spacing:.3px;white-space:nowrap}

        .free{display:block;width:62%;margin:0 auto 18px;height:60px;border-radius:30px;
          font-style:italic;font-weight:800;font-size:26px;color:#c0392b;letter-spacing:-1px}

        .ctrls{display:grid;grid-template-columns:1fr auto 1fr;gap:14px;align-items:center;margin-bottom:16px}
        .cap{border-radius:38px;padding:10px;display:flex;flex-direction:column;align-items:center;gap:10px}
        .cap .rb{width:50px;height:50px;border-radius:50%;display:flex;align-items:center;justify-content:center;
          font-size:23px;font-weight:600;color:var(--tx);
          box-shadow:inset 3px 3px 6px var(--sd),inset -3px -3px 6px var(--sl)}
        .cap .lbl{font-size:12px;color:var(--mut);font-weight:700;letter-spacing:1px}
        .mid{display:flex;flex-direction:column;gap:12px;align-items:center}
        .circ{width:54px;height:54px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--tx)}
        .circ svg{width:22px;height:22px}
        .rec .d{width:15px;height:15px;border-radius:50%;background:var(--mut)}

        .trans{display:flex;justify-content:center;gap:18px}
        .tbtn{width:70px;height:54px;border-radius:27px;display:flex;align-items:center;justify-content:center;color:var(--tx)}

        .overlay{position:absolute;inset:0;background:rgba(0,0,0,.28);display:none;
          align-items:center;justify-content:center;padding:18px;z-index:5}
        .overlay.open{display:flex}
        .gal{width:100%;background:var(--nb);border-radius:26px;padding:18px}
        .galh{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}
        .galh span{font-size:19px;font-weight:800;color:var(--tx)}
        .galh .x{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;
          color:var(--mut);font-size:20px;line-height:1}
        .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}
        .tile{height:74px;border-radius:20px;display:flex;align-items:center;justify-content:center;
          gap:8px;font-size:18px;font-weight:700;color:var(--tx)}
        .tile .lb{color:var(--tx)}
        .tile .lgic{width:24px;height:24px;color:#1a7fe0}
        .tile .pv{text-align:center;line-height:1.05;font-size:15px;font-weight:800}
        .tile .ytbox{background:#ff0000;border-radius:6px;width:34px;height:24px;display:flex;align-items:center;justify-content:center}
        .tile .ytbox svg{width:20px;height:20px}
        .tile.canal{background:#000}
        .tile.canal .lb{color:#fff;letter-spacing:1px}
      </style>
      <div class="card" id="card">
        <div class="head">
          <div class="now soft" id="now"><span class="dot"></span><b>${T.sep}</b></div>
          <button class="pwr soft" id="power">${svg(ICON.power)}</button>
        </div>

        <button class="appsbtn soft" id="appsbtn">${svg(ICON.grid)}<span>${T.apps}</span></button>

        <div class="num" id="num"></div>

        <div class="pad soft" id="pad">
          <div class="ar up">${svg(ICON.up)}</div>
          <div class="ar dn">${svg(ICON.down)}</div>
          <div class="ar lf">${svg(ICON.left)}</div>
          <div class="ar rt">${svg(ICON.right)}</div>
          <div class="ok">OK</div>
          <div class="hint">${T.hint}</div>
        </div>

        <button class="free soft" id="free">free</button>

        <div class="ctrls">
          <div class="cap soft">
            <button class="rb" id="volup">+</button>
            <span class="lbl">VOL</span>
            <button class="rb" id="voldn">${T.minus}</button>
          </div>
          <div class="mid">
            <button class="circ soft" id="mute">${svg(ICON.mute)}</button>
            <button class="circ rec soft" id="rec"><span class="d"></span></button>
          </div>
          <div class="cap soft">
            <button class="rb" id="chup">+</button>
            <span class="lbl">CH</span>
            <button class="rb" id="chdn">${T.minus}</button>
          </div>
        </div>

        <div class="trans">
          <button class="tbtn soft" id="prev">${svg(ICON.prev)}</button>
          <button class="tbtn soft" id="playpause">${svg(ICON.playpause)}</button>
          <button class="tbtn soft" id="next">${svg(ICON.next)}</button>
        </div>

        <div class="overlay" id="overlay">
          <div class="gal soft">
            <div class="galh"><span>${T.apps}</span><button class="x soft" id="galx">\u00d7</button></div>
            <div class="grid" id="grid"></div>
          </div>
        </div>
      </div>
    `;
    this._root = root;
    this._card = root.getElementById("card");

    // numpad 1-9 then last row: back / 0 / guide (back & guide dropped lower)
    const num = root.getElementById("num");
    const rows = [["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"]];
    rows.forEach((row) => {
      const r = document.createElement("div");
      r.className = "r";
      row.forEach((d) => {
        const b = document.createElement("button");
        b.className = "k soft";
        b.textContent = d;
        b.addEventListener("click", () => this._press(d));
        r.appendChild(b);
      });
      num.appendChild(r);
    });
    const last = document.createElement("div");
    last.className = "r last";
    const mk = (inner, key, extra) => {
      const b = document.createElement("button");
      b.className = "k soft" + (extra ? " " + extra : "");
      b.innerHTML = inner;
      b.addEventListener("click", () => this._press(key));
      return b;
    };
    last.appendChild(mk(svg(ICON.back), "back"));
    last.appendChild(mk("0", "0", "zero"));
    last.appendChild(mk(svg(ICON.guide), "epg"));
    num.appendChild(last);

    // simple bindings
    this._on("power", "power");
    this._on("free", "tv");
    this._on("volup", "vol_inc");
    this._on("voldn", "vol_dec");
    this._on("chup", "prog_inc");
    this._on("chdn", "prog_dec");
    this._on("mute", "mute");
    this._on("rec", "rec");
    this._on("prev", "prev");
    this._on("playpause", "play");
    this._on("next", "next");

    // gallery
    const overlay = root.getElementById("overlay");
    const grid = root.getElementById("grid");
    APPS.forEach((a) => {
      const t = document.createElement("button");
      t.className = "tile soft" + (a.tile ? " " + a.tile : "");
      t.innerHTML = a.html;
      t.addEventListener("click", () => { this._app(a.source); overlay.classList.remove("open"); });
      grid.appendChild(t);
    });
    root.getElementById("appsbtn").addEventListener("click", () => overlay.classList.add("open"));
    root.getElementById("galx").addEventListener("click", () => overlay.classList.remove("open"));
    overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.classList.remove("open"); });

    this._setupPad(root.getElementById("pad"));
  }

  _setupPad(pad) {
    let sx = 0, sy = 0, active = false;
    const TAP = 18;
    pad.addEventListener("pointerdown", (e) => {
      active = true; sx = e.clientX; sy = e.clientY;
      try { pad.setPointerCapture(e.pointerId); } catch (_) {}
    });
    pad.addEventListener("pointerup", (e) => {
      if (!active) return;
      active = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      const moved = Math.hypot(dx, dy);
      let key;
      if (moved > TAP) {
        key = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      } else {
        const r = pad.getBoundingClientRect();
        const px = e.clientX - (r.left + r.width / 2);
        const py = e.clientY - (r.top + r.height / 2);
        if (Math.hypot(px, py) < r.width * 0.22) key = "ok";
        else key = Math.abs(px) > Math.abs(py) ? (px > 0 ? "right" : "left") : (py > 0 ? "down" : "up");
      }
      this._press(key);
    });
    pad.addEventListener("pointercancel", () => { active = false; });
  }

  _update() {
    if (!this._root || !this._hass) return;
    const cfg = this._config;
    const mp = cfg.media_player ? this._hass.states[cfg.media_player] : null;
    const rem = this._hass.states[cfg.remote];

    const on = (rem && rem.state === "on") ||
      (mp && !["off", "standby", "unavailable", "unknown"].includes(mp.state));

    const now = this._root.getElementById("now");
    const dot = `<span class="dot" style="background:${on ? "#2ec27e" : "#8a8f97"};box-shadow:${on ? "0 0 6px #2ec27e" : "none"}"></span>`;
    let body = `<b>${T.standby}</b>`;
    if (on && mp) {
      const a = mp.attributes;
      const name = a.media_title || a.source || T.on;
      const parts = [];
      const chn = a.media_channel || a.channel_number;
      if (chn) parts.push(`${T.channel} ${chn}`);
      if (mp.state === "playing") parts.push(T.play);
      else if (mp.state === "paused") parts.push(T.pause);
      body = `<b>${name}</b>` + (parts.length ? `<span class="sub"> ${T.sep} ${parts.join(` ${T.sep} `)}</span>` : "");
    } else if (on) {
      body = `<b>${T.on}</b>`;
    }
    now.innerHTML = dot + body;

    if (cfg.name) {
      // keep status content; name is not shown as a separate title in this layout
    }
    const power = this._root.getElementById("power");
    power.style.color = on ? "var(--accent)" : "var(--mut)";
  }
}

if (!customElements.get("freebox-remote-card")) {
  customElements.define("freebox-remote-card", FreeboxRemoteCard);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "freebox-remote-card")) {
  window.customCards.push({
    type: "freebox-remote-card",
    name: T.cardName,
    description: T.cardDesc,
    preview: false,
  });
}
console.info("%c FREEBOX-REMOTE-CARD ", "background:#f0a41e;color:#111;border-radius:3px");
