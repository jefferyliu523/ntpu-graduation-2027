import { apiOrigin, googleClientId } from "./match-config.js";
let token = "";
let expiry;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const elements = {
  status: $("#match-status"),
  auth: $("#match-auth"),
  app: $("#match-app"),
  login: $("#match-login"),
  logout: $("#match-logout"),
  userName: $("#match-user-name"),
  userEmail: $("#match-user-email"),
  editProfile: $("#match-edit-profile"),
  toggleProfile: $("#match-toggle-profile"),
  shareProfile: $("#match-share-profile"),
  saveProfile: $("#match-save-profile"),
  editLimit: $("#match-edit-limit"),
  profileForm: $("#match-profile-form"),
  profileGrid: $("#match-profile-grid"),
  empty: $("#match-empty"),
  loadMore: $("#match-load-more"),
  loadNote: $("#match-load-note"),
  departmentFilter: $("#match-department-filter"),
  search: $("#match-search"),
  requestList: $("#match-request-list"),
  successList: $("#match-success-list"),
  inboxCount: $("#match-inbox-count"),
  saveNote: $("#match-save-note"),
  introCount: $("#match-intro-count"),
  dialog: $("#match-request-dialog"),
  dialogName: $("#match-request-name"),
  dialogMessage: $("#match-request-message"),
  sendRequest: $("#match-send-request")
};

if (!elements.status) {
    throw new Error("找不到舞伴配對區。");
}

const state = {
  user: null,
  profile: null,
  profiles: [],
  requests: [],
  pairings: {},
  profileCursor: null,
  hasMoreProfiles: false,
  loadingMoreProfiles: false,
  selectedRecipientId: null,
  pair: null
};
function setStatus(message, tone = "") {
  elements.status.textContent = message;
  if (tone) elements.status.dataset.tone = tone;
  else delete elements.status.dataset.tone;
}

function formatStatus(status) {
  return {
    pending: "等待回覆",
    accepted: "已接受",
    mutual: "雙方互邀",
    rejected: "已婉拒",
    withdrawn: "已解除邀請",
    unmatched: "已解除配對"
  }[status] || status;
}

function pairingFor(uid) {
  return state.pairings[uid] || null;
}

function isUserPaired(uid) {
  return Boolean(pairingFor(uid));
}

function isStalePendingRequest(request) {
  return request.status === "pending" && isUserPaired(request.recipientId);
}

function sendBlockMessage() {
  if (
    isUserPaired(state.user.uid) ||
    state.requests.some((request) => request.status === "accepted")
  ) {
    return "你已經配對成功；如需邀請其他人，請先解除目前的配對。";
  }
  if (
    state.requests.some(
      (request) =>
        request.senderId === state.user.uid &&
        request.status === "pending" &&
        !isStalePendingRequest(request)
    )
  ) {
    return "你已送出一則待回覆的邀請。請到邀請匣撤回，或等對方回覆後再邀請。";
  }
  return "";
}

function acceptanceBlockMessage(requestId) {
  const currentRequest = state.requests.find((request) => request.id === requestId);
  if (currentRequest && isUserPaired(currentRequest.senderId)) {
    return "提出邀請的同學已經配對成功，這筆邀請不能再接受。";
  }
  if (
    isUserPaired(state.user.uid) ||
    state.requests.some((request) => request.id !== requestId && request.status === "accepted")
  ) {
    return "你已經有配對成功的舞伴，不能再接受其他邀請。";
  }
  if (
    state.requests.some(
      (request) =>
        request.id !== requestId &&
        request.senderId === state.user.uid &&
        request.status === "pending"
    )
  ) {
    return "你有一則自己送出的邀請在等待回覆。請先撤回，或等對方回覆，再接受這則邀請。";
  }
  return "";
}

function currentUserLabel() {
  return state.profile?.nickname || state.user?.displayName || "NTPU 使用者";
}

async function api(action, data = {}) {
  const credential = token;
  const response = await fetch(apiOrigin + "/" + action, {
    method: "POST", cache: "no-store", credentials: "omit", redirect: "error",
    headers: {"Content-Type":"application/json", Authorization:"Bearer " + credential},
    body: JSON.stringify(data)
  });
  const result = await response.json();
  if (token !== credential) throw Error("登入狀態已變更。");
  if (response.status === 401) leaveApp();
  if (!response.ok) throw Error(result.error || "請稍後重試。");
  return result;
}

