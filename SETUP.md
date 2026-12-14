# NTPU 畢業舞會

GitHub Pages 發布 main 的根目錄。一般報名沿用 Google 表單，無須登入舞伴專區。

## 找舞伴

- 網站選單連到 `match.html`，先前分享的 `partner.html` 會自動前往同一頁。
- `match.mjs` 負責畫面與 Google 登入。`match-config.js` 只放公開的用戶端 ID 和 Worker 網址。
- Google Cloud 的網頁 OAuth 用戶端須允許 `https://jefferyliu523.github.io`。保留該 Google 專案與用戶端。
- Cloudflare Worker `ntpu-prom-match` 驗證 Google 簽章、用戶端 ID 與學校網域。正式環境的 `GOOGLE_CLIENT_ID` 需與網站相同。
- Cloudflare D1 的 `ntpu-prom-match` 透過 `DB` 綁定到 Worker。會員、卡片、聯絡方式、邀請和配對都在這個資料庫。

## 更新方式

網站內容修改後推送到 main。後端原始碼在 `cloudflare/worker.mjs`，修改後另行部署到同名 Worker。單獨更新 GitHub Pages 不會更新 Worker。

正式 D1 已套用 0001 和 0002，不要重新執行。新增資料庫時才依編號執行 `cloudflare/migrations` 中的 SQL。請勿把使用者資料或密鑰提交到 GitHub。

在專案根目錄使用 Node.js 24 執行 `node --test cloudflare/matching.test.mjs`，可用記憶體資料庫檢查登入與配對規則。
