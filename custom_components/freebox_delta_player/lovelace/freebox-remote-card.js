/*
 * Freebox Player Delta — remote card
 * Bundled with the freebox_delta_player integration and auto-registered,
 * so no HACS front-end card is required.
 *
 * Minimal config:
 *   type: custom:freebox-remote-card
 *   remote: remote.freebox_player_delta_remote
 *   media_player: media_player.freebox_player_delta
 */

const APPS = [
  { source: "Netflix",     bg: "#E50914", svg: '<path fill="#fff" d="m5.4 0 8.35 23.6c2.35.06 4.86.4 4.86.4L10.11 0zm8.49 0v9.17l4.71 13.33V0zM5.4 1.5V24c1.87-.22 2.81-.31 4.71-.4V14.83z"/>' },
  { source: "YouTube",     bg: "#FF0000", svg: '<path fill="#fff" d="M23.5 6.2a3 3 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3 3 0 0 0 .5 6.2C0 8.07 0 12 0 12s0 3.93.5 5.81a3 3 0 0 0 2.12 2.14c1.87.5 9.38.5 9.38.5s7.5 0 9.38-.5a3 3 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.8zM9.55 15.57V8.43L15.82 12z"/>' },
  { source: "Prime Video", bg: "#1399FF", text: "prime<br><b>video</b>" },
  { source: "Disney+",     bg: "#0B1E6B", text: "<i>Disney</i>+" },
  { source: "Canal+",      bg: "#000000", text: "CANAL+" },
  { source: "Molotov",     bg: "#171033", text: 'molotov<span style="color:#FF2D6F">.</span>' },
];

const ICON = {
  power: 'M13 3h-2v10h2zM7.05 6.34 5.64 4.93A9 9 0 1 0 18.37 4.93l-1.42 1.41a7 7 0 1 1-9.9 0z',
  home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z',
  up: 'M7.4 15.4 12 10.8l4.6 4.6L18 14l-6-6-6 6z',
  down: 'M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z',
  left: 'M15.4 16.6 10.8 12l4.6-4.6L14 6l-6 6 6 6z',
  right: 'M8.6 16.6 13.2 12 8.6 7.4 10 6l6 6-6 6z',
  volup: 'M14 3.23v2.06a7 7 0 0 1 0 13.42v2.06a9 9 0 0 0 0-17.54zM3 9v6h4l5 5V4L7 9zm13 3a4 4 0 0 0-2.5-3.7v7.4A4 4 0 0 0 16 12z',
  voldown: 'M3 9v6h4l5 5V4L7 9zm11 3a4 4 0 0 0-2.5-3.7v7.4A4 4 0 0 0 14 12z',
  mute: 'M16.5 12A4.5 4.5 0 0 0 14 8v2.18l2.45 2.45A4.5 4.5 0 0 0 16.5 12zM3 9v6h4l5 5v-6.73l4.25 4.25A6.9 6.9 0 0 1 14 18.7v2.06A9 9 0 0 0 19.73 18l1.54 1.54L22.54 18 4.27 -0.27.. ',
  guide: 'M21 3H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM7 9H5V7h2zm12 8H9v-2h10zm0-4H9v-2h10zm0-4H9V7h10z',
  play: 'M8 5v14l11-7z',
  pause: 'M6 5h4v14H6zm8 0h4v14h-4z',
  prev: 'M6 6h2v12H6zm3.5 6 8.5 6V6z',
  next: 'M16 6h2v12h-2zM6 18l8.5-6L6 6z',
  rec: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 15a5 5 0 1 1 0-10 5 5 0 0 1 0 10z',
  info: 'M11 9h2V7h-2zm1 13A10 10 0 1 1 12 2a10 10 0 0 1 0 20zm-1-5h2v-6h-2z',
};
// Fix the mute glyph (keep it simple).
ICON.mute = 'M7 9v6h4l5 5V4l-5 5zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z';

const svg = (d, color) =>
  `<svg viewBox="0 0 24 24"><path fill="${color || "currentColor"}" d="${d}"/></svg>`;

class FreeboxRemoteCard extends HTMLElement {
  setConfig(config) {
    if (!config.remote) throw new Error('Définis "remote: remote.xxx" dans la carte.');
    this._config = config;
    this._built = false;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._build();
    this._update();
  }

  getCardSize() { return 14; }

  _press(key) {
    this._hass.callService("remote", "send_command", {
      entity_id: this._config.remote,
      command: key,
    });
  }

  _app(source) {
    const mp = this._config.media_player;
    if (!mp) return;
    this._hass.callService("media_player", "select_source", {
      entity_id: mp,
      source,
    });
  }

  _volume(level) {
    const mp = this._config.media_player;
    if (!mp) return;
    this._hass.callService("media_player", "volume_set", {
      entity_id: mp,
      volume_level: level,
    });
  }

  _btn(cls, inner, onClick, title) {
    const b = document.createElement("button");
    b.className = cls;
    b.innerHTML = inner;
    if (title) b.title = title;
    b.addEventListener("click", (e) => { e.preventDefault(); onClick(); });
    return b;
  }