const dataSource = {
  async load() {
    const result = await api("load");
    const {user,profile,profiles,requests,pair,cursor} = result;
    Object.assign(state,{user,profile,profiles,requests,pair,profileCursor:cursor,
      hasMoreProfiles: Boolean(cursor), pairings:pair ? {[user.uid]:pair} : {}});
    elements.userName.textContent = currentUserLabel();
    elements.userEmail.textContent = user.email;
  },
  async loadMoreProfiles() {
    const page = await api("more",{cursor:state.profileCursor});
    state.profiles.push(...page.profiles);
    state.profileCursor = page.cursor;
    state.hasMoreProfiles = Boolean(page.cursor);
  },
  saveProfile: (profile,contact) => api("save",{profile,contact,create:!state.profile}),
  toggleProfileActive: () => api("visibility",{active:!state.profile.active}),
  sendRequest: (recipient,message) => api("invite",{recipient,message}),
  respondRequest: (id,status) => api("respond",{id,status}),
  unmatch: id => api("respond",{id,status:"unmatched"}),
  getContact: uid => state.pair?.partnerId === uid ? state.pair : null
};

function switchTab(name) {
  $$("[data-match-tab]").forEach((button) => {
    button.setAttribute("aria-selected", String(button.dataset.matchTab === name));
  });
  $$("[data-match-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.matchPanel !== name;
  });
}

function fillProfileForm() {
  const fields = $$('input, select, textarea', elements.profileForm);
  if (!state.profile) {
    elements.profileForm.reset();
    fields.forEach((field) => { field.disabled = false; });
    elements.saveProfile.disabled = false;
    elements.saveProfile.textContent = "儲存舞伴卡片";
    elements.editLimit.textContent = "建立後仍可修改一次；公開狀態可隨時切換。";
    elements.introCount.textContent = "0";
    return;
  }

  const form = elements.profileForm.elements;
  form.nickname.value = state.profile.nickname || "";
  form.department.value = state.profile.department || "";
  form.intro.value = state.profile.intro || "";
  form.gender.value = state.profile.gender || "";

  form.contactType.value = "";
  form.contactValue.value = "";
  form.contactValue.placeholder = "修改卡片時請重新輸入";
  const editUsed = Number(state.profile.editCount || 0) >= 1;
  fields.forEach((field) => { field.disabled = editUsed; });
  elements.saveProfile.disabled = editUsed;
  elements.saveProfile.textContent = editUsed ? "修改機會已用完" : "使用唯一一次修改機會";
  elements.editLimit.textContent = editUsed
    ? "修改機會已用完；仍可暫停或重新公開卡片。"
    : "你還有一次修改機會；送出後無法再修改。";
  elements.introCount.textContent = String(form.intro.value.length);
}

function populateDepartmentFilter() {
  const selected = elements.departmentFilter.value;
  const departments = [...new Set(state.profiles.map((profile) => profile.department).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "zh-Hant"));
  elements.departmentFilter.innerHTML =
    '<option value="">全部系所</option>' +
    departments.map((department) => `<option>${escapeHtml(department)}</option>`).join("");
  elements.departmentFilter.value = departments.includes(selected) ? selected : "";
}

