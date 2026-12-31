# OptionFlow

選擇權與股票的交易紀錄網站：記錄賣出賣權（cash-secured put）、買賣權、股票與現金股息，計算未實現損益、年化 ROC、時間加權報酬，並提供財報日曆、休市提醒、SEC 財報分析與 CSV 匯入匯出。

跑在 **Cloudflare Workers** 上（[vinext](https://www.npmjs.com/package/vinext)＋React 19），資料存在 **D1**，自訂背景圖存在 **R2**。

> English summary: a personal options and stock trade tracker for Cloudflare Workers (vinext, D1, R2). Clone it, create your own D1 database, R2 bucket, API keys and Cloudflare Access application, then deploy. The repo contains no personal data: the sample trades are fictional and every key is read from Cloudflare secrets.

## 這個 repo 不含任何個人資料

- `lib/server/database.ts` 裡的示範交易是**虛構的**，只在全新、空白的資料庫第一次啟動時寫入一次。
- API 金鑰、Cloudflare Access 設定都不在程式碼裡，全部從 Cloudflare 的 Secrets／Variables 讀取。
- 對帳單（`*.pdf`）、匯出的交易 CSV、`/private/` 資料夾都已列在 `.gitignore`，不會被提交。
- `prototype/` 的和風介面原型用虛構持倉；原型用到的插畫、剪影與音樂不在 repo 內。

## 功能

| 區塊 | 內容 |
|---|---|
| 交易明細 | 新增／編輯交易、欄位挑選、CSV／Excel／PDF 匯入（逐筆和現有資料比對：新增、更新或相同）與匯出 |
| 選擇權紀錄整理 | 把券商分開記錄的開倉／平倉成交配成一筆，過了到期日的選擇權以 0 平倉（有 ASSIGNED 紀錄的標為被指派） |
| 存提款紀錄 | 記錄存入與提領，計算淨投入與投入報酬；可同步調整現金餘額 |
| 績效 | 未實現損益、年化 ROC（依擔保金／成本）、時間加權報酬與基準比較 |
| 選擇權工具 | Black–Scholes 定價、隱含波動率、Greeks、賣方風險條、到期日曆 |
| 提醒 | 美日休市前一週提示、持倉的財報日（7 天前、1 天前） |
| 股息 | 依除息日持股計算，在發放日入帳；發放日依序取 Massive（選用）、Nasdaq、Yahoo，都沒有時估算；稅率與發放日可手動調整 |
| AI（選用） | 用 Claude 或 ChatGPT 查財報日、讀 SEC 財報寫分析；ChatGPT 會先檢查每日免費額度 |

## 本機開發

需要 Node.js 22.13 以上與 pnpm。

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

本機的 D1 由 Wrangler 模擬（存在 `.wrangler/state`），第一次啟動會自動建表並寫入虛構的示範交易。

檢查指令：

```bash
npx tsc --noEmit -p .
pnpm lint
pnpm build
```

## 桌面版（Windows・Mac・Linux）

不想架 Cloudflare 的話，可以用桌面版：和網站同一份程式，在自己的電腦上執行，資料存在本機，也不需要 Access 登入。

- **下載**：[GitHub Releases](https://github.com/kevin132046-ui/tracker/releases)。安裝檔沒有程式碼簽章，第一次開啟會多一步：
  - Windows：安裝版 `OptionFlow-Setup-*.exe`，或免安裝版 `OptionFlow-Portable-*.zip`（解壓縮後執行 `OptionFlow.exe`），擇一就好，用的是同一份資料。如果出現 SmartScreen，按「其他資訊 → 仍要執行」。
  - Mac（macOS 15 以上）：Apple 晶片用 `*-mac-arm64.dmg`，Intel 用 `*-mac-x64.dmg`。第一次會被擋下，到「系統設定 → 隱私權與安全性」按「仍要打開」。
  - Linux：`*.deb` 或 `*.AppImage`。
- **操作**：比照 macOS App，有側邊欄、工具列、快捷鍵、多選與還原，見 [`desktop/README.md`](desktop/README.md#操作)。
- **搬資料**：網站版「設定 → 資料 → 匯出完整備份」，再到桌面版「從備份還原」。反過來也可以。
- **自己建置**：見 [`desktop/README.md`](desktop/README.md)。發佈新版本時，先改 `desktop/package.json` 的 `version`，再推送 `desktop-v<版本>` 標籤，GitHub Actions 會在 Linux、Windows 和 Mac 上打包、跑煙霧測試，然後建立 Release。

## 部署到你自己的 Cloudflare 帳號

1. **建立 D1 與 R2**
   - Cloudflare 後台 → Storage & Databases → D1 → 建一個資料庫，記下它的 Database ID。
   - R2 → 建一個 bucket（放自訂背景圖）。
2. **改成你的資源**
   - `vite.config.ts`：把 `SITE_CREATOR_DATABASE_ID`、`database_name`、`bucket_name` 換成你的 D1 與 R2。
   - Binding 名稱維持 `DB` 與 `BACKGROUND_IMAGES`（程式靠這兩個名字找資源）。
3. **建置與部署**

   ```bash
   pnpm build
   npx wrangler deploy --name <你的 Worker 名稱>
   ```

   也可以在 Cloudflare 後台用 Workers Builds 連接你 fork 的 repo：建置指令 `pnpm build`，部署指令 `npx wrangler deploy`。
4. **Preview 環境**要另外綁一次 `DB` 與 `BACKGROUND_IMAGES`，否則預覽網址讀不到資料，畫面會顯示 $0。

## Secrets 與 Variables

在 Worker → Settings → Variables and Secrets 新增，或用 `npx wrangler secret put <名稱>`。全部都是選用的，沒設定的功能會停用，其他功能照常運作。

| 名稱 | 類型 | 用途 |
|---|---|---|
| `ACCESS_TEAM_DOMAIN` | Variable | Cloudflare Access 的 team domain，例如 `yourteam.cloudflareaccess.com` |
| `ACCESS_AUD` | Variable | Access 應用程式的 AUD tag；正式網址與預覽網址分開時用逗號隔開 |
| `OPENAI_API_KEY` | Secret | ChatGPT（Responses API） |
| `OPENAI_ADMIN_KEY` | Secret | 讀 OpenAI 組織的 Usage API，用來檢查每日免費額度；只在伺服器端使用，不要貼進網頁 |
| `OPENAI_MODEL` | Variable | 設定卡片沒指定時使用的 ChatGPT 模型 |
| `ANTHROPIC_API_KEY` | Secret | Claude |
| `SEC_CONTACT` | Variable | 向 SEC EDGAR 請求時放在 User-Agent 的聯絡 Email（SEC 規定） |
| `MASSIVE_API_KEY` | Secret | Massive（舊名 Polygon.io）的 API 金鑰，免費方案即可；查美股與 ETF 股息發放日的第一個來源。沒設定時改用 Nasdaq（只有 Nasdaq 掛牌的股票）、Yahoo 的下一次發放日或估算 |

**新增 Secret 後要重新部署一次**，新的版本才讀得到。

## 保護 AI 功能：Cloudflare Access

`/api/ai` 會呼叫付費 API，所以只接受通過 Cloudflare Access 的請求。沒有設定 Access 時，這個端點會直接拒絕（fail closed），網站其他部分照常運作。

設定好 Access（`ACCESS_TEAM_DOMAIN`、`ACCESS_AUD`）之後，存放個人資料的端點也只接受通過 Access 的請求：交易、存提款紀錄、背景圖片與和風素材、DCF 情境、跨券商資料、股息設定、標題。即使某個預覽網址或路徑沒放進 Access 應用程式，資料也不會被讀出。預覽網址是另一個 Access 應用程式時，把它的 AUD tag 用逗號加進 `ACCESS_AUD`。報價、財報日等公開市場資料不受影響。要刻意讓資料端點公開（例如示範站），把 Variable `DATA_ACCESS` 設成 `open`。

1. Cloudflare 後台 → Zero Trust → Access → Applications → Add an application → Self-hosted。
2. 網域填你的 Worker 網址（`<worker>.<subdomain>.workers.dev`），政策只允許你自己的 Email。
3. 把應用程式的 **AUD tag** 填進 `ACCESS_AUD`，team domain 填進 `ACCESS_TEAM_DOMAIN`，然後重新部署。

## 匯入你自己的交易

打開網站 → 交易明細 → 匯入 CSV，先預覽，確認後才寫入。格式和「匯出 CSV」相同，可以先匯出一份來當範本。示範交易可以直接刪除。

- 匯入時每一列都會和現有交易比對：檔案裡有平倉成交（`CLOSING CONTRACT`、BTC／STC、股票賣出）會併入對應的開倉，部分平倉會拆成兩筆；開倉不在檔案裡時，會平倉資料庫裡的那筆持倉。重新匯入同一份檔案不會重複。
- 要整份重來：設定 → 資料 → 清除所有交易資料（會先下載備份 CSV，需要輸入「清除」確認），再重新匯入。
- 存款、提款（ACH、Wire、入金／出金）會進存提款紀錄，不會變成交易。

## `prototype/`：和風介面原型

桔梗與時雨兩個主題的介面原型（React 19＋Vite），含開場動畫、水墨流體、光環圖示、AI 助理與匯入畫面。資料全部是虛構的示範值，不會連到正式站。

```bash
cd prototype
pnpm install
pnpm dev
```

原型的背景插畫、開場剪影與背景音樂不在 repo 內：

- **背景**：沒有圖時只顯示主題底色；可以用側欄的「背景」上傳自己的圖。
- **剪影**：`src/assets/silhouettes.ts` 留空時，開場照常播放，只是不畫剪影。
- **音樂**：把自己的音檔放在 `public/bgm/`（檔名見 `src/lib/audio.ts`），這個資料夾已被 `.gitignore` 排除。

## 授權

程式碼以 [MIT License](LICENSE) 釋出。這個授權只涵蓋 repo 裡的程式碼；你自己上傳到網站的圖片、剪影與音樂不在 repo 內，也不在授權範圍內。
