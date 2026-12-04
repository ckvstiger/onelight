/* ==========================================================================
   一展照明 YI ZHAN LIGHTING — 核心互動、三層身分權限、維護系統與全站文字編輯
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEYS = {
    USERS: "yizhan_users_v1",
    SESSION: "yizhan_session_v1",
    TICKETS: "yizhan_tickets_v1",
    CMS: "yizhan_cms_texts_v1"
  };

  // 色溫物理視覺參數對照表
  const KELVIN_PROFILES = {
    2700: {
      rgb: "255, 184, 108",
      accent: "#d4964c",
      filterBase: "sepia(0.18) saturate(1.12) contrast(1.04)",
      label: "2700K"
    },
    3000: {
      rgb: "255, 214, 165",
      accent: "#cca36b",
      filterBase: "sepia(0.08) saturate(1.04) contrast(1.02)",
      label: "3000K"
    },
    4000: {
      rgb: "255, 243, 224",
      accent: "#b5a68e",
      filterBase: "sepia(0.01) saturate(0.96) contrast(1.01)",
      label: "4000K"
    },
    5000: {
      rgb: "226, 240, 255",
      accent: "#8aa4bf",
      filterBase: "hue-rotate(-8deg) saturate(0.90) contrast(1.03)",
      label: "5000K"
    }
  };

  const BEAM_LABELS = {
    spot: "15° 聚光",
    flood: "36° 漫射",
    wash: "偏光洗牆"
  };

  const TICKET_STATUS_META = {
    received: { label: "已受理", stepIndex: 0, cls: "status-received" },
    dispatched: { label: "技師派工", stepIndex: 1, cls: "status-dispatched" },
    repairing: { label: "到場維修", stepIndex: 2, cls: "status-repairing" },
    resolved: { label: "已結案", stepIndex: 3, cls: "status-resolved" }
  };

  const URGENCY_META = {
    normal: { label: "一般排程", cls: "urg-normal" },
    priority: { label: "優先處理", cls: "urg-priority" },
    urgent: { label: "營業緊急", cls: "urg-urgent" }
  };

  // 應用程式狀態
  const state = {
    users: [],
    currentUser: null, // null = 訪客身分 (guest)
    tickets: [],
    cmsTexts: {},      // { [editId]: customText }
    defaultTexts: {},  // { [editId]: originalDefaultText }
    adminEditMode: true,
    activeCategory: "all",
    adminTicketFilter: "all",
    lighting: {
      kelvin: 2700,
      dim: 88,
      beam: "flood"
    },
    uploadedPhotoDataUrl: ""
  };

  /* ========================================================================
     資料讀寫輔助 (LocalStorage)
     ======================================================================== */
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      showToast("本機儲存空間不足，請減少圖片大小後再試。");
      console.error(err);
    }
  }

  function initStorage() {
    const storedUsers = loadJSON(STORAGE_KEYS.USERS, null);
    if (Array.isArray(storedUsers) && storedUsers.length > 0) {
      state.users = storedUsers;
    } else {
      state.users = JSON.parse(JSON.stringify(window.YIZHAN_DATA.defaultUsers));
      saveJSON(STORAGE_KEYS.USERS, state.users);
    }

    const storedTickets = loadJSON(STORAGE_KEYS.TICKETS, null);
    if (Array.isArray(storedTickets)) {
      state.tickets = storedTickets;
    } else {
      state.tickets = JSON.parse(JSON.stringify(window.YIZHAN_DATA.defaultTickets));
      saveJSON(STORAGE_KEYS.TICKETS, state.tickets);
    }

    const storedCms = loadJSON(STORAGE_KEYS.CMS, {});
    state.cmsTexts = storedCms && typeof storedCms === "object" ? storedCms : {};

    const savedSessionUserId = loadJSON(STORAGE_KEYS.SESSION, null);
    if (savedSessionUserId) {
      state.currentUser = state.users.find((u) => u.id === savedSessionUserId) || null;
    } else {
      state.currentUser = null;
    }
  }

  function getCurrentRole() {
    return state.currentUser ? state.currentUser.role : "guest";
  }

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    const stack = document.getElementById("toastStack");
    if (!stack) return;
    const item = document.createElement("div");
    item.className = "toast-item";
    item.textContent = message;
    stack.appendChild(item);
    setTimeout(() => {
      item.style.opacity = "0";
      item.style.transition = "opacity 0.25s ease";
      setTimeout(() => item.remove(), 260);
    }, 3200);
  }

  /* ========================================================================
     DALI-2 實境色溫與調光台引擎
     ======================================================================== */
  function applyLightingEngine() {
    const { kelvin, dim, beam } = state.lighting;
    const profile = KELVIN_PROFILES[kelvin] || KELVIN_PROFILES[2700];
    const dimRatio = dim / 100;
    const brightness = (0.42 + dimRatio * 0.64).toFixed(2);

    const root = document.documentElement;
    root.style.setProperty("--lamp-rgb", profile.rgb);
    root.style.setProperty("--lamp-beam-accent", profile.accent);
    root.style.setProperty("--lamp-dim-alpha", dimRatio.toFixed(2));
    root.style.setProperty("--stage-filter", `${profile.filterBase} brightness(${brightness})`);

    const frame = document.getElementById("atelierFrame");
    if (frame) frame.setAttribute("data-beam-mode", beam);

    const headerKelvin = document.getElementById("headerKelvinReadout");
    const stageCct = document.getElementById("stageCctVal");
    const stageDim = document.getElementById("stageDimVal");
    const stageBeam = document.getElementById("stageBeamVal");
    const stageFlux = document.getElementById("stageFluxVal");
    const dimReadout = document.getElementById("dimSliderReadout");

    const baseFlux = beam === "wash" ? 1620 : beam === "spot" ? 1180 : 1420;
    const flux = Math.round(baseFlux * dimRatio);

    if (headerKelvin) headerKelvin.textContent = `${kelvin}K`;
    if (stageCct) stageCct.textContent = `${kelvin}K`;
    if (stageDim) stageDim.textContent = `${dim}%`;
    if (stageBeam) stageBeam.textContent = BEAM_LABELS[beam] || "36° 漫射";
    if (stageFlux) stageFlux.textContent = `${flux.toLocaleString()} lm`;
    if (dimReadout) dimReadout.textContent = `${dim}%`;

    document.querySelectorAll(".k-btn").forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.kelvin) === kelvin);
    });
    document.querySelectorAll(".beam-pill").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.beam === beam);
    });
  }

  function bindLightingControls() {
    document.querySelectorAll(".k-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        if (isAdminEditingClick(e)) return;
        state.lighting.kelvin = Number(btn.dataset.kelvin);
        applyLightingEngine();
      });
    });

    const dimSlider = document.getElementById("dimSlider");
    if (dimSlider) {
      dimSlider.addEventListener("input", () => {
        state.lighting.dim = Number(dimSlider.value);
        applyLightingEngine();
      });
    }

    document.querySelectorAll(".beam-pill").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        if (isAdminEditingClick(e)) return;
        state.lighting.beam = btn.dataset.beam;
        applyLightingEngine();
      });
    });
  }

  /* ========================================================================
     燈具目錄與極座標配光曲線渲染
     ======================================================================== */
  function renderProducts() {
    const grid = document.getElementById("productGrid");
    if (!grid) return;

    const list = window.YIZHAN_DATA.products.filter(
      (p) => state.activeCategory === "all" || p.category === state.activeCategory
    );

    grid.innerHTML = list
      .map(
        (p) => `
      <article class="product-card" data-product-id="${p.id}">
        <div class="product-media">
          <img src="${p.image}" alt="${escapeHTML(p.name)}" loading="lazy" />
          <span class="product-code-tag" data-edit-id="prod.${p.id}.code">${escapeHTML(p.code)}</span>
          <span class="product-cat-tag" data-edit-id="prod.${p.id}.cat">${escapeHTML(p.categoryLabel)}</span>
        </div>
        <div class="product-body">
          <h3 class="product-title" data-edit-id="prod.${p.id}.name">${escapeHTML(p.name)}</h3>
          <p class="product-sub" data-edit-id="prod.${p.id}.sub">${escapeHTML(p.subtitle)}</p>
          <p class="product-desc" data-edit-id="prod.${p.id}.desc">${escapeHTML(p.description)}</p>

          <div class="spec-strip">
            <div class="spec-cell">
              <span data-edit-id="prod.lbl.cct">色溫</span>
              <strong data-edit-id="prod.${p.id}.cct">${escapeHTML(p.cct)}</strong>
            </div>
            <div class="spec-cell">
              <span data-edit-id="prod.lbl.cri">演色性</span>
              <strong data-edit-id="prod.${p.id}.cri">${escapeHTML(p.cri)}</strong>
            </div>
            <div class="spec-cell">
              <span data-edit-id="prod.lbl.beam">配光</span>
              <strong data-edit-id="prod.${p.id}.beam">${escapeHTML(p.beamLabel)}</strong>
            </div>
            <div class="spec-cell">
              <span data-edit-id="prod.lbl.ugr">防眩</span>
              <strong data-edit-id="prod.${p.id}.ugr">${escapeHTML(p.ugr)}</strong>
            </div>
          </div>

          <div class="product-footer">
            <span class="product-dim-note" data-edit-id="prod.${p.id}.dim">${escapeHTML(p.dimming)}</span>
            <button type="button" class="btn-outline-sm js-open-spec" data-product-id="${p.id}" data-edit-id="prod.${p.id}.btn">檢視配光與規格</button>
          </div>
        </div>
      </article>
    `
      )
      .join("");

    grid.querySelectorAll(".js-open-spec").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        if (isAdminEditingClick(e)) return;
        openSpecModal(btn.dataset.productId);
      });
    });

    refreshCmsBindings();
  }

  function buildPolarSVG(product) {
    const cx = 140;
    const cy = 24;
    const maxR = 112;
    const points = [];

    // 右側 0° 到 90°
    product.polarCurve.forEach((normVal, idx) => {
      const deg = idx * 10;
      const rad = (deg * Math.PI) / 180;
      const r = normVal * maxR;
      const x = cx + Math.sin(rad) * r;
      const y = cy + Math.cos(rad) * r;
      points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    });

    // 左側 90° 回到 0°（對稱，若為偏光洗牆則左側衰減模擬非對稱）
    const isAsym = product.category === "wallwash";
    for (let idx = product.polarCurve.length - 1; idx >= 0; idx--) {
      const deg = idx * 10;
      const rad = (deg * Math.PI) / 180;
      const factor = isAsym ? 0.36 : 1.0;
      const r = product.polarCurve[idx] * maxR * factor;
      const x = cx - Math.sin(rad) * r;
      const y = cy + Math.cos(rad) * r;
      points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }

    return `
      <svg viewBox="0 0 280 164" width="100%" aria-label="${escapeHTML(product.code)} 極座標配光曲線圖">
        <!-- 半圓刻度弧 -->
        <path d="M 28 24 A 112 112 0 0 0 252 24" fill="none" stroke="rgba(242,237,228,0.16)" stroke-width="1"/>
        <path d="M 56 24 A 84 84 0 0 0 224 24" fill="none" stroke="rgba(242,237,228,0.14)" stroke-width="1" stroke-dasharray="3 3"/>
        <path d="M 84 24 A 56 56 0 0 0 196 24" fill="none" stroke="rgba(242,237,228,0.12)" stroke-width="1" stroke-dasharray="3 3"/>
        <path d="M 112 24 A 28 28 0 0 0 168 24" fill="none" stroke="rgba(242,237,228,0.12)" stroke-width="1"/>
        <!-- 角度線 -->
        <line x1="20" y1="24" x2="260" y2="24" stroke="rgba(242,237,228,0.25)" stroke-width="1"/>
        <line x1="140" y1="24" x2="140" y2="142" stroke="rgba(242,237,228,0.22)" stroke-width="1"/>
        <line x1="140" y1="24" x2="200" y2="128" stroke="rgba(242,237,228,0.14)" stroke-width="1"/>
        <line x1="140" y1="24" x2="80" y2="128" stroke="rgba(242,237,228,0.14)" stroke-width="1"/>
        <!-- 配光曲線填色 -->
        <polygon points="${points.join(" ")}" fill="rgba(212,155,84,0.26)" stroke="#d49b54" stroke-width="1.8" />
        <circle cx="140" cy="24" r="3" fill="#f2ede4" />
        <!-- 標籤 -->
        <text x="140" y="156" text-anchor="middle" fill="#aba396" font-size="10" font-family="IBM Plex Mono">0° (Max ${product.cdPer1000lm} cd/klm)</text>
        <text x="206" y="138" fill="#847c70" font-size="9" font-family="IBM Plex Mono">30°</text>
        <text x="62" y="138" fill="#847c70" font-size="9" font-family="IBM Plex Mono">30°</text>
        <text x="255" y="19" fill="#847c70" font-size="9" font-family="IBM Plex Mono">90°</text>
      </svg>
    `;
  }

  function openSpecModal(productId) {
    const product = window.YIZHAN_DATA.products.find((p) => p.id === productId);
    if (!product) return;

    document.getElementById("specModalCode").textContent = `${product.code} · ${product.categoryLabel}`;
    document.getElementById("specModalTitle").textContent = product.name;

    const body = document.getElementById("specModalBody");
    body.innerHTML = `
      <div class="spec-modal-grid">
        <div class="polar-box">
          <h4>IES PHOTOMETRIC POLAR CURVE</h4>
          ${buildPolarSVG(product)}
          <div class="throw-calc">
            <label class="slider-group">
              <span class="slider-meta">
                <span>模擬天花板安裝高度 H</span>
                <span class="mono-num" id="throwHeightVal">3.0 m</span>
              </span>
              <input type="range" id="throwHeightSlider" min="2.2" max="5.0" step="0.1" value="3.0" />
            </label>
            <div class="throw-results">
              <div class="throw-stat">
                <span>投射光斑直徑 Ø</span>
                <strong id="throwDiamVal">—</strong>
              </div>
              <div class="throw-stat">
                <span>中心照度推估</span>
                <strong id="throwLuxVal">—</strong>
              </div>
            </div>
          </div>
        </div>

        <div>
          <table class="spec-table">
            <tr><th>型號編碼</th><td class="mono-num">${escapeHTML(product.code)}</td></tr>
            <tr><th>色溫選項</th><td>${escapeHTML(product.cct)}</td></tr>
            <tr><th>演色指數</th><td>${escapeHTML(product.cri)}</td></tr>
            <tr><th>額定功率與光通</th><td class="mono-num">${escapeHTML(product.power)}</td></tr>
            <tr><th>配光角度</th><td>${escapeHTML(product.beamLabel)}</td></tr>
            <tr><th>眩光指數 / 防護</th><td class="mono-num">${escapeHTML(product.ugr)} · ${escapeHTML(product.ip)}</td></tr>
            <tr><th>調光介面</th><td>${escapeHTML(product.dimming)}</td></tr>
            <tr><th>表面塗裝</th><td>${escapeHTML(product.finish)}</td></tr>
            <tr><th>結構與光學材質</th><td>${escapeHTML(product.material)}</td></tr>
          </table>
          <p style="margin:16px 0 0;font-size:0.86rem;color:var(--ink-secondary);line-height:1.8;">
            ${escapeHTML(product.description)}
          </p>
        </div>
      </div>
    `;

    const calcThrow = () => {
      const h = parseFloat(document.getElementById("throwHeightSlider").value);
      const halfRad = ((product.beam / 2) * Math.PI) / 180;
      const diam = 2 * h * Math.tan(halfRad);
      const lux = Math.round(product.cdPer1000lm / (h * h));
      document.getElementById("throwHeightVal").textContent = `${h.toFixed(1)} m`;
      document.getElementById("throwDiamVal").textContent = `${diam.toFixed(2)} m`;
      document.getElementById("throwLuxVal").textContent = `${lux} lx`;
    };

    document.getElementById("throwHeightSlider").addEventListener("input", calcThrow);
    calcThrow();

    openModal("specModal");
  }

  /* ========================================================================
     案場實績列表渲染
     ======================================================================== */
  function renderProjects() {
    const list = document.getElementById("projectList");
    if (!list) return;

    list.innerHTML = window.YIZHAN_DATA.projects
      .map(
        (prj) => `
      <article class="project-row">
        <div class="prj-year" data-edit-id="prj.${prj.id}.year">${escapeHTML(prj.year)}</div>
        <div>
          <h3 class="prj-title" data-edit-id="prj.${prj.id}.title">${escapeHTML(prj.title)}</h3>
          <div class="prj-loc" data-edit-id="prj.${prj.id}.loc">${escapeHTML(prj.location)} · ${escapeHTML(prj.category)}</div>
        </div>
        <div class="prj-spec">
          <div data-edit-id="prj.${prj.id}.cct">${escapeHTML(prj.cctScheme)}</div>
          <span data-edit-id="prj.${prj.id}.fix">${escapeHTML(prj.fixturesUsed)}</span>
        </div>
        <p class="prj-summary" data-edit-id="prj.${prj.id}.sum">${escapeHTML(prj.summary)}</p>
      </article>
    `
      )
      .join("");

    refreshCmsBindings();
  }

  /* ========================================================================
     維護系統（嚴格三身分權限控管）
     - Guest：鎖定報修表單，提示需以客戶身分登入
     - Client：唯一可填寫並提交維修回報表單 + 追蹤個人報修紀錄
     - Admin：不可填寫客戶報修表單，提供所有工單之派工／狀態／回覆管理台
     ======================================================================== */
  function renderMaintenanceSection() {
    const container = document.getElementById("maintenanceRoleContainer");
    if (!container) return;

    const role = getCurrentRole();

    if (role === "guest") {
      container.innerHTML = `
        <div class="access-gate-card">
          <div>
            <span class="gate-eyebrow" data-edit-id="maint.guest.eyebrow">CLIENT ONLY · 維護系統存取限制</span>
            <h3 class="gate-title" data-edit-id="maint.guest.title">照明設備維修回報表單僅限客戶身分使用</h3>
            <p class="gate-text" data-edit-id="maint.guest.desc">
              您目前為<strong>未登入訪客身分</strong>。為確保各建築案場之迴路配置資料與現場維修排程安全，線上維修回報表單僅開放已登入之合作客戶填寫。若您為一展照明合作業主或設計團隊，請登入客戶帳號，或立即註冊成為線上客戶。
            </p>
            <div class="gate-actions">
              <button type="button" class="btn-solid js-open-auth" data-edit-id="maint.guest.loginBtn">登入客戶身分以填寫報修單</button>
              <button type="button" class="btn-ghost js-open-register" data-edit-id="maint.guest.regBtn">註冊新客戶帳號</button>
            </div>
          </div>
          <div class="gate-side-box">
            <h4 data-edit-id="maint.guest.sideTitle">客戶登入後可使用之功能</h4>
            <ul>
              <li data-edit-id="maint.guest.li1">線上填寫燈具故障回報表單（含型號、區域、故障類型與現場照片）</li>
              <li data-edit-id="maint.guest.li2">自動核發正式報修工單號並指定期望檢修時段</li>
              <li data-edit-id="maint.guest.li3">即時追蹤「已受理 → 技師派工 → 到場維修 → 已結案」四階段進度</li>
              <li data-edit-id="maint.guest.li4">檢視一展原廠光電技師的檢修備料回覆與歷史保養紀錄</li>
            </ul>
          </div>
        </div>
      `;

      container.querySelector(".js-open-auth").addEventListener("click", (e) => {
        if (isAdminEditingClick(e)) return;
        openAuthModal("login");
      });
      container.querySelector(".js-open-register").addEventListener("click", (e) => {
        if (isAdminEditingClick(e)) return;
        openAuthModal("register");
      });

      refreshCmsBindings();
      return;
    }

    if (role === "client") {
      const user = state.currentUser;
      const myTickets = state.tickets.filter((t) => t.clientId === user.id);
      const todayStr = new Date().toISOString().split("T")[0];
      const modelOptions = window.YIZHAN_DATA.products
        .map((p) => `<option value="${escapeHTML(p.code + " " + p.name)}">${escapeHTML(p.code + " " + p.name)}</option>`)
        .join("");

      container.innerHTML = `
        <div class="client-maint-grid">
          <!-- 左側：客戶專屬維修回報表單 -->
          <div class="maint-panel">
            <div class="panel-head">
              <div>
                <h3 data-edit-id="maint.client.formTitle">照明設備維修回報表單</h3>
              </div>
              <span class="panel-badge" data-edit-id="maint.client.badge">客戶專屬權限已啟用</span>
            </div>

            <form id="maintenanceReportForm">
              <div class="form-row-2">
                <div class="form-field">
                  <label for="repSiteName" data-edit-id="maint.f.siteName">案場名稱 *</label>
                  <input type="text" id="repSiteName" required value="${escapeHTML(user.org)}" placeholder="例如：大安區素石茶室" />
                </div>
                <div class="form-field">
                  <label for="repZone" data-edit-id="maint.f.zone">異常區域位置 *</label>
                  <input type="text" id="repZone" required placeholder="例如：大廳挑高區、會議室北側牆" />
                </div>
              </div>

              <div class="form-field">
                <label for="repAddress" data-edit-id="maint.f.address">案場地址 *</label>
                <input type="text" id="repAddress" required value="${escapeHTML(user.defaultAddress || "")}" placeholder="請填寫完整縣市與門牌地址" />
              </div>

              <div class="form-row-2">
                <div class="form-field">
                  <label for="repModel" data-edit-id="maint.f.model">燈具型號／品項 *</label>
                  <select id="repModel" required>
                    ${modelOptions}
                    <option value="其他／客製化專案燈具">其他／客製化專案燈具</option>
                    <option value="DALI-2 調光主機／控制面板">DALI-2 調光主機／控制面板</option>
                  </select>
                </div>
                <div class="form-field">
                  <label for="repQty" data-edit-id="maint.f.qty">異常盞數／組數 *</label>
                  <input type="number" id="repQty" min="1" max="200" value="1" required />
                </div>
              </div>

              <div class="form-field">
                <label data-edit-id="maint.f.issueType">故障現象分類 *</label>
                <div class="issue-chip-group">
                  ${[
                    "閃爍／頻閃",
                    "完全不亮",
                    "DALI／調光異常",
                    "色溫／亮度偏移",
                    "燈體異音／鬆動",
                    "感應器異常"
                  ]
                    .map(
                      (label, idx) => `
                    <label class="issue-chip">
                      <input type="radio" name="issueType" value="${label}" ${idx === 0 ? "checked" : ""} />
                      <span>${label}</span>
                    </label>
                  `
                    )
                    .join("")}
                </div>
              </div>

              <div class="form-field">
                <label data-edit-id="maint.f.urgency">緊急程度 *</label>
                <div class="urgency-row">
                  <label class="urgency-opt">
                    <input type="radio" name="urgency" value="normal" checked />
                    <span>一般排程<br /><small>3 個工作天內</small></span>
                  </label>
                  <label class="urgency-opt">
                    <input type="radio" name="urgency" value="priority" />
                    <span>優先處理<br /><small>24 小時內聯繫</small></span>
                  </label>
                  <label class="urgency-opt">
                    <input type="radio" name="urgency" value="urgent" />
                    <span>營業緊急<br /><small>當日優先排程</small></span>
                  </label>
                </div>
              </div>

              <div class="form-row-2">
                <div class="form-field">
                  <label for="repDate" data-edit-id="maint.f.date">期望檢修日期 *</label>
                  <input type="date" id="repDate" required value="${todayStr}" />
                </div>
                <div class="form-field">
                  <label for="repSlot" data-edit-id="maint.f.slot">期望時段 *</label>
                  <select id="repSlot" required>
                    <option value="上午 09:30–12:00">上午 09:30–12:00</option>
                    <option value="下午 13:30–17:00">下午 13:30–17:00</option>
                    <option value="夜間施工 19:00–21:30">夜間施工 19:00–21:30</option>
                  </select>
                </div>
              </div>

              <div class="form-row-2">
                <div class="form-field">
                  <label for="repContactName" data-edit-id="maint.f.contact">現場聯絡人 *</label>
                  <input type="text" id="repContactName" required value="${escapeHTML(user.name)}" />
                </div>
                <div class="form-field">
                  <label for="repPhone" data-edit-id="maint.f.phone">聯絡電話 *</label>
                  <input type="tel" id="repPhone" required value="${escapeHTML(user.phone || "")}" placeholder="09XX-XXX-XXX" />
                </div>
              </div>

              <div class="form-field">
                <label for="repDesc" data-edit-id="maint.f.desc">故障狀況詳細說明 *</label>
                <textarea id="repDesc" required placeholder="請簡述異常發生時間、開關/調光狀態、是否有斷電跳脫等情形，以利技師預先備料..."></textarea>
              </div>

              <div class="form-field">
                <label for="repPhoto" data-edit-id="maint.f.photo">現場燈具照片（選填，協助技師快速判斷）</label>
                <div class="photo-upload-box">
                  <input type="file" id="repPhoto" accept="image/*" />
                  <img id="repPhotoPreview" class="photo-preview-thumb" hidden alt="現場照片預覽" />
                </div>
              </div>

              <button type="submit" class="btn-solid btn-full" data-edit-id="maint.f.submitBtn">送出照明維修回報單</button>
            </form>
          </div>

          <!-- 右側：此客戶的報修進度紀錄 -->
          <div class="maint-panel">
            <div class="panel-head">
              <div>
                <h3 data-edit-id="maint.client.listTitle">我的報修紀錄</h3>
              </div>
              <span class="mono-tag">${myTickets.length} 筆工單</span>
            </div>

            <div class="ticket-list" id="clientTicketList">
              ${
                myTickets.length === 0
                  ? `<p style="color:var(--ink-muted);font-size:0.9rem;">目前尚無報修紀錄，可於左側填寫表單回報照明設備異常。</p>`
                  : myTickets.map((t) => renderTicketCardHTML(t, false)).join("")
              }
            </div>
          </div>
        </div>
      `;

      bindClientMaintenanceForm();
      refreshCmsBindings();
      return;
    }

    // 管理員身分 (Admin)：不可填寫客戶報修表單，但可總覽並分派所有維修工單
    const filteredTickets = state.tickets.filter(
      (t) => state.adminTicketFilter === "all" || t.status === state.adminTicketFilter
    );

    container.innerHTML = `
      <div class="admin-maint-notice" data-admin-ui="true">
        <div>
          <strong>管理員檢視模式｜維修回報表單僅限客戶身分填寫</strong>
          <p>依權限規範，管理員帳號不開放填寫客戶維修表單；您可於下方「維護派工管理台」即時更新所有客戶工單進度、指派光電技師並填寫官方檢修回覆。</p>
        </div>
        <button type="button" class="admin-bar-btn" id="adminSwitchToClientHint">切換客戶帳號測試報修</button>
      </div>

      <div class="maint-panel">
        <div class="panel-head">
          <div>
            <h3 data-edit-id="maint.admin.title">一展維護派工管理台</h3>
          </div>
          <span class="mono-tag">總計 ${state.tickets.length} 筆客戶工單</span>
        </div>

        <div class="filter-bar" data-admin-ui="true" style="margin-bottom:20px;">
          ${[
            { key: "all", label: "全部工單" },
            { key: "received", label: "已受理" },
            { key: "dispatched", label: "技師派工" },
            { key: "repairing", label: "到場維修" },
            { key: "resolved", label: "已結案" }
          ]
            .map(
              (f) => `
            <button type="button" class="filter-tab js-admin-ticket-filter ${
              state.adminTicketFilter === f.key ? "is-active" : ""
            }" data-status="${f.key}">${f.label}</button>
          `
            )
            .join("")}
        </div>

        <div class="ticket-list">
          ${
            filteredTickets.length === 0
              ? `<p style="color:var(--ink-muted);font-size:0.9rem;">此狀態目前沒有維修工單。</p>`
              : filteredTickets.map((t) => renderTicketCardHTML(t, true)).join("")
          }
        </div>
      </div>
    `;

    const switchBtn = document.getElementById("adminSwitchToClientHint");
    if (switchBtn) {
      switchBtn.addEventListener("click", () => openAuthModal("login"));
    }

    container.querySelectorAll(".js-admin-ticket-filter").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.adminTicketFilter = btn.dataset.status;
        renderMaintenanceSection();
      });
    });

    // 綁定管理員更新工單事件
    container.querySelectorAll(".js-save-ticket").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ticketId = btn.dataset.ticketId;
        const card = btn.closest(".ticket-card");
        const statusVal = card.querySelector(".js-edit-status").value;
        const techVal = card.querySelector(".js-edit-tech").value;
        const noteVal = card.querySelector(".js-edit-note").value.trim();

        const target = state.tickets.find((t) => t.id === ticketId);
        if (!target) return;
        target.status = statusVal;
        target.assignedTech = techVal;
        target.adminNote = noteVal;
        target.updatedAt = formatNow();
        saveJSON(STORAGE_KEYS.TICKETS, state.tickets);
        showToast(`工單 ${ticketId} 已更新為「${TICKET_STATUS_META[statusVal].label}」`);
        renderMaintenanceSection();
      });
    });

    container.querySelectorAll(".js-delete-ticket").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ticketId = btn.dataset.ticketId;
        if (!confirm(`確定要刪除維修工單 ${ticketId} 嗎？`)) return;
        state.tickets = state.tickets.filter((t) => t.id !== ticketId);
        saveJSON(STORAGE_KEYS.TICKETS, state.tickets);
        showToast(`已刪除工單 ${ticketId}`);
        renderMaintenanceSection();
      });
    });

    refreshCmsBindings();
  }

  function renderTicketCardHTML(ticket, isAdminView) {
    const st = TICKET_STATUS_META[ticket.status] || TICKET_STATUS_META.received;
    const urg = URGENCY_META[ticket.urgency] || URGENCY_META.normal;
    const steps = ["已受理", "技師派工", "到場維修", "已結案"];

    const adminControlsHTML = isAdminView
      ? `
      <div class="admin-ticket-controls" data-admin-ui="true">
        <div>
          <label style="font-size:0.74rem;color:var(--ink-muted);display:block;margin-bottom:4px;">工單處理狀態</label>
          <select class="js-edit-status">
            <option value="received" ${ticket.status === "received" ? "selected" : ""}>已受理</option>
            <option value="dispatched" ${ticket.status === "dispatched" ? "selected" : ""}>技師派工</option>
            <option value="repairing" ${ticket.status === "repairing" ? "selected" : ""}>到場維修</option>
            <option value="resolved" ${ticket.status === "resolved" ? "selected" : ""}>已結案</option>
          </select>
        </div>
        <div>
          <label style="font-size:0.74rem;color:var(--ink-muted);display:block;margin-bottom:4px;">指派光電技師</label>
          <select class="js-edit-tech">
            ${window.YIZHAN_DATA.technicians
              .map((tech) => `<option value="${escapeHTML(tech)}" ${ticket.assignedTech === tech ? "selected" : ""}>${escapeHTML(tech)}</option>`)
              .join("")}
          </select>
        </div>
        <div class="full-span">
          <label style="font-size:0.74rem;color:var(--ink-muted);display:block;margin-bottom:4px;">官方檢修回覆（客戶登入後將即時看見）</label>
          <textarea class="js-edit-note" rows="2">${escapeHTML(ticket.adminNote || "")}</textarea>
        </div>
        <div class="full-span" style="display:flex;justify-content:space-between;gap:10px;">
          <button type="button" class="btn-outline-sm js-delete-ticket" data-ticket-id="${ticket.id}" style="border-color:var(--status-urgent);color:var(--status-urgent);">刪除工單</button>
          <button type="button" class="btn-solid js-save-ticket" data-ticket-id="${ticket.id}" style="padding:8px 18px;">儲存派工更新</button>
        </div>
      </div>
    `
      : "";

    return `
      <article class="ticket-card">
        <div class="ticket-top">
          <div>
            <span class="ticket-id">${escapeHTML(ticket.id)}</span>
            <span class="urgency-tag ${urg.cls}">${urg.label}</span>
          </div>
          <span class="ticket-status-tag ${st.cls}">${st.label}</span>
        </div>

        <h4 class="ticket-site">${escapeHTML(ticket.siteName)} — ${escapeHTML(ticket.zone)}</h4>
        <p class="ticket-meta">
          ${isAdminView ? `客戶：${escapeHTML(ticket.clientOrg)}（${escapeHTML(ticket.clientName)} ${escapeHTML(ticket.contactPhone)}） · ` : ""}
          燈具：${escapeHTML(ticket.fixtureModel)} × ${ticket.quantity} · 故障：${escapeHTML(ticket.issueType)}<br />
          地址：${escapeHTML(ticket.siteAddress)} · 期望檢修：${escapeHTML(ticket.preferredDate)} ${escapeHTML(ticket.preferredSlot)}
        </p>

        <p class="ticket-desc">${escapeHTML(ticket.description)}</p>

        ${
          ticket.photoDataUrl
            ? `<div style="margin-bottom:10px;"><img src="${ticket.photoDataUrl}" alt="現場附圖" style="max-height:130px;border:1px solid var(--rule);" /></div>`
            : ""
        }

        <div class="ticket-progress">
          ${steps
            .map(
              (label, idx) => `
            <span class="tp-step ${idx <= st.stepIndex ? "is-done" : ""}">${label}</span>
          `
            )
            .join("")}
        </div>

        <div class="ticket-admin-reply">
          <strong>指派技師：${escapeHTML(ticket.assignedTech || "待指派")}（最後更新 ${escapeHTML(ticket.updatedAt)}）</strong>
          ${escapeHTML(ticket.adminNote || "已收到您的維修回報，一展技術客服將於營業時間內盡速與您聯繫確認檢修細節。")}
        </div>

        ${adminControlsHTML}
      </article>
    `;
  }

  function bindClientMaintenanceForm() {
    const form = document.getElementById("maintenanceReportForm");
    const photoInput = document.getElementById("repPhoto");
    const photoPreview = document.getElementById("repPhotoPreview");
    state.uploadedPhotoDataUrl = "";

    if (photoInput) {
      photoInput.addEventListener("change", () => {
        const file = photoInput.files && photoInput.files[0];
        if (!file) {
          state.uploadedPhotoDataUrl = "";
          photoPreview.hidden = true;
          return;
        }
        const reader = new FileReader();
        reader.onload = (ev) => {
          // 壓縮圖片至適當尺寸避免超過 localStorage 上限
          const img = new Image();
          img.onload = () => {
            const maxW = 540;
            const scale = Math.min(1, maxW / img.width);
            const canvas = document.createElement("canvas");
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            state.uploadedPhotoDataUrl = canvas.toDataURL("image/jpeg", 0.72);
            photoPreview.src = state.uploadedPhotoDataUrl;
            photoPreview.hidden = false;
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });
    }

    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (getCurrentRole() !== "client") {
          showToast("僅客戶身分可提交維修回報表單。");
          return;
        }

        const user = state.currentUser;
        const nowStr = formatNow();
        const dateCompact = nowStr.slice(0, 10).replace(/-/g, "");
        const seq = String(state.tickets.length + 1).padStart(2, "0");
        const ticketId = `YZ-M${dateCompact}-${seq}`;

        const issueRadio = form.querySelector('input[name="issueType"]:checked');
        const urgencyRadio = form.querySelector('input[name="urgency"]:checked');

        const newTicket = {
          id: ticketId,
          clientId: user.id,
          clientOrg: user.org,
          clientName: document.getElementById("repContactName").value.trim(),
          contactPhone: document.getElementById("repPhone").value.trim(),
          siteName: document.getElementById("repSiteName").value.trim(),
          siteAddress: document.getElementById("repAddress").value.trim(),
          fixtureModel: document.getElementById("repModel").value,
          quantity: Number(document.getElementById("repQty").value) || 1,
          zone: document.getElementById("repZone").value.trim(),
          issueType: issueRadio ? issueRadio.value : "其他異常",
          urgency: urgencyRadio ? urgencyRadio.value : "normal",
          preferredDate: document.getElementById("repDate").value,
          preferredSlot: document.getElementById("repSlot").value,
          description: document.getElementById("repDesc").value.trim(),
          photoDataUrl: state.uploadedPhotoDataUrl,
          status: "received",
          assignedTech: "待指派",
          adminNote: "系統已收件並同步通知台北維護中心，將於營業時間 4 小時內指派專屬技師。",
          createdAt: nowStr,
          updatedAt: nowStr
        };

        state.tickets.unshift(newTicket);
        saveJSON(STORAGE_KEYS.TICKETS, state.tickets);
        state.uploadedPhotoDataUrl = "";
        showToast(`報修單已送出！單號：${ticketId}`);
        renderMaintenanceSection();
      });
    }
  }

  function formatNow() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /* ========================================================================
     三層身分系統 (Guest / Client / Admin) 與登入註冊
     ======================================================================== */
  function syncRoleUI() {
    const role = getCurrentRole();
    document.body.setAttribute("data-role", role);
    document.body.setAttribute("data-admin-edit", role === "admin" && state.adminEditMode ? "on" : "off");

    const badge = document.getElementById("roleBadge");
    const badgeLabel = document.getElementById("roleBadgeLabel");
    const authBtn = document.getElementById("authTriggerBtn");
    const adminBar = document.getElementById("adminStudioBar");

    if (badge) badge.setAttribute("data-role-state", role);

    if (role === "guest") {
      if (badgeLabel) badgeLabel.textContent = "訪客身分";
      if (authBtn) authBtn.textContent = "身分登入";
      if (adminBar) adminBar.hidden = true;
    } else if (role === "client") {
      if (badgeLabel) badgeLabel.textContent = `客戶・${state.currentUser.org}`;
      if (authBtn) authBtn.textContent = "切換 / 登出";
      if (adminBar) adminBar.hidden = true;
    } else if (role === "admin") {
      if (badgeLabel) badgeLabel.textContent = `管理員・${state.currentUser.name}`;
      if (authBtn) authBtn.textContent = "切換 / 登出";
      if (adminBar) adminBar.hidden = false;
    }

    renderMaintenanceSection();
    refreshCmsBindings();
    updateCmsCounter();
  }

  function loginUser(user) {
    state.currentUser = user;
    saveJSON(STORAGE_KEYS.SESSION, user ? user.id : null);
    if (user && user.role === "admin") {
      state.adminEditMode = true;
      const toggle = document.getElementById("adminEditToggle");
      if (toggle) toggle.checked = true;
      updateAdminEditStatusLabel();
    }
    closeModal("authModal");
    syncRoleUI();

    if (!user) {
      showToast("已登出，目前為未登入訪客身分。");
    } else if (user.role === "admin") {
      showToast(`歡迎回來，管理員 ${user.name}。全站文字編輯模式已啟用！`);
    } else {
      showToast(`歡迎登入，${user.org}（客戶身分），您現在可使用維護系統回報維修。`);
    }
  }

  function openAuthModal(defaultTab) {
    const sessionBox = document.getElementById("authCurrentSessionBox");
    if (state.currentUser) {
      sessionBox.hidden = false;
      document.getElementById("sessionRoleTag").textContent =
        state.currentUser.role === "admin" ? "ADMIN SESSION" : "CLIENT SESSION";
      document.getElementById("sessionUserDisplay").textContent =
        `${state.currentUser.name}（帳號：${state.currentUser.username}）`;
      document.getElementById("sessionOrgDisplay").textContent = state.currentUser.org;
    } else {
      sessionBox.hidden = true;
    }

    switchAuthTab(defaultTab || "login");
    document.getElementById("loginError").hidden = true;
    document.getElementById("registerError").hidden = true;
    openModal("authModal");
  }

  function switchAuthTab(tabName) {
    document.querySelectorAll(".auth-tab").forEach((t) => {
      t.classList.toggle("is-active", t.dataset.authTab === tabName);
    });
    document.getElementById("loginForm").hidden = tabName !== "login";
    document.getElementById("registerForm").hidden = tabName !== "register";
  }

  function bindAuthEvents() {
    document.getElementById("authTriggerBtn").addEventListener("click", () => {
      openAuthModal("login");
    });

    document.getElementById("logoutToGuestBtn").addEventListener("click", () => {
      loginUser(null);
    });

    document.querySelectorAll(".auth-tab").forEach((tab) => {
      tab.addEventListener("click", () => switchAuthTab(tab.dataset.authTab));
    });

    // 一般登入提交
    document.getElementById("loginForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const username = document.getElementById("loginUsername").value.trim();
      const password = document.getElementById("loginPassword").value;
      const errEl = document.getElementById("loginError");

      const found = state.users.find((u) => u.username === username && u.password === password);
      if (!found) {
        errEl.textContent = "帳號或密碼錯誤，請重新確認（或點擊下方範例身分快速測試）。";
        errEl.hidden = false;
        return;
      }
      errEl.hidden = true;
      loginUser(found);
    });

    // 範例身分快速切換
    document.querySelectorAll("[data-quick-login]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.quickLogin;
        if (target === "guest") {
          loginUser(null);
          return;
        }
        const found = state.users.find((u) => u.username === target);
        if (found) loginUser(found);
      });
    });

    // 新客戶註冊
    document.getElementById("registerForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const username = document.getElementById("regUsername").value.trim();
      const password = document.getElementById("regPassword").value;
      const name = document.getElementById("regName").value.trim();
      const phone = document.getElementById("regPhone").value.trim();
      const org = document.getElementById("regOrg").value.trim();
      const address = document.getElementById("regAddress").value.trim();
      const errEl = document.getElementById("registerError");

      if (state.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
        errEl.textContent = "此登入帳號已被使用，請改用其他帳號。";
        errEl.hidden = false;
        return;
      }

      const newUser = {
        id: "u-client-" + Date.now(),
        username,
        password,
        role: "client",
        name,
        org,
        phone,
        defaultAddress: address
      };
      state.users.push(newUser);
      saveJSON(STORAGE_KEYS.USERS, state.users);
      errEl.hidden = true;
      document.getElementById("registerForm").reset();
      loginUser(newUser);
    });
  }

  /* ========================================================================
     管理員全站即時文字編輯系統 (UNIVERSAL INLINE CMS)
     — 涵蓋網站所有靜態與動態文字節點，點擊即編輯，自動儲存至 localStorage
     ======================================================================== */
  function isAdminEditingActive() {
    return getCurrentRole() === "admin" && state.adminEditMode;
  }

  function isAdminEditingClick(event) {
    if (!isAdminEditingActive()) return false;
    const target = event.target.closest("[data-edit-id]");
    if (target) {
      event.preventDefault();
      return true;
    }
    return false;
  }

  function discoverAutoEditableElements() {
    // 掃描 header / main / footer 中可能遺漏 data-edit-id 的葉節點文字元素
    const roots = [
      document.getElementById("siteHeader"),
      document.getElementById("mainContent"),
      document.querySelector(".site-footer")
    ].filter(Boolean);

    let autoIdx = 0;
    const candidateSelector = "h1, h2, h3, h4, p, dt, dd, li, span, strong, a, button, label";

    roots.forEach((root) => {
      root.querySelectorAll(candidateSelector).forEach((el) => {
        if (el.hasAttribute("data-edit-id")) return;
        if (el.closest("[data-admin-ui='true']")) return;
        if (el.closest("#roleBadge") || el.id === "roleBadge" || el.id === "authTriggerBtn") return;
        if (el.closest(".header-kelvin-pill") || el.closest(".telemetry-chip")) return;
        if (el.closest("#maintenanceReportForm input, #maintenanceReportForm select, #maintenanceReportForm textarea")) return;
        if (el.closest(".ticket-card")) return; // 動態工單資料本身不列入靜態文案 CMS
        if (el.querySelector("[data-edit-id]")) return;

        // 僅針對自身含有純文字且不含子元素結構的葉節點
        const hasElementChildren = el.children.length > 0;
        const text = el.textContent.trim();
        if (!hasElementChildren && text.length > 0) {
          el.setAttribute("data-edit-id", `auto.${el.tagName.toLowerCase()}.${autoIdx++}`);
        }
      });
    });
  }

  function refreshCmsBindings() {
    discoverAutoEditableElements();

    const editable = isAdminEditingActive();
    document.querySelectorAll("[data-edit-id]").forEach((el) => {
      if (el.closest("[data-admin-ui='true']")) return;
      const key = el.getAttribute("data-edit-id");

      // 首次記錄預設原文（以 innerHTML 保留如 <br> 換行）
      if (!(key in state.defaultTexts)) {
        state.defaultTexts[key] = el.innerText;
      }

      // 套用已儲存的客製文案（所有身分：訪客、客戶、管理員都會看到管理員修改後的最新文字！）
      if (Object.prototype.hasOwnProperty.call(state.cmsTexts, key)) {
        const savedText = state.cmsTexts[key];
        if (el.innerText !== savedText) {
          el.innerText = savedText;
        }
      }

      if (editable) {
        el.setAttribute("contenteditable", "true");
        el.setAttribute("spellcheck", "false");
        el.setAttribute("title", "管理員模式：點擊可直接修改文字");
      } else {
        el.removeAttribute("contenteditable");
        el.removeAttribute("title");
      }

      if (!el.dataset.cmsBound) {
        el.dataset.cmsBound = "1";

        // 編輯模式下點擊連結或按鈕不觸發跳轉，直接進入文字編輯
        el.addEventListener("click", (e) => {
          if (isAdminEditingActive()) {
            if (el.tagName === "A" || el.closest("a") || el.tagName === "BUTTON") {
              e.preventDefault();
            }
          }
        });

        // 單行元素按 Enter 直接完成儲存（Shift+Enter 可換行；Hero 標題與段落保留 Enter 換行）
        el.addEventListener("keydown", (e) => {
          if (!isAdminEditingActive()) return;
          if (e.key === "Escape") {
            e.preventDefault();
            const revertTo = Object.prototype.hasOwnProperty.call(state.cmsTexts, key)
              ? state.cmsTexts[key]
              : state.defaultTexts[key];
            el.innerText = revertTo;
            el.blur();
          } else if (e.key === "Enter" && !e.shiftKey && !["H1", "P"].includes(el.tagName)) {
            e.preventDefault();
            el.blur();
          }
        });

        // 失焦時即時儲存變更
        el.addEventListener("blur", () => {
          if (!isAdminEditingActive()) return;
          const currentVal = el.innerText;
          const defaultVal = state.defaultTexts[key] ?? "";

          if (currentVal === defaultVal) {
            if (Object.prototype.hasOwnProperty.call(state.cmsTexts, key)) {
              delete state.cmsTexts[key];
              saveJSON(STORAGE_KEYS.CMS, state.cmsTexts);
              updateCmsCounter();
              showToast("已還原該處為預設文字");
            }
          } else if (state.cmsTexts[key] !== currentVal) {
            state.cmsTexts[key] = currentVal;
            saveJSON(STORAGE_KEYS.CMS, state.cmsTexts);
            // 若頁面中有相同 data-edit-id 的元素（如多張卡片共用的標籤），同步更新
            document.querySelectorAll(`[data-edit-id="${CSS.escape(key)}"]`).forEach((peer) => {
              if (peer !== el) peer.innerText = currentVal;
            });
            updateCmsCounter();
            showToast("文字修改已即時儲存");
          }
        });
      }
    });
  }

  function updateCmsCounter() {
    const count = Object.keys(state.cmsTexts).length;
    const el = document.getElementById("cmsModifiedCount");
    if (el) el.textContent = `已修改 ${count} 處`;
  }

  function updateAdminEditStatusLabel() {
    const el = document.getElementById("adminEditStatusText");
    if (!el) return;
    el.textContent = state.adminEditMode
      ? "全站文字編輯：開啟（直接點擊頁面上任意文字即可修改）"
      : "全站文字編輯：已暫停（可正常點擊連結與預覽介面）";
  }

  function bindAdminStudioBar() {
    const toggle = document.getElementById("adminEditToggle");
    if (toggle) {
      toggle.addEventListener("change", () => {
        state.adminEditMode = toggle.checked;
        document.body.setAttribute("data-admin-edit", state.adminEditMode ? "on" : "off");
        updateAdminEditStatusLabel();
        refreshCmsBindings();
        showToast(state.adminEditMode ? "已開啟全站文字即時編輯模式" : "已暫停文字編輯，切換為預覽互動模式");
      });
    }

    document.getElementById("openCmsLogBtn").addEventListener("click", () => {
      renderCmsHistoryModal();
      openModal("cmsHistoryModal");
    });

    document.getElementById("exportCmsBtn").addEventListener("click", () => {
      const payload = {
        brand: "一展照明 YI ZHAN LIGHTING",
        exportedAt: formatNow(),
        modifiedCount: Object.keys(state.cmsTexts).length,
        texts: state.cmsTexts
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "yizhan-lighting-texts.json";
      a.click();
      URL.revokeObjectURL(url);
      showToast("已匯出目前自訂文案 JSON 檔案");
    });

    document.getElementById("resetCmsBtn").addEventListener("click", () => {
      const count = Object.keys(state.cmsTexts).length;
      if (count === 0) {
        showToast("目前所有文字皆為原廠預設值。");
        return;
      }
      if (!confirm(`確定要還原全部 ${count} 處已修改的網站文字為預設值嗎？`)) return;

      Object.keys(state.cmsTexts).forEach((key) => {
        if (key in state.defaultTexts) {
          document.querySelectorAll(`[data-edit-id="${CSS.escape(key)}"]`).forEach((el) => {
            el.innerText = state.defaultTexts[key];
          });
        }
      });
      state.cmsTexts = {};
      saveJSON(STORAGE_KEYS.CMS, state.cmsTexts);
      updateCmsCounter();
      showToast("已將全站文字還原為預設值");
    });
  }

  function renderCmsHistoryModal() {
    const body = document.getElementById("cmsHistoryBody");
    const keys = Object.keys(state.cmsTexts);
    if (keys.length === 0) {
      body.innerHTML = `<p style="color:var(--ink-muted);">目前尚未修改任何網站文字。開啟「全站文字編輯」後，直接點擊網頁上的標題、內文、規格或頁尾即可即時編輯。</p>`;
      return;
    }

    body.innerHTML = keys
      .map(
        (key) => `
      <div class="cms-log-item">
        <div>
          <span class="cms-log-key">${escapeHTML(key)}</span>
          <div class="cms-log-diff">
            <del>原預設：${escapeHTML(state.defaultTexts[key] || "（動態區塊）")}</del>
            <ins>目前顯示：${escapeHTML(state.cmsTexts[key])}</ins>
          </div>
        </div>
        <button type="button" class="btn-outline-sm js-revert-one" data-cms-key="${escapeHTML(key)}">還原此項</button>
      </div>
    `
      )
      .join("");

    body.querySelectorAll(".js-revert-one").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.cmsKey;
        delete state.cmsTexts[key];
        saveJSON(STORAGE_KEYS.CMS, state.cmsTexts);
        if (key in state.defaultTexts) {
          document.querySelectorAll(`[data-edit-id="${CSS.escape(key)}"]`).forEach((el) => {
            el.innerText = state.defaultTexts[key];
          });
        }
        updateCmsCounter();
        renderCmsHistoryModal();
        showToast("已還原單筆文字為預設值");
      });
    });
  }

  /* ========================================================================
     通用 Modal 與分類篩選
     ======================================================================== */
  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.hidden = false;
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  }

  function bindModalsAndFilters() {
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.hidden = true;
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop:not([hidden])").forEach((m) => (m.hidden = true));
      }
    });

    // 燈具分類篩選
    document.querySelectorAll("#productFilterBar .filter-tab").forEach((tab) => {
      tab.addEventListener("click", (e) => {
        if (isAdminEditingClick(e)) return;
        state.activeCategory = tab.dataset.category;
        document.querySelectorAll("#productFilterBar .filter-tab").forEach((t) => {
          t.classList.toggle("is-active", t === tab);
        });
        renderProducts();
      });
    });
  }

  /* ========================================================================
     啟動入口
     ======================================================================== */
  function bootstrap() {
    initStorage();
    bindLightingControls();
    bindAuthEvents();
    bindAdminStudioBar();
    bindModalsAndFilters();

    applyLightingEngine();
    renderProducts();
    renderProjects();
    syncRoleUI();
  }

  document.addEventListener("DOMContentLoaded", bootstrap);
})();