function escapeHtml(value = "") {
  const node = document.createElement("div");
  node.textContent = value;
  return node.innerHTML.replace(/"/g, "&quot;");
}

function canvasTextLines(context, text, maxWidth) {
  const lines = [];
  String(text || "").split("\n").forEach((paragraph) => {
    let line = "";
    [...paragraph].forEach((character) => {
      const candidate = line + character;
      if (line && context.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = character;
      } else {
        line = candidate;
      }
    });
    if (line) lines.push(line);
  });
  return lines;
}

function createShareCard(profile) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1500;
  const context = canvas.getContext("2d");
  const ink = "#111111";
  const cream = "#f7f7f2";
  const mint = "#79d8d5";

  context.fillStyle = cream;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = ink;
  context.fillRect(0, 0, canvas.width, 34);
  context.fillRect(0, canvas.height - 34, canvas.width, 34);
  context.strokeStyle = ink;
  context.lineWidth = 5;
  context.strokeRect(62, 62, 1076, 1376);

  context.fillStyle = mint;
  context.fillRect(62, 62, 1076, 190);
  context.fillStyle = ink;
  context.font = '800 28px Arial, "Noto Sans TC", sans-serif';
  context.letterSpacing = "3px";
  context.fillText("NTPU PROM CARD", 105, 132);
  context.font = '700 24px Arial, "Noto Sans TC", sans-serif';
  context.fillText("CLASS OF 2027  /  THE LAST DANCE", 105, 194);

  let nicknameSize = 86;
  context.font = `900 ${nicknameSize}px Arial, "Noto Sans TC", sans-serif`;
  while (context.measureText(profile.nickname).width > 990 && nicknameSize > 48) {
    nicknameSize -= 4;
    context.font = `900 ${nicknameSize}px Arial, "Noto Sans TC", sans-serif`;
  }
  context.fillText(profile.nickname, 105, 370);
  context.font = '700 34px Arial, "Noto Sans TC", sans-serif';
  context.fillStyle = "#444444";
  context.fillText(profile.department, 105, 430);

  context.fillStyle = ink;
  const introTop = 560;
  context.font = '800 25px Arial, "Noto Sans TC", sans-serif';
  context.fillText("ABOUT ME / 自我介紹", 105, introTop);
  context.font = '500 34px Arial, "Noto Sans TC", sans-serif';
  const introLines = canvasTextLines(context, profile.intro, 930).slice(0, 7);
  introLines.forEach((line, index) => context.fillText(line, 105, introTop + 70 + index * 56));

  context.fillStyle = mint;
  context.fillRect(105, 1260, 990, 3);
  context.fillStyle = ink;
  context.font = '900 44px Arial, "Noto Sans TC", sans-serif';
  context.fillText("FIND ME AT THE PROM", 105, 1340);
  context.font = '700 24px Arial, "Noto Sans TC", sans-serif';
  context.fillText("2027.05.28  ·  NATIONAL TAIPEI UNIVERSITY", 105, 1390);

  const dataUrl = canvas.toDataURL("image/png");
  const binary = atob(dataUrl.split(",")[1]);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: "image/png" });
}

async function shareCurrentProfile() {
  if (!state.profile) {
    setStatus("請先建立並儲存自己的舞伴卡片。", "warning");
    switchTab("profile");
    return;
  }

  const blob = createShareCard(state.profile);
  const safeName = state.profile.nickname.replace(/[^\p{L}\p{N}_-]+/gu, "-") || "prom-card";
  const file = new File([blob], `${safeName}-prom-card.png`, { type: "image/png" });

  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({
      title: `${state.profile.nickname} 的舞伴卡片`,
      text: "我的 NTPU 2027 畢業舞會卡片",
      files: [file]
    });
    setStatus("舞伴卡片已分享。", "success");
    return;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus("卡片圖片已下載，可以分享到社群或傳給朋友。", "success");
}

function profileName(uid) {
  return state.requests.find(r=>r.senderId===uid || r.recipientId===uid)?.nickname || "北大同學";
}
function renderProfiles() {
  const keyword = elements.search.value.trim().toLowerCase();
  const department = elements.departmentFilter.value;
  const blockMessage = sendBlockMessage();
  const outgoingNote = $("#match-outgoing-note");
  outgoingNote.textContent = blockMessage;
  outgoingNote.hidden = !blockMessage;
  const inviteLabel = isUserPaired(state.user.uid) || state.requests.some((request) => request.status === "accepted")
    ? "已配對，無法再邀請"
    : "等待目前邀請回覆";

  const profiles = state.profiles.filter((profile) => {
    if (!profile.active || profile.id === state.user.uid || isUserPaired(profile.id)) return false;
    const haystack = [profile.nickname, profile.department, profile.intro]
      .join(" ")
      .toLowerCase();
    return (!keyword || haystack.includes(keyword)) &&
      (!department || profile.department === department);
  });

  elements.profileGrid.innerHTML = profiles
    .map((profile) => {
      const cardBlocked = Boolean(blockMessage);
      const incoming = state.requests.some(r => r.senderId === profile.id && r.status === "pending");
      const buttonLabel = blockMessage ? inviteLabel : incoming ? "回邀並配對" : "提出邀請";
      return `
        <article class="match-card">
          <div class="match-card-top"><span>NTPU PROM CARD</span><span>✦</span></div>
          <h3>${escapeHtml(profile.nickname)}</h3>
          <p class="department">${escapeHtml(profile.department)}${profile.gender && profile.gender !== "不公開" ? " · " + escapeHtml(profile.gender) : ""}</p>
          <p class="intro">${escapeHtml(profile.intro)}</p>
          <button class="button" type="button" data-invite="${escapeHtml(profile.id)}"${cardBlocked ? " disabled" : ""}>${buttonLabel}</button>
        </article>`;
    })
    .join("");

  elements.empty.hidden = profiles.length > 0;
  if (elements.loadMore) {
    elements.loadMore.hidden = !state.hasMoreProfiles;
    elements.loadMore.disabled = state.loadingMoreProfiles;
    elements.loadMore.textContent = state.loadingMoreProfiles ? "載入中…" : "載入更多舞伴卡片";
  }
  if (elements.loadNote) {
    if (state.hasMoreProfiles) elements.loadNote.textContent = "每次顯示 12 張卡片。";
    else elements.loadNote.textContent = "已載入全部可公開的舞伴卡片。";
  }
}

