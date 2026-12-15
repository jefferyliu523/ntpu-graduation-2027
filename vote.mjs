const VOTE_API_BASE = window.PROM_CONTENT?.voteApiUrl?.replace(/\/$/, "") || "";
const closed = "票選與提名尚未開放。";

const state = {
  activeCategory: "king",
  searchQuery: "",
  king: [],
  queen: [],
};

const studentIdInput = document.getElementById("global-student-id");
const toastEl = document.getElementById("global-toast");
const nominatePanel = document.getElementById("nominate-panel");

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

// 展開 / 收合提名表單
document.getElementById("toggle-nominate-btn").addEventListener("click", () => {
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

// 從後端載入最新候選人與票數
async function fetchCandidates() {
  const listEl = document.getElementById("candidate-list");
  if (!VOTE_API_BASE) {
    renderList();
    return;
  }
  try {
    const res = await fetch(`${VOTE_API_BASE}/api/candidates`);
    if (!res.ok) throw new Error("API error");
    const data = await res.json();

    state.king = data.king || [];
    state.queen = data.queen || [];

    document.getElementById("king-count").textContent = state.king.length;
    document.getElementById("queen-count").textContent = state.queen.length;
    renderList();
  } catch (err) {
    listEl.innerHTML = `<p class="vote-status-text">目前無法載入候選人名單，請稍後重試。</p>`;
  }
}

function renderList() {
  const listEl = document.getElementById("candidate-list");
  if (!VOTE_API_BASE) { listEl.textContent = closed; return; }
  const fullList = state[state.activeCategory] || [];
  const totalVotes = fullList.reduce((sum, c) => sum + Number(c.vote_count || 0), 0);

  // 先計算真實排名與 Top 5 入圍資格（搜尋篩選時維持原名次）
  const rankedList = fullList.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    isTop5: idx < 5,
  }));

  const filtered = state.searchQuery
    ? rankedList.filter(
        (c) =>
          c.name.toLowerCase().includes(state.searchQuery) ||
          c.dept.toLowerCase().includes(state.searchQuery)
      )
    : rankedList;

  if (filtered.length === 0) {
    listEl.innerHTML = `<p class="vote-status-text">目前尚無符合條件的候選人，點擊上方「＋ 我要提名新候選人」搶先提名吧！</p>`;
    return;
  }

  const htmlParts = [];
  filtered.forEach((c, index) => {
    const percent = totalVotes > 0 ? Math.round((c.vote_count / totalVotes) * 100) : 0;

    // 在第 5 名與第 6 名之間顯示晉級分界線（未搜尋時）
    if (!state.searchQuery && index === 5) {
      htmlParts.push(`<div class="vote-cutoff">▲ 以上為目前前 5 名入圍名單 ▲</div>`);
    }

    htmlParts.push(`
      <article class="vote-candidate-card ${c.isTop5 ? "top5" : ""}">
        <div class="vote-candidate-main">
          <div class="vote-candidate-header">
            <span class="vote-rank-num">#${c.rank}</span>
            ${c.isTop5 ? `<span class="vote-top5-tag">目前入圍 Top 5</span>` : ""}
            <strong>${escapeHtml(c.name)}</strong>
            <span class="vote-dept-tag">（${escapeHtml(c.dept)}）</span>
          </div>
          <p class="vote-candidate-bio">${c.bio ? escapeHtml(c.bio) : "尚未填寫推薦宣言"}</p>
          <div class="vote-bar-track">
            <div class="vote-bar-fill" style="width: ${percent}%"></div>
          </div>
        </div>
        <div class="vote-candidate-side">
          <span class="vote-stat">${c.vote_count} 票 (${percent}%)</span>
          <button
            type="button"
            class="vote-btn-primary vote-action-btn"
            data-id="${c.id}"
            data-name="${escapeHtml(c.name)}"
          >
            投給 TA ✦
          </button>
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
  if (!VOTE_API_BASE) return;
  const voterId = studentIdInput.value.trim();
  if (!/^\d{9}$/.test(voterId)) {
    showToast("請先在上方輸入你的 9 碼數字學號，再點擊投票！", true);
    studentIdInput.focus();
    return;
  }

  btnEl.disabled = true;
  showToast(`正在送出投給「${candidateName}」的選票...`);

  try {
    const res = await fetch(`${VOTE_API_BASE}/api/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: state.activeCategory,
        candidateId,
        voterId,
      }),
    });
    const result = await res.json();

    if (!res.ok) {
      showToast(result.error || "投票失敗", true);
    } else {
      showToast(result.message);
      await fetchCandidates();
    }
  } catch (err) {
    showToast("連線失敗，請檢查網路狀態後再試。", true);
  } finally {
    btnEl.disabled = false;
  }
}

// 送出提名
document.getElementById("nominate-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!VOTE_API_BASE) return;
  const nominatorId = studentIdInput.value.trim();
  if (!/^\d{9}$/.test(nominatorId)) {
    showToast("請先在上方輸入你的 9 碼數字學號，才能送出提名！", true);
    studentIdInput.focus();
    return;
  }

  const category = document.getElementById("nom-category").value;
  const name = document.getElementById("nom-name").value.trim();
  const dept = document.getElementById("nom-dept").value.trim();
  const bio = document.getElementById("nom-bio").value.trim();
  const submitBtn = document.getElementById("submit-nominate-btn");

  submitBtn.disabled = true;
  showToast("正在送出提名資料...");

  try {
    const res = await fetch(`${VOTE_API_BASE}/api/nominate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, name, dept, bio, nominatorId }),
    });
    const result = await res.json();

    if (!res.ok) {
      showToast(result.error || "提名失敗", true);
    } else {
      showToast(result.message);
      document.getElementById("nominate-form").reset();
      nominatePanel.classList.add("hidden");

      // 自動切換至剛提名的組別並更新排行榜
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

if (!VOTE_API_BASE) {
  for (const id of ["global-student-id", "toggle-nominate-btn", "submit-nominate-btn", "search-candidate"]) {
    document.getElementById(id).disabled = true;
  }
  showToast(closed);
}
fetchCandidates();
