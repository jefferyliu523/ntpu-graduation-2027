const GAS_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbz81YNuP8ZIiP4yKkL1pu3w5L4jd7evJdegmV3CpZKJYShgPwYKL28OT9YhrSwp8V49/exec";

const GOOGLE_CLIENT_ID = "294986308321-k7tiv6gkjino8oqplgs8doijar7kgiib.apps.googleusercontent.com";

const ALLOWED_DOMAINS = ["gm.ntpu.edu.tw", "ntpu.edu.tw"];

const state = {
  activeCategory: "king",
  searchQuery: "",
  king: [],
  queen: [],
  idToken: "",
  tokenExp: 0,
  userEmail: "",
  myVotes: { king: null, queen: null },
};

const toastEl = document.getElementById("global-toast");
const nominatePanel = document.getElementById("nominate-panel");
const authLoggedOutEl = document.getElementById("auth-logged-out");
const authLoggedInEl = document.getElementById("auth-logged-in");
const userEmailDisplayEl = document.getElementById("user-email-display");
const myVoteStatusEl = document.getElementById("my-vote-status");

function showToast(message, isError = false) {
  toastEl.textContent = message;
  toastEl.classList.toggle("error", isError);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseJwtPayload(token) {
  const base64Url = token.split(".")[1];
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const jsonPayload = decodeURIComponent(
    atob(base64)
      .split("")
      .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
      .join("")
  );
  return JSON.parse(jsonPayload);
}

function isTokenValid() {
  if (!state.idToken) return false;
  if (state.tokenExp && Date.now() >= state.tokenExp * 1000) {
    state.idToken = "";
    state.userEmail = "";
    state.myVotes = { king: null, queen: null };
    updateAuthUI();
    renderList();
    return false;
  }
  return true;
}

function renderMyVoteStatus() {
  if (!state.userEmail) return;
  const kingObj = state.king.find((c) => c.id === state.myVotes.king);
  const queenObj = state.queen.find((c) => c.id === state.myVotes.queen);

  const kingText = kingObj ? `已投「${kingObj.name}」` : "尚未投票";
  const queenText = queenObj ? `已投「${queenObj.name}」` : "尚未投票";
  myVoteStatusEl.textContent = `👑 舞王：${kingText} ｜ 👸 舞后：${queenText}`;
}

function updateAuthUI() {
  if (state.idToken && state.userEmail) {
    authLoggedOutEl.classList.add("hidden");
    authLoggedInEl.classList.remove("hidden");
    userEmailDisplayEl.textContent = state.userEmail;
    renderMyVoteStatus();
  } else {
    authLoggedOutEl.classList.remove("hidden");
    authLoggedInEl.classList.add("hidden");
    userEmailDisplayEl.textContent = "";
    myVoteStatusEl.textContent = "";
  }
}

async function fetchMyStatus() {
  if (!isTokenValid()) return;
  myVoteStatusEl.textContent = "正在同步你的投票紀錄...";
  try {
    const res = await fetch(GAS_WEB_APP_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "my_status", idToken: state.idToken }),
    });
    const data = await res.json();
    if (data.success && data.voted) {
      state.myVotes = data.voted;
      renderMyVoteStatus();
      renderList();
    }
  } catch (err) {
    myVoteStatusEl.textContent = "👑 舞王 / 👸 舞后各限投 1 票";
  }
}

async function handleCredentialResponse(response) {
  try {
    const payload = parseJwtPayload(response.credential);
    const email = String(payload.email || "").toLowerCase().trim();

    if (ALLOWED_DOMAINS.length > 0) {
      const isAllowed = ALLOWED_DOMAINS.some((domain) =>
        email.endsWith("@" + domain.toLowerCase())
      );
      if (!isAllowed) {
        showToast(
          `登入失敗：請切換為學校專用 Gmail（@${ALLOWED_DOMAINS[0]}），目前選取的是 ${email}`,
          true
        );
        return;
      }
    }

    state.idToken = response.credential;
    state.tokenExp = Number(payload.exp) || 0;
    state.userEmail = email;
    updateAuthUI();
    showToast(`歡迎 ${email}，你現在可以進行提名與投票囉！`);
    await fetchMyStatus();
  } catch (err) {
    showToast("登入解析失敗，請重新點擊 Google 登入按鈕。", true);
  }
}

