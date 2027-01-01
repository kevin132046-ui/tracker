# OptionFlow 桌面版（Windows・Mac・Linux）

和網站同一份程式，跑在自己的電腦上。視窗是 Electron；裡面的伺服器是 Cloudflare 自己的執行環境 workerd（透過 Miniflare），和正式站跑的是同一份 `dist/`。

- **資料**存在這台電腦：D1 變成 SQLite 檔，R2 變成資料夾。
  - Windows：`%APPDATA%\OptionFlow\data`
  - Mac：`~/Library/Application Support/OptionFlow/data`
  - Linux：`~/.config/OptionFlow/data`
  - 右上角「⋯」選單的「開啟資料資料夾」可以直接打開。
- **伺服器**只在 `127.0.0.1` 上聽（預設連接埠 47820，被占用時往後找），關掉 App 就停。每個請求都要帶著這次啟動的隨機金鑰，金鑰只有 App 視窗知道，所以同一台電腦上的其他程式、瀏覽器或使用者連進來都會得到 403。Miniflare 是開發工具，自己另外開了幾條不檢查的路（用標頭指定 Worker、`/cdn-cgi/`、隨機連接埠上的輔助伺服器），`server.mjs` 的 `startClosed` 在啟動時把它們一起關上；Miniflare 改版後要是關不上，App 會拒絕啟動。換版本時要跑 `npm test`。
- **App 當掉時**：workerd 不會跟著停。App 會在資料夾裡記下 `server.json`，下次啟動時把上次留下的 workerd 停掉，取回原本的連接埠。
- **Electron 安全開關（fuses）**：不能用 `ELECTRON_RUN_AS_NODE`、`NODE_OPTIONS` 或除錯參數改變 App 的行為，只從 `app.asar` 載入並驗證它的完整性，cookie 加密存放（Mac 版除外：沒有開發者簽章的 App 每次更新都會跳出鑰匙圈的詢問，而這個 App 不靠 cookie）。視窗開啟沙箱與 contextIsolation，不能開 `<webview>`。
- **沒有 Cloudflare Access**：資料端點只接受 `127.0.0.1`／`localhost` 來的請求，別的網站送來的寫入一律拒絕（和網站版同一套檢查）。AI 功能用你在「設定 → AI」貼的金鑰。
- **0.2.5 的 AI 金鑰**預設只在目前頁面使用。選擇「加密儲存」並確認後，Electron 會透過系統金鑰庫保護 `userData/ai-keys.bin`，下次開啟仍可使用。系統不支援安全儲存或檔案無法解密時，只能暫時輸入。舊版留下的明文副本不會自動載入或刪除。請先自行備份，再按「載入舊金鑰」，確認加密儲存成功後另按「刪除明文副本」。交易備份不含金鑰。
- **第一次打開**會寫入虛構的示範交易，背景是內建的卡帶未來主義主控台（`resources/default-background.jpg`，原始碼在 `art/`）。換掉或改回原始之後就不會再自動放回來。
- **搬資料**：在網站版「設定 → 資料 → 匯出完整備份」，再到桌面版「從備份還原」。

## 操作

操作方式比照 macOS App：左邊側邊欄切換檢視（總覽、持倉、收益、市場、風險、跨券商、各檔個股），上方工具列兼標題列，其餘指令在「⋯」選單。視窗按鈕在右上角，由左到右是最小化（黃）、最大化（綠）、關閉（紅）；游標停在綠色按鈕上會出現視窗排列選單，排好的視窗彼此和螢幕邊緣之間留 8 px，和 macOS 15 一樣。Mac 上另外有畫面最上方的選單列。

