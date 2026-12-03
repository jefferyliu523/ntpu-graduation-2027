# NTPU 舞伴配對測試版

這個資料夾是在原本畢業舞會網站上加入的舞伴配對第一版。預設為測試模式，資料只存在目前瀏覽器的 localStorage，請勿輸入真實聯絡資料。

## 兩種報名方式

- 已經找到舞伴或不需要配對：只填一般活動報名表，不要求 Google 登入。
- 想透過網站找舞伴：先填一般活動報名表，再用 `@gm.ntpu.edu.tw` 登入舞伴專區。

Google 表單本身保持公開；NTPU 帳號驗證只放在舞伴專區。

## 已完成

- NTPU Google 帳號登入入口
- 舞伴卡片建立表單
- 系所與興趣搜尋
- 提出舞伴邀請
- 接受或拒絕邀請
- 配對成功後顯示聯絡方式
- 公開資料與私人聯絡方式分開保存
- Firestore 安全規則
- 手機與桌機響應式版面

## 測試方式

以本機網站伺服器開啟 `index.html`，進入「找舞伴」區塊，按下「先看測試版」。

測試版使用假資料，所有變更只保存在該瀏覽器。若要重置測試資料，在瀏覽器開發工具中刪除 localStorage 的 `ntpuPromMatchDemo`。

## 正式連接 Firebase

1. 使用你的 Google 帳號建立 Firebase 專案。
2. 在 Firebase 專案加入「網頁應用程式」。
3. 啟用 Authentication 的 Google 登入方式。
4. 在 Authentication 的 Authorized domains 加入：
   - `jefferyliu523.github.io`
   - 正式自訂網域（如果之後有使用）
5. 建立 Cloud Firestore，先選 Production mode。
6. 把 Firebase 提供的網頁設定貼到 `firebase-config.js`。
7. 把 `matchSettings.demoMode` 改成 `false`。
8. 在 Firestore Rules 貼上 `firestore.rules` 的內容並發布。
9. 測試以下情境：
   - 一般 Gmail 無法使用
   - `@gm.ntpu.edu.tw` 可以登入
   - A 無法直接讀取 B 的聯絡方式
   - A 邀請 B 後仍無法讀取
   - B 接受後，A、B 才能互相讀取
   - C 即使知道文件編號仍無法讀取 A、B 的聯絡方式

## 使用的資料

- `profiles/{uid}`：公開舞伴卡片
- `contacts/{uid}`：私人聯絡資料
- `requests/{senderUid_recipientUid}`：邀請與接受狀態

## 上線前必做

- 用兩個測試帳號測試 Firestore Rules。
- 確認 Firebase Authentication 只接受 Google 登入。
- 加入主辦單位的檢舉、停權與刪除流程。
- 在頁面加入正式的隱私權與資料刪除說明。
- 不要把真實聯絡方式寫進 HTML、JavaScript 或 GitHub。
- 不要把 Firestore 規則設成 `allow read, write: if true`。

## 檔案說明

- `index.html`：新增舞伴配對畫面與表單
- `match.css`：舞伴區塊樣式
- `match.mjs`：登入、卡片、邀請與配對流程
- `firebase-config.js`：Firebase 專案設定
- `firestore.rules`：資料權限與聯絡方式保護
- `FORM-QUESTIONS.md`：Google 活動報名表設定

