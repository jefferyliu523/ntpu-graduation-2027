(() => {
  const mount = document.getElementById('outfit-mixer-app');
  if (!mount) return;

  // 初始化色碼與預設狀態
  let currentStyle = 'classic'; // 'classic' 或 'double'
  let activePart = 'jacket';    // 'jacket', 'shirt', 'bowtie', 'pocket', 'trousers'
  
  const colors = {
    jacket: '#1B2A4A',
    shirt: '#FFFFFF',
    bowtie: '#6E2630',
    pocket: '#9AD1DE',
    trousers: '#1B2A4A'
  };

  const partNames = {
    jacket: '西裝外套 / Blazer',
    shirt: '襯衫 / Shirt',
    bowtie: '領結、領帶 / Bow Tie',
    pocket: '口袋巾、胸花 / Pocket Square',
    trousers: '西裝長褲 / Trousers'
  };

  const palette = [
    { hex: '#141414', name: '經典黑' },
    { hex: '#1B2A4A', name: '午夜藍' },
    { hex: '#6E2630', name: '勃根地酒紅' },
    { hex: '#9AD1DE', name: '薄荷藍' },
    { hex: '#C9CED6', name: '復古銀灰' },
    { hex: '#4A3E3D', name: '可可深棕' }
  ];

  const presets = [
    {
      name: '經典午夜藍',
      desc: '午夜藍外套 + 白色襯衫 + 酒紅領結',
      colors: { jacket: '#1B2A4A', shirt: '#FFFFFF', bowtie: '#6E2630', pocket: '#9AD1DE', trousers: '#1B2A4A' }
    },
    {
      name: '復古英倫風',
      desc: '酒紅外套 + 黑色領結 + 銀灰口袋巾',
      colors: { jacket: '#6E2630', shirt: '#FFFFFF', bowtie: '#141414', pocket: '#C9CED6', trousers: '#4A3E3D' }
    },
    {
      name: '全黑紳士',
      desc: '經典黑外套 + 黑色領結 + 薄荷藍胸花',
      colors: { jacket: '#141414', shirt: '#FFFFFF', bowtie: '#141414', pocket: '#9AD1DE', trousers: '#141414' }
    }
  ];

  // 1. 建立 UI 框架
  const header = document.createElement('div');
  header.className = 'mixer-ticket-header';
  header.innerHTML = `
    <p class="eyebrow">PROM OUTFIT MIX & MATCH</p>
    <h2>舞會穿搭混搭試衣間</h2>
    <p class="mixer-subtitle">點擊色票自訂西裝、襯衫、領結與配件顏色，預覽你的專屬舞會造型</p>
  `;

  const container = document.createElement('div');
  container.className = 'mixer-grid';

  // 2. 左側：穿搭預覽與款式切換
  const leftCol = document.createElement('div');
  leftCol.className = 'mixer-preview-card';
  leftCol.innerHTML = `
    <div class="card-top">
      <h3>穿搭預覽</h3>
      <div class="style-selector">
        <span>切換款式：</span>
        <button type="button" class="btn-style active" data-style="classic">經典西裝</button>
        <button type="button" class="btn-style" data-style="double">雙排扣 / 燕尾服</button>
      </div>
    </div>
    <div class="canvas-wrapper">
      <div class="mannequin-container">
        <!-- SVG 人台插畫 -->
        <svg id="mannequin-svg" viewBox="0 0 320 540" width="100%" height="100%">
          <defs>
            <!-- 陰影濾鏡，給衣服增加立體感 -->
            <linearGradient id="stand-grad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#4a4238"/>
              <stop offset="50%" stop-color="#8a7968"/>
              <stop offset="100%" stop-color="#363028"/>
            </linearGradient>
            <filter id="clothing-shadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-opacity="0.15"/>
            </filter>
          </defs>

          <!-- 1. 木質人台支架與底座 -->
          <g id="part-stand">
            <!-- 吊線/立桿 -->
            <rect x="156" y="70" width="8" height="420" fill="url(#stand-grad)" stroke="#191915" stroke-width="1.5"/>
            <!-- 頂部圓頭 -->
            <circle cx="160" cy="72" r="12" fill="url(#stand-grad)" stroke="#191915" stroke-width="1.5"/>
            <path d="M 148 76 Q 160 82 172 76" fill="none" stroke="#191915" stroke-width="1.5"/>
            <!-- 頸部底托 -->
            <path d="M 142 120 Q 160 126 178 120 L 174 126 Q 160 131 146 126 Z" fill="#665b50" stroke="#191915" stroke-width="1.2"/>
            <!-- 底部三腳架/圓盤 -->
            <path d="M 120 490 L 200 490 L 215 510 L 105 510 Z" fill="url(#stand-grad)" stroke="#191915" stroke-width="1.5"/>
            <!-- 皮鞋 (固定不變色) -->
            <g id="shoes" fill="#191915" stroke="#111" stroke-width="1">
              <path d="M 116 464 Q 112 468 108 474 Q 106 480 112 482 L 132 481 L 134 466 Z"/>
              <path d="M 188 464 Q 192 468 196 474 Q 198 480 192 482 L 172 481 L 170 466 Z"/>
              <rect x="110" y="481" width="22" height="4" rx="1" fill="#0d0d0a"/>
              <rect x="172" y="481" width="22" height="4" rx="1" fill="#0d0d0a"/>
            </g>
          </g>

          <!-- 2. 襯衫層 (可著色) -->
          <g id="shirt-layer" class="interactive-part" data-part="shirt">
            <!-- 領口胸前三角形 -->
            <polygon points="144,124 176,124 160,185" fill="var(--color-shirt, #fff)"/>
            <line x1="160" y1="135" x2="160" y2="185" stroke="#191915" stroke-width="1" stroke-dasharray="2,2"/>
            <!-- 襯衫翻領 -->
            <polygon points="144,124 153,138 147,144" fill="#f0f0f0" stroke="#191915" stroke-width="1"/>
            <polygon points="176,124 167,138 173,144" fill="#f0f0f0" stroke="#191915" stroke-width="1"/>
            <!-- 袖口 -->
            <polygon points="98,280 106,280 104,284 96,284" fill="var(--color-shirt, #fff)" stroke="#191915" stroke-width="1"/>
            <polygon points="214,280 222,280 224,284 216,284" fill="var(--color-shirt, #fff)" stroke="#191915" stroke-width="1"/>
          </g>

          <!-- 3. 西裝長褲層 (可著色) -->
          <g id="trousers-layer" class="interactive-part" data-part="trousers" filter="url(#clothing-shadow)">
            <path d="M 128 260 L 192 260 L 202 310 L 208 466 L 174 466 L 160 330 L 146 466 L 112 466 L 118 310 Z" fill="var(--color-trousers, #1B2A4A)" stroke="#191915" stroke-width="1.6"/>
            <!-- 褲子中線摺痕 -->
            <line x1="134" y1="285" x2="132" y2="464" stroke="#191915" stroke-width="1" stroke-dasharray="2,2" opacity="0.4"/>
            <line x1="186" y1="285" x2="188" y2="464" stroke="#191915" stroke-width="1" stroke-dasharray="2,2" opacity="0.4"/>
            <!-- 檔部線 -->
            <line x1="160" y1="270" x2="160" y2="330" stroke="#191915" stroke-width="1.2"/>
          </g>

          <!-- 4. 西裝外套層 (可著色，含款式切換) -->
          <g id="jacket-layer" class="interactive-part" data-part="jacket" filter="url(#clothing-shadow)">
            <!-- 經典單排扣款式 -->
            <g id="style-classic-svg">
              <!-- 左袖 -->
              <path d="M 124 140 C 110 150, 96 180, 96 280 L 108 278 C 108 200, 118 160, 128 144 Z" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.5"/>
              <!-- 右袖 -->
              <path d="M 196 140 C 210 150, 224 180, 224 280 L 212 278 C 212 200, 202 160, 192 144 Z" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.5"/>
              <!-- 身軀主體 -->
              <path d="M 124 140 C 135 140, 185 140, 196 140 C 205 160, 205 230, 201 276 C 180 286, 140 286, 119 276 C 115 230, 115 160, 124 140 Z" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.6"/>
              <!-- 經典翻領 (Lapels) -->
              <path d="M 124 140 L 140 140 L 152 188 L 160 220 L 144 195 L 138 174 Z" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.2"/>
              <path d="M 196 140 L 180 140 L 168 188 L 160 220 L 176 195 L 182 174 Z" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.2"/>
              <!-- 翻領縫線陰影 -->
              <path d="M 140 140 L 152 188 L 160 220" fill="none" stroke="#191915" stroke-width="1.5"/>
              <path d="M 180 140 L 168 188 L 160 220" fill="none" stroke="#191915" stroke-width="1.5"/>
              <!-- 鈕扣 -->
              <circle cx="160" cy="225" r="3.2" fill="#191915"/>
              <circle cx="160" cy="245" r="3.2" fill="#191915"/>
              <!-- 下擺前襟開口 -->
              <path d="M 160 248 L 152 284 M 160 248 L 168 284" stroke="#191915" stroke-width="1.2"/>
              <!-- 左右口袋蓋 -->
              <rect x="123" y="234" width="22" height="6" rx="1" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.2"/>
              <rect x="175" y="234" width="22" height="6" rx="1" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.2"/>
            </g>

            <!-- 雙排扣/燕尾服款式 -->
            <g id="style-double-svg" display="none">
              <!-- 左袖 -->
              <path d="M 122 140 C 108 150, 94 180, 94 280 L 106 278 C 106 200, 116 160, 126 144 Z" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.5"/>
              <!-- 右袖 -->
              <path d="M 198 140 C 212 150, 226 180, 226 280 L 214 278 C 214 200, 204 160, 194 144 Z" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.5"/>
              <!-- 雙排扣寬大前襟 -->
              <path d="M 122 140 C 135 140, 185 140, 198 140 C 206 160, 206 230, 202 270 L 176 275 L 144 275 L 118 270 Z" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.6"/>
              <!-- 寬領 (Peak Lapels) -->
              <path d="M 122 140 L 134 140 L 148 180 L 158 202 L 142 188 L 132 168 Z" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.2"/>
              <path d="M 198 140 L 186 140 L 172 180 L 162 202 L 178 188 L 188 168 Z" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.2"/>
              <!-- 雙排扣 6 顆鈕扣 -->
              <circle cx="151" cy="204" r="3" fill="#dfb342" stroke="#191915" stroke-width="0.8"/>
              <circle cx="169" cy="204" r="3" fill="#dfb342" stroke="#191915" stroke-width="0.8"/>
              <circle cx="151" cy="222" r="3" fill="#dfb342" stroke="#191915" stroke-width="0.8"/>
              <circle cx="169" cy="222" r="3" fill="#dfb342" stroke="#191915" stroke-width="0.8"/>
              <circle cx="151" cy="240" r="3" fill="#dfb342" stroke="#191915" stroke-width="0.8"/>
              <circle cx="169" cy="240" r="3" fill="#dfb342" stroke="#191915" stroke-width="0.8"/>
              <!-- 雙排扣口袋 -->
              <rect x="122" y="228" width="20" height="5" rx="0.5" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.2"/>
              <rect x="178" y="228" width="20" height="5" rx="0.5" fill="var(--color-jacket, #1B2A4A)" stroke="#191915" stroke-width="1.2"/>
            </g>
          </g>

          <!-- 5. 口袋巾層 (可著色) -->
          <g id="pocket-layer" class="interactive-part" data-part="pocket">
            <polygon points="131,170 137,164 142,170" fill="var(--color-pocket, #9AD1DE)" stroke="#191915" stroke-width="1"/>
            <polygon points="135,170 142,163 145,170" fill="var(--color-pocket, #9AD1DE)" stroke="#191915" stroke-width="1"/>
            <line x1="130" y1="170" x2="146" y2="170" stroke="#191915" stroke-width="1.5"/>
          </g>

          <!-- 6. 領結層 (可著色) -->
          <g id="bowtie-layer" class="interactive-part" data-part="bowtie">
            <!-- 領結左右結翼 -->
            <polygon points="160,135 151,128 148,138 160,135" fill="var(--color-bowtie, #6E2630)" stroke="#191915" stroke-width="1.2"/>
            <polygon points="160,135 169,128 172,138 160,135" fill="var(--color-bowtie, #6E2630)" stroke="#191915" stroke-width="1.2"/>
            <!-- 中央結 -->
            <rect x="157" y="131" width="6" height="8" rx="1" fill="var(--color-bowtie, #6E2630)" stroke="#191915" stroke-width="1.2"/>
          </g>

          <!-- 7. 指引線與標籤定位錨點 (不隨縮放失真) -->
          <g id="guide-lines" stroke="#191915" stroke-width="1.2" stroke-dasharray="3,3" opacity="0.65">
            <!-- 西裝外套 -->
            <line x1="120" y1="178" x2="60" y2="178"/>
            <circle cx="120" cy="178" r="2.5" fill="#191915"/>
            <!-- 襯衫 -->
            <line x1="158" y1="165" x2="60" y2="255"/>
            <circle cx="158" cy="165" r="2.5" fill="#191915"/>
            <!-- 領結 -->
            <line x1="160" y1="134" x2="260" y2="134"/>
            <circle cx="160" cy="134" r="2.5" fill="#191915"/>
            <!-- 口袋巾 -->
            <line x1="138" y1="167" x2="260" y2="198"/>
            <circle cx="138" cy="167" r="2.5" fill="#191915"/>
            <!-- 長褲 -->
            <line x1="170" y1="360" x2="260" y2="360"/>
            <circle cx="170" cy="360" r="2.5" fill="#191915"/>
          </g>
        </svg>

        <!-- 懸浮指引標籤（桌機版顯示） -->
        <div class="part-tag tag-jacket" data-part="jacket"><span>西裝外套 / Blazer</span><strong id="tag-hex-jacket">#1B2A4A</strong></div>
        <div class="part-tag tag-shirt" data-part="shirt"><span>襯衫 / Shirt</span><strong id="tag-hex-shirt">#FFFFFF</strong></div>
        <div class="part-tag tag-bowtie" data-part="bowtie"><span>領結、領帶 / Bow Tie</span><strong id="tag-hex-bowtie">#6E2630</strong></div>
        <div class="part-tag tag-pocket" data-part="pocket"><span>口袋巾、胸花 / Pocket Square</span><strong id="tag-hex-pocket">#9AD1DE</strong></div>
        <div class="part-tag tag-trousers" data-part="trousers"><span>西裝長褲 / Trousers</span><strong id="tag-hex-trousers">#1B2A4A</strong></div>
      </div>
    </div>
  `;

  // 3. 右側：調色盤與推薦組合
  const rightCol = document.createElement('div');
  rightCol.className = 'mixer-controls-card';
  rightCol.innerHTML = `
    <!-- 步驟 01：部位選擇 -->
    <div class="control-section">
      <div class="section-badge">01</div>
      <h4>選擇搭配部位 / SELECT PART</h4>
      <div class="part-selector" role="radiogroup" aria-label="選擇搭配部位">
        ${Object.entries(partNames).map(([key, name]) => `
          <button type="button" class="btn-part ${key === activePart ? 'active' : ''}" data-part="${key}">
            <span class="part-dot" style="background-color: ${colors[key]}"></span>
            <span class="part-label">${name.split(' / ')[0]}</span>
          </button>
        `).join('')}
      </div>
    </div>

    <!-- 步驟 02：色票自訂 -->
    <div class="control-section">
      <div class="section-badge">02</div>
      <h4>推薦舞會色票 / RECOMMENDED PALETTE</h4>
      <div class="palette-grid">
        ${palette.map(p => `
          <button type="button" class="btn-swatch" data-hex="${p.hex}" style="--swatch-color: ${p.hex}" title="${p.name}">
            <span class="swatch-name">${p.name}</span>
            <span class="swatch-hex">${p.hex}</span>
          </button>
        `).join('')}
        <button type="button" class="btn-swatch btn-custom-color" id="custom-color-trigger">
          <span class="swatch-name">+ 自訂顏色</span>
          <span class="swatch-hex" id="custom-color-hex">選擇色碼</span>
          <input type="color" id="native-color-picker" style="opacity: 0; position: absolute; width: 1px; height: 1px;">
        </button>
      </div>
    </div>

    <!-- 步驟 03：官方推薦配色 -->
    <div class="control-section">
      <div class="section-badge">03</div>
      <h4>官方推薦配色組合 / PRESET COMBOS</h4>
      <div class="preset-list">
        ${presets.map((p, idx) => `
          <button type="button" class="btn-preset" data-preset-idx="${idx}">
            <div class="preset-info">
              <strong>${p.name}</strong>
              <small>${p.desc}</small>
            </div>
            <div class="preset-preview-dots">
              <span style="background-color: ${p.colors.jacket}"></span>
              <span style="background-color: ${p.colors.shirt}"></span>
              <span style="background-color: ${p.colors.bowtie}"></span>
            </div>
          </button>
        `).join('')}
      </div>
    </div>

    <!-- 底部功能按鈕 -->
    <div class="mixer-actions">
      <button type="button" class="btn-action btn-copy-hex" id="btn-copy-outfit">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        複製整套色碼 (HEX)
      </button>
      <button type="button" class="btn-action btn-favorite" id="btn-save-outfit">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
        加入我的收藏
      </button>
    </div>

    <!-- 收藏清單抽屜 -->
    <div class="favorites-section" id="favorites-box" hidden>
      <h5>我的收藏造型 (<span id="fav-count">0</span>)</h5>
      <div class="favorites-list" id="fav-list"></div>
    </div>

    <p class="mixer-disclaimer">提示：色票僅供參考，挑選租借或購置時可出示色碼與店家對齊。</p>
  `;

  container.append(leftCol, rightCol);
  mount.append(header, container);

  // 4. 更新畫面與 SVG 顏色變數
  const svgEl = document.getElementById('mannequin-svg');
  const nativePicker = document.getElementById('native-color-picker');
  const customHexLabel = document.getElementById('custom-color-hex');

  function updateVisuals() {
    // 1. 套用顏色到 SVG CSS 變數
    Object.entries(colors).forEach(([part, hex]) => {
      svgEl.style.setProperty(`--color-${part}`, hex);
      // 更新懸浮標籤內容
      const tagHex = document.getElementById(`tag-hex-${part}`);
      if (tagHex) tagHex.textContent = hex;
      // 更新部位按鈕色點
      const btn = document.querySelector(`.btn-part[data-part="${part}"] .part-dot`);
      if (btn) btn.style.backgroundColor = hex;
    });

    // 2. 更新當前部位高亮狀態
    document.querySelectorAll('.btn-part').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.part === activePart);
    });
    document.querySelectorAll('.part-tag').forEach(tag => {
      tag.classList.toggle('active', tag.dataset.part === activePart);
    });

    // 3. 更新色票按鈕選中狀態
    document.querySelectorAll('.btn-swatch').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.hex === colors[activePart]);
    });
  }

  // 5. 事件監聽
  // 款式切換
  document.querySelectorAll('.btn-style').forEach(btn => {
    btn.addEventListener('click', () => {
      const style = btn.dataset.style;
      currentStyle = style;
      document.querySelectorAll('.btn-style').forEach(b => b.classList.toggle('active', b === btn));
      document.getElementById('style-classic-svg').style.display = style === 'classic' ? 'inline' : 'none';
      document.getElementById('style-double-svg').style.display = style === 'double' ? 'inline' : 'none';
    });
  });

  // 點選部位
  document.querySelectorAll('.btn-part, .part-tag, .interactive-part').forEach(el => {
    el.addEventListener('click', (e) => {
      const part = el.dataset.part;
      if (part) {
        activePart = part;
        updateVisuals();
      }
    });
  });

  // 點選色票
  document.querySelectorAll('.btn-swatch[data-hex]').forEach(btn => {
    btn.addEventListener('click', () => {
      colors[activePart] = btn.dataset.hex;
      updateVisuals();
    });
  });

  // 自訂調色盤
  document.getElementById('custom-color-trigger').addEventListener('click', () => {
    nativePicker.click();
  });
  nativePicker.addEventListener('input', (e) => {
    const hex = e.target.value.toUpperCase();
    colors[activePart] = hex;
    customHexLabel.textContent = hex;
    updateVisuals();
  });

  // 官方推薦
  document.querySelectorAll('.btn-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.presetIdx, 10);
      const preset = presets[idx];
      if (preset) {
        Object.assign(colors, preset.colors);
        updateVisuals();
        showToast(`已套用配色：${preset.name}`);
      }
    });
  });

  // 複製色碼
  document.getElementById('btn-copy-outfit').addEventListener('click', () => {
    const text = `【2027 畢業舞會穿搭色碼】\n` +
      `款式：${currentStyle === 'classic' ? '經典西裝' : '雙排扣/燕尾服'}\n` +
      `• 外套：${colors.jacket}\n` +
      `• 襯衫：${colors.shirt}\n` +
      `• 領結：${colors.bowtie}\n` +
      `• 口袋巾：${colors.pocket}\n` +
      `• 長褲：${colors.trousers}`;
    navigator.clipboard.writeText(text)
      .then(() => showToast('整套色碼已複製到剪貼簿！'))
      .catch(() => showToast('複製失敗，請手動記錄色碼'));
  });

  // 收藏功能
  const favBox = document.getElementById('favorites-box');
  const favList = document.getElementById('fav-list');
  const favCount = document.getElementById('fav-count');

  function loadFavorites() {
    const favs = JSON.parse(localStorage.getItem('prom_outfit_favs') || '[]');
    favCount.textContent = favs.length;
    favBox.hidden = favs.length === 0;
    favList.innerHTML = favs.map((f, idx) => `
      <div class="fav-item">
        <div class="fav-dots">
          <span style="background-color: ${f.colors.jacket}"></span>
          <span style="background-color: ${f.colors.shirt}"></span>
          <span style="background-color: ${f.colors.bowtie}"></span>
          <span style="background-color: ${f.colors.trousers}"></span>
        </div>
        <div class="fav-meta">
          <strong>${f.style === 'classic' ? '經典西裝' : '雙排扣'}</strong>
          <small>${f.colors.jacket} | ${f.colors.bowtie}</small>
        </div>
        <button type="button" class="btn-apply-fav" data-idx="${idx}">套用</button>
        <button type="button" class="btn-del-fav" data-idx="${idx}">×</button>
      </div>
    `).join('');

    // 套用收藏
    favList.querySelectorAll('.btn-apply-fav').forEach(b => {
      b.addEventListener('click', () => {
        const f = favs[b.dataset.idx];
        Object.assign(colors, f.colors);
        currentStyle = f.style;
        document.querySelector(`.btn-style[data-style="${currentStyle}"]`).click();
        updateVisuals();
        showToast('已套用收藏造型');
      });
    });

    // 刪除收藏
    favList.querySelectorAll('.btn-del-fav').forEach(b => {
      b.addEventListener('click', () => {
        favs.splice(b.dataset.idx, 1);
        localStorage.setItem('prom_outfit_favs', JSON.stringify(favs));
        loadFavorites();
        showToast('已移除該收藏');
      });
    });
  }

  document.getElementById('btn-save-outfit').addEventListener('click', () => {
    const favs = JSON.parse(localStorage.getItem('prom_outfit_favs') || '[]');
    if (favs.length >= 6) {
      showToast('收藏上限為 6 組，請先刪除舊的造型');
      return;
    }
    favs.push({ style: currentStyle, colors: { ...colors }, time: Date.now() });
    localStorage.setItem('prom_outfit_favs', JSON.stringify(favs));
    loadFavorites();
    showToast('已加入我的收藏造型！');
  });

  // Toast 提示
  function showToast(msg) {
    let t = document.getElementById('mixer-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'mixer-toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2500);
  }

  updateVisuals();
  loadFavorites();
})();