視窗是圓角。Windows 11 和 macOS 會自己畫；Windows 10 一律畫成直角，所以由 App 處理（`round.mjs`、`corners.mjs`）：把視窗的形狀去掉四個角，再用五條滑鼠會穿過去的細長透明視窗畫平滑的邊線和陰影。視窗本身還是一般視窗，移動、貼齊螢幕、最大化都照舊；形狀也得去掉 Windows 藏在視窗外圍的拖曳框，所以改大小是拖視窗內側 5 點寬的邊緣（頁面裡的 `.desk-grips`）。最大化和全螢幕時是直角。

Mac 上把下表的 Ctrl 換成 ⌘（側邊欄是 ⌥⌘S）。

| 按鍵 | 作用 |
| --- | --- |
| Ctrl+1 … Ctrl+6 | 切換檢視 |
| Ctrl+[、Ctrl+] | 上一頁、下一頁 |
| Ctrl+N、Ctrl+O、Ctrl+E | 新增交易、匯入、匯出 CSV |
| Ctrl+R、Ctrl+F | 更新報價、搜尋 |
| Ctrl+, | 設定 |
| Ctrl+Alt+S | 顯示或隱藏側邊欄 |
| Ctrl+Z | 還原剛才的新增、修改或刪除（一步） |
| Esc | 關閉最上層的視窗 |

「交易明細」裡：點一下選取，Shift／Ctrl 多選，Ctrl+A 全選，↑↓ 移動，Enter 或點兩下編輯，空白鍵快速查看，Delete 刪除，右鍵有選單，點欄位標題排序。代號旁的圖表按鈕打開個股的蠟燭圖與指標；側邊欄的「個股」也可以，每檔標出現價、當日走勢與今日漲跌，只持有選擇權的標的同樣列在那裡。

這些只在桌面版出現：`preload.cjs` 提供 `window.optionflowDesktop`，頁面看到它才換成 `components/desktop/` 的外框與 `app/desktop.css`。網站版沒有它，維持原樣。

## 開發

需要 Node.js 22.13 以上。

```bash
# 1. 在 repo 根目錄建置網站（產生 dist/）
npx -y pnpm@10 install --frozen-lockfile
npm run build

# 2. 桌面版
cd desktop
npm install
npm test          # 用 dist/ 啟動本機伺服器，測首頁、資料、重開後資料還在、跨站請求被拒
npm start         # 開視窗
npm run smoke     # 開視窗、確認頁面與資料端點正常後自動關閉（CI 用）
```

Linux 以 root 執行 Electron 時要加 `--no-sandbox`（例如在容器裡）。

## 系統需求

- **Windows** 10／11，x64。Windows on ARM 會以 x64 模擬執行。
- **Mac** macOS 15（Sequoia）以上，Apple 晶片與 Intel 各有安裝檔。
- **Linux** x64，glibc 2.35 以上（Ubuntu 22.04、Debian 12、Fedora 36 以上）。AppImage 需要 `libfuse2`（Ubuntu 24.04 是 `libfuse2t64`）；Ubuntu 24.04 的 AppArmor 可能擋下 AppImage 的沙箱，建議改用 `.deb`。

## 打包

```bash
cd desktop
npm run dist:linux   # release/ 裡產生 AppImage 與 deb
npm run dist:win     # 在 Windows 上產生安裝版（Setup .exe）與免安裝版（Portable .zip）
npm run dist:mac     # 在 Mac 上產生 .dmg，給和這台同一種晶片的 Mac
```

Mac 版只有臨時（ad-hoc）簽章，沒有 Apple 開發者憑證，也沒有公證，所以第一次打開會被 Gatekeeper 擋下：按「完成」，到「系統設定 → 隱私權與安全性」往下捲，按「仍要打開」。之後就能直接開。

網站建置（`../dist`）和內建背景會放進安裝檔的 `resources/`，workerd 執行檔則從 `app.asar` 解開，才能被啟動。

正式發佈交給 `.github/workflows/desktop.yml`：PR 動到 `desktop/` 時會打包並跑煙霧測試（每個檔案在那次執行的頁面上各有自己的下載）；推送 `desktop-v*` 標籤時另外建立 GitHub Release。