function renderRequests() {
  const pendingIncoming = state.requests.filter(
    (request) => request.recipientId === state.user.uid && request.status === "pending"
  );
  showInviteCount(pendingIncoming.length);

  if (!state.requests.length) {
    elements.requestList.innerHTML = '<p class="match-empty">目前還沒有邀請。</p>';
    return;
  }

  elements.requestList.innerHTML = state.requests
    .slice()
    .reverse()
    .map((request) => {
      const incoming = request.recipientId === state.user.uid;
      const otherId = incoming ? request.senderId : request.recipientId;
      const direction = incoming ? "收到來自" : "你邀請了";
      let displayStatus = formatStatus(request.status);
      let actions = "";

      if (request.status === "pending" && incoming) {
        const blockMessage = acceptanceBlockMessage(request.id);
        if (blockMessage) displayStatus = isUserPaired(request.senderId) ? "對方已配對" : "目前無法接受";
        actions = `<div class="request-actions">
          ${blockMessage ? `<small>${escapeHtml(blockMessage)}</small>` : `<button class="button" type="button" data-request-action="accepted" data-request-id="${escapeHtml(request.id)}">接受</button>`}
          <button class="match-secondary" type="button" data-request-action="rejected" data-request-id="${escapeHtml(request.id)}">婉拒</button>
        </div>`;
      } else if (request.status === "pending" && !incoming) {
        if (isUserPaired(request.recipientId)) displayStatus = "對方已配對";
        actions = `<div class="request-actions">
          <button class="match-secondary" type="button" data-request-action="withdrawn" data-request-id="${escapeHtml(request.id)}">撤回邀請</button>
        </div>`;
      }

      return `
        <article class="request-card">
          <div>
            <h4>${direction}「${escapeHtml(request.nickname || profileName(otherId))}」${request.gender && request.gender !== "不公開" ? "（" + escapeHtml(request.gender) + "）" : ""}</h4>
            <p>${request.message ? escapeHtml(request.message) : "沒有附加訊息"}</p>
            <span class="request-status">${incoming ? "收到的邀請" : "送出的邀請"} · ${displayStatus}</span>
          </div>
          ${actions}
        </article>`;
    })
    .join("");
}

async function renderMatches() {
  const accepted = state.requests.filter((request) => request.status === "accepted");
  if (!accepted.length) {
    elements.successList.innerHTML =
      '<p class="match-empty">還沒有配對成功。互相邀請或對方接受邀請後，聯絡方式會出現在這裡。</p>';
    return;
  }

  elements.successList.innerHTML = '<p class="match-empty">正在安全地取得聯絡方式…</p>';
  const cards = await Promise.all(
    accepted.map(async (request) => {
      const otherId =
        request.senderId === state.user.uid ? request.recipientId : request.senderId;
      const contact = await dataSource.getContact(otherId);
      return `
        <article class="success-card">
          <div>
            <h4>你和「${escapeHtml(profileName(otherId))}」配對成功！</h4>
            <p>請尊重彼此的界線；若對方表示不方便，請停止聯絡。</p>
          </div>
          <div class="success-actions">
            <div class="contact-reveal">
              <span>${contact ? escapeHtml(contact.type) : "聯絡方式尚未填寫"}</span>
              <strong>${contact ? escapeHtml(contact.value) : "請稍後再確認"}</strong>
            </div>
            <button class="match-secondary unmatch-button" type="button" data-unmatch="${escapeHtml(request.id)}">解除配對</button>
          </div>
        </article>`;
    })
  );
  elements.successList.innerHTML = cards.join("");
}

