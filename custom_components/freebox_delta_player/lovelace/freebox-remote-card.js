/*
 * Freebox Player Delta - remote card
 * Bundled with the freebox_delta_player integration and auto-registered,
 * so no HACS front-end card is required.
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
 */

const APPS = [
  { source: "Netflix",     text: "NETFLIX", bg: "#E50914", fg: "#ffffff" },
  { source: "YouTube",     text: "YouTube", bg: "#ffffff", fg: "#ff0000" },
  { source: "Prime Video", text: "prime",   bg: "#0A2472", fg: "#ffffff" },
  { source: "Disney+",     text: "Disney+", bg: "#0E0B31", fg: "#ffffff" },
  { source: "Canal+",      text: "CANAL+",  bg: "#000000", fg: "#ffffff" },
  { source: "Molotov",     text: "Molotov", bg: "#111111", fg: "#F5C518" },
];

const ICON = {
  power: "M13 3h-2v10h2zM7.05 6.34 5.64 4.93A9 9 0 1 0 18.37 4.93l-1.42 1.41a7 7 0 1 1-9.9 0z",
  home: "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z",
  back: "M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z",
  up: "M7.4 15.4 12 10.8l4.6 4.6L18 14l-6-6-6 6z",
  down: "M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z",
  left: "M15.4 16.6 10.8 12l4.6-4.6L14 6l-6 6 6 6z",
  right: "M8.6 16.6 13.2 12 8.6 7.4 10 6l6 6-6 6z",
};
const svg = (d) => `<svg viewBox="0 0 24 24"><path fill="currentColor" d="${d}"/></svg>`;

