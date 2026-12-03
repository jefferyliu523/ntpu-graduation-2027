// Firebase 控制台「專案設定 > 你的應用程式」中的網頁設定。
// Firebase 網頁設定會出現在前端程式碼中，真正的資料保護由 firestore.rules 負責。
export const firebaseConfig = {
  apiKey: "REPLACE_WITH_FIREBASE_API_KEY",
  authDomain: "REPLACE_WITH_PROJECT_ID.firebaseapp.com",
  projectId: "REPLACE_WITH_PROJECT_ID",
  storageBucket: "REPLACE_WITH_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "REPLACE_WITH_MESSAGING_SENDER_ID",
  appId: "REPLACE_WITH_FIREBASE_APP_ID"
};

export const matchSettings = {
  // 臺北大學 Google Workspace 學生帳號使用 @gm.ntpu.edu.tw。
  allowedEmailDomain: "gm.ntpu.edu.tw",

  // 建立畢業網站專用 Firebase 專案後，再填入設定並改成 false。
  demoMode: true
};