  _build() {
    const root = this.attachShadow ? (this.shadowRoot || this.attachShadow({ mode: "open" }) ) : this;
    root.innerHTML = `
      <style>
        :host{display:block}
        .card{background:var(--ha-card-background,var(--card-background-color,#202126));
          border-radius:var(--ha-card-border-radius,16px);padding:14px;color:var(--primary-text-color,#e9e9ec);
          box-shadow:var(--ha-card-box-shadow,0 2px 8px rgba(0,0,0,.25))}
        .top{display:flex;align-items:center;gap:10px;margin-bottom:10px}
        .top .t{flex:1}.top .t b{font-size:15px}.top .t span{display:block;font-size:12px;color:var(--secondary-text-color,#9aa0a6)}
        button{border:0;background:var(--secondary-background-color,#2b2c31);color:var(--primary-text-color,#e9e9ec);
          border-radius:12px;cursor:pointer;display:flex;align-items:center;justify-content:center;font:inherit}
        button:active{filter:brightness(1.3)}
        svg{width:24px;height:24px}
        .icon{height:46px}
        .round{width:46px;height:46px;border-radius:50%;flex:0 0 auto}
        .vol{display:flex;align-items:center;gap:10px;margin:8px 0 12px}
        .vol input{flex:1;accent-color:var(--primary-color,#f5a623)}
        .grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin-bottom:9px}
        .apps{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin:4px 0 12px}
        .app{height:52px;border-radius:12px;font-weight:800;font-size:14px;line-height:1.05;text-align:center;color:#fff;overflow:hidden}
        .app svg{width:42%;height:42%}
        .pad{position:relative;height:210px;border-radius:18px;background:var(--secondary-background-color,#2b2c31);
          margin:4px 0 12px;touch-action:none;user-select:none;overflow:hidden}
        .pad .hint{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
          color:var(--secondary-text-color,#9aa0a6);font-weight:700;letter-spacing:.5px;pointer-events:none}
        .pad .ar{position:absolute;color:var(--secondary-text-color,#80868b);opacity:.6;pointer-events:none}
        .pad .ar svg{width:22px;height:22px}
        .pad .up{top:8px;left:50%;transform:translateX(-50%)}.pad .dn{bottom:8px;left:50%;transform:translateX(-50%)}
        .pad .lf{left:8px;top:50%;transform:translateY(-50%)}.pad .rt{right:8px;top:50%;transform:translateY(-50%)}
        .pad.flash{outline:2px solid var(--primary-color,#f5a623)}
        .colors{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
        .colors button{height:34px}.dot{width:16px;height:16px;border-radius:50%}
        .num button{height:42px;font-size:17px;font-weight:600}
      </style>
      <div class="card">
        <div class="top">
          <div class="t"><b id="name">Freebox Player Delta</b><span id="now">—</span></div>
          <button class="round" id="power" title="Marche/Arrêt">${svg(ICON.power)}</button>
        </div>
        <div class="vol">
          <button class="round" id="mute" title="Sourdine">${svg(ICON.mute)}</button>
          <input id="vol" type="range" min="0" max="100" value="0">
          <span id="volv" style="width:34px;text-align:right;font-size:12px;color:var(--secondary-text-color,#9aa0a6)">—</span>
        </div>

        <div class="pad" id="pad">
          <div class="ar up">${svg(ICON.up)}</div>
          <div class="ar dn">${svg(ICON.down)}</div>
          <div class="ar lf">${svg(ICON.left)}</div>
          <div class="ar rt">${svg(ICON.right)}</div>
          <div class="hint">OK · glisser pour naviguer</div>
        </div>

        <div class="grid3" id="nav"></div>
        <div class="grid3" id="chan"></div>
        <div class="grid3" id="trans"></div>
        <div class="apps" id="apps"></div>
        <div class="grid3 num" id="num1"></div>
        <div class="grid3 num" id="num2"></div>
        <div class="grid3 num" id="num3"></div>
        <div class="grid3 num" id="num4"></div>
        <div class="colors" id="colors"></div>
      </div>
    `;
    this._root = root;

    root.getElementById("power").addEventListener("click", () => this._press("power"));
    root.getElementById("mute").addEventListener("click", () => this._press("mute"));
    const vol = root.getElementById("vol");
    vol.addEventListener("change", () => this._volume(Number(vol.value) / 100));

    const add = (id, defs) => {
      const host = root.getElementById(id);
      defs.forEach(([cls, inner, key]) =>
        host.appendChild(this._btn(cls, inner, () => this._press(key))));
    };
    add("nav", [["icon", svg(ICON.home), "home"], ["icon", svg(ICON.guide), "epg"], ["icon", svg(ICON.back), "back"]]);
    add("chan", [["icon", svg(ICON.voldown), "prog_dec"], ["icon", svg(ICON.guide), "list"], ["icon", svg(ICON.volup), "prog_inc"]]);
    // channel row: use CH labels for clarity
    root.getElementById("chan").children[0].innerHTML = "CH −";
    root.getElementById("chan").children[1].innerHTML = "Liste";
    root.getElementById("chan").children[2].innerHTML = "CH +";
    root.getElementById("chan").children[0].onclick = () => this._press("prog_dec");
    root.getElementById("chan").children[1].onclick = () => this._press("list");
    root.getElementById("chan").children[2].onclick = () => this._press("prog_inc");

    add("trans", [["icon", svg(ICON.prev), "prev"], ["icon", this._playInner(), "play"], ["icon", svg(ICON.next), "next"]]);
    this._playBtn = root.getElementById("trans").children[1];

    // Apps
    const appsHost = root.getElementById("apps");
    APPS.forEach((a) => {
      const el = document.createElement("button");
      el.className = "app";
      el.style.background = a.bg;
      el.innerHTML = a.svg ? `<svg viewBox="0 0 24 24">${a.svg}</svg>` : a.text;
      el.title = a.source;
      el.addEventListener("click", () => this._app(a.source));
      appsHost.appendChild(el);
    });

    // Numbers
    const nums = [["1","2","3"],["4","5","6"],["7","8","9"],["↩","0","i"]];
    nums.forEach((rowv, i) => {
      const host = root.getElementById("num" + (i + 1));
      rowv.forEach((label) => {
        let key = label, txt = label;
        if (label === "↩") { key = "back"; }
        else if (label === "i") { key = "info"; }
        host.appendChild(this._btn("", txt, () => this._press(key)));
      });
    });

    // Colors
    const colors = [["#e23b3b","red"],["#36b55c","green"],["#e8c53a","yellow"],["#3a74e8","blue"]];
    const ch = root.getElementById("colors");
    colors.forEach(([c, key]) =>
      ch.appendChild(this._btn("", `<span class="dot" style="background:${c}"></span>`, () => this._press(key))));

    this._setupPad(root.getElementById("pad"));
  }