async function refresh() {
  setStatus("正在更新舞伴資料…");
  await dataSource.load();
  populateDepartmentFilter();
  renderProfiles();
  renderRequests();
  fillProfileForm();
  $("#match-add-gender").hidden = !state.profile || Boolean(state.profile.gender);
  if (elements.shareProfile) elements.shareProfile.hidden = !state.profile;
  if (elements.toggleProfile) {
    elements.toggleProfile.hidden = !state.profile;
    elements.toggleProfile.textContent = state.profile?.active === false ? "重新公開卡片" : "暫停公開卡片";
  }
  elements.editProfile.textContent = !state.profile
    ? "建立我的卡片"
    : Number(state.profile.editCount || 0) >= 1
      ? "查看我的卡片"
      : "編輯我的卡片";
  await renderMatches();
  setStatus("已使用北大 Google 帳號登入。","success");
}

function leaveApp() {
  token = "";
  clearTimeout(expiry);
  state.user = state.profile = state.pair = null;
  state.requests = [];
  state.profiles = [];
  state.pairings = {};
  elements.profileForm.reset();
  for (const el of [elements.requestList,elements.profileGrid,elements.successList,elements.userName,elements.userEmail,elements.saveNote]) el.textContent = "";
  elements.dialog.close();
  elements.app.hidden = elements.logout.hidden = true;
  elements.auth.hidden = false;
  elements.login.hidden = false;
  setStatus("請使用北大 Google 帳號登入。");
}

async function login({credential}) {
  try {
    elements.login.hidden = true;
    token = credential;
    await refresh();
    elements.app.hidden = elements.logout.hidden = false;
    elements.auth.hidden = true;
    switchTab(state.profile ? "browse" : "profile");
    if (!state.profile) setStatus("請先建立舞伴卡片。");
    const payload = credential.split(".")[1].replaceAll("-","+").replaceAll("_","/");
    expiry = setTimeout(leaveApp, Math.max(0,JSON.parse(atob(payload)).exp*1000-Date.now()));
  } catch (e) {
    leaveApp();
    setStatus(e.message,"error");
  }
}
elements.logout.addEventListener("click", () => {
  window.google?.accounts?.id?.disableAutoSelect();
  leaveApp();
});
$("#match-refresh").addEventListener("click", async () => {
  const previous = state.pair;
  try {
    await refresh();
    if (!previous && state.pair) {
      switchTab("matches");
      setStatus("配對成功！現在可以查看彼此的聯絡方式。", "success");
    }
  } catch (e) { setStatus(e.message,"error"); }
});

$$("[data-match-tab]").forEach((button) => {
  button.addEventListener("click", () => {
    if (button.dataset.matchTab === "inbox") {
      void openInbox();
    } else switchTab(button.dataset.matchTab);
  });
});

elements.editProfile.addEventListener("click", () => switchTab("profile"));
elements.toggleProfile?.addEventListener("click", async () => {
  if (!state.profile) return;
  try {
    elements.toggleProfile.disabled = true;
    await dataSource.toggleProfileActive();
    await refresh();
    setStatus(
      state.profile.active === false ? "卡片已暫停公開。" : "卡片已重新公開。",
      "success"
    );
  } catch (error) {
    setStatus(error.message || "無法更新公開狀態。", "error");
  } finally {
    elements.toggleProfile.disabled = false;
  }
});
elements.shareProfile?.addEventListener("click", async () => {
  try {
    elements.shareProfile.disabled = true;
    await shareCurrentProfile();
  } catch (error) {
    if (error.name !== "AbortError") setStatus(error.message || "卡片分享失敗。", "error");
  } finally {
    elements.shareProfile.disabled = false;
  }
});
[elements.search, elements.departmentFilter].forEach((control) => {
  control.addEventListener("input", renderProfiles);
  control.addEventListener("change", renderProfiles);
});

