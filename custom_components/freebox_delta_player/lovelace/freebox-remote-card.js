/*
 * Freebox Player Delta - remote card
 * Bundled with the freebox_delta_player integration and auto-registered,
 * so no HACS front-end card is required.
 *
 * The markup/CSS below is a faithful copy of the approved mock-up, so the
 * card looks pixel-for-pixel like the design. It only adds the wiring:
 * every control sends a remote key or launches an app, the pad is tap AND
 * swipe, and the "Applications" button opens an in-card gallery.
 *
 * Accents use HTML entities (plain ASCII in the source), so the card renders
 * correctly even if the script is served without an explicit UTF-8 charset.
 *
 * Minimal config:
 *   type: custom:freebox-remote-card
 *   remote: remote.freebox_player_delta_remote
 *   media_player: media_player.freebox_player_delta
 *   name: Salon            # optional header title
 *   theme: auto            # optional: auto (default) | light | dark
 */

// Apps shown in the gallery. "source" must match a media_player source option.
const APPS = [
  { source: "Free TV", cls: "", html: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1a7fe0" stroke-width="2"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 20h8"/></svg><span class="lb" style="color:#1a7fe0">&nbsp;Free&nbsp;TV</span>' },
  { source: "Netflix", cls: "", html: '<span class="lb" style="color:#e50914">NETFLIX</span>' },
  { source: "YouTube", cls: "", html: '<span style="display:inline-flex;align-items:center;gap:6px"><span style="background:#ff0000;border-radius:6px;padding:3px 6px;display:inline-flex"><svg width="18" height="12" viewBox="0 0 24 17"><path fill="#fff" d="M9.5 12.2V4.8L16 8.5z"/></svg></span><span class="lb">YouTube</span></span>' },
  { source: "Prime Video", cls: "", html: '<span class="lb" style="display:flex;flex-direction:column;line-height:1;align-items:center"><span style="font-size:15px">prime</span><span style="font-size:17px">video</span></span>' },
  { source: "Disney+", cls: "", html: '<span class="lb" style="font-style:italic">Disney+</span>' },
  { source: "Canal+", cls: "canal", html: '<div class="canalbox">CANAL+</div>' },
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
  getCardSize() { return 18; }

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
          --bg:#e8ebf1; --sh1:#c5c9d2; --sh2:#ffffff; --tx:#5b6472; --mut:#9aa1ad; --accent:#f0a41e;
          width:100%;max-width:420px;margin:0 auto;background:var(--bg);border-radius:30px;padding:22px;
          display:flex;flex-direction:column;gap:18px;position:relative;overflow:hidden;
          font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;box-sizing:border-box}
        .phone.dark{--bg:#1b1d23; --sh1:#0c0d11; --sh2:#26282f; --tx:#c6cbd4; --mut:#7b818d}
        .phone *{box-sizing:border-box}
        .soft{background:var(--bg);box-shadow:6px 6px 12px var(--sh1),-6px -6px 12px var(--sh2)}
        .inset{box-shadow:inset 4px 4px 8px var(--sh1),inset -4px -4px 8px var(--sh2)}
        button{border:0;background:transparent;font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
        .btn{cursor:pointer}
        .btn:active{box-shadow:inset 4px 4px 8px var(--sh1),inset -4px -4px 8px var(--sh2)}

        .head{display:flex;align-items:center;gap:12px}
        .pill{flex:1;border-radius:24px;padding:13px 18px;display:flex;align-items:center;gap:8px;color:var(--tx);font-size:14px;min-height:22px}
        .pill .dot{width:9px;height:9px;border-radius:50%;background:#2ec27e;box-shadow:0 0 6px #2ec27e;flex:none}
        .pill b{color:var(--tx)}.pill .m{color:var(--mut)}
        .pwr{width:54px;height:54px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none}
        .pwr svg{width:24px;height:24px;stroke:var(--accent);fill:none;stroke-width:2;stroke-linecap:round}

        .appsbtn{width:100%;height:62px;border-radius:26px;display:flex;align-items:center;justify-content:center;gap:12px;color:var(--tx);font-size:18px;font-weight:700}
        .appsbtn .ic{width:28px;height:28px;display:grid;grid-template-columns:repeat(2,1fr);gap:4px}
        .appsbtn .ic i{background:var(--mut);border-radius:3px}

        .num{display:flex;flex-direction:column;gap:14px;padding:0 14px}
        .num .r{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
        .k{aspect-ratio:1;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:22px;color:var(--tx);font-weight:500}
        .k svg{width:24px;height:24px;stroke:var(--tx);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
        .num .last .k{transform:translateY(14px)}
        .num .last .zero{transform:none}

        .pad{width:230px;max-width:72%;aspect-ratio:1;margin:6px auto;border-radius:50%;position:relative;
          display:flex;align-items:center;justify-content:center;touch-action:none;user-select:none;-webkit-user-select:none}
        .pad .ok{width:40%;height:40%;border-radius:50%;display:flex;align-items:center;justify-content:center;
          color:var(--tx);font-weight:700;font-size:17px;letter-spacing:.5px;pointer-events:none}
        .pad .ar{position:absolute;display:flex;pointer-events:none}
        .pad .ar svg{width:24px;height:24px;stroke:var(--mut);fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
        .pad .up{top:16px;left:50%;transform:translateX(-50%)}.pad .dn{bottom:16px;left:50%;transform:translateX(-50%)}
        .pad .lf{left:18px;top:50%;transform:translateY(-50%)}.pad .rt{right:18px;top:50%;transform:translateY(-50%)}
        .pad .hint{position:absolute;bottom:50%;left:50%;transform:translate(-50%,46px);font-size:10px;color:var(--mut);letter-spacing:.3px;pointer-events:none;white-space:nowrap}

        .round2{display:flex;justify-content:center;gap:40px}
        .rbtn{width:84px;height:84px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--tx)}
        .rbtn svg{width:28px;height:28px;stroke:var(--tx);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
        .free{font-style:italic;font-weight:800;font-size:26px;color:#c0392b;letter-spacing:-1px}

        .ctrls{display:grid;grid-template-columns:1fr auto 1fr;gap:16px;align-items:center}
        .cap2{border-radius:40px;padding:12px;display:flex;flex-direction:column;align-items:center;gap:12px}
        .cap2 .rb{width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:24px;color:var(--tx);font-weight:600}
        .cap2 .lbl{font-size:13px;color:var(--mut);font-weight:700;letter-spacing:1px}
        .mid{display:flex;flex-direction:column;gap:14px;align-items:center}
        .circ{width:60px;height:60px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--tx)}
        .circ svg{width:24px;height:24px;stroke:var(--tx);fill:none;stroke-width:2;stroke-linecap:round}
        .rec .d{width:16px;height:16px;border-radius:50%;background:var(--mut)}

        .trans{display:flex;justify-content:center;gap:20px}
        .tbtn{width:72px;height:56px;border-radius:28px;display:flex;align-items:center;justify-content:center}
        .tbtn svg{width:24px;height:24px;fill:var(--tx)}

        .overlay{position:absolute;inset:0;background:rgba(0,0,0,.28);display:none;align-items:center;justify-content:center;padding:16px;z-index:5}
        .overlay.open{display:flex}
        .gal{width:100%;background:var(--bg);border-radius:30px;padding:22px;display:flex;flex-direction:column;gap:16px}
        .galh{display:flex;align-items:center;justify-content:space-between;color:var(--tx);font-size:20px;font-weight:800}
        .galh .x{width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--mut);font-size:20px}
        .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}
        .tile{height:84px;border-radius:22px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:19px;color:var(--tx)}
        .tile .lb{color:var(--tx)}
        .tile.canal{box-shadow:none;background:transparent;padding:0}
        .canalbox{background:#000;color:#fff;width:100%;height:100%;border-radius:22px;display:flex;align-items:center;justify-content:center;letter-spacing:1px;box-shadow:6px 6px 12px var(--sh1),-6px -6px 12px var(--sh2)}
      </style>
      <div class="phone" id="card">
        <div class="head">
          <div class="pill soft" id="now"><span class="dot"></span><b>&middot;</b></div>
          <button class="pwr soft btn" data-key="power"><svg viewBox="0 0 24 24"><path d="M12 3v9"/><path d="M6.6 6.6a9 9 0 1 0 10.8 0"/></svg></button>
        </div>

        <button class="appsbtn soft btn" id="appsbtn"><span class="ic"><i></i><i></i><i></i><i></i></span>Applications</button>

        <div class="num">
          <div class="r"><button class="k soft btn" data-key="1">1</button><button class="k soft btn" data-key="2">2</button><button class="k soft btn" data-key="3">3</button></div>
          <div class="r"><button class="k soft btn" data-key="4">4</button><button class="k soft btn" data-key="5">5</button><button class="k soft btn" data-key="6">6</button></div>
          <div class="r"><button class="k soft btn" data-key="7">7</button><button class="k soft btn" data-key="8">8</button><button class="k soft btn" data-key="9">9</button></div>
          <div class="r last">
            <button class="k soft btn" data-key="back"><svg viewBox="0 0 24 24"><path d="M19 12H5M11 18l-6-6 6-6"/></svg></button>
            <button class="k soft btn zero" data-key="0">0</button>
            <button class="k soft btn" data-key="epg"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M7 9h4M7 13h10"/></svg></button>
          </div>
        </div>

        <div class="pad soft" id="pad">
          <div class="ar up"><svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg></div>
          <div class="ar dn"><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></div>
          <div class="ar lf"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></div>
          <div class="ar rt"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></div>
          <div class="ok inset">OK</div>
          <div class="hint">tap &middot; ou glisser</div>
        </div>

        <div class="round2">
          <button class="rbtn soft btn" data-key="back"><svg viewBox="0 0 24 24"><path d="M9 18l-6-6 6-6"/><path d="M3 12h13a5 5 0 0 1 5 5v1"/></svg></button>
          <button class="rbtn soft btn" data-key="tv"><span class="free">free</span></button>
        </div>

        <div class="ctrls">
          <div class="cap2 soft"><button class="rb btn" data-key="vol_inc">+</button><span class="lbl">VOL</span><button class="rb btn" data-key="vol_dec">&minus;</button></div>
          <div class="mid">
            <button class="circ soft btn" data-key="mute"><svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg></button>
            <button class="circ rec soft btn" data-key="rec"><span class="d"></span></button>
          </div>
          <div class="cap2 soft"><button class="rb btn" data-key="prog_inc">+</button><span class="lbl">CH</span><button class="rb btn" data-key="prog_dec">&minus;</button></div>
        </div>

        <div class="trans">
          <button class="tbtn soft btn" data-key="prev"><svg viewBox="0 0 24 24"><path d="M11 6 5 12l6 6zM18 6l-6 6 6 6z"/></svg></button>
          <button class="tbtn soft btn" data-key="play"><svg viewBox="0 0 24 24"><path d="M6 5h3v14H6zM12 5l9 7-9 7z"/></svg></button>
          <button class="tbtn soft btn" data-key="next"><svg viewBox="0 0 24 24"><path d="M13 6l6 6-6 6zM6 6l6 6-6 6z"/></svg></button>
        </div>

        <div class="overlay" id="overlay">
          <div class="gal soft">
            <div class="galh"><span>Applications</span><button class="x soft btn" id="galx">&times;</button></div>
            <div class="grid" id="grid"></div>
          </div>
        </div>
      </div>
    `;
    this._root = root;
    this._card = root.getElementById("card");

    // wire every control that only sends a remote key
    root.querySelectorAll("[data-key]").forEach((el) =>
      el.addEventListener("click", () => this._press(el.getAttribute("data-key"))));

    // gallery tiles
    const overlay = root.getElementById("overlay");
    const grid = root.getElementById("grid");
    APPS.forEach((a) => {
      const t = document.createElement("button");
      t.className = "tile soft btn" + (a.cls ? " " + a.cls : "");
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
    let body = "<b>En veille</b>";
    if (on && mp) {
      const a = mp.attributes;
      const name = esc(a.media_title || a.source || "Allum&eacute;");
      const parts = [];
      const chn = a.media_channel || a.channel_number;
      if (chn) parts.push("cha&icirc;ne " + esc(chn));
      if (mp.state === "playing") parts.push("&#9654; lecture");
      else if (mp.state === "paused") parts.push("&#9208; pause");
      body = `<b>${name}</b>` + (parts.length ? `<span class="m">&nbsp;&middot; ${parts.join(" &middot; ")}</span>` : "");
    } else if (on) {
      body = "<b>Allum&eacute;</b>";
    }
    now.innerHTML = dot + body;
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
console.info("%c FREEBOX-REMOTE-CARD ", "background:#f0a41e;color:#111;border-radius:3px");
