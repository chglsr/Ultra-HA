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
  disconnectedCallback() {
    if (this._ro) { this._ro.disconnect(); this._ro = null; }
    if (this._onResize) { window.removeEventListener("resize", this._onResize); this._onResize = null; }
  }

  // Scale the whole remote so it fits the available width and the screen
  // height. A numeric "scale:" in the card config overrides the auto value.
  _fit() {
    const phone = this._card;
    const fit = this._root && this._root.getElementById("fit");
    if (!phone || !fit) return;
    phone.style.transform = "none";
    fit.style.height = "";
    const natW = phone.offsetWidth || 310;
    const natH = phone.offsetHeight || 0;
    if (!natH) return;
    let scale = parseFloat(this._config && this._config.scale);
    if (!(scale > 0)) {
      const availW = this.clientWidth || natW;
      // Leave room for the dashboard header + view tabs + a little padding so
      // the whole remote fits on a phone screen without scrolling.
      const vh = window.innerHeight || natH;
      const availH = Math.min(vh - 128, vh * 0.86);
      scale = Math.min(1, availW / natW, availH > 0 ? availH / natH : 1);
      scale = Math.max(0.5, scale);
    }
    phone.style.transformOrigin = "top center";
    phone.style.transform = "scale(" + scale + ")";
    fit.style.height = natH * scale + "px";
  }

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
        .fit{display:flex;justify-content:center;align-items:flex-start;overflow:hidden;width:100%}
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
      <div class="fit" id="fit">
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
        </div>

        <button class="free soft btn" data-key="home"><svg viewBox="0 0 480 177" fill="#E2001A" aria-label="free"><path fill-rule="evenodd" d="M1.2 175.9 C0.6 175.2 0.0 174.3 0.0 173.9 C0.0 173.1 9.8 151.8 20.4 129.6 C24.0 122.0 27.0 115.6 27.0 115.4 C27.0 115.2 29.3 110.4 32.1 104.8 C38.0 92.8 49.0 69.2 49.0 68.5 C49.0 68.2 42.9 68.0 35.5 68.0 C19.9 68.0 19.4 67.7 23.2 60.8 L25.5 56.5 L40.2 56.0 L54.9 55.5 L60.3 46.8 C72.1 28.0 85.8 16.6 107.0 7.7 C131.6 -2.6 158.1 -2.5 158.0 7.9 C157.8 16.9 149.3 20.8 137.0 17.5 C123.4 13.8 109.3 16.7 103.5 24.4 C100.7 28.1 88.0 52.9 88.0 54.8 C88.0 55.7 92.0 56.0 104.5 56.0 C123.4 56.0 123.7 56.2 119.8 63.2 L117.5 67.5 L99.1 68.0 L80.8 68.5 L77.8 74.0 C76.2 77.0 70.6 87.8 65.3 98.0 C60.0 108.2 53.4 121.0 50.5 126.5 C47.6 132.0 42.8 141.2 39.8 147.0 C36.7 152.8 32.6 160.7 30.6 164.7 C25.9 173.7 25.5 174.0 17.3 175.0 C13.6 175.5 8.7 176.2 6.5 176.5 C3.8 176.9 2.1 176.7 1.2 175.9 Z M144.7 132.4 C144.6 132.3 142.1 132.0 139.2 131.9 C134.1 131.6 128.0 129.0 128.0 127.0 C128.0 126.5 134.8 113.9 143.1 99.0 C158.8 70.7 160.4 66.7 155.9 66.2 C152.6 65.8 141.1 70.1 133.6 74.6 L127.8 78.0 L124.4 75.9 C119.3 72.8 120.0 70.8 128.1 65.5 C152.8 49.3 174.1 43.0 185.0 48.9 C191.1 52.1 191.2 55.5 185.7 66.2 C183.1 71.2 181.5 74.8 182.2 74.3 C197.2 62.3 201.7 59.0 206.3 56.2 C222.2 46.6 237.2 44.1 243.1 49.9 C246.6 53.4 246.7 55.2 243.8 61.0 C239.9 68.7 236.8 70.0 222.5 70.0 C210.7 70.0 210.1 70.1 203.9 73.2 C191.4 79.6 173.3 99.6 160.5 121.3 C156.6 127.8 154.0 131.2 152.6 131.5 C148.4 132.3 145.0 132.7 144.7 132.4 Z M253.3 129.5 C230.4 126.6 219.3 116.6 221.4 100.8 C225.2 72.0 272.3 45.0 318.4 45.0 C347.5 45.0 358.6 52.2 352.1 66.6 C348.3 75.0 330.6 83.9 309.5 88.1 C306.2 88.7 303.1 89.3 302.5 89.5 C297.7 90.5 288.8 91.6 274.0 93.0 C251.6 95.2 253.0 94.5 253.0 103.2 C253.0 108.4 253.8 109.9 258.0 112.0 C272.2 119.2 300.6 115.7 326.6 103.4 C335.0 99.4 335.6 99.3 339.4 102.3 C344.3 106.3 342.4 108.0 323.5 116.7 C305.8 124.8 291.2 128.6 274.0 129.6 C269.3 129.9 264.8 130.2 264.0 130.4 C263.2 130.5 258.4 130.1 253.3 129.5 Z M385.0 130.3 C366.2 129.0 353.7 123.3 349.1 113.7 C338.6 91.9 367.0 62.1 410.2 49.6 C435.0 42.4 467.6 43.7 476.6 52.1 C484.2 59.2 478.4 71.2 464.0 78.5 C453.5 83.8 430.7 89.8 415.0 91.4 C412.0 91.8 408.1 92.3 406.5 92.6 C404.9 92.8 398.4 93.4 392.2 93.9 C379.4 94.8 379.0 95.0 379.0 102.2 C379.0 108.5 379.6 109.8 384.0 112.0 C398.1 119.2 427.3 115.6 452.6 103.4 C460.9 99.4 461.6 99.3 465.4 102.3 C469.9 105.9 468.4 107.5 453.8 114.5 C429.8 125.9 405.1 131.6 385.0 130.3 Z M280.1 82.4 C303.8 79.2 322.0 69.8 322.0 60.9 C322.0 53.5 303.0 54.0 287.5 61.8 C278.8 66.1 260.0 81.4 260.0 84.1 C260.0 85.0 263.1 84.7 280.1 82.4 Z M402.0 83.0 C415.3 81.3 416.0 81.1 425.5 77.9 C449.4 70.0 456.8 55.3 436.7 55.7 C422.6 56.0 406.9 63.4 393.4 76.2 C385.0 84.2 384.5 85.2 389.8 84.5 C391.8 84.3 397.3 83.6 402.0 83.0 Z"/></svg></button>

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

    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => this._fit());
      this._ro.observe(this);
    }
    this._onResize = () => this._fit();
    window.addEventListener("resize", this._onResize);
    requestAnimationFrame(() => this._fit());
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