elements.loadMore?.addEventListener("click", async () => {
  if (state.loadingMoreProfiles || !state.hasMoreProfiles) return;
  state.loadingMoreProfiles = true;
  try {
    elements.loadMore.disabled = true;
    elements.loadMore.textContent = "載入中…";
    await dataSource.loadMoreProfiles();
    populateDepartmentFilter();
    renderProfiles();
    setStatus("已載入下一批舞伴卡片。", "success");
  } catch (error) {
    setStatus(error.message || "載入更多卡片失敗，請稍後再試。", "error");
  } finally {
    state.loadingMoreProfiles = false;
    elements.loadMore.disabled = false;
    elements.loadMore.textContent = "載入更多舞伴卡片";
  }
});

elements.profileForm.elements.intro.addEventListener("input", (event) => {
  elements.introCount.textContent = String(event.target.value.length);
});

elements.profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (elements.saveProfile.disabled) return;
  const form = new FormData(elements.profileForm);
  if (state.profile && Number(state.profile.editCount || 0) >= 1) {
    setStatus("你的完整修改機會已經使用完畢。", "warning");
    return;
  }
  if (
    state.profile &&
    !window.confirm("這是你唯一一次完整修改機會。儲存後將無法再修改文字與聯絡方式，確定送出嗎？")
  ) return;

  const profile = {
    nickname: String(form.get("nickname")).trim(),
    department: String(form.get("department")).trim(),
    intro: String(form.get("intro")).trim(),
    gender: form.get("gender")
  };
  const contact = {
    type: String(form.get("contactType")),
    value: String(form.get("contactValue")).trim()
  };

  try {
    elements.saveProfile.disabled = true;
    elements.saveNote.textContent = "儲存中…";
    await dataSource.saveProfile(profile, contact);
    await refresh();
    elements.saveNote.textContent = "已儲存";
    switchTab("browse");
  } catch (error) {
    elements.saveNote.textContent = "";
    setStatus(error.message || "儲存失敗，請稍後再試。", "error");
  } finally {
    elements.saveProfile.disabled = Number(state.profile?.editCount || 0) >= 1;
  }
});

elements.profileGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-invite]");
  if (!button) return;
  const blockMessage = sendBlockMessage();
  if (blockMessage) {
    setStatus(blockMessage, "warning");
    return;
  }
  const profile = state.profiles.find((item) => item.id === button.dataset.invite);
  if (!profile) return;
  if (isUserPaired(profile.id)) {
    setStatus("這位同學已經配對成功，請選擇其他同學。", "warning");
    return;
  }
  state.selectedRecipientId = profile.id;
  $("#match-invite-error").hidden = true;
  elements.dialogName.textContent = `邀請「${profile.nickname}」一起參加`;
  elements.dialogMessage.value = "";
  elements.sendRequest.textContent = state.requests.some(r => r.senderId === profile.id && r.status === "pending")
    ? "回邀並配對" : "送出邀請";
  elements.dialog.showModal();
});

$$("[data-close-match-dialog]").forEach((button) => {
  button.addEventListener("click", () => elements.dialog.close());
});

elements.sendRequest.addEventListener("click", async () => {
  if (!state.selectedRecipientId || elements.sendRequest.disabled) return;
  const inviteError = $("#match-invite-error");
  inviteError.hidden = true;
  try {
    const blockMessage = sendBlockMessage();
    if (blockMessage) throw new Error(blockMessage);
    if (isUserPaired(state.selectedRecipientId)) {
      throw new Error("這位同學已經配對成功，請重新選擇。");
    }
    elements.sendRequest.disabled = true;
    await dataSource.sendRequest(
      state.selectedRecipientId,
      elements.dialogMessage.value.trim()
    );
    elements.dialog.close();
    await refresh();
    if (state.pair) {
      switchTab("matches");
      setStatus("你們互相邀請，已配對成功！", "success");
    } else switchTab("inbox");
  } catch (error) {
    const message = error.message || "邀請送出失敗。";
    if (elements.dialog.open) {
      inviteError.textContent = message;
      inviteError.hidden = false;
    } else setStatus(message, "error");
  } finally {
    elements.sendRequest.disabled = false;
  }
});