function initGoogleSignIn(attemptsLeft = 40) {
  const mount = document.getElementById("g_id_signin");
  if (GOOGLE_CLIENT_ID.includes("請貼上")) {
    mount.textContent = "票選登入尚未開放。";
    return;
  }

  if (!window.google?.accounts?.id) {
    if (attemptsLeft > 0) setTimeout(() => initGoogleSignIn(attemptsLeft - 1), 250);
    else mount.textContent = "Google 登入未載入。請重新整理頁面，或複製網址到 Chrome 或 Safari 開啟。";
    return;
  }

  const initOptions = {
    client_id: GOOGLE_CLIENT_ID,
    callback: handleCredentialResponse,
    use_fedcm_for_button: true,
  };
  if (ALLOWED_DOMAINS.length > 0) {
    initOptions.hd = ALLOWED_DOMAINS[0];
  }

  window.google.accounts.id.initialize(initOptions);
  window.google.accounts.id.renderButton(mount, {
    theme: "outline",
    size: "large",
    text: "signin_with",
    shape: "rectangular",
  });
}

// 登出 / 切換帳號
document.getElementById("logout-btn").addEventListener("click", () => {
  state.idToken = "";
  state.tokenExp = 0;
  state.userEmail = "";
  state.myVotes = { king: null, queen: null };
  if (window.google?.accounts?.id) {
    window.google.accounts.id.disableAutoSelect();
  }
  updateAuthUI();
  renderList();
  nominatePanel.classList.add("hidden");
  showToast("已登出目前帳號，請重新點選「使用 Google 帳戶登入」切換學校信箱。");
});

// 展開 / 收合提名表單
document.getElementById("toggle-nominate-btn").addEventListener("click", () => {
  if (!isTokenValid()) {
    showToast("請先在上方登入學校 Google 帳號（@gm.ntpu.edu.tw），再進行提名！", true);
    return;
  }
  nominatePanel.classList.toggle("hidden");
  document.getElementById("nom-category").value = state.activeCategory;
});

// 切換舞王 / 舞后分頁
document.querySelectorAll(".vote-tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.activeCategory = btn.dataset.category;
    document.querySelectorAll(".vote-tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    renderList();
  });
});

// 即時搜尋
document.getElementById("search-candidate").addEventListener("input", (e) => {
  state.searchQuery = e.target.value.trim().toLowerCase();
  renderList();
});

// 手動刷新票數
document.getElementById("refresh-btn").addEventListener("click", async () => {
  const btn = document.getElementById("refresh-btn");
  btn.disabled = true;
  await fetchCandidates();
  showToast("已更新為最新票數！");
  btn.disabled = false;
});

// 載入候選人名單
async function fetchCandidates() {
  const listEl = document.getElementById("candidate-list");
  try {
    const res = await fetch(GAS_WEB_APP_URL, { redirect: "follow" });
    const data = await res.json();

    if (!data.success) throw new Error(data.error || "讀取失敗");

    state.king = data.king || [];
    state.queen = data.queen || [];

    document.getElementById("king-count").textContent = state.king.length;
    document.getElementById("queen-count").textContent = state.queen.length;
    renderMyVoteStatus();
    renderList();
  } catch (err) {
    listEl.innerHTML = `<p class="vote-status-text">暫時無法載入候選人名單，請按重新整理再試一次。</p>`;
  }
}

