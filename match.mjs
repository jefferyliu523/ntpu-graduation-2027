import { firebaseConfig, matchSettings } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const configured = !firebaseConfig.apiKey.startsWith("REPLACE_");
const demoMode = matchSettings.demoMode || !configured;
const PROFILE_PAGE_SIZE = 12;

const elements = {
  status: $("#match-status"),
  auth: $("#match-auth"),
  app: $("#match-app"),
  login: $("#match-login"),
  demoLogin: $("#match-demo-login"),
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
  throw new Error("找不到舞伴配對區，請確認 index.html 已加入 #match。");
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
  auth: null,
  db: null
};

const demoSeed = {
  user: {
    uid: "demo-current-user",
    displayName: "測試使用者",
    email: "demo@gm.ntpu.edu.tw"
  },
  profiles: [
    {
      id: "demo-current-user",
      nickname: "我的測試卡片",
      department: "企業管理學系",
      intro: "喜歡復古音樂與拍照，希望找到能一起享受舞會氣氛的朋友。",
      active: true,
      editCount: 0
    },
    {
      id: "demo-alex",
      nickname: "Alex",
      department: "資訊工程學系",
      intro: "平常喜歡電影配樂與街舞，不需要很會跳，一起開心就好！",
      active: true,
      editCount: 0
    },
    {
      id: "demo-rain",
      nickname: "小雨",
      department: "應用外語學系",
      intro: "喜歡底片相機、爵士樂和復古穿搭，希望留下好看的畢業合照。",
      active: true,
      editCount: 0
    },
    {
      id: "demo-moon",
      nickname: "Moon",
      department: "法律學系",
      intro: "第一次參加正式舞會，想找一位也願意自在聊天、逛逛舞池的夥伴。",
      active: true,
      editCount: 0
    }
  ],
  contacts: {
    "demo-current-user": { type: "Instagram", value: "@your_demo_account" },
    "demo-alex": { type: "Instagram", value: "@alex_demo_only" },
    "demo-rain": { type: "LINE", value: "rain-demo-only" },
    "demo-moon": { type: "Email", value: "moon-demo@example.com" }
  },
  requests: [
    {
      id: "demo-alex_demo-current-user",
      senderId: "demo-alex",
      recipientId: "demo-current-user",
      status: "pending",
      message: "我們都喜歡跳舞，要不要一起參加？",
      createdAt: "2026-12-03T00:00:00.000Z",
      updatedAt: "2026-12-03T00:00:00.000Z"
    }
  ]
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function getDemoData() {
  const saved = localStorage.getItem("ntpuPromMatchDemo");
  if (!saved) {
    const initial = clone(demoSeed);
    localStorage.setItem("ntpuPromMatchDemo", JSON.stringify(initial));
    return initial;
  }

  try {
    return JSON.parse(saved);
  } catch {
    localStorage.removeItem("ntpuPromMatchDemo");
    return getDemoData();
  }
}

function saveDemoData(data) {
  localStorage.setItem("ntpuPromMatchDemo", JSON.stringify(data));
}

function setStatus(message, tone = "") {
  elements.status.textContent = message;
  if (tone) elements.status.dataset.tone = tone;
  else delete elements.status.dataset.tone;
}

function isAllowedEmail(email = "") {
  return email.toLowerCase().endsWith(`@${matchSettings.allowedEmailDomain.toLowerCase()}`);
}

function formatStatus(status) {
  return {
    pending: "等待回覆",
    accepted: "已接受",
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
    return "一次只能送出一個邀請，請等待對方接受或拒絕。";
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
    return "你已有一個送出的邀請正在等待回覆，需等對方拒絕後才能接受其他邀請。";
  }
  return "";
}

function currentUserLabel() {
  return state.profile?.nickname || state.user?.displayName || "NTPU 使用者";
}

function timestampValue() {
  return new Date().toISOString();
}

async function loadDemoData() {
  const data = getDemoData();
  state.profiles = data.profiles;
  state.profile = data.profiles.find((profile) => profile.id === state.user.uid) || null;
  state.profileCursor = null;
  state.hasMoreProfiles = false;
  state.requests = data.requests.filter(
    (request) => request.senderId === state.user.uid || request.recipientId === state.user.uid
  );
  state.pairings = data.requests
    .filter((request) => request.status === "accepted")
    .reduce((pairings, request) => {
      pairings[request.senderId] = {
        partnerId: request.recipientId,
        requestId: request.id
      };
      pairings[request.recipientId] = {
        partnerId: request.senderId,
        requestId: request.id
      };
      return pairings;
    }, {});
}

async function saveDemoProfile(profile, contact) {
  const data = getDemoData();
  const index = data.profiles.findIndex((item) => item.id === state.user.uid);
  const existing = index >= 0 ? data.profiles[index] : null;
  const currentEditCount = Number(existing?.editCount || 0);
  if (existing && currentEditCount >= 1) throw new Error("你的完整修改機會已經使用完畢。");
  const savedProfile = {
    id: state.user.uid,
    ...profile,
    active: existing ? existing.active !== false : true,
    editCount: existing ? currentEditCount + 1 : 0,
    createdAt: existing?.createdAt || timestampValue(),
    updatedAt: timestampValue()
  };

  if (index >= 0) data.profiles[index] = savedProfile;
  else data.profiles.push(savedProfile);

  data.contacts[state.user.uid] = {
    ...contact,
    editCount: savedProfile.editCount,
    createdAt: data.contacts[state.user.uid]?.createdAt || timestampValue(),
    updatedAt: timestampValue()
  };
  saveDemoData(data);
}

async function toggleDemoProfileActive() {
  const data = getDemoData();
  const profile = data.profiles.find((item) => item.id === state.user.uid);
  if (!profile) throw new Error("請先建立舞伴卡片。");
  profile.active = profile.active === false;
  profile.updatedAt = timestampValue();
  saveDemoData(data);
}

async function sendDemoRequest(recipientId, message) {
  const data = getDemoData();
  const id = `${state.user.uid}_${recipientId}`;
  const existing = data.requests.find((request) => request.id === id);
  if (existing && !["rejected", "withdrawn", "unmatched"].includes(existing.status)) {
    throw new Error("你已經邀請過這位同學。");
  }

  if (existing) {
    existing.status = "pending";
    existing.message = message;
    existing.updatedAt = timestampValue();
  } else {
    data.requests.push({
      id,
      senderId: state.user.uid,
      recipientId,
      status: "pending",
      message,
      createdAt: timestampValue(),
      updatedAt: timestampValue()
    });
  }
  saveDemoData(data);
}

async function respondDemoRequest(requestId, status) {
  const data = getDemoData();
  const request = data.requests.find((item) => item.id === requestId);
  const canWithdraw =
    request?.senderId === state.user.uid && request.status === "pending" && status === "withdrawn";
  const canRespond =
    request?.recipientId === state.user.uid &&
    request.status === "pending" &&
    ["accepted", "rejected"].includes(status);
  if (!request || (!canWithdraw && !canRespond)) {
    throw new Error("這筆邀請目前無法變更。");
  }
  request.status = status;
  request.updatedAt = timestampValue();
  saveDemoData(data);
}

async function unmatchDemoRequest(requestId) {
  const data = getDemoData();
  const request = data.requests.find((item) => item.id === requestId);
  if (
    !request ||
    request.status !== "accepted" ||
    (request.senderId !== state.user.uid && request.recipientId !== state.user.uid)
  ) {
    throw new Error("這筆配對目前無法解除。");
  }
  request.status = "unmatched";
  request.updatedAt = timestampValue();
  saveDemoData(data);
}

async function getDemoContact(uid) {
  const data = getDemoData();
  const accepted = data.requests.some(
    (request) =>
      request.status === "accepted" &&
      ((request.senderId === state.user.uid && request.recipientId === uid) ||
        (request.recipientId === state.user.uid && request.senderId === uid))
  );
  return accepted ? data.contacts[uid] || null : null;
}

function mergeProfiles(profiles) {
  const merged = new Map(state.profiles.map((profile) => [profile.id, profile]));
  profiles.forEach((profile) => merged.set(profile.id, profile));
  state.profiles = [...merged.values()];
}

function profileFromSnapshot(snapshot) {
  return { id: snapshot.id, ...snapshot.data() };
}

function chunkIds(ids, size = 30) {
  const unique = [...new Set(ids.filter(Boolean))];
  const chunks = [];
  for (let index = 0; index < unique.length; index += size) {
    chunks.push(unique.slice(index, index + size));
  }
  return chunks;
}

async function loadProfilesByIds(ids) {
  const missingIds = ids.filter((uid) => uid && !state.profiles.some((profile) => profile.id === uid));
  for (const idChunk of chunkIds(missingIds)) {
    const snapshot = await getDocs(
      query(collection(state.db, "profiles"), where(documentId(), "in", idChunk))
    );
    mergeProfiles(snapshot.docs.map(profileFromSnapshot));
  }
}

async function loadFirebaseProfilePage({ reset = false } = {}) {
  if (reset) {
    state.profileCursor = null;
    state.hasMoreProfiles = true;
  }
  if (!state.hasMoreProfiles) return [];

  const constraints = [where("active", "==", true)];
  if (state.profileCursor) constraints.push(startAfter(state.profileCursor));
  constraints.push(limit(PROFILE_PAGE_SIZE));

  const snapshot = await getDocs(query(collection(state.db, "profiles"), ...constraints));
  const pageProfiles = snapshot.docs.map(profileFromSnapshot);
  if (snapshot.docs.length) state.profileCursor = snapshot.docs[snapshot.docs.length - 1];
  state.hasMoreProfiles = snapshot.docs.length === PROFILE_PAGE_SIZE;
  mergeProfiles(pageProfiles);
  return pageProfiles;
}

async function loadFirebaseData() {
  state.profiles = [];
  state.pairings = {};
  state.profileCursor = null;
  state.hasMoreProfiles = true;

  const [ownProfile, incoming, outgoing] = await Promise.all([
    getDoc(doc(state.db, "profiles", state.user.uid)),
    getDocs(query(collection(state.db, "requests"), where("recipientId", "==", state.user.uid))),
    getDocs(query(collection(state.db, "requests"), where("senderId", "==", state.user.uid)))
  ]);

  state.profile = ownProfile.exists() ? profileFromSnapshot(ownProfile) : null;
  if (state.profile) mergeProfiles([state.profile]);

  const requests = [...incoming.docs, ...outgoing.docs].map((item) => ({
    id: item.id,
    ...item.data()
  }));
  state.requests = [...new Map(requests.map((item) => [item.id, item])).values()];

  const pageProfiles = await loadFirebaseProfilePage({ reset: true });
  const relatedProfileIds = state.requests.flatMap((request) => [request.senderId, request.recipientId]);
  await loadProfilesByIds(relatedProfileIds);

  const pairingsReady = await loadFirebasePairings(
    [state.user.uid, ...pageProfiles.map((profile) => profile.id), ...relatedProfileIds],
    { reset: true }
  );
  const accepted = state.requests.find((request) => request.status === "accepted");
  if (
    pairingsReady &&
    accepted &&
    (!pairingFor(accepted.senderId) || !pairingFor(accepted.recipientId))
  ) {
    try {
      await ensureFirebasePairing(accepted);
      await loadFirebasePairings([accepted.senderId, accepted.recipientId]);
    } catch (error) {
      console.warn("無法補上既有配對狀態", error);
    }
  }
}

async function loadFirebasePairings(ids, { reset = false } = {}) {
  if (reset) state.pairings = {};
  try {
    for (const idChunk of chunkIds(ids)) {
      const snapshot = await getDocs(
        query(collection(state.db, "pairings"), where(documentId(), "in", idChunk))
      );
      snapshot.docs.forEach((item) => {
        state.pairings[item.id] = { id: item.id, ...item.data() };
      });
    }
    return true;
  } catch (error) {
    // 新規則發布前保留既有登入與瀏覽功能。
    if (error.code === "permission-denied") {
      if (reset) state.pairings = {};
      return false;
    }
    throw error;
  }
}

async function loadMoreFirebaseProfiles() {
  if (state.loadingMoreProfiles || !state.hasMoreProfiles) return;
  state.loadingMoreProfiles = true;
  try {
    const pageProfiles = await loadFirebaseProfilePage();
    await loadFirebasePairings(pageProfiles.map((profile) => profile.id));
  } finally {
    state.loadingMoreProfiles = false;
  }
}

async function ensureFirebasePairing(request) {
  const requestRef = doc(state.db, "requests", request.id);
  const senderPairRef = doc(state.db, "pairings", request.senderId);
  const recipientPairRef = doc(state.db, "pairings", request.recipientId);

  await runTransaction(state.db, async (transaction) => {
    const requestSnapshot = await transaction.get(requestRef);
    const senderPairSnapshot = await transaction.get(senderPairRef);
    const recipientPairSnapshot = await transaction.get(recipientPairRef);
    if (!requestSnapshot.exists() || requestSnapshot.data().status !== "accepted") return;
    if (senderPairSnapshot.exists() && recipientPairSnapshot.exists()) return;
    if (senderPairSnapshot.exists() || recipientPairSnapshot.exists()) {
      throw new Error("配對狀態不一致，請聯絡管理員。");
    }

    const now = serverTimestamp();
    transaction.set(senderPairRef, {
      userId: request.senderId,
      partnerId: request.recipientId,
      requestId: request.id,
      createdAt: now,
      updatedAt: now
    });
    transaction.set(recipientPairRef, {
      userId: request.recipientId,
      partnerId: request.senderId,
      requestId: request.id,
      createdAt: now,
      updatedAt: now
    });
  });
}

async function saveFirebaseProfile(profile, contact) {
  const profileRef = doc(state.db, "profiles", state.user.uid);
  const contactRef = doc(state.db, "contacts", state.user.uid);
  await runTransaction(state.db, async (transaction) => {
    const existingProfile = await transaction.get(profileRef);
    const existingContact = await transaction.get(contactRef);
    const profileData = existingProfile.exists() ? existingProfile.data() : null;
    const currentEditCount = Number(profileData?.editCount || 0);
    if (profileData && currentEditCount >= 1) {
      throw new Error("你的完整修改機會已經使用完畢。");
    }

    const now = serverTimestamp();
    const nextEditCount = profileData ? currentEditCount + 1 : 0;
    transaction.set(profileRef, {
      ...profile,
      active: profileData ? profileData.active !== false : true,
      editCount: nextEditCount,
      createdAt: profileData?.createdAt || now,
      updatedAt: now
    });
    transaction.set(contactRef, {
      ...contact,
      editCount: nextEditCount,
      createdAt: existingContact.exists() ? existingContact.data().createdAt : now,
      updatedAt: now
    });
  });
}

async function toggleFirebaseProfileActive() {
  if (!state.profile) throw new Error("請先建立舞伴卡片。");
  await updateDoc(doc(state.db, "profiles", state.user.uid), {
    active: state.profile.active === false,
    updatedAt: serverTimestamp()
  });
}

async function sendFirebaseRequest(recipientId, message) {
  const requestId = `${state.user.uid}_${recipientId}`;
  const requestRef = doc(state.db, "requests", requestId);
  const existing = state.requests.find((request) => request.id === requestId);
  if (existing && !["rejected", "withdrawn", "unmatched"].includes(existing.status)) {
    throw new Error("你已經邀請過這位同學。");
  }

  if (existing) {
    await updateDoc(requestRef, {
      status: "pending",
      message,
      updatedAt: serverTimestamp()
    });
    return;
  }

  await setDoc(requestRef, {
    senderId: state.user.uid,
    recipientId,
    status: "pending",
    message,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

async function respondFirebaseRequest(requestId, status) {
  const requestRef = doc(state.db, "requests", requestId);
  if (status !== "accepted") {
    await updateDoc(requestRef, {
      status,
      updatedAt: serverTimestamp()
    });
    return;
  }

  await runTransaction(state.db, async (transaction) => {
    const requestSnapshot = await transaction.get(requestRef);
    if (!requestSnapshot.exists()) throw new Error("找不到這筆邀請。");
    const request = requestSnapshot.data();
    if (request.recipientId !== state.user.uid || request.status !== "pending") {
      throw new Error("這筆邀請目前無法接受。");
    }

    const senderPairRef = doc(state.db, "pairings", request.senderId);
    const recipientPairRef = doc(state.db, "pairings", request.recipientId);
    const senderPairSnapshot = await transaction.get(senderPairRef);
    const recipientPairSnapshot = await transaction.get(recipientPairRef);
    if (senderPairSnapshot.exists() || recipientPairSnapshot.exists()) {
      throw new Error("其中一方已經配對成功，請重新整理頁面。");
    }

    const now = serverTimestamp();
    transaction.update(requestRef, { status: "accepted", updatedAt: now });
    transaction.set(senderPairRef, {
      userId: request.senderId,
      partnerId: request.recipientId,
      requestId,
      createdAt: now,
      updatedAt: now
    });
    transaction.set(recipientPairRef, {
      userId: request.recipientId,
      partnerId: request.senderId,
      requestId,
      createdAt: now,
      updatedAt: now
    });
  });
}

async function unmatchFirebaseRequest(requestId) {
  const requestRef = doc(state.db, "requests", requestId);
  await runTransaction(state.db, async (transaction) => {
    const requestSnapshot = await transaction.get(requestRef);
    if (!requestSnapshot.exists()) throw new Error("找不到這筆配對。");
    const request = requestSnapshot.data();
    if (
      request.status !== "accepted" ||
      (request.senderId !== state.user.uid && request.recipientId !== state.user.uid)
    ) {
      throw new Error("這筆配對目前無法解除。");
    }

    const senderPairRef = doc(state.db, "pairings", request.senderId);
    const recipientPairRef = doc(state.db, "pairings", request.recipientId);
    const senderPairSnapshot = await transaction.get(senderPairRef);
    const recipientPairSnapshot = await transaction.get(recipientPairRef);
    transaction.update(requestRef, {
      status: "unmatched",
      updatedAt: serverTimestamp()
    });
    if (senderPairSnapshot.exists()) transaction.delete(senderPairRef);
    if (recipientPairSnapshot.exists()) transaction.delete(recipientPairRef);
  });
}

async function getFirebaseContact(uid) {
  const snapshot = await getDoc(doc(state.db, "contacts", uid));
  return snapshot.exists() ? snapshot.data() : null;
}

const dataSource = {
  load: () => (demoMode ? loadDemoData() : loadFirebaseData()),
  loadMoreProfiles: () => (demoMode ? Promise.resolve() : loadMoreFirebaseProfiles()),
  saveProfile: (profile, contact) =>
    demoMode ? saveDemoProfile(profile, contact) : saveFirebaseProfile(profile, contact),
  toggleProfileActive: () =>
    demoMode ? toggleDemoProfileActive() : toggleFirebaseProfileActive(),
  sendRequest: (recipientId, message) =>
    demoMode ? sendDemoRequest(recipientId, message) : sendFirebaseRequest(recipientId, message),
  respondRequest: (requestId, status) =>
    demoMode ? respondDemoRequest(requestId, status) : respondFirebaseRequest(requestId, status),
  unmatch: (requestId) =>
    demoMode ? unmatchDemoRequest(requestId) : unmatchFirebaseRequest(requestId),
  getContact: (uid) => (demoMode ? getDemoContact(uid) : getFirebaseContact(uid))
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
    elements.editLimit.textContent = "首次建立後仍可完整修改一次；公開狀態可隨時切換，不計入修改次數。";
    elements.introCount.textContent = "0";
    return;
  }

  const form = elements.profileForm.elements;
  form.nickname.value = state.profile.nickname || "";
  form.department.value = state.profile.department || "";
  form.intro.value = state.profile.intro || "";

  if (demoMode) {
    const contact = getDemoData().contacts[state.user.uid] || {};
    form.contactType.value = contact.type || "";
    form.contactValue.value = contact.value || "";
  } else {
    form.contactType.value = "";
    form.contactValue.value = "";
    form.contactValue.placeholder = "為安全起見，重新輸入後儲存";
  }
  const editUsed = Number(state.profile.editCount || 0) >= 1;
  fields.forEach((field) => { field.disabled = editUsed; });
  elements.saveProfile.disabled = editUsed;
  elements.saveProfile.textContent = editUsed ? "修改機會已用完" : "使用唯一一次修改機會";
  elements.editLimit.textContent = editUsed
    ? "你已使用唯一一次完整修改機會。仍可在上方隨時暫停或重新公開卡片。"
    : "你還有一次完整修改機會；送出後將無法再修改文字與聯絡方式。";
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
  return node.innerHTML;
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
  return state.profiles.find((profile) => profile.id === uid)?.nickname || "尚未建立卡片的同學";
}

function renderProfiles() {
  const keyword = elements.search.value.trim().toLowerCase();
  const department = elements.departmentFilter.value;
  const blockMessage = sendBlockMessage();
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
      const buttonLabel = blockMessage ? inviteLabel : "提出邀請";
      return `
        <article class="match-card">
          <div class="match-card-top"><span>NTPU PROM CARD</span><span>✦</span></div>
          <h3>${escapeHtml(profile.nickname)}</h3>
          <p class="department">${escapeHtml(profile.department)}</p>
          <p class="intro">${escapeHtml(profile.intro)}</p>
          <button class="button" type="button" data-invite="${profile.id}"${cardBlocked ? " disabled" : ""}>${buttonLabel}</button>
        </article>`;
    })
    .join("");

  elements.empty.hidden = profiles.length > 0;
  if (elements.loadMore) {
    elements.loadMore.hidden = demoMode || !state.hasMoreProfiles;
    elements.loadMore.disabled = state.loadingMoreProfiles;
    elements.loadMore.textContent = state.loadingMoreProfiles ? "載入中…" : "載入更多舞伴卡片";
  }
  if (elements.loadNote) {
    if (demoMode) elements.loadNote.textContent = "";
    else if (state.hasMoreProfiles) elements.loadNote.textContent = "每次只載入 12 張卡片，以節省免費額度。";
    else elements.loadNote.textContent = "已載入全部可公開的舞伴卡片。";
  }
}

function renderRequests() {
  const pendingIncoming = state.requests.filter(
    (request) => request.recipientId === state.user.uid && request.status === "pending"
  );
  elements.inboxCount.textContent = pendingIncoming.length ? String(pendingIncoming.length) : "";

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
          ${blockMessage ? "" : `<button class="button" type="button" data-request-action="accepted" data-request-id="${request.id}">接受</button>`}
          <button class="match-secondary" type="button" data-request-action="rejected" data-request-id="${request.id}">婉拒</button>
        </div>`;
      } else if (request.status === "pending" && !incoming) {
        if (isUserPaired(request.recipientId)) displayStatus = "對方已配對";
        actions = `<div class="request-actions">
          <button class="match-secondary" type="button" data-request-action="withdrawn" data-request-id="${request.id}">解除邀請</button>
        </div>`;
      }

      return `
        <article class="request-card">
          <div>
            <h4>${direction}「${escapeHtml(profileName(otherId))}」</h4>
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
      '<p class="match-empty">還沒有配對成功。當對方接受邀請後，聯絡方式會出現在這裡。</p>';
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
            <button class="match-secondary unmatch-button" type="button" data-unmatch="${request.id}">解除配對</button>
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
  setStatus(
    demoMode
      ? "目前是安全測試模式：資料只存在這個瀏覽器，請勿輸入真實聯絡方式。"
      : "已連線 Firebase；只有通過驗證的 NTPU 帳號可以使用。",
    demoMode ? "warning" : "success"
  );
}

async function enterApp(user) {
  state.user = user;
  elements.userName.textContent = user.displayName || "NTPU 使用者";
  elements.userEmail.textContent = user.email || "";
  elements.app.hidden = false;
  elements.logout.hidden = false;
  elements.login.hidden = true;
  elements.demoLogin.hidden = true;
  await refresh();

  if (!state.profile) {
    switchTab("profile");
    setStatus("請先建立舞伴卡片，再開始尋找舞伴。", "warning");
  }
}

function leaveApp() {
  state.user = null;
  state.profile = null;
  state.profiles = [];
  state.requests = [];
  state.pairings = {};
  state.profileCursor = null;
  state.hasMoreProfiles = false;
  state.loadingMoreProfiles = false;
  elements.app.hidden = true;
  elements.logout.hidden = true;
  elements.login.hidden = false;
  elements.demoLogin.hidden = !demoMode;
  setStatus(
    demoMode
      ? "尚未連接 Firebase，目前可以先使用測試模式預覽。"
      : "請使用 NTPU Google Workspace 帳號登入。"
  );
}

async function setupFirebase() {
  const app = initializeApp(firebaseConfig);
  state.auth = getAuth(app);
  state.db = getFirestore(app);

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ hd: matchSettings.allowedEmailDomain });

  elements.login.addEventListener("click", async () => {
    try {
      setStatus("正在開啟 Google 登入…");
      const result = await signInWithPopup(state.auth, provider);
      if (!isAllowedEmail(result.user.email)) {
        await signOut(state.auth);
        throw new Error(`請使用 @${matchSettings.allowedEmailDomain} 的 NTPU 帳號。`);
      }
    } catch (error) {
      setStatus(error.message || "登入失敗，請稍後再試。", "error");
    }
  });

  onAuthStateChanged(state.auth, async (user) => {
    if (!user) {
      leaveApp();
      return;
    }
    if (!isAllowedEmail(user.email)) {
      await signOut(state.auth);
      setStatus(`這個帳號不是 @${matchSettings.allowedEmailDomain}，無法使用舞伴專區。`, "error");
      return;
    }
    try {
      await enterApp(user);
    } catch (error) {
      setStatus(error.message || "讀取資料失敗。", "error");
    }
  });
}