elements.requestList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-request-action]");
  if (!button) return;
  if (
    button.dataset.requestAction === "withdrawn" &&
    !window.confirm("確定要解除這筆邀請嗎？解除後就能邀請其他同學。")
  ) return;
  try {
    if (button.dataset.requestAction === "accepted") {
      const blockMessage = acceptanceBlockMessage(button.dataset.requestId);
      if (blockMessage) throw new Error(blockMessage);
    }
    button.disabled = true;
    await dataSource.respondRequest(button.dataset.requestId, button.dataset.requestAction);
    await refresh();
    if (button.dataset.requestAction === "accepted") switchTab("matches");
  } catch (error) {
    button.disabled = false;
    setStatus(error.message || "回覆邀請失敗。", "error");
  }
});

elements.successList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-unmatch]");
  if (!button) return;
  if (!window.confirm("確定要解除這組配對嗎？解除後雙方將無法再查看彼此的聯絡方式。")) return;

  try {
    button.disabled = true;
    await dataSource.unmatch(button.dataset.unmatch);
    await refresh();
    switchTab("browse");
    setStatus("配對已解除，你現在可以重新邀請其他同學。", "success");
  } catch (error) {
    button.disabled = false;
    setStatus(error.message || "解除配對失敗。", "error");
  }
});

function showInviteCount(count) {
  elements.inboxCount.textContent = count ? String(count) : "";
  $("#match-invite-notice").hidden = count === 0;
  const notice = $("#match-invite-message");
  const message = count ? `你有 ${count} 則待回覆的舞伴邀請。` : "";
  if (notice.textContent !== message) notice.textContent = message;
}

async function checkIncomingInvites() {
  if (!state.user || document.hidden) return;
  try {
    const {count} = await api("inbox");
    showInviteCount(count);
  } catch {
    // Keep the last known count until the next successful check.
  }
}

window.addEventListener("focus", checkIncomingInvites);
window.setInterval(checkIncomingInvites, 180000);
async function openInbox(scroll = false) {
  switchTab("inbox");
  try {
    await dataSource.load();
    populateDepartmentFilter();
    renderRequests();
    renderProfiles();
    await renderMatches();
    if (scroll && !elements.requestList.closest("[hidden]")) elements.requestList.scrollIntoView({block:"nearest"});
  } catch (error) { setStatus(error.message, "error"); }
}
$("#match-open-inbox").addEventListener("click", () => openInbox(true));
$("#match-add-gender").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    await api("gender", {gender:form.elements.gender.value});
    await refresh();
    setStatus("已儲存性別自我認同。", "success");
  } catch (error) { setStatus(error.message, "error"); }
  finally { button.disabled = false; }
});

const loginUrl = new URL("match.html", location.href);
if (/Android/i.test(navigator.userAgent) && loginUrl.protocol === "https:") {
  const chrome = $("#match-open-chrome");
  chrome.href = `intent://${loginUrl.host}${loginUrl.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
  chrome.hidden = false;
}
$("#match-copy-link").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(loginUrl.href);
    setStatus("已複製網址，可以貼到手機的 Chrome 或 Safari。", "success");
  } catch {
    const manual = $("#match-manual-copy");
    const input = manual.querySelector("input");
    input.value = loginUrl.href;
    manual.hidden = false;
    input.focus();
    input.select();
    setStatus("請長按網址複製，再貼到 Chrome 或 Safari。");
  }
});

leaveApp();
if (!apiOrigin || !googleClientId) {
  setStatus("配對服務尚未完成設定。","warning");
} else {
  const script = document.createElement("script");
  script.src = "https://accounts.google.com/gsi/client";
  script.onload = () => {
    google.accounts.id.initialize({client_id:googleClientId,hd:"gm.ntpu.edu.tw",use_fedcm_for_button:true,callback:login});
    google.accounts.id.renderButton(elements.login,{theme:"outline",size:"large",locale:"zh_TW",width:Math.min(220, Math.max(140, elements.login.parentElement.clientWidth))});
  };
  script.onerror = () => setStatus("Google 登入無法載入，請重新整理。","error");
  document.head.append(script);
}