  _playInner() { return svg(ICON.play); }

  _setupPad(pad) {
    let sx = 0, sy = 0, t0 = 0, active = false;
    const TAP = 16;
    pad.addEventListener("pointerdown", (e) => {
      active = true; sx = e.clientX; sy = e.clientY; t0 = Date.now();
      pad.setPointerCapture(e.pointerId);
    });
    pad.addEventListener("pointerup", (e) => {
      if (!active) return;
      active = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      const adx = Math.abs(dx), ady = Math.abs(dy);
      let key;
      if (adx < TAP && ady < TAP) key = "ok";
      else if (adx > ady) key = dx > 0 ? "right" : "left";
      else key = dy > 0 ? "down" : "up";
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

    const nameEl = this._root.getElementById("name");
    const nowEl = this._root.getElementById("now");
    if (cfg.name) nameEl.textContent = cfg.name;
    else if (mp && mp.attributes.friendly_name) nameEl.textContent = mp.attributes.friendly_name;

    // Now playing
    let now = "—";
    if (mp) {
      const a = mp.attributes;
      const parts = [];
      if (a.source) parts.push(a.source);
      if (a.media_title && a.media_title !== a.source) parts.push(a.media_title);
      if (mp.state === "off" || mp.state === "standby") now = "En veille";
      else if (parts.length) now = parts.join(" · ");
      else if (mp.state === "playing") now = "Lecture en cours";
      else now = mp.state;
    } else if (rem) {
      now = rem.state === "on" ? "Allumé" : "En veille";
    }
    nowEl.textContent = now;

    // Power highlight
    const on = (rem && rem.state === "on") || (mp && !["off", "standby", "unavailable"].includes(mp.state));
    const powerBtn = this._root.getElementById("power");
    powerBtn.style.color = on ? "var(--primary-color,#f5a623)" : "";

    // Volume
    const vol = this._root.getElementById("vol");
    const volv = this._root.getElementById("volv");
    if (mp && typeof mp.attributes.volume_level === "number") {
      const pct = Math.round(mp.attributes.volume_level * 100);
      if (document.activeElement !== vol) vol.value = pct;
      volv.textContent = pct + "%";
    }
    const muted = mp && mp.attributes.is_volume_muted;
    this._root.getElementById("mute").style.color = muted ? "var(--primary-color,#f5a623)" : "";

    // Play/pause glyph
    if (this._playBtn) {
      this._playBtn.innerHTML = (mp && mp.state === "playing") ? svg(ICON.pause) : svg(ICON.play);
    }
  }
}

if (!customElements.get("freebox-remote-card")) {
  customElements.define("freebox-remote-card", FreeboxRemoteCard);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "freebox-remote-card")) {
  window.customCards.push({
    type: "freebox-remote-card",
    name: "Freebox Player Delta — Télécommande",
    description: "Télécommande (touchpad glissable + apps) pour le Freebox Player Delta.",
    preview: false,
  });
}
console.info("%c FREEBOX-REMOTE-CARD ", "background:#f5a623;color:#111;border-radius:3px");