// Non-ASCII labels as escapes.
const T = {
  needRemote: 'D\u00e9finis "remote: remote.xxx" dans la carte.',
  dash: "\u2014",            // em dash
  minus: "\u2212",           // minus sign
  chaine: "CHA\u00ceNE",     // CHAINE with circumflex I
  ret: "\u21a9",             // return arrow
  del: "\u232b",             // erase-left
  standby: "En veille",
  on: "Allum\u00e9",
  channel: "cha\u00eene",    // chaine
  play: "\u25b6 lecture",
  pause: "\u23f8 pause",
  sep: "\u00b7",             // middle dot
  cardName: "Freebox Player Delta \u2014 T\u00e9l\u00e9commande",
  cardDesc: "T\u00e9l\u00e9commande (pav\u00e9 glissable + apps) pour le Freebox Player Delta.",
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
    this._update();
  }
  getCardSize() { return 16; }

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
  _btn(tag, cls, inner, onClick) {
    const b = document.createElement(tag);
    if (cls) b.className = cls;
    b.innerHTML = inner;
    b.addEventListener("click", (e) => { e.preventDefault(); onClick(); });
    return b;
  }

  _build() {
    this._built = true;
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host{display:block}
        .card{background:var(--ha-card-background,var(--card-background-color,#202126));
          border-radius:var(--ha-card-border-radius,18px);padding:16px 16px 20px;
          color:var(--primary-text-color,#e9e9ec);box-shadow:var(--ha-card-box-shadow,0 4px 18px rgba(0,0,0,.4))}
        button{border:0;cursor:pointer;font:inherit;color:inherit}
        button:active{filter:brightness(1.25)}
        svg{width:24px;height:24px;display:block}

        .title{font-size:13px;color:var(--secondary-text-color,#9aa0a6);letter-spacing:.4px;
          text-transform:uppercase;margin:2px 2px 12px}
        .now{background:var(--secondary-background-color,#17181c);border-radius:12px;padding:12px 14px;
          display:flex;align-items:center;gap:10px;margin-bottom:14px;min-height:20px}
        .now .dot{width:9px;height:9px;border-radius:50%;background:#2ec27e;box-shadow:0 0 8px #2ec27e;flex:0 0 auto}
        .now b{font-size:15px}.now .sub{color:var(--secondary-text-color,#9aa0a6);font-size:13px}

        .apps{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px}
        .app{height:56px;border-radius:12px;font-weight:800;font-size:15px;letter-spacing:.3px}

        .icorow{display:flex;justify-content:space-around;gap:10px;margin-bottom:12px}
        .ic{width:64px;height:48px;border-radius:12px;background:var(--secondary-background-color,#2b2c31);
          color:var(--primary-text-color,#d6d7da);display:flex;align-items:center;justify-content:center}

        .pad{position:relative;width:230px;height:230px;margin:4px auto 16px;border-radius:50%;
          background:var(--secondary-background-color,#2b2c31);touch-action:none;user-select:none;-webkit-user-select:none}
        .pad.flash{box-shadow:0 0 0 3px var(--primary-color,#f5a623) inset}
        .pad .ar{position:absolute;color:var(--primary-text-color,#cdced2);pointer-events:none;opacity:.85}
        .pad .ar svg{width:28px;height:28px}
        .pad .up{top:16px;left:50%;transform:translateX(-50%)}
        .pad .dn{bottom:16px;left:50%;transform:translateX(-50%)}
        .pad .lf{left:18px;top:50%;transform:translateY(-50%)}
        .pad .rt{right:18px;top:50%;transform:translateY(-50%)}
        .pad .ok{position:absolute;inset:0;margin:auto;width:86px;height:86px;border-radius:50%;
          background:var(--ha-card-background,#17181c);display:flex;align-items:center;justify-content:center;
          font-weight:700;font-size:16px;pointer-events:none}

        .pills{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px}
        .pill{height:52px;background:var(--secondary-background-color,#2b2c31);border-radius:14px;
          display:flex;align-items:center;justify-content:space-between;padding:0 8px}
        .pill b{flex:1;text-align:center;color:var(--secondary-text-color,#9aa0a6);font-size:12px;letter-spacing:.5px;font-weight:600}
        .pill .k{width:42px;height:40px;border-radius:10px;background:var(--ha-card-background,#34353b);
          display:flex;align-items:center;justify-content:center;font-size:21px;line-height:1}

        .num{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin-bottom:14px}
        .num button{height:46px;background:var(--secondary-background-color,#2b2c31);border-radius:11px;
          font-size:17px;font-weight:600}

        .colors{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
        .colors button{height:14px;border-radius:7px}
      </style>
      <div class="card">
        <div class="title" id="title">Freebox Player Delta</div>
        <div class="now" id="now"><span class="dot"></span><b>${T.dash}</b></div>
        <div class="apps" id="apps"></div>
        <div class="icorow">
          <button class="ic" id="power">${svg(ICON.power)}</button>
          <button class="ic" id="home">${svg(ICON.home)}</button>
          <button class="ic" id="back">${svg(ICON.back)}</button>
        </div>
        <div class="pad" id="pad">
          <div class="ar up">${svg(ICON.up)}</div>
          <div class="ar dn">${svg(ICON.down)}</div>
          <div class="ar lf">${svg(ICON.left)}</div>
          <div class="ar rt">${svg(ICON.right)}</div>
          <div class="ok">OK</div>
        </div>
        <div class="pills">
          <div class="pill"><button class="k" id="voldn">${T.minus}</button><b>VOLUME</b><button class="k" id="volup">+</button></div>
          <div class="pill"><button class="k" id="chdn">${T.minus}</button><b>${T.chaine}</b><button class="k" id="chup">+</button></div>
        </div>
        <div class="num" id="num"></div>
        <div class="colors" id="colors"></div>
      </div>
    `;
    this._root = root;

    APPS.forEach((a) => {
      const el = this._btn("button", "app", a.text, () => this._app(a.source));
      el.style.background = a.bg; el.style.color = a.fg; el.title = a.source;
      root.getElementById("apps").appendChild(el);
    });

    root.getElementById("power").addEventListener("click", () => this._press("power"));
    root.getElementById("home").addEventListener("click", () => this._press("home"));
    root.getElementById("back").addEventListener("click", () => this._press("back"));
    root.getElementById("voldn").addEventListener("click", () => this._press("vol_dec"));
    root.getElementById("volup").addEventListener("click", () => this._press("vol_inc"));
    root.getElementById("chdn").addEventListener("click", () => this._press("prog_dec"));
    root.getElementById("chup").addEventListener("click", () => this._press("prog_inc"));

    const num = root.getElementById("num");
    [["1","1"],["2","2"],["3","3"],["4","4"],["5","5"],["6","6"],["7","7"],["8","8"],["9","9"],
     [T.ret,"back"],["0","0"],[T.del,"swap"]].forEach(([label, key]) =>
      num.appendChild(this._btn("button", "", label, () => this._press(key))));

    const colors = [["#e23b3b","red"],["#36b55c","green"],["#e8c53a","yellow"],["#3a74e8","blue"]];
    const ch = root.getElementById("colors");
    colors.forEach(([c, key]) => {
      const b = this._btn("button", "", "", () => this._press(key));
      b.style.background = c; ch.appendChild(b);
    });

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
        if (Math.hypot(px, py) < r.width * 0.24) key = "ok";
        else key = Math.abs(px) > Math.abs(py) ? (px > 0 ? "right" : "left") : (py > 0 ? "down" : "up");
      }
      this._press(key);
      pad.classList.add("flash");
      setTimeout(() => pad.classList.remove("flash"), 120);
    });
    pad.addEventListener("pointercancel", () => { active = false; });
  }

  _update() {
    if (!this._root || !this._hass) return;
    const cfg = this._config;
    const mp = cfg.media_player ? this._hass.states[cfg.media_player] : null;
    const rem = this._hass.states[cfg.remote];

    const titleEl = this._root.getElementById("title");
    if (cfg.name) titleEl.textContent = cfg.name;
    else if (mp && mp.attributes.friendly_name) titleEl.textContent = mp.attributes.friendly_name;

    const on = (rem && rem.state === "on") ||
      (mp && !["off", "standby", "unavailable", "unknown"].includes(mp.state));

    const now = this._root.getElementById("now");
    const dot = `<span class="dot" style="background:${on ? "#2ec27e" : "#6b7075"};box-shadow:${on ? "0 0 8px #2ec27e" : "none"}"></span>`;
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

    const power = this._root.getElementById("power");
    power.style.color = on ? "var(--primary-color,#f5a623)" : "";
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
console.info("%c FREEBOX-REMOTE-CARD ", "background:#f5a623;color:#111;border-radius:3px");
