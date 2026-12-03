// Firebase 控制台「專案設定 > 你的應用程式」中的網頁設定。
// Firebase 網頁設定會出現在前端程式碼中，真正的資料保護由 firestore.rules 負責。
export const firebaseConfig = {
  apiKey: "AIzaSyCpk5IuJ62CzvQNwp1rAvKNYfjOPdufL1A",
  authDomain: "ntpu-graduation-2027-website.firebaseapp.com",
  projectId: "ntpu-graduation-2027-website",
  storageBucket: "ntpu-graduation-2027-website.firebasestorage.app",
  messagingSenderId: "331090105779",
  appId: "1:331090105779:web:e3e08078696e0f125767c6"
};

export const matchSettings = {
  // 臺北大學 Google Workspace 學生帳號使用 @gm.ntpu.edu.tw。
  allowedEmailDomain: "gm.ntpu.edu.tw",

  // 正式網站使用 Firebase 登入與資料庫；測試資料不會顯示。
  demoMode: false
};

