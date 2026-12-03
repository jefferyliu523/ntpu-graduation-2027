// Firebase 控制台「專案設定 > 你的應用程式」中的網頁設定。
// Firebase 網頁設定會出現在前端程式碼中，真正的資料保護由 firestore.rules 負責。
export const firebaseConfig = {
  apiKey: "AIzaSyD3-m8Qtg8dKYwL8KzxQDIE78EoXili2Rc",
  authDomain: "ntpu-2027.firebaseapp.com",
  projectId: "ntpu-2027",
  storageBucket: "ntpu-2027.firebasestorage.app",
  messagingSenderId: "349038429846",
  appId: "1:349038429846:web:950075a04398a6d08124b7"
};

export const matchSettings = {
  // 臺北大學 Google Workspace 學生帳號使用 @gm.ntpu.edu.tw。
  allowedEmailDomain: "gm.ntpu.edu.tw",

  // 正式網站使用 Firebase 登入與資料庫；測試資料不會顯示。
  demoMode: false
};