function renderList() {
  const listEl = document.getElementById("candidate-list");
  const fullList = state[state.activeCategory] || [];
  const totalVotes = fullList.reduce((sum, c) => sum + Number(c.vote_count || 0), 0);
  const votedCandidateId = state.myVotes[state.activeCategory];

  const rankedList = fullList.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    isTop5: idx < 5,
  }));

  const filtered = state.searchQuery
    ? rankedList.filter(
        (c) =>
          String(c.name ?? "").toLowerCase().includes(state.searchQuery) ||
          String(c.dept ?? "").toLowerCase().includes(state.searchQuery)
      )
    : rankedList;

  if (filtered.length === 0) {
    listEl.innerHTML = `<p class="vote-status-text">目前尚無符合條件的候選人，登入學校信箱後點擊上方「＋ 我要提名新候選人」搶先提名吧！</p>`;
    return;
  }

  const htmlParts = [];
  filtered.forEach((c, index) => {
    const percent = totalVotes > 0 ? Math.round((c.vote_count / totalVotes) * 100) : 0;

    if (!state.searchQuery && index === 5) {
      htmlParts.push(`<div class="vote-cutoff">▲ 以上為目前前 5 名入圍名單 ▲</div>`);
    }

    let btnHtml = `
      <button
        type="button"
        class="vote-btn-primary vote-action-btn"
        data-id="${escapeHtml(c.id)}"
        data-name="${escapeHtml(c.name)}"
      >
        投給 TA ✦
      </button>
    `;

    if (votedCandidateId === c.id) {
      btnHtml = `<button type="button" class="vote-btn-primary vote-btn-voted" disabled>✓ 已投給 TA</button>`;
    } else if (votedCandidateId !== null) {
      btnHtml = `<button type="button" class="vote-btn-primary" disabled>本組已投票</button>`;
    }

    htmlParts.push(`
      <article class="vote-candidate-card ${c.isTop5 ? "top5" : ""}">
        <div class="vote-candidate-main">
          <div class="vote-candidate-header">
            <span class="rank-num">#${c.rank}</span>
            ${c.isTop5 ? `<span class="vote-top5-tag">目前入圍 Top 5</span>` : ""}
            <strong>${escapeHtml(c.name)}</strong>
            <span class="dept-tag">（${escapeHtml(c.dept)}）</span>
          </div>
          <p class="vote-candidate-bio">${c.bio ? escapeHtml(c.bio) : "尚未填寫推薦宣言"}</p>
          <div class="bar-track">
            <div class="bar-fill" style="width: ${percent}%"></div>
          </div>
        </div>
        <div class="vote-candidate-side">
          <span class="vote-stat">${escapeHtml(c.vote_count ?? 0)} 票 (${percent}%)</span>
          ${btnHtml}
        </div>
      </article>
    `);
  });

  listEl.innerHTML = htmlParts.join("");

  document.querySelectorAll(".vote-action-btn").forEach((btn) => {
    btn.addEventListener("click", () => handleVote(Number(btn.dataset.id), btn.dataset.name, btn));
  });
}

// 送出投票
async function handleVote(candidateId, candidateName, btnEl) {
  if (!isTokenValid()) {
    showToast("請先在上方點擊「使用 Google 帳戶登入」驗證學校信箱，再進行投票！", true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const categoryLabel = state.activeCategory === "king" ? "👑 舞王" : "👸 舞后";
  const isConfirmed = window.confirm(
    `確定要將「${categoryLabel}」的一票投給【${candidateName}】嗎？\n\n⚠️ 提醒：每組僅限投 1 票，送出後即無法更改或反悔，請謹慎確認！`
  );
  if (!isConfirmed) {
    return;
  }

  btnEl.disabled = true;
  showToast(`正在驗證身分並送出投給「${candidateName}」的選票...`);

  try {
    const res = await fetch(GAS_WEB_APP_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "vote",
        category: state.activeCategory,
        candidateId,
        idToken: state.idToken,
      }),
    });
    const result = await res.json();

    if (!result.success) {
      if (result.authExpired) {
        state.idToken = "";
        state.userEmail = "";
        state.myVotes = { king: null, queen: null };
        updateAuthUI();
      }
      showToast(result.error || "投票失敗", true);
      btnEl.disabled = false;
    } else {
      state.myVotes[state.activeCategory] = candidateId;
      showToast(result.message);
      await fetchCandidates();
    }
  } catch (err) {
    showToast("連線失敗，請檢查網路狀態後再試。", true);
    btnEl.disabled = false;
  }
}

// 送出提名
document.getElementById("nominate-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!isTokenValid()) {
    showToast("請先登入學校 Google 帳號，才能送出提名！", true);
    return;
  }

  const category = document.getElementById("nom-category").value;
  const name = document.getElementById("nom-name").value.trim();
  const dept = document.getElementById("nom-dept").value.trim();
  const bio = document.getElementById("nom-bio").value.trim();
  const submitBtn = document.getElementById("submit-nominate-btn");

  submitBtn.disabled = true;
  showToast("正在驗證身分並送出提名資料...");

  try {
    const res = await fetch(GAS_WEB_APP_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "nominate",
        category,
        name,
        dept,
        bio,
        idToken: state.idToken,
      }),
    });
    const result = await res.json();

    if (!result.success) {
      if (result.authExpired) {
        state.idToken = "";
        state.userEmail = "";
        state.myVotes = { king: null, queen: null };
        updateAuthUI();
      }
      showToast(result.error || "提名失敗", true);
    } else {
      showToast(result.message);
      document.getElementById("nominate-form").reset();
      nominatePanel.classList.add("hidden");

      state.activeCategory = category;
      document.querySelectorAll(".vote-tab-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.category === category);
      });
      await fetchCandidates();
    }
  } catch (err) {
    showToast("連線失敗，請稍後再試。", true);
  } finally {
    submitBtn.disabled = false;
  }
});

initGoogleSignIn();
fetchCandidates();