elements.demoLogin.addEventListener("click", async () => {
  try {
    await enterApp(clone(demoSeed.user));
  } catch (error) {
    setStatus(error.message || "無法開啟測試模式。", "error");
  }
});

elements.logout.addEventListener("click", async () => {
  if (!demoMode && state.auth) await signOut(state.auth);
  leaveApp();
});

$$("[data-match-tab]").forEach((button) => {
  button.addEventListener("click", () => switchTab(button.dataset.matchTab));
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
    elements.loadMore.disabled = false;
  }
});

elements.profileForm.elements.intro.addEventListener("input", (event) => {
  elements.introCount.textContent = String(event.target.value.length);
});

elements.profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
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
    intro: String(form.get("intro")).trim()
  };
  const contact = {
    type: String(form.get("contactType")),
    value: String(form.get("contactValue")).trim()
  };

  try {
    elements.saveNote.textContent = "儲存中…";
    await dataSource.saveProfile(profile, contact);
    await refresh();
    elements.saveNote.textContent = "已儲存";
    switchTab("browse");
  } catch (error) {
    elements.saveNote.textContent = "";
    setStatus(error.message || "儲存失敗，請稍後再試。", "error");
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
  elements.dialogName.textContent = `邀請「${profile.nickname}」一起參加`;
  elements.dialogMessage.value = "";
  elements.dialog.showModal();
});

$$("[data-close-match-dialog]").forEach((button) => {
  button.addEventListener("click", () => elements.dialog.close());
});

elements.sendRequest.addEventListener("click", async () => {
  if (!state.selectedRecipientId) return;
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
    switchTab("inbox");
  } catch (error) {
    setStatus(error.message || "邀請送出失敗。", "error");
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

if (demoMode) {
  elements.login.disabled = true;
  elements.login.title = "填入 Firebase 設定並關閉測試模式後啟用";
  leaveApp();
} else {
  setupFirebase().catch((error) => {
    setStatus(error.message || "Firebase 初始化失敗。", "error");
  });
}

