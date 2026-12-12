/*
 * Freebox Player Delta - remote card
 * Bundled with the freebox_delta_player integration and auto-registered.
 *
 * Built strictly from the provided UI spec (day / night neumorphic tokens,
 * exact geometry). Accents use ASCII HTML entities so the card renders
 * correctly even if served without an explicit UTF-8 charset.
 *
 *   type: custom:freebox-remote-card
 *   remote: remote.freebox_player_delta_remote
 *   media_player: media_player.freebox_player_delta
 *   theme: auto            # optional: auto (default) | light | dark
 */

const APPS = [
  { source: "Free TV", cls: "", html: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1A73E8" stroke-width="2"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 20h8"/></svg><span class="lb" style="color:#1A73E8">Free&nbsp;TV</span>' },
  { source: "Netflix", cls: "", html: '<span style="color:#e50914;font-weight:800;font-size:14px;letter-spacing:.3px">NETFLIX</span>' },
  { source: "YouTube", cls: "", html: '<span style="background:#ff0000;border-radius:5px;padding:3px 5px;display:inline-flex"><svg width="16" height="11" viewBox="0 0 24 17"><path fill="#fff" d="M9.5 12.2V4.8L16 8.5z"/></svg></span><span class="lb">YouTube</span>' },
  { source: "Prime Video", cls: "", html: '<span style="display:flex;flex-direction:column;align-items:center;line-height:1.02;color:var(--prime);font-size:12px;font-weight:800">prime<span>video</span><svg width="30" height="6" viewBox="0 0 30 6" style="margin-top:1px"><path d="M1 1 Q15 7 29 1" fill="none" stroke="#00A8E1" stroke-width="1.6" stroke-linecap="round"/></svg></span>' },
  { source: "Disney+", cls: "", html: '<span style="color:var(--disney);font-weight:800;font-size:14px;font-style:italic">Disney+</span>' },
  { source: "Canal+", cls: "canal", html: '<span class="lb">CANAL+</span>' },
];

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

class FreeboxRemoteCard extends HTMLElement {
  setConfig(config) {
    if (!config.remote) throw new Error('Definis "remote: remote.xxx" dans la carte.');
    this._config = config;
    this._built = false;
  }
  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._build();
    this._applyTheme();
    this._update();
  }
  getCardSize() { return 17; }

  _press(key) {
    if (!this._hass) return;
    this._hass.callService("remote", "send_command", { entity_id: this._config.remote, command: key });
  }
  _app(source) {
    if (!this._hass || !this._config.media_player) return;
    this._hass.callService("media_player", "select_source", { entity_id: this._config.media_player, source });
  }
  _applyTheme() {
    if (!this._card) return;
    let dark;
    const mode = (this._config.theme || "auto").toLowerCase();
    if (mode === "dark") dark = true;
    else if (mode === "light") dark = false;
    else if (this._hass && this._hass.themes && typeof this._hass.themes.darkMode === "boolean") dark = this._hass.themes.darkMode;
    else dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    this._card.classList.toggle("dark", !!dark);
  }

  _build() {
    this._built = true;
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host{display:block}
        .phone{
          --surface:#E9ECF0; --btn:#EEF0F4; --tx:#2C3038; --mut:#8E95A2;
          --prime:#232F3E; --disney:#113CCF; --bd:transparent;
          --raise:-4px -4px 10px rgba(255,255,255,.90),4px 4px 10px rgba(174,180,192,.55);
          --inset:inset 2px 2px 5px rgba(174,180,192,.35),inset -2px -2px 5px rgba(255,255,255,.8);
          width:310px;max-width:100%;margin:0 auto;box-sizing:border-box;
          background:var(--surface);border-radius:38px;padding:20px 18px 24px;position:relative;overflow:hidden;
          font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:var(--tx)}
        .phone.dark{
          --surface:#1E2128; --btn:#252932; --tx:#E6E8EC; --mut:#6E7582;
          --prime:#E6E8EC; --disney:#ffffff; --bd:rgba(255,255,255,.03);
          --raise:-3px -3px 8px rgba(255,255,255,.04),5px 5px 12px rgba(0,0,0,.65);
          --inset:inset 2px 2px 6px rgba(0,0,0,.60),inset -2px -2px 5px rgba(255,255,255,.03)}
        .phone *{box-sizing:border-box}
        .soft{background:var(--btn);box-shadow:var(--raise);border:1px solid var(--bd)}
        .ins{background:var(--surface);box-shadow:var(--inset)}
        button{border:0;background:transparent;font:inherit;color:inherit;padding:0;-webkit-tap-highlight-color:transparent}
        .btn{cursor:pointer}
        .btn:active{box-shadow:var(--inset)}

        .head{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px}
        .pill{height:36px;flex:1;margin-right:12px;border-radius:999px;padding:0 14px;display:flex;align-items:center;gap:7px;
          font-size:11px;color:var(--mut);overflow:hidden;white-space:nowrap}
        .pill .dot{width:6px;height:6px;border-radius:50%;background:#27C97D;flex:none}
        .pill b{color:var(--tx);font-weight:700;font-size:11px}
        .pill svg{width:8px;height:8px;fill:var(--mut)}
        .pwr{width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none}
        .pwr svg{width:15px;height:15px;stroke:#E5A93B;fill:none;stroke-width:2;stroke-linecap:round}

        .apps{width:100%;height:44px;border-radius:999px;display:flex;align-items:center;justify-content:center;gap:10px;
          margin-bottom:20px;font-size:13px;font-weight:600;color:var(--tx)}
        .apps .ic{display:grid;grid-template-columns:repeat(2,1fr);gap:2px}
        .apps .ic i{width:5px;height:5px;border-radius:1.5px;background:#7C8492}

        .num{display:grid;grid-template-columns:repeat(3,1fr);column-gap:14px;row-gap:12px}
        .k{height:62px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:500;color:var(--tx)}
        .k svg{width:16px;height:16px;stroke:var(--tx);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
        .k.low{transform:translateY(10px)}

        .pad{width:184px;height:184px;border-radius:50%;margin:22px auto 18px;position:relative;display:flex;
          align-items:center;justify-content:center;touch-action:none;user-select:none;-webkit-user-select:none}
        .pad .ar{position:absolute;pointer-events:none}
        .pad .ar svg{width:16px;height:16px;stroke:var(--mut);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
        .pad .up{top:14px;left:50%;transform:translateX(-50%)}
        .pad .dn{bottom:14px;left:50%;transform:translateX(-50%)}
        .pad .lf{left:14px;top:50%;transform:translateY(-50%)}
        .pad .rt{right:14px;top:50%;transform:translateY(-50%)}
        .pad .ok{width:74px;height:74px;border-radius:50%;display:flex;align-items:center;justify-content:center;
          font-size:13px;font-weight:700;color:var(--tx);pointer-events:none}
        .pad .hint{position:absolute;left:50%;top:calc(50% + 42px);transform:translateX(-50%);font-size:8.5px;color:#9BA2AE;
          pointer-events:none;white-space:nowrap}

        .free{width:132px;height:46px;border-radius:999px;margin:0 auto 20px;display:flex;align-items:center;justify-content:center}
        .free svg{height:21px;width:auto;display:block}

        .ctrls{display:flex;justify-content:space-between;align-items:center;padding:0 6px;margin-bottom:18px}
        .vcap{width:54px;height:134px;border-radius:999px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:14px 0}
        .vcap .s{font-size:14px;font-weight:700;color:var(--tx)}
        .vcap .lbl{font-size:10px;letter-spacing:.5px;color:var(--mut);font-weight:700}
        .vcap .well{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:var(--tx)}
        .midc{display:flex;flex-direction:column;gap:16px;align-items:center}
        .midc .cb{width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--tx)}
        .midc .cb svg{width:15px;height:15px;stroke:var(--tx);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
        .midc .rd{width:9px;height:9px;border-radius:50%;background:var(--tx)}

        .trans{display:flex;justify-content:space-between;gap:12px}
        .tbtn{flex:1;height:40px;border-radius:999px;display:flex;align-items:center;justify-content:center;color:var(--tx)}
        .tbtn svg{width:12px;height:12px;fill:var(--tx)}

        .overlay{position:absolute;inset:0;background:rgba(0,0,0,.30);display:none;align-items:center;justify-content:center;padding:14px;z-index:5}
        .overlay.open{display:flex}
        .gal{width:100%;background:var(--surface);border-radius:28px;padding:20px}
        .galh{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px}
        .galh .t{font-size:16px;font-weight:700;color:var(--tx)}
        .galh .x{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--mut);font-size:12px}
        .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
        .tile{height:62px;border-radius:16px;display:flex;align-items:center;justify-content:center;gap:7px;font-weight:700;font-size:13px;color:var(--tx)}
        .tile .lb{color:var(--tx)}
        .tile.canal{background:#0A0A0C;box-shadow:none;border:0}
        .tile.canal .lb{color:#fff;letter-spacing:1.5px}
      </style>
      <div class="phone" id="card">
        <div class="head">
          <div class="pill soft" id="now"><span class="dot"></span><b>franceinfo</b></div>
          <button class="pwr soft btn" id="power" data-key="power"><svg viewBox="0 0 24 24"><path d="M12 3v9"/><path d="M6.6 6.6a9 9 0 1 0 10.8 0"/></svg></button>
        </div>

        <button class="apps soft btn" id="appsbtn"><span class="ic"><i></i><i></i><i></i><i></i></span><span>Applications</span></button>

        <div class="num">
          <button class="k soft btn" data-key="1">1</button><button class="k soft btn" data-key="2">2</button><button class="k soft btn" data-key="3">3</button>
          <button class="k soft btn" data-key="4">4</button><button class="k soft btn" data-key="5">5</button><button class="k soft btn" data-key="6">6</button>
          <button class="k soft btn" data-key="7">7</button><button class="k soft btn" data-key="8">8</button><button class="k soft btn" data-key="9">9</button>
          <button class="k soft btn low" data-key="back"><svg viewBox="0 0 24 24"><path d="M19 12H5M11 18l-6-6 6-6"/></svg></button>
          <button class="k soft btn" data-key="0">0</button>
          <button class="k soft btn low" data-key="epg"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><rect x="12" y="13" width="6" height="5" rx="1"/></svg></button>
        </div>

        <div class="pad soft" id="pad">
          <div class="ar up"><svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg></div>
          <div class="ar dn"><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></div>
          <div class="ar lf"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></div>
          <div class="ar rt"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></div>
          <div class="ok ins">OK</div>
          <div class="hint">tap &middot; ou glisser</div>
        </div>

        <button class="free soft btn" data-key="tv"><svg viewBox="-8 0 132 48" fill="none" stroke="#E11B22" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><g transform="skewX(-6)"><path d="M26 13C26 7 20 5 16 9 13 12 13 16 13 20L13 40"/><path d="M6 23H24"/><path d="M36 22L36 40"/><path d="M36 26C39 21 45 20 49 22"/><path d="M56 32H74C75 23 67 18 60 21 53 24 53 35 60 38 65 40 71 38 74 34"/><path d="M82 32H100C101 23 93 18 86 21 79 24 79 35 86 38 91 40 97 38 100 34"/></g></svg></button>

        <div class="ctrls">
          <div class="vcap soft">
            <button class="s btn" data-key="vol_inc">+</button>
            <span class="lbl">VOL</span>
            <button class="s btn" data-key="vol_dec">&minus;</button>
          </div>
          <div class="midc">
            <button class="cb soft btn" data-key="mute"><svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg></button>
            <button class="cb soft btn" data-key="rec"><span class="rd"></span></button>
          </div>
          <div class="vcap soft">
            <button class="s btn" data-key="prog_inc">+</button>
            <span class="lbl">CH</span>
            <button class="s btn" data-key="prog_dec">&minus;</button>
          </div>
        </div>

        <div class="trans">
          <button class="tbtn soft btn" data-key="prev"><svg viewBox="0 0 24 24"><path d="M11 6 5 12l6 6zM18 6l-6 6 6 6z"/></svg></button>
          <button class="tbtn soft btn" data-key="play"><svg viewBox="0 0 24 24"><path d="M5 5l9 7-9 7zM17 5h3v14h-3z"/></svg></button>
          <button class="tbtn soft btn" data-key="next"><svg viewBox="0 0 24 24"><path d="M13 6l6 6-6 6zM6 6l6 6-6 6z"/></svg></button>
        </div>

        <div class="overlay" id="overlay">
          <div class="gal">
            <div class="galh"><span class="t">Applications</span><button class="x soft btn" id="galx">&times;</button></div>
            <div class="grid" id="grid"></div>
          </div>
        </div>
      </div>
    `;
    this._root = root;
    this._card = root.getElementById("card");

    root.querySelectorAll("[data-key]").forEach((el) =>
      el.addEventListener("click", () => this._press(el.getAttribute("data-key"))));

    const overlay = root.getElementById("overlay");
    const grid = root.getElementById("grid");
    APPS.forEach((a) => {
      const t = document.createElement("button");
      t.className = "tile btn" + (a.cls ? " " + a.cls : " soft");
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
    const TAP = 16;
    pad.addEventListener("pointerdown", (e) => {
      active = true; sx = e.clientX; sy = e.clientY;
      try { pad.setPointerCapture(e.pointerId); } catch (_) {}
    });
    pad.addEventListener("pointerup", (e) => {
      if (!active) return;
      active = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      let key;
      if (Math.hypot(dx, dy) > TAP) {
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
    const dot = `<span class="dot" style="background:${on ? "#27C97D" : "#8a8f97"}"></span>`;
    let body = "<b>En veille</b>";
    if (on && mp) {
      const a = mp.attributes;
      const name = esc(cfg.name || a.media_title || a.source || "Allume");
      let sub = "";
      const chn = a.media_channel || a.channel_number;
      if (chn) sub += ` &middot; chaine ${esc(chn)}`;
      if (mp.state === "playing") sub += ' &middot; <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg> lecture';
      else if (mp.state === "paused") sub += " &middot; pause";
      body = `<b>${name}</b><span>${sub}</span>`;
    } else if (on) {
      body = "<b>Allume</b>";
    }
    now.innerHTML = dot + body;

    const pwr = this._root.getElementById("power");
    const psvg = pwr && pwr.querySelector("svg");
    if (psvg) psvg.style.stroke = on ? "#27C97D" : "#E11B22";
  }
}

if (!customElements.get("freebox-remote-card")) {
  customElements.define("freebox-remote-card", FreeboxRemoteCard);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "freebox-remote-card")) {
  window.customCards.push({
    type: "freebox-remote-card",
    name: "Freebox Player Delta - Telecommande",
    description: "Telecommande (pave glissable + galerie d'apps) pour le Freebox Player Delta.",
    preview: false,
  });
}
console.info("%c FREEBOX-REMOTE-CARD ", "background:#E5A93B;color:#111;border-radius:3px");
