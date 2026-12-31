'use client';

import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { createPendingChanges } from '@/lib/i18n-changes';

type Language = 'zh-TW' | 'ja-JP' | 'en';

const storageKey = 'optionflow-interface-language';
const languages: ReadonlyArray<{ id: Language; label: string }> = [
  { id: 'zh-TW', label: '中文' },
  { id: 'ja-JP', label: '日本語' },
  { id: 'en', label: 'English' },
];
const isLanguage = (value: unknown): value is Language => languages.some((language) => language.id === value);

// [中文, 日本語, English]. The page renders Chinese; this list swaps its text in place. English is
// null where a replacement would break other text (single characters such as 日／月 inside dates).
const translations: ReadonlyArray<readonly [string, string | null, string | null]> = [
  // Desktop app: window, menus and list (components/desktop)
  ['的蠟燭圖與指標', 'のローソク足と指標', 'candles and indicators'], ['看蠟燭圖與指標', 'ローソク足と指標を見る', 'See candles and indicators'], ['市場', '市場', 'Market'], ['投資組合', 'ポートフォリオ', 'Portfolio'], ['隱藏側邊欄', 'サイドバーを隠す', 'Hide sidebar'], ['顯示側邊欄', 'サイドバーを表示', 'Show sidebar'], ['側邊欄', 'サイドバー', 'Sidebar'], ['上一頁', '戻る', 'Back'], ['下一頁', '進む', 'Forward'], ['縮到最小', '最小化', 'Minimize'], ['最大化與排列', '最大化と配置', 'Maximize and tile'], ['最大化／還原', '最大化／元に戻す', 'Maximize / restore'], ['回到先前大小', '前のサイズに戻す', 'Return to previous size'], ['移動與調整大小', '移動とサイズ変更', 'Move & resize'], ['關閉視窗', 'ウインドウを閉じる', 'Close window'], ['全螢幕', 'フルスクリーン', 'Full screen'], ['左上角', '左上', 'Top left'], ['右上角', '右上', 'Top right'], ['左下角', '左下', 'Bottom left'], ['右下角', '右下', 'Bottom right'], ['靠左半邊', '左半分', 'Left half'], ['靠右半邊', '右半分', 'Right half'], ['靠上半邊', '上半分', 'Top half'], ['靠下半邊', '下半分', 'Bottom half'], ['手動報價…', '手動価格…', 'Manual quotes…'], ['整理選擇權紀錄…', 'オプション記録を整理…', 'Tidy option records…'], ['每日彙總…', '日次まとめ…', 'Daily digest…'], ['顯示方式', '表示', 'View'], ['挑選表格欄位…', '表の列を選ぶ…', 'Choose columns…'], ['實際大小', '実際のサイズ', 'Actual size'], ['換背景圖片…', '背景画像を変更…', 'Change background…'], ['暫停音樂', '音楽を一時停止', 'Pause music'], ['播放音樂', '音楽を再生', 'Play music'], ['開啟資料資料夾', 'データフォルダを開く', 'Open data folder'], ['開啟記錄檔資料夾', 'ログフォルダを開く', 'Open log folder'], ['關於 OptionFlow', 'OptionFlow について', 'About OptionFlow'], ['打開個股', '銘柄を開く', 'Open stock'], ['快速查看', 'クイックルック', 'Quick Look'], ['空白鍵', 'スペース', 'Space'], ['調減股息…', '配当を減額…', 'Reduce dividend…'], ['拷貝代號', 'コードをコピー', 'Copy symbol'], ['新增這檔的交易…', 'この銘柄の取引を追加…', 'Add a trade in this stock…'], ['損益與收益圖表會一起更新。刪除後可以立刻還原。', '損益とリターンのグラフも更新されます。削除後すぐに元に戻せます。', 'P&L and return charts update too. You can undo right after deleting.'], ['沒有可以還原的動作', '元に戻せる操作はありません', 'Nothing to undo'], ['已還原', '元に戻しました', 'Undone'], ['股息紀錄請一筆一筆刪除', '配当記録は一件ずつ削除してください', 'Delete dividend records one at a time'],
  ['檔案（CSV／Excel／PDF）', 'ファイル（CSV／Excel／PDF）', 'File (CSV / Excel / PDF)'], ['貼上表格', '表を貼り付け', 'Paste a table'], ['讀取表格', '表を読み込む', 'Read table'], ['顯示全部擷取內容', '抽出した内容をすべて表示', 'Show everything extracted'], ['PDF 擷取的表格', 'PDF から抽出した表', 'Table from the PDF'], ['拖放 CSV、Excel 或 PDF 到這裡', 'CSV、Excel、PDF をここにドロップ', 'Drop a CSV, Excel or PDF file here'], ['CSV（逗號、Tab、分號）、Excel（.xlsx）與券商 PDF 對帳單；檔案只在你的瀏覽器裡讀取，不會上傳。也能辨識常見券商欄位（英文／中文／日本語）。', 'CSV（カンマ・タブ・セミコロン）、Excel（.xlsx）、証券会社の PDF 明細に対応。ファイルはブラウザ内だけで読み込み、アップロードしません。主な証券会社の列名（英語／中国語／日本語）も認識します。', 'CSV (comma, tab, semicolon), Excel (.xlsx) and broker PDF statements. Files are read in your browser only and never uploaded. Common broker column names (English / Chinese / Japanese) are recognised.'], ['從 Excel、Google 試算表或券商網頁複製表格後貼上。第一列是欄位標題，之後每列一筆交易；Tab 或逗號分隔都可以。', 'Excel、Google スプレッドシート、証券会社のページから表をコピーして貼り付けます。1行目が列名、以降は1行1取引。タブ区切りでもカンマ区切りでも可。', 'Copy a table from Excel, Google Sheets or a broker page and paste it. The first row is the column names, then one trade per row; tabs or commas both work.'], ['正在讀取 PDF…', 'PDF を読み込み中…', 'Reading the PDF…'], ['正在讀取 Excel…', 'Excel を読み込み中…', 'Reading the Excel file…'], ['不支援舊版 Excel（.xls），請在 Excel 另存為 .xlsx 或 CSV。', '旧形式の Excel（.xls）は非対応です。.xlsx または CSV で保存し直してください。', 'Old Excel files (.xls) are not supported; save as .xlsx or CSV.'], ['匯入交易', '取引をインポート', 'Import trades'], ['工作表', 'シート', 'Sheet'], ['匯入 CSV／Excel／PDF／截圖', 'CSV／Excel／PDF／スクリーンショットを取り込む', 'Import CSV / Excel / PDF / screenshot'], ['圖表顏色', 'チャートの色', 'Chart colours'], ['跟隨主題', 'テーマに合わせる', 'Follow theme'], ['全部改回主題色', 'すべてテーマ色に戻す', 'Reset all to theme colours'], ['收益分析折線的顏色，從和色中選擇；也可以直接點圖表圖例旁的色點更改。單期長條仍以綠漲紅跌顯示。', 'リターン分析の線の色を和色から選べます。チャートの凡例の色点からも変更できます。単期の棒グラフは上昇＝緑、下落＝赤のままです。', 'Line colours for the return charts, chosen from traditional Japanese colours; you can also click the dot beside each legend item. Per-period bars stay green for gains and red for losses.'], ['起點', '起点', 'Start'], ['最大回撤', '最大ドローダウン', 'Max drawdown'],
  ['美股交易中', '米国株 取引中', 'US market open'], ['美股盤前', '米国株 プレマーケット', 'US pre-market'], ['美股盤後', '米国株 アフターマーケット', 'US after-hours'], ['美股休市', '米国株 休場', 'US market closed'], ['日股交易中', '日本株 取引中', 'Japan market open'], ['日股午休', '日本株 昼休み', 'Japan lunch break'], ['日股休市', '日本株 休場', 'Japan market closed'],
  ['先選擇交易方向，再搜尋標的與策略。', 'まず取引の方向を選び、銘柄と戦略を検索します。', 'Pick the trade direction first, then search the symbol and strategy.'], ['支援美股、ETF 與選擇權交易。', '米国株、ETF、オプション取引に対応。', 'US stocks, ETFs and options.'], ['支援東京證券交易所 4 位股票代碼，價格以日圓顯示。', '東証の4桁銘柄コードに対応。価格は円で表示。', 'Tokyo Stock Exchange 4-digit codes; prices in yen.'], ['輸入 MS 搜尋 MSFT…', 'MS と入力して MSFT を検索…', 'Type MS to find MSFT…'], ['輸入 7203 或 Toyota…', '7203 または Toyota と入力…', 'Type 7203 or Toyota…'], ['設定日期與口數；填入平倉日會自動切換狀態。', '日付と数量を設定。決済日を入れると状態が自動で切り替わります。', 'Set dates and quantity; entering a close date switches the status automatically.'], ['輸入價格、費用與投入資本，損益會立即重算。', '価格、手数料、投下資本を入力すると損益がすぐ再計算されます。', 'Enter prices, fees and capital; P&L recalculates at once.'], ['記錄交易想法、催化劑或檢討…', '取引の考え、材料、振り返りをメモ…', 'Trade idea, catalyst or review…'], ['所有欄位可隨時回來修改，儲存後會同步更新圖表與持倉配置。', 'すべての項目は後から修正できます。保存するとチャートと構成も更新されます。', 'Every field can be changed later; saving updates the charts and allocation.'], ['資料會安全儲存並立即更新儀表板', 'データは安全に保存され、ダッシュボードにすぐ反映されます', 'Saved securely and shown on the dashboard right away'], ['記錄日期與目前可用現金；之後可隨時編輯或刪除。', '日付と現在の利用可能現金を記録。後から編集・削除できます。', 'Record the date and cash available; edit or delete it any time.'], ['現金以原幣餘額保存；組合總值會用最新 USD／JPY 匯率換算。', '現金は現地通貨残高で保存。合計は最新の USD／JPY レートで換算。', 'Cash is kept in its own currency; the total converts at the latest USD/JPY rate.'], ['原幣保存並納入持倉配置。', '現地通貨で保存し、構成に含めます。', 'Kept in its own currency and counted in the allocation.'], ['即時計算損益（USD）', 'リアルタイム損益（USD）', 'Live P&L (USD)'], ['納入組合價值（USD）', 'ポートフォリオ計上額（USD）', 'Counted in portfolio (USD)'], ['權利金 × 100 × 口數 − 手續費', 'プレミアム × 100 × 枚数 − 手数料', 'Premium × 100 × contracts − fees'], ['履約價 ∓ 每股權利金（已計入手續費）', '権利行使価格 ∓ 1株あたりプレミアム（手数料込み）', 'Strike ∓ premium per share (after fees)'], ['天（開倉至到期）', '日（建玉から満期まで）', 'days (open to expiry)'], ['到期天數（DTE）', '満期までの日数（DTE）', 'Days to expiry (DTE)'], ['正在取得最新可用報價…', '最新の価格を取得中…', 'Getting the latest quote…'], ['由上方幣別自動設定', '上の通貨から自動設定', 'Set from the currency above'], ['輸入 Ticker 後會自動填入', 'ティッカーを入力すると自動入力', 'Filled in once you enter a ticker'], ['尚未選擇標的', '銘柄未選択', 'No symbol yet'], ['尚未設定', '未設定', 'Not set'], ['不需股票 API', '株価 API 不要', 'No stock API needed'], ['收取權利金', '権利金を受取', 'Premium received'], ['支付權利金', '権利金を支払', 'Premium paid'], ['承接標的', '原資産を引受', 'Assigned shares'], ['日圓 JPY', '日本円 JPY', 'Yen JPY'], ['美元 USD', '米ドル USD', 'US dollar USD'], ['日本股票', '日本株', 'Japanese stocks'], ['未知股票', '不明な銘柄', 'Unknown stock'], ['需要到期日', '満期日が必要', 'Needs an expiry date'], ['選擇策略', '戦略を選択', 'Choose a strategy'], ['自動填入', '自動入力', 'Auto-filled'], ['已填入', '入力済み', 'Filled'], ['儲存中…', '保存中…', 'Saving…'], ['讀取中…', '読込中…', 'Loading…'], ['取得報價中…', '価格取得中…', 'Getting quote…'], ['重試', '再試行', 'Retry'], ['不適用', '該当なし', 'N/A'], ['或 185/180', 'または 185/180', 'or 185/180'], ['餘額', '残高', 'Balance'], ['價平', 'ATM', 'ATM'], ['幣別', '通貨', 'Currency'], ['成交價', '約定価格', 'Fill price'],
  ['返回持倉總覽', '保有資産一覧に戻る', 'Back to holdings'], ['跨券商資產追蹤與再平衡', '複数証券口座の資産追跡とリバランス', 'Cross-broker asset tracking and rebalancing'],
  ['外國投資人股息稅與現金入帳', '外国投資家の配当税と現金計上', 'Dividend tax for foreign investors and cash credit'], ['美股外國人股息預扣稅率', '米国株・外国人配当源泉税率', 'US dividend withholding rate for foreign investors'],
  ['日股外國人股息預扣稅率', '日本株・外国人配当源泉税率', 'Japan dividend withholding rate for foreign investors'], ['USD 稅後股息現金', 'USD 税引後配当現金', 'USD after-tax dividend cash'],
  ['JPY 稅後股息現金', 'JPY 税引後配当現金', 'JPY after-tax dividend cash'], ['股息自動入帳設定已保存', '配当の自動計上設定を保存しました', 'Dividend auto-credit settings saved'],
  ['股息自動入帳已關閉', '配当の自動計上を無効にしました', 'Dividend auto-credit turned off'], ['交易與持倉', '取引と保有資産', 'Trades and holdings'],
  ['持倉配置', 'ポートフォリオ構成', 'Allocation'], ['持倉市值', '保有時価', 'Market value'], ['組合占比', '構成比', 'Weight'], ['持倉數量', '保有数量', 'Quantity held'],
  ['標的價格波動／今日漲跌', '銘柄の値動き／本日の騰落', 'Price move / today\'s change'], ['成本均價／現價', '平均取得価格／現在値', 'Average cost / price'],
  ['損益／報酬率', '損益／リターン', 'P&L / return'], ['標的／公司', '銘柄／会社', 'Symbol / company'], ['圖形持倉', 'ビジュアル保有', 'Visual holdings'], ['交易明細', '取引明細', 'Trades'],
  ['未平倉', '保有中', 'Open'], ['已平倉', '決済済み', 'Closed'], ['選擇權', 'オプション', 'Options'], ['股票', '株式', 'Stocks'], ['現金', '現金', 'Cash'], ['全部', 'すべて', 'All'],
  ['股票均價', '平均取得価格', 'Average stock cost'], ['成交均價', '約定平均価格', 'Average fill price'], ['目前價格', '現在値', 'Current price'], ['正常收盤', '通常終値', 'Regular close'],
  ['盤前漲跌', 'プレマーケット騰落', 'Pre-market change'], ['盤後漲跌', 'アフターマーケット騰落', 'After-hours change'], ['標的今日漲跌', '本日の騰落', 'Today\'s change'],
  ['等待報價', '価格待ち', 'Waiting for quote'], ['不需報價', '価格取得不要', 'No quote needed'], ['手動價格', '手動価格', 'Manual price'], ['權利金手動', 'プレミアム手動', 'Manual premium'],
  ['API 無法取得', 'API 取得不可', 'API unavailable'], ['API 待更新', 'API 更新待ち', 'API update pending'], ['股息自動入帳', '配当自動計上', 'Dividend auto-credit'], ['現金餘額', '現金残高', 'Cash balance'],
  ['日本日期讀取中', '日本の日付を読込中', 'Loading Japan date'], ['日本祝日', '日本の祝日', 'Japanese holiday'], ['日股休市', '日本株休場', 'Japan market closed'], ['美股休市', '米国株休場', 'US market closed'], ['週末', '週末', 'Weekend'],
  ['發放公司', '配当支払会社', 'Paying company'], ['發放 · 稅後入帳', '支払 · 税引後計上', 'Paid · credited after tax'], ['股息發放公司', '配当支払会社', 'Dividend payer'],
  ['股息來源', '配当元', 'Dividend source'], ['調減股息入帳', '配当入金を減額', 'Reduce dividend credit'], ['調整後入帳金額', '調整後入金額', 'Adjusted credit'], ['原始稅後金額', '元の税引後金額', 'Original after-tax amount'], ['刪除股息', '配当を削除', 'Delete dividend'],
  ['目前入帳', '現在の入金額', 'Current credit'], ['手動調減', '手動減額', 'Manual reduction'], ['保存調整', '調整を保存', 'Save adjustment'], ['調減', '減額', 'Reduce'], ['還原', '復元', 'Restore'],
  ['馬丁路德金恩紀念日', 'キング牧師記念日', 'Martin Luther King Jr. Day'], ['華盛頓誕辰', 'ワシントン誕生日', 'Washington\'s Birthday'], ['耶穌受難日', '聖金曜日', 'Good Friday'], ['陣亡將士紀念日', '戦没将兵追悼記念日', 'Memorial Day'],
  ['六月節', 'ジューンティーンス', 'Juneteenth'], ['美國獨立日', '米国独立記念日', 'Independence Day'], ['勞動節', 'レイバー・デー', 'Labor Day'], ['感恩節', '感謝祭', 'Thanksgiving'], ['聖誕節', 'クリスマス', 'Christmas'],
  ['原幣現金', '現地通貨現金', 'Cash in original currency'], ['組合換算', 'ポートフォリオ換算', 'Portfolio value'], ['資料來源', 'データソース', 'Data source'], ['現金部位', '現金ポジション', 'Cash position'],
  ['新增交易', '取引を追加', 'Add trade'], ['編輯交易', '取引を編集', 'Edit trade'], ['交易設定', '取引設定', 'Trade settings'], ['交易類型', '取引タイプ', 'Trade type'],
  ['股票市場', '株式市場', 'Stock market'], ['現金幣別', '現金通貨', 'Cash currency'], ['美國', '米国', 'US'], ['日本', '日本', 'Japan'], ['美元', '米ドル', 'US dollar'], ['日圓', '日本円', 'Japanese yen'],
  ['賣方', '売り', 'Short'], ['買方', '買い', 'Long'], ['指派', '割当', 'Assigned'], ['現股持倉', '現物保有', 'Shares held'], ['USD／JPY 餘額', 'USD／JPY 残高', 'USD / JPY balance'],
  ['策略／事件', '戦略／イベント', 'Strategy / event'], ['履約價／組合', '権利行使価格／組合せ', 'Strike / combo'], ['合約期間', '契約期間', 'Contract period'], ['開倉日', '建玉日', 'Open date'],
  ['到期日', '満期日', 'Expiry'], ['平倉日', '決済日', 'Close date'], ['數量', '数量', 'Quantity'], ['價格與風險', '価格とリスク', 'Price and risk'], ['成本／成交價', '取得／約定価格', 'Cost / fill price'],
  ['持倉／平倉價', '保有／決済価格', 'Holding / exit price'], ['手續費', '手数料', 'Fees'], ['擔保／投入資本', '担保／投下資本', 'Collateral / capital'], ['報價方式', '価格取得方法', 'Quote source'],
  ['自動更新', '自動更新', 'Auto update'], ['手動輸入', '手動入力', 'Manual entry'], ['持倉狀態', '保有状態', 'Position status'], ['備註', 'メモ', 'Notes'], ['儲存交易', '取引を保存', 'Save trade'],
  ['取消', 'キャンセル', 'Cancel'], ['永久刪除', '完全に削除', 'Delete permanently'], ['刪除交易', '取引を削除', 'Delete trade'], ['保留紀錄', '記録を残す', 'Keep record'], ['交易預覽', '取引プレビュー', 'Trade preview'],
  ['現金預覽', '現金プレビュー', 'Cash preview'], ['原幣餘額', '現地通貨残高', 'Balance in original currency'], ['組合換算 USD', 'USD 換算', 'USD equivalent'], ['納入組合價值', 'ポートフォリオ計上額', 'Counted in portfolio'],
  ['即時計算損益', 'リアルタイム損益', 'Live P&L'], ['持有天數', '保有日数', 'Days held'], ['狀態', '状態', 'Status'], ['報價', '価格', 'Quote'], ['可用現金', '利用可能現金', 'Available cash'],
  ['設定', '設定', 'Settings'], ['總覽', '概要', 'Overview'], ['持倉', '保有資産', 'Holdings'], ['收益', 'リターン', 'Returns'], ['估值', 'バリュエーション', 'Valuation'], ['背景', '背景', 'Background'],
  ['換圖片', '画像変更', 'Change image'], ['原始', '標準', 'Default'], ['圖片', '画像', 'Image'], ['更新報價', '価格を更新', 'Refresh quotes'], ['非交易時段', '取引時間外', 'Market closed'],
  ['追蹤市值', '追跡時価', 'Tracked value'], ['未實現損益', '含み損益', 'Unrealized P&L'], ['擔保／投入資本', '担保／投下資本', 'Collateral / capital'], ['本年度加權年化 ROC', '今年度加重年率 ROC', 'Weighted annualized ROC this year'],
  ['日收益率', '日次リターン', 'Daily return'], ['週收益率', '週次リターン', 'Weekly return'], ['月收益率', '月次リターン', 'Monthly return'], ['年收益率', '年次リターン', 'Yearly return'],
  ['最近一期報酬率', '直近期間リターン', 'Latest period return'], ['我的組合', 'マイポートフォリオ', 'My portfolio'], ['匯率與美債價格波動', '為替・米国債価格変動', 'FX and Treasury price moves'],
  ['股票走勢', '株価推移', 'Stock chart'], ['最新收盤', '最新終値', 'Latest close'], ['最新價格', '最新価格', 'Latest price'], ['前收', '前日終値', 'Prev close'], ['日線價格', '日足価格', 'Daily price'], ['價格走勢', '価格推移', 'Price trend'], ['期間高點', '期間高値', 'Period high'], ['期間低點', '期間安値', 'Period low'],
  ['自由調整期間', '期間を自由に設定', 'Custom range'], ['開始', '開始', 'Start'], ['結束', '終了', 'End'], ['套用', '適用', 'Apply'], ['自訂', 'カスタム', 'Custom'], ['蠟燭', 'ローソク足', 'Candles'], ['技術線疊圖', 'テクニカル指標の重ね表示', 'Technical overlays'],
  ['公司資訊與財務品質', '企業情報と財務品質', 'Company profile and financial quality'], ['公司資訊', '企業情報', 'Company profile'], ['財務品質', '財務品質', 'Financial quality'], ['最近季度自由現金流', '直近四半期フリーCF', 'Latest quarterly free cash flow'],
  ['自由現金流', 'フリーキャッシュフロー', 'Free cash flow'], ['營運現金流', '営業キャッシュフロー', 'Operating cash flow'], ['資本支出', '設備投資', 'Capital expenditure'], ['營收', '売上高', 'Revenue'],
  ['淨利率', '純利益率', 'Net margin'], ['營業利益率', '営業利益率', 'Operating margin'], ['現金與短期投資', '現金・短期投資', 'Cash and short-term investments'], ['總負債', '有利子負債', 'Total debt'],
  ['淨現金／（淨負債）', 'ネットキャッシュ／（ネットデット）', 'Net cash / (net debt)'], ['股息殖利率', '配当利回り', 'Dividend yield'], ['配息率', '配当性向', 'Payout ratio'],
  ['最近除息日', '直近権利落ち日', 'Latest ex-dividend date'], ['最近每股股息', '直近1株配当', 'Latest dividend per share'], ['歷史', '履歴', 'History'], ['季度資料', '四半期データ', 'Quarterly data'], ['年度資料', '年次データ', 'Annual data'],
  ['長條', '棒', 'Bars'], ['折線', '折れ線', 'Line'], ['疊圖', '重ね表示', 'Overlay'], ['不疊加', '重ねない', 'No overlay'], ['季', '四半期', null], ['年', '年', null], ['日', '日', null], ['週', '週', null], ['月', '月', null],
  ['開啟 DCF 估值', 'DCF評価を開く', 'Open DCF valuation'], ['關閉 DCF 估值', 'DCF評価を閉じる', 'Close DCF valuation'], ['保存稅率', '税率を保存', 'Save tax rate'], ['開啟', '有効', 'On'], ['關閉', '無効', 'Off'],
  ['計算中', '計算中', 'Calculating'], ['保存中', '保存中', 'Saving'], ['讀取中', '読込中', 'Loading'], ['更新中', '更新中', 'Updating'], ['搜尋', '検索', 'Search'], ['新增', '追加', 'Add'], ['編輯', '編集', 'Edit'], ['刪除', '削除', 'Delete'],
  ['沒有符合目前篩選條件的持倉', '現在の条件に一致する保有資産はありません', 'No holdings match the current filters'], ['正在整理圖形化持倉', '保有資産を整理しています', 'Arranging visual holdings'],
  ['這個日期沒有持倉紀錄', 'この日付には保有記録がありません', 'No holdings on this date'], ['正在讀取歷史持倉', '過去の保有資産を読み込んでいます', 'Loading past holdings'],
  [' 筆', ' 件', ' items'], [' 股', ' 株', ' shares'], [' 天', ' 日', ' days'], ['最近計算', '直近計算', 'Last calculated'], ['預扣', '源泉徴収', 'withholding'], ['筆事件', '件のイベント', 'events'],
  // Holiday notice.
  ['休市預告', '休場予告', 'Market closures'], ['美日休市預告', '日米休場予告', 'US/Japan market closures'], ['關閉休市預告', '休場予告を閉じる', 'Hide closure notice'], ['美股提前收盤', '米国株短縮取引', 'US early close'],
  ['美國獨立日前夕', '米国独立記念日前日', 'Day before Independence Day'], ['感恩節翌日', '感謝祭翌日', 'Day after Thanksgiving'], ['平安夜', 'クリスマス・イブ', 'Christmas Eve'], ['· 今天', '· 今日', '· today'],
  ['週一', '月曜', 'Mon'], ['週二', '火曜', 'Tue'], ['週三', '水曜', 'Wed'], ['週四', '木曜', 'Thu'], ['週五', '金曜', 'Fri'],
  ['未來 7 天內有美股或日股休市、或美股提前收盤（13:00 ET）時，在頁首下方顯示一行提示。', '今後 7 日以内に米国株・日本株の休場、または米国株の短縮取引（13:00 ET）がある場合、ヘッダーの下に 1 行で表示します。', 'Shows a one-line notice under the header when the US or Japanese market is closed, or the US market closes early (13:00 ET), within the next 7 days.'],
  ['按提示右側的 × 只會隱藏目前這幾天；設定保存在這個瀏覽器。', '右側の × は現在表示中の日だけを非表示にします。設定はこのブラウザに保存されます。', 'The × on the right hides only the days shown now; the setting is saved in this browser.'],
  // Earnings calendar. Timing labels carry their separator so quote-session labels stay as they are.
  ['市場提醒', 'マーケット通知', 'Market notices'], ['財報', '決算', 'Earnings'], [' · 盤前', ' · 寄り前', ' · pre-market'], [' · 盤後', ' · 引け後', ' · after close'], ['（預估）', '（予想）', '(estimate)'], ['Yahoo 預估', 'Yahoo 予想', 'Yahoo estimate'],
  ['無法連線', '接続できません', 'Can\'t connect'], ['日股不支援', '日本株非対応', 'Japan not supported'], ['持倉財報日曆與提醒', '保有銘柄の決算カレンダーと通知', 'Earnings calendar and reminders for holdings'], ['持倉財報日', '保有銘柄の決算日', 'Holdings\' earnings dates'],
  ['手動財報日', '手動の決算日', 'Manual earnings date'], ['清除手動財報日', '手動の決算日をクリア', 'Clear manual earnings date'], ['目前沒有未平倉的股票或選擇權。', '保有中の株式・オプションはありません。', 'No open stocks or options.'],
  ['列出未平倉股票與選擇權標的的下一次財報日；財報前 7 天起在頁首下方提醒。日期來自 Yahoo Finance，查不到時可自行填入。', '保有中の株式・オプション銘柄の次回決算日を一覧表示し、決算の 7 日前からヘッダーの下で通知します。日付は Yahoo Finance から取得し、見つからない場合は手動で入力できます。', 'Lists the next earnings date for each open stock and option underlying, with a notice under the header from 7 days before. Dates come from Yahoo Finance; enter one yourself when none is found.'],
  ['手動日期優先於 Yahoo，過了那天會自動改回 Yahoo 的日期；手動日期與開關保存在這個瀏覽器。', '手動の日付は Yahoo より優先され、その日を過ぎると Yahoo の日付に戻ります。手動の日付と設定はこのブラウザに保存されます。', 'A manual date takes priority over Yahoo and switches back to Yahoo\'s date once it has passed; manual dates and the switch are saved in this browser.'],
  // AI earnings lookups.
  ['設定連結', '設定リンク', 'Setup links'], ['Claude API 金鑰', 'Claude API キー', 'Claude API keys'], ['OpenAI API 金鑰', 'OpenAI API キー', 'OpenAI API keys'], ['OpenAI 模型清單', 'OpenAI モデル一覧', 'OpenAI model list'], ['Cloudflare 後台', 'Cloudflare ダッシュボード', 'Cloudflare dashboard'], ['Access 設定說明', 'Access 設定ガイド', 'Access setup guide'], ['AI 查詢設定連結', 'AI 検索の設定リンク', 'AI lookup setup links'],
  ['ChatGPT 模型', 'ChatGPT モデル', 'ChatGPT model'], ['今日總量', '本日の合計', "Today's totals"], ['要付費的部分（今日）', '課金分（本日）', 'Billed today'], ['預付餘額約 ', 'プリペイド残高 約 ', 'Prepaid balance about '], [' · 約可再搜尋 ', ' · 検索あと約 ', ' · about '],
  ['填入 OpenAI Billing 頁上的目前餘額，就能推算還能搜尋幾次。', 'OpenAI の Billing ページの残高を入力すると、あと何回検索できるかを推定します。', 'Enter the balance shown on the OpenAI Billing page to estimate how many searches it still covers.'], ['讀不到費用，暫時算不出餘額。', '費用を読めないため、残高を計算できません。', 'Costs could not be read, so the balance cannot be estimated.'],
  ['目前預付餘額（美元）', '現在のプリペイド残高（米ドル）', 'Current prepaid balance (USD)'], ['記錄餘額', '残高を記録', 'Save balance'], ['開啟 OpenAI Billing', 'OpenAI Billing を開く', 'Open OpenAI Billing'],
  ['餘額不到 1 美元：餘額歸零時免費額度也會一起停用，記得加值。', '残高が 1 ドル未満です。ゼロになると無料枠も使えなくなるので、チャージしてください。', 'Balance below $1: at zero the free tokens stop too, so top up.'],
  ['免費額度內的用量不收費，不會出現在費用裡。OpenAI 的費用資料約有數小時延遲；加值後記得更新一次餘額。', '無料枠内の利用は課金されず、費用には出ません。OpenAI の費用データは数時間遅れます。チャージしたら残高を更新してください。', 'Usage within the free tokens is not billed and does not appear in costs. OpenAI reports costs a few hours late; update the balance after topping up.'],
  ['未設定 OpenAI 管理金鑰，讀不到費用。', 'OpenAI 管理キーが未設定のため費用を読めません。', 'No OpenAI admin key, so costs cannot be read.'], ['對話用 ChatGPT 模型', '会話用 ChatGPT モデル', 'ChatGPT model for conversations'], ['自動找資料用 ChatGPT 模型', '自動調べ物用 ChatGPT モデル', 'ChatGPT model for lookups'],
  ['AI 助理、財報解讀與追問', 'AI アシスタント、決算解説と追加質問', 'AI assistant, filing analysis and follow-ups'], ['查財報日、公司資料、DCF 預填、AI 記錄交易', '決算日・企業データ・DCF 自動入力・AI 取引記録', 'Earnings dates, company figures, DCF pre-fill, AI trade entry'],
  ['自動找資料用', '自動調べ物用', 'Lookups'], ['對話用', '会話用', 'Conversations'], ['模型設定沒有存到網站資料庫，請稍後再試。', 'モデル設定をサイトのデータベースに保存できませんでした。しばらくしてからお試しください。', 'The model choice was not saved to the site database; please try again later.'], ['連不上網站伺服器，這次只存在這個瀏覽器。', 'サイトのサーバーに接続できないため、今回はこのブラウザーにだけ保存しました。', 'Could not reach the site server, so this was saved in this browser only.'], ['輸入 OpenAI 模型名稱', 'OpenAI のモデル名を入力', 'Enter an OpenAI model name'], ['查詢中…', '検索中…', 'Searching…'], ['（公司已公布）', '（会社発表済み）', '(announced by the company)'], ['（未經公司確認）', '（会社未確認）', '(not confirmed by the company)'],
  ['找不到日期', '日付が見つかりません', 'No date found'], ['略過', 'スキップ', 'Dismiss'], ['AI 查詢：確認登入狀態中…', 'AI 検索：ログイン状態を確認中…', 'AI lookup: checking sign-in…'],
  ['AI 查詢：可用 Claude／ChatGPT 上網查財報日；結果只是建議，按「套用」才會存成手動日期。每次查詢會使用你的 API 額度。', 'AI 検索：Claude／ChatGPT でウェブ上の決算日を調べます。結果は提案のみで、「適用する」を押すまで保存されません。検索ごとに API の利用枠を使います。', 'AI lookup: Claude or ChatGPT can search the web for the earnings date. It is only a suggestion until you press “Apply”, which saves it as a manual date. Each lookup uses your API credit.'],
  // SEC filings, AI settings and the analysis dialog.
  ['財報已公布', '決算発表済み', 'Earnings released'], [' · 查看解讀', ' · 解説を見る', ' · view analysis'], ['財報解讀', '決算解説', 'Earnings analysis'], ['重新產生分析', '分析を再生成', 'Regenerate analysis'], ['產生分析', '分析を生成', 'Generate analysis'],
  ['追問', '追加質問', 'Follow-up'], ['送出', '送信', 'Send'], ['申報', '提出', 'Filed'], ['預設 AI', '既定の AI', 'Default AI'], ['可使用', '使用可', 'Ready'], ['未啟用', '利用不可', 'Not enabled'],
  ['財報解讀問題清單', '決算解説の質問リスト', 'Earnings analysis questions'], ['還原預設問題', '既定の質問に戻す', 'Restore default questions'], ['清除金鑰', 'キーを削除', 'Clear keys'], ['顯示金鑰', 'キーを表示', 'Show keys'], ['隱藏金鑰', 'キーを隠す', 'Hide keys'],
  ['OpenAI 金鑰', 'OpenAI キー', 'OpenAI key'], ['Claude 金鑰', 'Claude キー', 'Claude key'], ['分析依據的 SEC 文件', '分析元の SEC 文書', 'SEC document analysed'], ['SEC XBRL 季度數字', 'SEC XBRL 四半期データ', 'SEC XBRL quarterly figures'],
  ['針對這份財報繼續發問…', 'この決算について追加で質問…', 'Ask more about this report…'], ['產生中…（約 30–90 秒）', '生成中…（約 30〜90 秒）', 'Generating… (about 30–90 s)'], ['回答中…', '回答中…', 'Answering…'],
  ['用於查財報日、產生財報解讀和追問，以及在「匯入」用一句話或截圖記錄交易。每次使用都會花費你的 API 額度；結果僅供參考，不是投資建議。', '決算日の検索、決算解説の生成と追加質問、そして「インポート」で一文やスクリーンショットから取引を記録するのに使います。使用するたびに API の利用枠を消費します。結果は参考情報であり、投資助言ではありません。', 'Used to look up earnings dates, write earnings analyses and answer follow-ups, and to record trades from a sentence or screenshot in “Import”. Each use spends your API credit; results are for reference only and are not investment advice.'],
  ['分析與追問只存在這個瀏覽器，超過半年自動刪除。內容由 AI 根據 SEC 文件產生，可能有誤，不是投資建議。', '分析と追加質問はこのブラウザにのみ保存され、半年を過ぎると自動的に削除されます。内容は AI が SEC 文書から生成したもので、誤りがある可能性があり、投資助言ではありません。', 'Analyses and follow-ups are kept only in this browser and deleted after six months. The AI writes them from SEC documents; they may contain mistakes and are not investment advice.'],
  ['剛在 Cloudflare 新增 Secret 的話，要等下一次部署或重新建置後才會生效。', 'Cloudflare で Secret を追加した直後は、次回のデプロイまたは再ビルド後に反映されます。', 'A secret just added in Cloudflare takes effect after the next deploy or rebuild.'],
  // OpenAI free-token allowance.
  ['今日免費剩餘', '本日の無料残量', 'Free left today'], ['組內共用', 'グループ内で共有', 'shared within the group'], ['UTC 00:00（台灣 08:00）重置', 'UTC 00:00（台湾 08:00）にリセット', 'resets at 00:00 UTC (08:00 Taiwan)'], ['OpenAI 使用層級', 'OpenAI 利用ティア', 'OpenAI usage tier'],
  ['Build（較小額度，預設）', 'Build（少ない枠・既定）', 'Build (smaller allowance, default)'], ['（依貼上的免費資格）', '（貼り付けた無料枠の内容による）', ' (from the pasted free-tier offer)'],
  ['我的 OpenAI 免費資格', '自分の OpenAI 無料枠', 'My OpenAI free tier'], ['開啟 OpenAI Sharing 頁', 'OpenAI の Sharing ページを開く', 'Open the OpenAI Sharing page'],
  ["從 Sharing 頁複製「You're eligible / enrolled …」整段貼上（不含金鑰；存在網站資料庫，登入後每台裝置共用）", "Sharing ページの「You're eligible / enrolled …」の段落をそのまま貼り付け（キーは含まず、サイトのデータベースに保存。ログインすればどの端末でも共有）", "Paste the whole \"You're eligible / enrolled …\" passage from the Sharing page (no keys; stored in the site's database and shared by every signed-in device)"],
  ['已存到網站資料庫（所有裝置共用）', 'サイトのデータベースに保存済み（全端末で共有）', 'Saved in the site database (shared by every device)'], ['只存在這個瀏覽器（未通過 Access 登入）', 'このブラウザーにだけ保存（Access 未ログイン）', 'Only in this browser (not signed in through Access)'],
  ['已讀取 · ', '読み取り済み · ', 'Read · '], [' 個模型', ' モデル', ' models'], [' 組 · ', ' グループ · ', ' groups · '], ['萬組', '万グループ', ' × 10K-token group'],
  ['有資格（尚未 enrolled）', '対象（まだ enrolled ではない）', 'Eligible (not enrolled yet)'], ['已加入（enrolled）', '登録済み（enrolled）', 'Enrolled'], ['狀態不明', '状態不明', 'Status unknown'], [' 貼上', ' 貼り付け', ' pasted'],
  ['清除，改用說明頁清單', '消去してヘルプ記事の一覧を使う', 'Clear and use the help-article list'], [' · 每日、組內共用', ' · 1日あたり・グループ内で共有', ' · per day, shared within the group'],
  ['還沒 enrolled：到 Sharing 頁打開「Share inputs and outputs with OpenAI」後，額度才會真的免費；開好之後把新的文字再貼一次。', 'まだ enrolled ではありません。Sharing ページで「Share inputs and outputs with OpenAI」をオンにすると無料になります。オンにしたら新しい文言をもう一度貼り付けてください。', 'Not enrolled yet: the tokens are free only after "Share inputs and outputs with OpenAI" is turned on on the Sharing page; paste the new text again afterwards.'],
  ['沒貼的話，用 OpenAI 說明頁的清單判斷；說明頁和帳號頁不一定同步，說明頁常常列得比較多，建議貼上。', '貼り付けない場合は OpenAI のヘルプ記事の一覧で判断します。記事とアカウントページは同期しておらず、記事の方が多く載っていることがあるため、貼り付けをおすすめします。', 'Without it, the help article\'s list is used; the article and your account page are not always in step (the article often lists more), so pasting is recommended.'],
  ['伺服器沒有接受貼上的清單（格式超出範圍），這次改用說明頁清單。', 'サーバーが貼り付けた一覧を受け付けませんでした（範囲外の形式）。今回はヘルプ記事の一覧を使います。', 'The server did not accept the pasted list (out of bounds), so the help article\'s list was used.'],
  ['清單來自你貼上的 Sharing 頁文字。', '一覧は貼り付けた Sharing ページの文言から。', 'The list comes from the Sharing page text you pasted.'], ['（可能比你帳號的多）', '（アカウントより多い場合があります）', ' (may list more than your account)'], ['你的帳號', 'あなたのアカウント', 'your account'], ['ChatGPT 模型（只列免費額度內的模型）', 'ChatGPT モデル（無料枠の対象のみ）', 'ChatGPT model (free-tier models only)'], ['OpenAI 每日免費額度', 'OpenAI の1日あたり無料枠', 'OpenAI daily free tokens'],
  ['已保留 5% 緩衝', '5% の余裕を確保', '5% kept in reserve'], ['今日已用', '本日の使用量', 'Used today'], ['剩餘', '残量', 'Left'], ['組別', 'グループ', 'Group'], ['token 組', 'token グループ', 'token group'], ['OpenAI 免費額度說明', 'OpenAI 無料枠の説明', 'About OpenAI free tokens'],
  ['正在查詢 ChatGPT 今日免費額度…', 'ChatGPT の本日の無料枠を確認中…', 'Checking today\'s free ChatGPT tokens…'], ['正在查詢 OpenAI 免費額度…', 'OpenAI の無料枠を確認中…', 'Checking OpenAI free tokens…'],
  // Dividend pay dates.
  ['入帳日', '入金日', 'Credit date'], ['發放日', '支払日', 'Pay date'], ['除息日', '権利落ち日', 'Ex-dividend date'], ['待入帳', '入金待ち', 'Pending'], ['已入帳', '入金済み', 'Credited'], [' · 除息 ', ' · 権利落ち ', ' · ex-div '], [' · 發放 ', ' · 支払 ', ' · paid '], ['除息 ', '権利落ち ', 'Ex-div '], ['預估', '推定', 'Estimated'],
  ['股息入帳日', '配当の入金日', 'Dividend credit date'], ['近期股息發放日', '最近の配当支払日', 'Upcoming dividend pay dates'], ['發放日已更新', '支払日を更新しました', 'Pay date updated'], ['發放日已改回自動判斷', '支払日を自動判定に戻しました', 'Pay date set back to automatic'],
  ['公司實際付款那天才加入現金；股數以除息日前一天收盤時的持股計算。', '会社が実際に支払った日に現金へ加算します。株数は権利落ち日前日の終値時点の保有数で計算します。', 'Cash is added on the day the company actually pays; the share count is the holding at the close before the ex-dividend date.'],
  ['在除息日就加入現金（舊做法）。', '権利落ち日に現金へ加算します（従来の方式）。', 'Add cash on the ex-dividend date (the old way).'],
  // Trader tools. Only whole phrases: a Japanese side must never occur inside Chinese UI text, or
  // switching back would rewrite it.
  ['目前（預設）', '現在（既定）', 'Current (default)'], ['精簡', 'コンパクト', 'Compact'], ['選擇權賣方', 'オプション売り手', 'Option seller'], ['風險', 'リスク', 'Risk'],
  ['顯示欄位', '表示する列', 'Columns'], ['選擇交易明細欄位', '取引明細の列を選択', 'Choose trade table columns'], ['欄位組合', '列プリセット', 'Column presets'], ['收合欄位選單', '列メニューを閉じる', 'Close column menu'],
  ['標的與操作欄固定顯示；股票與現金列的選擇權欄位顯示「—」。選擇會保存在這個瀏覽器。', '銘柄と操作の列は常に表示されます。株式・現金の行ではオプション列が「—」になります。選択はこのブラウザに保存されます。', 'Symbol and action columns always show; option columns read “—” on stock and cash rows. Your choice is saved in this browser.'],
  ['到期天數', '満期までの日数', 'Days to expiry'], ['價外%', 'OTM%', 'OTM %'], ['擔保占比', '担保比率', 'Collateral share'], ['被指派機率', '割当確率', 'Assignment probability'],
  ['Delta（股數當量）', 'デルタ（株数換算）', 'Delta (share equivalent)'], ['Theta/日（$）', 'シータ/日（$）', 'Theta/day ($)'], ['Vega（每 1 vol 點 $）', 'ベガ（1 ボラポイントあたり $）', 'Vega ($ per vol point)'], ['IV（隱含波動率）', 'IV（インプライド・ボラティリティ）', 'IV (implied volatility)'],
  ['選擇權賣方風險摘要', 'オプション売り手のリスク概要', 'Option seller risk summary'], ['選擇權部位風險', 'オプション建玉のリスク', 'Option position risk'], ['筆未平倉選擇權', '件の保有中オプション', 'open options'], ['筆未計入 Greeks', '件はグリークス未計算', 'not included in Greeks'],
  ['淨 Delta（股數當量）', '純デルタ（株数換算）', 'Net delta (share equivalent)'], ['標的名目', '原資産の想定元本', 'Underlying notional'], ['等待標的報價', '原資産価格を待機中', 'Waiting for underlying quote'], ['每日 Theta', '1日あたりのシータ', 'Daily theta'],
  ['每過一天；賣方為正收入', '1日ごと；売り手はプラス収入', 'Per day; positive income for sellers'], ['Vega（$／vol 點）', 'ベガ（$／ボラポイント）', 'Vega ($ / vol point)'], ['隱含波動率上升 1 點', 'IV が 1 ポイント上昇', 'IV up 1 point'],
  ['最近到期', '直近の満期', 'Nearest expiry'], ['未填到期日', '満期日未入力', 'No expiry entered'], ['最高被指派機率', '最大割当確率', 'Highest assignment probability'], ['沒有賣方部位', '売り建玉なし', 'No short positions'],
  ['擔保占用', '担保使用額', 'Collateral in use'], ['占全部投入資本', '全投下資本に占める割合', 'of all capital'], ['賣方選擇權的投入資本', '売りオプションの投下資本', 'Capital in short options'],
  ['選擇開倉日', '建玉日を選択', 'Choose open date'], ['選擇到期日', '満期日を選択', 'Choose expiry'], ['選擇平倉日', '決済日を選択', 'Choose close date'], ['上個月', '前月', 'Previous month'], ['下個月', '翌月', 'Next month'],
  ['快速選擇到期日', '満期日のクイック選択', 'Quick expiry picks'], ['快速選擇日期', '日付のクイック選択', 'Quick date picks'], ['上個交易日', '前営業日', 'Previous trading day'],
  ['月選擇權到期', '月次オプション満期', 'Monthly option expiry'], ['週選', '週次', 'Weekly'], ['月選', '月次', 'Monthly'], ['距今', '残り', 'from today'], ['已過', '経過', 'passed'], ['非交易日', '非取引日', 'Non-trading day'], ['清除', 'クリア', 'Clear'],
  ['選擇權快速策略', 'オプションのクイック戦略', 'Option quick strategies'], ['快速策略', 'クイック戦略', 'Quick strategies'],
  ['賣 PUT', 'PUT 売り', 'Sell PUT'], ['賣 CALL', 'CALL 売り', 'Sell CALL'], ['買 PUT', 'PUT 買い', 'Buy PUT'], ['買 CALL', 'CALL 買い', 'Buy CALL'],
  // 組合策略 (components/ComboEntry): longest phrases first, since each replacement works on part of the text.
  ['多腿組合策略', '複数レッグの戦略', 'Multi-leg strategies'], ['組合策略', '複合戦略', 'Combinations'], ['PUT 價差加 CALL 價差，共四腿', 'PUT スプレッド＋CALL スプレッド（4 レッグ）', 'A PUT spread and a CALL spread, four legs'],
  ['同一個履約價的 PUT 與 CALL', '同じ行使価格の PUT と CALL', 'A PUT and a CALL at one strike'], ['較低的 PUT 與較高的 CALL', '低い PUT と高い CALL', 'A lower PUT and a higher CALL'],
  ['兩個不同履約價的 PUT，一賣一買', '行使価格の異なる PUT を売り・買い 1 つずつ', 'Two PUTs at different strikes, one sold and one bought'], ['兩個不同履約價的 CALL，一賣一買', '行使価格の異なる CALL を売り・買い 1 つずつ', 'Two CALLs at different strikes, one sold and one bought'],
  ['賣出跨式', 'ストラドル売り', 'Short straddle'], ['買進跨式', 'ストラドル買い', 'Long straddle'], ['賣出勒式', 'ストラングル売り', 'Short strangle'], ['買進勒式', 'ストラングル買い', 'Long strangle'],
  ['賣出 PUT 價差', 'PUT スプレッド売り', 'Short PUT spread'], ['買進 PUT 價差', 'PUT スプレッド買い', 'Long PUT spread'], ['賣出 CALL 價差', 'CALL スプレッド売り', 'Short CALL spread'], ['買進 CALL 價差', 'CALL スプレッド買い', 'Long CALL spread'],
  ['賣出鐵兀鷹', 'アイアンコンドル売り', 'Short iron condor'], ['買進鐵兀鷹', 'アイアンコンドル買い', 'Long iron condor'],
  ['跨式', 'ストラドル', 'Straddle'], ['勒式', 'ストラングル', 'Strangle'], ['PUT 價差', 'PUT スプレッド', 'PUT spread'], ['CALL 價差', 'CALL スプレッド', 'CALL spread'], ['鐵兀鷹', 'アイアンコンドル', 'Iron condor'],
  ['填好每一腿的成交價，就會算出淨收或淨付的權利金。', '各レッグの約定価格を入力すると、受払プレミアムの合計を計算します。', 'Enter the fill price of every leg to see the net premium.'],
  ['履約價的高低和一般', '行使価格の並びが通常の', 'The strikes run the other way round than in a usual '], ['相反，請再確認。', 'と逆です。ご確認ください。', '; please check them.'],
  ['每組淨收', '1 組あたり受取', 'Net credit per set'], ['每組淨付', '1 組あたり支払', 'Net debit per set'], ['目前每組', '現在 1 組あたり', 'Now, per set'], ['平倉每組', '決済時 1 組あたり', 'Closing, per set'], [' 組 =', ' 組 =', ' sets ='],
  ['兩腿同一個履約價', '両レッグとも同じ行使価格', 'one strike for both legs'], ['填入 賣 PUT', '入力先：PUT 売り', 'fills in: Sell PUT'], ['填入 賣 CALL', '入力先：CALL 売り', 'fills in: Sell CALL'], ['填入 買 PUT', '入力先：PUT 買い', 'fills in: Buy PUT'], ['填入 買 CALL', '入力先：CALL 買い', 'fills in: Buy CALL'], ['目前價', '現在値', 'Price now'], ['正常交易時段', '通常取引', 'regular session'], ['個股', '銘柄', 'Stocks'], ['同左', '左と同じ', 'same'], ['組成', '構成', 'Leg'], ['組數', '組数', 'Sets'],
  ['手續費（合計）', '手数料（合計）', 'Fees (total)'], ['擔保（合計）', '担保（合計）', 'Collateral (total)'], ['自動計算', '自動計算', 'automatic'], ['自動 ', '自動 ', 'auto '],
  ['買進的一腿已涵蓋風險，不需另外的擔保', '買いレッグがリスクを補うため、追加の担保は不要です', 'The bought leg covers the risk; no extra collateral'],
  ['會存成 ', '保存先：', 'Saved as '], ['，備註標上', '、メモに', ', tagged in the notes as '], ['最大虧損', '最大損失', 'Max loss'], ['到期時不賺不賠的股價（已計入手續費）', '満期時に損益ゼロとなる株価（手数料込み）', 'Share price at expiry with neither gain nor loss (fees included)'],
  ['以到期時計算；提早平倉或被指派，結果會不同。', '満期時点の計算です。途中決済や割当では結果が変わります。', 'Worked out at expiry; closing early or assignment gives a different result.'],
  ['請填寫每一腿的履約價', '各レッグの行使価格を入力してください', 'Enter the strike of every leg'], ['請填寫每一腿的成交價', '各レッグの約定価格を入力してください', 'Enter the fill price of every leg'],
  ['請填寫每一腿的平倉價（到期歸零填 0）', '各レッグの決済価格を入力してください（満期で無価値なら 0）', 'Enter the closing price of every leg (0 if it expired worthless)'], ['同一種選擇權的兩腿要用不同的履約價', '同じ種類の 2 レッグには異なる行使価格が必要です', 'Two legs of the same kind need different strikes'],
  ['履約價快選', '行使価格クイック選択', 'Strike picks'], ['輸入 Ticker 後會顯示現價附近的履約價', 'Ticker を入力すると現在値付近の行使価格を表示します', 'Strikes near the price show after you enter a ticker'], ['現價附近的履約價', '現在値付近の行使価格', 'Strikes near the price'],
  ['賣出 PUT 擔保：履約價', 'PUT 売りの担保：行使価格', 'Short PUT collateral: strike'], ['自動填入擔保', '担保を自動入力', 'Fill in collateral'], ['已套用', '適用済み', 'Applied'],
  ['損益兩平', '損益分岐点', 'Breakeven'], ['最大獲利', '最大利益', 'Max profit'], ['無上限', '上限なし', 'Unlimited'], ['若到期歸零的年化報酬', '満期で価値ゼロの場合の年率リターン', 'Annualized return if it expires worthless'], ['隱含波動率', 'インプライド・ボラティリティ', 'Implied volatility'],
  ['取得標的報價後顯示隱含波動率與 Delta。', '原資産の価格を取得すると IV とデルタを表示します。', 'IV and delta show once the underlying has a quote.'], ['填入單一履約價與到期日後計算隱含波動率與 Delta。', '単一の行使価格と満期日を入力すると IV とデルタを計算します。', 'IV and delta are calculated after you enter one strike and an expiry.'],
  ['匯出 CSV', 'CSV エクスポート', 'Export CSV'], ['匯入交易 CSV', '取引 CSV をインポート', 'Import trades CSV'], ['拖放 CSV 檔到這裡', 'CSV ファイルをここにドロップ', 'Drop a CSV file here'], ['選擇檔案', 'ファイルを選択', 'Choose file'], ['換一個檔案', '別のファイルを選択', 'Choose another file'],
  ['支援逗號、Tab、分號分隔與引號欄位；可直接匯入本工具「匯出 CSV」的檔案，也能辨識常見券商欄位（英文／中文／日本語）。', 'カンマ・タブ・セミコロン区切りと引用符付きフィールドに対応。このツールの「CSV エクスポート」ファイルをそのまま読み込め、一般的な証券会社の列名（英語／中国語／日本語）も認識します。', 'Comma, tab and semicolon delimiters and quoted fields are supported. Files from this tool\'s “Export CSV” import as they are, and common broker columns (English / Chinese / Japanese) are recognised.'],
  ['欄位對應', '列の対応付け', 'Column mapping'], ['買賣方向', '売買区分', 'Buy / sell'], ['（略過）', '（スキップ）', '(skip)'], ['預覽與檢查', 'プレビューとチェック', 'Preview and checks'], ['勾選建議列', '推奨行を選択', 'Select suggested rows'], ['全部取消', 'すべて解除', 'Clear selection'],
  ['檢查結果', 'チェック結果', 'Check result'], ['重複列預設不勾選，可逐列勾選。', '重複行は既定で未選択です。行ごとに選択できます。', 'Duplicate rows are unchecked by default; you can check them one by one.'], ['關閉匯入視窗', 'インポート画面を閉じる', 'Close import window'],
  // 每日彙總 (daily digest) and its settings card.
  ['資料來源異常', 'データソースの異常', 'Data source problem'], ['：已連續 ', '：', ': unavailable for '], [' 個交易日讀不到', ' 営業日連続で取得できません', ' sessions in a row'], [' · 打開彙總', ' · サマリーを開く', ' · open digest'], [' 起', ' から', ' onward'],
  ['股息紀錄（Yahoo）', '配当履歴（Yahoo）', 'Dividend history (Yahoo)'], ['股息發放日（Nasdaq）', '配当支払日（Nasdaq）', 'Dividend pay dates (Nasdaq)'], ['股息發放日（Massive）', '配当支払日（Massive）', 'Dividend pay dates (Massive)'], ['FactSet 報告（超過 3 週沒有新的一期）', 'FactSet レポート（3 週間以上新しい号がありません）', 'FactSet report (no new issue for over 3 weeks)'], ['FactSet 報告', 'FactSet レポート', 'FactSet report'], ['SEC 財報資料', 'SEC の決算データ', 'SEC filings'],
  ['市場定調的 Yahoo 指數報價（改用 FRED 收盤）', 'マーケットレジームの Yahoo 指数価格（FRED の終値で代替）', 'Market regime Yahoo index quotes (FRED closes used instead)'], ['FRED（Yahoo 暫時讀不到）', 'FRED（Yahoo を一時的に取得できません）', 'FRED (Yahoo unavailable for now)'],
  ['市場定調的指數報價', 'マーケットレジームの指数価格', 'Market regime index quotes'], ['市場定調的 VIX 歷史', 'マーケットレジームの VIX 履歴', 'Market regime VIX history'], ['市場定調的 VX 期貨結算', 'マーケットレジームの VX 先物清算値', 'Market regime VX futures settlements'],
  ['每日彙總', '日次サマリー', 'Daily digest'], [' 收盤', ' 引け', ' close'], ['美股收盤後', '米国市場の引け後', 'after the US close'], ['彙總、到期與股息', 'サマリー・満期・配当', 'Digest, expiries and dividends'], ['目前沒有彙總、到期或股息通知。', 'サマリー・満期・配当の通知はありません。', 'No digest, expiry or dividend notices.'],
  ['OpenAI 免費額度', 'OpenAI 無料枠', 'OpenAI free tier'], ['免費額度內卻被收費', '無料枠内なのに課金されました', 'billed inside the free allowance'], [' 沒有產生', ' は作成されませんでした', ' was not written'],
  ['昨日變化', '前日からの変化', 'Since the last session'], ['追蹤市值 ', '追跡時価 ', 'Tracked value '], ['（第一份彙總，下次起和前一天比較）', '（初回のサマリー。次回から前日と比較します）', '(first digest; compared with the previous one from next time)'], ['變動最大：', '値動きが大きい銘柄：', 'Largest moves: '],
  ['快到期（7 天內）', 'まもなく満期（7 日以内）', 'Expiring soon (7 days)'], ['7 天內沒有到期的選擇權。', '7 日以内に満期のオプションはありません。', 'No options expire within 7 days.'], ['30 天內財報', '30 日以内の決算', 'Earnings within 30 days'], ['30 天內沒有已知的財報日。', '30 日以内に判明している決算日はありません。', 'No known earnings dates within 30 days.'],
  ['30 天內財報與事件', '30 日以内の決算とイベント', 'Earnings and events within 30 days'], ['30 天內沒有已知的財報日或自訂事件。', '30 日以内に判明している決算日やカスタムイベントはありません。', 'No known earnings dates or custom events within 30 days.'], ['（依主題）', '（テーマ別）', ' (by theme)'], ['（依產業）', '（業種別）', ' (by sector)'],
  ['主題、自訂事件和類現金清單存在網站資料庫，所有裝置共用，每日彙總也會用到。', 'テーマ、カスタムイベント、現金同等リストはサイトのデータベースに保存され、全端末で共有されます。デイリーダイジェストでも使われます。', 'Themes, custom events and the cash-like list are kept in the site database, shared by every device and used by the daily digest.'],
  ['持倉相關新聞', '保有銘柄のニュース', 'News on holdings'], ['來源', '出典', 'Source'], ['上網搜尋已關閉', 'ウェブ検索はオフです', 'Web search is off'], ['伺服器沒有設定 OpenAI 金鑰或模型', 'サーバーに OpenAI のキーまたはモデルがありません', 'No OpenAI key or model on the server'], ['沒有找到值得一提的新聞', '目立ったニュースはありませんでした', 'Nothing notable found'], ['新聞暫時查不到', 'ニュースを一時的に取得できません', 'News unavailable right now'],
  ['今天的搜尋費已達上限，這次不搜尋', '本日の検索費が上限に達したため検索しません', 'Today\'s search cost reached the cap; no search this time'], ['預付餘額偏低，這次不搜尋', 'プリペイド残高が少ないため検索しません', 'Prepaid balance is low; no search this time'],
  ['和前一個交易日相同', '前営業日と同じ', 'same as the previous session'], ['這次讀不到市場定調。', '今回は相場の基調を取得できませんでした。', 'Market regime unavailable this time.'], ['集中度', '集中度', 'Concentration'], ['最大分組 ', '最大グループ ', 'Largest group '], ['沒有可計算的持倉。', '計算できる保有がありません。', 'No positions to measure.'],
  ['免費額度正常：清單上的模型沒有被收費', '無料枠は正常：対象モデルへの課金なし', 'free tier working: no charges on listed models'], ['免費額度內卻被收費：', '無料枠内なのに課金：', 'billed inside the free allowance: '], ['沒有 OpenAI 管理金鑰，無法核對費用', 'OpenAI 管理キーがないため料金を確認できません', 'No OpenAI admin key; charges not checked'], ['這次沒有核對費用。', '今回は料金を確認していません。', 'Charges were not checked this time.'],
  ['這次讀不到：', '今回取得できなかったもの：', 'Unavailable this time: '], ['只描述發生了什麼，不是買賣建議。每天美股收盤後產生；桌面版和沒跑到的日子會在打開網站時補上。', '起きたことを記述するだけで、売買の推奨ではありません。毎日米国市場の引け後に作成し、デスクトップ版や作成されなかった日はサイトを開いたときに補います。', 'Describes what happened only; not advice to buy or sell. Written after each US close; the desktop app and missed days catch up when the site opens.'],
  ['重新產生最新一份', '最新分を作り直す', 'Rewrite the latest'], ['關閉每日彙總', '日次サマリーを閉じる', 'Close daily digest'], ['還沒有彙總。', 'まだサマリーはありません。', 'No digest yet.'], ['打開每日彙總', '日次サマリーを開く', 'Open daily digest'], ['最新一份：', '最新：', 'Latest: '],
  ['每天美股收盤後（台灣清晨）會自動產生一份；也可以按下方「重新產生」。', '毎日米国市場の引け後（台湾の早朝）に自動で作成されます。下の「作り直す」でも作成できます。', 'One is written after each US close (early morning in Taiwan); you can also press “Rewrite” below.'],
  ['桌面版和沒跑到的日子，會在打開網站時補上。', 'デスクトップ版と作成されなかった日は、サイトを開いたときに補います。', 'The desktop app and missed days catch up when the site opens.'],
  ['每天美股收盤後（台灣清晨）整理一份：追蹤市值的變化、變動最大的持股、7 天內到期的選擇權、30 天內財報、市場定調與集中度，並核對昨天 OpenAI 免費額度有沒有正常（清單上的模型被收費會在鈴鐺提醒）。只描述，不給買賣建議。', '毎日米国市場の引け後（台湾の早朝）に、追跡時価の変化、値動きの大きい保有銘柄、7 日以内に満期のオプション、30 日以内の決算、相場の基調と集中度をまとめ、前日の OpenAI 無料枠が正常か確認します（対象モデルに課金があればベルで通知）。記述のみで、売買の推奨はしません。', 'After each US close (early morning in Taiwan): the change in tracked value, the largest moves among holdings, options expiring within 7 days, earnings within 30 days, the market regime and concentration, plus a check that yesterday\'s OpenAI free tier applied (a charge on a listed model shows on the bell). Describes only; no buy or sell advice.'],
  ['上網找持倉相關新聞：用「自動找資料」的模型，最多搜尋 3 次（每次約 1 美分，算在今日總量）；預付餘額偏低或當天搜尋費到 10 美分就不搜。', '保有銘柄のニュースをウェブ検索：「自動調査」用モデルで最大 3 回（1 回約 1 セント、本日の合計に計上）。プリペイド残高が少ないか当日の検索費が 10 セントに達したら検索しません。', 'Search the web for news on holdings: with the lookup model, at most 3 searches (about 1 cent each, counted in today\'s totals); skipped when the prepaid balance is low or the day\'s searches reach 10 cents.'],
  // Trade entry in a sentence (read on this device; the rest and screenshots by AI) and the Claude model choice.
  ['一句話／截圖', '一文／スクリーンショット', 'Sentence / screenshot'], ['一句話', '一文', 'Sentence'], ['CSV 檔案', 'CSV ファイル', 'CSV file'], ['用一句話記錄交易', '一文で取引を記録', 'Record trades in a sentence'],
  ['用一句話說你做了什麼交易（一行一筆，可以一次寫好幾筆）', '取引内容を一文で入力（1 行 1 件、複数件まとめて可）', 'Describe your trades in a sentence (one per line; several at once is fine)'], ['附上券商截圖（選用，會送給 AI）', '証券会社のスクリーンショットを添付（任意・AI に送信）', 'Attach a broker screenshot (optional, sent to the AI)'], ['移除截圖', 'スクリーンショットを削除', 'Remove screenshot'],
  ['用 Claude 讀截圖', 'Claude でスクリーンショットを読む', 'Read the screenshot with Claude'], ['用 ChatGPT 讀截圖', 'ChatGPT でスクリーンショットを読む', 'Read the screenshot with ChatGPT'], ['解讀', '読み取る', 'Read'], ['確認 AI 設定中…', 'AI 設定を確認中…', 'Checking AI settings…'], ['請選擇 ChatGPT 模型。', 'ChatGPT のモデルを選択してください。', 'Choose a ChatGPT model.'], [' 解析中…', ' で解析中…', ' is reading…'],
  ['先在這台裝置上解讀，不會送出任何資料。下方逐筆確認後按「匯入」才會寫入；平倉（買回、賣出持股）會對應到你現有的持倉。', 'まずこの端末で読み取ります。データは送信されません。下で 1 件ずつ確認して「インポート」を押すまで保存されません。決済（買い戻し・保有株の売却）は既存の保有と照合します。', 'Read on this device first; nothing is sent. Nothing is saved until you check the rows below and press “Import”. Closing fills (buy-backs, share sales) are matched to your open positions.'],
  ['只會送出這張截圖和本機讀不懂的句子；你的持倉不會送出。', 'このスクリーンショットと端末で読めなかった文だけを送信します。保有ポジションは送信されません。', 'Only this screenshot and the lines this device couldn\'t read are sent; your positions are not.'],
  ['讀懂 ', '読み取り済み ', 'Read '], [' 筆（已放到下方預覽）；', ' 件（下のプレビューに追加）／', ' (added to the preview below); '], [' 句還缺：', ' 文は情報不足：', ' lines are missing:'], ['只把這 ', '次の ', 'Send only these '], [' 句送給 ', ' 文だけを送信：', ' lines to '],
  ['或在上面補齊後再按一次「解讀」。讀懂的那幾筆和你的持倉都不會送出。', 'または上で補ってからもう一度「読み取る」を押してください。読み取れた分と保有ポジションは送信されません。', 'Or fill them in above and press “Read” again. The lines already read and your positions are not sent.'],
  ['在上面補齊後再按一次「解讀」。在「設定 → AI 設定」開啟 AI 後，也可以把讀不懂的句子交給 AI。', '上で補ってからもう一度「読み取る」を押してください。「設定 → AI 設定」で AI をオンにすると、読めない文を AI に任せることもできます。', 'Fill them in above and press “Read” again. With AI turned on in Settings → AI settings, the AI can read these lines too.'],
  ['履約價與 PUT／CALL', '行使価格と PUT／CALL', 'strike and PUT/CALL'], ['買或賣', '売買', 'buy or sell'], ['口數', '枚数', 'contracts'], ['股數', '株数', 'shares'], ['看不懂「', '読めない語「', 'unclear “'],
  ['框好了，按「裁切」只留下框內。', '選択しました。「切り抜く」で枠の中だけを残します。', 'Selected. Press “Crop” to keep only what\'s inside.'], ['在圖上拖曳，框出要讀的交易；帳號、餘額等其他部分裁掉就不會送出。', '画像をドラッグして読み取る取引を囲みます。口座番号や残高など、切り取った部分は送信されません。', 'Drag over the image to box the trades to read; account numbers, balances and anything cropped away are not sent.'],
  ['取消框選', '選択を解除', 'Clear selection'], ['還原原圖', '元の画像に戻す', 'Restore original'], ['（已裁切）', '（切り抜き済み）', ' (cropped)'], ['裁切', '切り抜く', 'Crop'], ['這個瀏覽器無法裁切圖片。', 'このブラウザでは画像を切り抜けません。', 'This browser can\'t crop images.'], ['無法裁切這張圖片。', 'この画像を切り抜けません。', 'Couldn\'t crop this image.'],
  ['讀不懂的句子和截圖交給：', '読めない文とスクリーンショットの送信先：', 'Lines it can\'t read and screenshots go to: '], ['未選模型', 'モデル未選択', 'no model chosen'],
  ['本機解讀 ', '端末で読み取り ', 'Read on this device: '], [' 筆（沒有送出）', ' 件（送信なし）', ' (nothing sent)'], [' 讀了 ', ' が読み取り ', ' read '],
  ['每次解析都會使用你的 Claude API 額度', '解析のたびに Claude API の利用枠を使います', 'Each read uses your Claude API credit'], ['今天以 2.30 賣出 KO 11/20 到期 75 PUT 一口', '本日 KO 11/20 満期 75 PUT を 2.30 で 1 枚売り', 'Sold 1 KO Nov 20 75 PUT at 2.30 today'],
  ['昨天 0.05 買回 KO 75P 平倉，手續費 0.65', '昨日 KO 75P を 0.05 で買い戻して決済、手数料 0.65', 'Bought back the KO 75P at 0.05 yesterday, fees 0.65'], ['9/15 買入 AAPL 10 股，成交價 228.5', '9/15 AAPL を 10 株 228.5 で購入', 'Bought 10 AAPL at 228.5 on 9/15'],
  ['平倉：更新現有交易', '決済：既存の取引を更新', 'Closing: update existing trades'], ['將標為已平倉', '決済済みにします', 'Will be marked closed'], ['可更新', '更新可能', 'Can update'], ['無法更新', '更新不可', 'Can\'t update'], ['AI 需要你確認：', 'AI からの確認事項：', 'The AI needs you to confirm:'],
  ['已勾選新增', '選択中：新規', 'Selected: new'], [' 筆、平倉 ', ' 件・決済 ', ' items, closing '], [' 筆；按下「匯入」前不會寫入。', ' 件。「インポート」を押すまで保存されません。', ' items; nothing is saved until you press “Import”.'],
  ['部分平倉請在交易明細手動拆分', '一部決済は取引明細で手動で分割してください', 'split partial closes by hand in the trade table'], ['缺少平倉價', '決済価格がありません', 'Missing exit price'], ['缺少平倉日', '決済日がありません', 'Missing close date'],
  ['Claude 模型', 'Claude モデル', 'Claude model'], ['（預設）', '（既定）', '(default)'], ['（最強）', '（最上位）', '(most capable)'], ['（較快、較省）', '（高速・低コスト）', '(faster, cheaper)'],
  ['伺服器預設', 'サーバー既定', 'Server default'], ['模型', 'モデル', 'Model'], ['只支援 PNG、JPEG、WebP 或 GIF 圖片。', 'PNG・JPEG・WebP・GIF 画像のみ対応しています。', 'Only PNG, JPEG, WebP or GIF images are supported.'], ['圖片超過 4 MB，請裁切或壓縮後再試。', '画像が 4 MB を超えています。切り抜くか圧縮してください。', 'The image is over 4 MB; crop or compress it and try again.'],
  ['沒有讀到交易。請寫明標的、買或賣、數量與價格。', '取引を読み取れませんでした。銘柄・売買・数量・価格を書いてください。', 'No trades found. Say the symbol, buy or sell, quantity and price.'], ['匯入方式', 'インポート方法', 'Import method'],
  // 和風介面 theme card.
  ['和風介面', '和風インターフェース', 'Japanese-style theme'], ['夜的書齋 · 紺與金', '夜の書斎 · 紺と金', 'Night study · navy and gold'],
  ['雪夜湯宿 · 青與琥珀', '雪夜の湯宿 · 青と琥珀', 'Snowy hot-spring night · teal and amber'], ['每次開啟時選一個', '開くたびにどちらかを選択', 'Picks one each time you open the page'], ['介面主題', 'テーマ', 'Theme'],
  ['在桔梗與時雨之上換顏色與質感：燈籠是暖色夜晚，和紙是白天的紙本帳簿，NASA 是 70 年代航太設備的白色外殼（面板、接縫、小標籤，紅色只留給新增交易），清水是日光下的清水模牆（模板縫、螺栓孔、牆上的開口與一池靜水）。暖色自動會在 06:00–18:00 用和紙、其餘時間用燈籠。版面與功能不變。', '桔梗と時雨の上に色と質感を重ねます：燈籠は暖色の夜、和紙は昼の紙の帳簿、NASA は 70 年代の宇宙機器の白い外装（パネル、継ぎ目、小さなラベル、赤は新規取引だけ）、清水は日差しの中の打ち放しコンクリートの壁（型枠の目地、セパ穴、壁の開口と静かな水面）。暖色自動は 06:00–18:00 に和紙、それ以外は燈籠。レイアウトと機能は変わりません。', 'A palette over 桔梗 and 時雨: Lantern is a warm night, Washi a paper ledger by day, NASA the white shell of 1970s spacecraft hardware (panels, seams, small labels; red only for New trade), 清水 a wall of fair-faced concrete in daylight (formwork seams, tie holes, an opening over still water). Warm auto uses Washi 06:00–18:00 and Lantern otherwise. Layout and features stay the same.'],
  ['桔梗與時雨兩個主題：明朝字體、角色光環與和紙質感。兩者只差外觀，資料與功能完全相同；選擇保存在這個瀏覽器。', '桔梗と時雨の 2 つのテーマ：明朝体、キャラクターの光輪、和紙の質感。違うのは見た目だけで、データと機能は同じです。選択はこのブラウザに保存されます。', 'Two themes, 桔梗 and 時雨: Mincho type, the characters\' halos and a washi-paper feel. Only the look differs; data and features are the same. The choice is saved in this browser.'],
  ['隨機', 'ランダム', 'Random'],
  ['和風背景與音樂', '和風の背景と音楽', 'Japanese-style backdrop & music'], ['桔梗和時雨各有自己的背景圖、開場畫面和背景音樂。', '桔梗と時雨は、それぞれ背景画像、オープニングの絵、BGM を持てます。', '桔梗 and 時雨 each have their own backdrop, opening picture and music. '], ['檔案只存在你的 Cloudflare R2，不會進 GitHub。', 'ファイルはあなたの Cloudflare R2 だけに保存され、GitHub には入りません。', 'Files are kept only in your Cloudflare R2, never on GitHub.'], ['檔案只存在這台電腦。', 'ファイルはこのパソコンだけに保存されます。', 'Files are kept only on this computer.'],
  ['顯示背景圖', '背景画像を表示', 'Show the backdrop picture'], ['光影特效（桔梗的光束、時雨的落雪與燈籠）', '光の演出（桔梗の光の筋、時雨の雪と灯籠）', 'Light effects (桔梗\'s beam, 時雨\'s snow and lantern)'], ['頂欄音樂播放器', 'ヘッダーの音楽プレーヤー', 'Music player in the top bar'], ['開場與介面音效', 'オープニングと操作の効果音', 'Opening and interface sounds'],
  ['無法讀取已上傳的檔案：', 'アップロード済みファイルを読み込めません：', 'Cannot read the uploaded files: '], ['開場剪影', 'オープニングの影絵', 'Opening silhouette'], ['背景音樂', 'BGM', 'Music'], ['背景圖', '背景画像', 'Backdrop'],
  ['會縮到 2400 px 並轉成 JPEG', '2400 px に縮小して JPEG に変換', 'Resized to 2400 px and saved as JPEG'], ['放在開場的名字旁（桔梗）或圓圈裡（時雨）；單色背景會自動去除', 'オープニングで名前の横（桔梗）か円の中（時雨）に出ます。単色の背景は自動で消えます', 'Stands by the name (桔梗) or inside the ring (時雨); a plain background is removed'], ['沒放背景圖時，墨裡映出這個影子；去背 PNG 最好', '背景画像がないとき、墨の中にこの影が映ります。切り抜き PNG が最適', 'Seen in the ink when there is no backdrop; a cut-out PNG works best'],
  ['開場影片必須是 MP4 或 WebM', 'オープニング動画は MP4 か WebM にしてください', 'The opening film must be MP4 or WebM'], ['開場影片', 'オープニング動画', 'Opening film'], ['會動的開場背景；MP4 或 WebM，', '動くオープニング背景。MP4 か WebM、', 'A moving picture for the opening; MP4 or WebM, up to '],
  ['未上傳', '未アップロード', 'Not uploaded'], ['開場圖標', 'オープニングのエンブレム', 'Opening emblem'], [' MB 內', ' MB まで', ' MB'], ['還可以放', 'あと', 'Room for'], ['個（每次開啟隨機選一張）', '枚追加できます（開くたびにランダム）', 'more (one at random each time)'], ['個（依序播放）', '曲追加できます（順に再生）', 'more (played in order)'], ['個檔案', 'ファイル', ' files'],
  ['可以直接選 zip 壓縮檔（例如和風素材.zip），或一次選多個檔案；依檔名放進對應欄位：含「桔梗」或「時雨」；含「剪影」的是剪影，影片是開場影片，音檔是背景音樂，其餘圖片是背景圖。', 'zip ファイル（和風素材.zip など）をそのまま選ぶか、複数のファイルをまとめて選択すると、名前で振り分けます：「桔梗」か「時雨」を含むこと。「剪影」を含むものは影絵、動画はオープニング動画、音声は BGM、その他の画像は背景画像になります。', 'Pick the zip (such as 和風素材.zip) or several files at once; each goes where its name says: it must contain 桔梗 or 時雨; 剪影 means a silhouette, a video is the opening film, audio is music, other pictures are backdrops.'],
  ['解壓縮中：', '展開中：', 'Unzipping: '], ['無法解壓縮', '展開できません', 'Cannot unzip'], ['這不是可讀的 zip 壓縮檔。', '読み取れる zip ファイルではありません。', 'This is not a readable zip file.'], ['不支援 ZIP64 壓縮檔，請改用一般 zip。', 'ZIP64 には対応していません。通常の zip を使ってください。', 'ZIP64 is not supported; use a regular zip.'], ['zip 壓縮檔內容損壞。', 'zip ファイルが壊れています。', 'The zip file is damaged.'],
  ['一次上傳全部', 'まとめてアップロード', 'Upload all at once'], ['檔名看不出是桔梗或時雨，已略過：', '名前から桔梗か時雨か分からないためスキップ：', 'Skipped (name says neither 桔梗 nor 時雨): '], ['上傳中', 'アップロード中', 'Uploading'], ['失敗：', '失敗：', 'Failed: '],
  ['頂欄的通知集中顯示財報公布、財報日、美日休市、7 天內到期的選擇權與股息入帳，可逐則關閉或全部標為已讀。', 'ヘッダーの通知に、決算発表、決算日、日米の休場、7 日以内に満期のオプション、配当の入金をまとめて表示します。1 件ずつ閉じるか、すべて既読にできます。', 'The top-bar notifications gather results, earnings dates, US/JP closures, options expiring within 7 days and dividend payments; dismiss them one by one or mark all read.'],
  ['鈴鐺上的未讀數字；關閉後不顯示數字，有新通知時鈴鐺仍會亮起。', 'ベルの未読数。オフにすると数字は表示せず、新しい通知があるとベルが点灯します。', 'The unread number on the bell; when off the number is hidden and the bell still lights up for new notices.'], ['未讀數字', '未読数', 'Unread count'],
  ['計算與標示說明', '計算と表示の説明', 'How figures are worked out'], ['收益走勢・時間加權報酬', 'リターン推移・時間加重リターン', 'Returns · time-weighted return'], ['交易明細的標示', '取引明細の表示', 'Marks in the trade list'],
  ['每日損益 ÷ 當日占用資本（個股市值＋max（BOXX, 賣權擔保金））；股票用 Yahoo 收盤並還原分割、含股息，選擇權以內含價值＋時間價值逐日估值。', '日次損益 ÷ 当日の使用資本（個別株の時価＋max（BOXX, 売りプットの証拠金））。株式は Yahoo の終値（分割を戻し、配当込み）、オプションは本質的価値＋時間価値で日々評価します。', 'Daily P&L ÷ capital in use that day (stocks at market + max(BOXX, put collateral)); stocks use Yahoo closes with splits undone and dividends included, options are valued daily at intrinsic plus time value.'],
  ['選擇過去的日期時，股票使用該日以前最近一個交易日的收盤價，選擇權按當時擔保金、現金按當時餘額計算；缺少歷史報價的標的以成交價估算（會在圖下標出）。', '過去の日付を選ぶと、株式はその日以前の直近取引日の終値、オプションは当時の証拠金、現金は当時の残高で計算します。過去の株価がない銘柄は約定価格で推定します（グラフの下に表示）。', 'For a past date, stocks use the last close on or before that day, options the collateral then and cash the balance then; symbols without price history are estimated at the trade price (named under the chart).'],
  [' 因缺少歷史報價而以成交價估算。', ' は過去の株価がないため約定価格で推定しています。', ' have no price history and are estimated at the trade price.'],
  ['關閉後改回頁首的提示列，不另外計算通知。', 'オフにすると従来のヘッダーの案内行に戻り、通知は計算しません。', 'Off: the header notice line returns and no notifications are worked out.'],
  ['全部標為已讀', 'すべて既読にする', 'Mark all read'], ['目前沒有通知。', '通知はありません。', 'No notifications.'], ['則未讀', '件未読', ' unread'], ['通知中心', '通知センター', 'Notification center'],
  ['選擇權到期', 'オプション満期', 'Option expiry'], ['股息即將入帳', '配当入金予定', 'Dividend due'], ['股息已入帳', '配当入金済み', 'Dividend paid'], [' 入帳', ' 入金', ' paid'], ['通知', '通知', 'Notifications'],
  ['側欄的「AI」可以問關於自己持倉的問題：到期、風險、損益。送出時附上持倉摘要（代號、數量、價格與總額，不含備註），使用「AI 設定」中的金鑰與模型；只提供分析，不會更動交易。', 'サイドバーの「AI」で自分のポジションについて質問できます（満期、リスク、損益）。送信時にポジションの要約（銘柄、数量、価格、合計。メモは含みません）を添え、「AI 設定」のキーとモデルを使います。分析のみで、取引は変更しません。', 'The AI item in the side bar answers questions about your positions (expiries, risk, P&L). Each question sends a summary of them (tickers, sizes, prices and totals, no notes) and uses the keys and models in AI settings; it only analyses and never changes a trade.'],
  ['關閉後側欄不顯示 AI，也不載入這部分的程式。', 'オフにするとサイドバーに AI が表示されず、このプログラムも読み込みません。', 'Off: no AI item in the side bar, and its code is not loaded.'],
  ['只提供分析，不會更動任何交易；不是投資建議。', '分析のみで、取引は変更しません。投資助言ではありません。', 'Analysis only; it never changes a trade. Not investment advice.'],
  ['問問你的持倉…（Enter 送出，Shift+Enter 換行）', 'ポジションについて質問…（Enter で送信、Shift+Enter で改行）', 'Ask about your positions… (Enter to send, Shift+Enter for a new line)'],
  ['請先在「設定 → AI 設定」選擇 ChatGPT 模型。', '先に「設定 → AI 設定」で ChatGPT のモデルを選んでください。', 'Choose a ChatGPT model in Settings → AI settings first.'], [' · 使用你的 Claude API 額度', ' · Claude API の利用枠を使います', ' · uses your Claude API credit'],
  ['角色（桔梗／時雨）', 'キャラクター（桔梗／時雨）', 'Character (桔梗 / 時雨)'], ['回覆失敗，請稍後再試。', '回答に失敗しました。しばらくしてから再試行してください。', 'The reply failed; try again later.'],
  ['關閉 AI 助理', 'AI アシスタントを閉じる', 'Close the AI assistant'], ['AI 助理', 'AI アシスタント', 'AI assistant'], ['清除對話', '会話を消去', 'Clear chat'], ['思考中', '考え中', 'Thinking'], ['口吻', '口調', 'Voice'], ['中性', 'ニュートラル', 'Neutral'], ['停止', '停止', 'Stop'],
  ['手機上把主選單放到畫面底部（總覽、持倉、收益、AI、設定、更多），目前所在的項目浮著角色光環；估值與背景在「更多」裡。', 'スマホではメインメニューを画面下部に置きます（概要、保有、収益、AI、設定、その他）。現在の項目にはキャラクターの光輪が浮かび、評価と背景は「その他」にあります。', 'On phones the main menu sits along the bottom (overview, positions, returns, AI, settings, more); the current item wears the character\'s halo, and valuation and backdrop are under More.'],
  ['關閉後改回頁面上方的選單列；電腦版不受影響。', 'オフにすると上部のメニューバーに戻ります。PC 版には影響しません。', 'Off: the menu strip at the top returns. The desktop page is unaffected.'],
  ['iPhone／iPad：用 Safari 開啟 → 分享 → 加入主畫面。Android：Chrome 選單 → 安裝應用程式（或加到主畫面）。安裝後全螢幕開啟，資料與網頁版相同。', 'iPhone／iPad：Safari で開く → 共有 → ホーム画面に追加。Android：Chrome のメニュー → アプリをインストール（またはホーム画面に追加）。インストール後は全画面で開き、データは Web 版と同じです。', 'iPhone/iPad: open in Safari → Share → Add to Home Screen. Android: Chrome menu → Install app (or Add to Home screen). It then opens full screen with the same data as the website.'],
  ['安裝成手機 App', 'スマホアプリとしてインストール', 'Install as a phone app'], ['安裝 App', 'アプリをインストール', 'Install app'],
  ['手機底部選單', 'スマホ下部メニュー', 'Phone bottom menu'], ['換背景圖片', '背景画像を変更', 'Change backdrop'], ['更換背景圖片', '背景画像を変更', 'Change backdrop'], ['換圖片', '画像を変更', 'Change picture'], ['背景圖片', '背景画像', 'Backdrop picture'], ['主選單', 'メインメニュー', 'Main menu'], ['更多', 'その他', 'More'],
  ['處理中…', '処理中…', 'Working…'], ['已上傳。', 'アップロードしました。', 'Uploaded.'], ['已移除。', '削除しました。', 'Removed.'], ['上傳失敗。', 'アップロードに失敗しました。', 'Upload failed.'], ['移除失敗。', '削除に失敗しました。', 'Remove failed.'],
  ['更換', '変更', 'Replace'], ['上傳', 'アップロード', 'Upload'], ['移除', '削除', 'Remove'],
  ['瀏覽器擋下自動播放，請再按一次播放。', 'ブラウザが自動再生を止めました。もう一度再生を押してください。', 'The browser blocked autoplay; press play again.'], ['音檔讀取失敗。', '音源を読み込めませんでした。', 'Could not load the track.'],
  ['還沒有音樂：到「設定 → 和風背景與音樂」上傳。', 'まだ音楽がありません：「設定 → 和風の背景と音楽」からアップロードしてください。', 'No music yet: upload it in Settings → Japanese-style backdrop & music.'],
  ['播放中', '再生中', 'Playing'], ['已暫停', '一時停止中', 'Paused'], ['暫停', '一時停止', 'Pause'], ['播放', '再生', 'Play'], ['下一首', '次の曲', 'Next'], ['音量', '音量', 'Volume'],
  ['桔梗 · 背景音樂', '桔梗・BGM', '桔梗 · music'], ['時雨 · 背景音樂', '時雨・BGM', '時雨 · music'],
  ['開場動畫', 'オープニング', 'Opening'], ['每個分頁一次', 'タブごとに 1 回', 'Once per tab'], ['每次開啟', '毎回', 'Every time'], ['預覽開場', 'オープニングをプレビュー', 'Preview opening'],
  ['裝置較慢時自動改用輕量開場（雨、雪等裝飾停下）', '端末が遅いときは軽量版に自動で切り替える（雨や雪などの装飾を止める）', 'Use the lite opening on slow devices (rain, snow and other extras stop)'], ['這台裝置已改用輕量開場。', 'この端末は軽量版のオープニングを使用しています。', 'This device uses the lite opening.'], ['重新偵測', '再検出', 'Detect again'],
  // English only: labels and notes the Japanese list never covered.
  ['即時市場時間', 'リアルタイム市場時間', 'Live market time'], ['美東', '米東部', 'New York'], ['報價每 60 秒更新 · 上次', '価格は60秒ごとに更新 · 前回', 'Quotes refresh every 60 s · last'],
  ['筆未平倉持倉', '件の保有ポジション', 'open positions'], ['檔未平倉持倉', '銘柄を保有中', 'open positions'], ['筆有效平倉交易', '件の有効な決済取引', 'closed trades counted'], ['股票採買入成本；賣方選擇權採擔保金或履約價名目', '株式は取得原価、売りオプションは証拠金または権利行使価格の想定元本', 'Stocks at cost; short options at collateral or strike notional'],
  ['查看明細', '明細を見る', 'Details'], ['收益率', 'リターン', 'Return'], ['區間累積', '期間累計', 'Period total'],
  ['時間加權報酬：每日損益 ÷ 當日占用資本（個股市值＋max（BOXX, 賣權擔保金））；股票用 Yahoo 收盤並還原分割、含股息，選擇權以內含價值＋時間價值逐日估值', '時間加重リターン：日次損益 ÷ 当日の使用資本（個別株の時価＋max（BOXX, 売りプットの証拠金））。株式は Yahoo の終値（分割を戻し、配当込み）、オプションは本質的価値＋時間価値で日々評価', 'Time-weighted return: daily P&L ÷ capital in use that day (stocks at market + max(BOXX, put collateral)); stocks use Yahoo closes with splits undone and dividends included, options are valued daily at intrinsic plus time value'], ['（估算：', '（推定：', '(estimated: '], ['匯率與美債殖利率', '為替と米国債利回り', 'FX and Treasury yields'],
  ['黃金／原油', '金／原油', 'Gold / crude oil'], ['↻ 更新', '↻ 更新', '↻ Refresh'], ['· 每 60 秒', '· 60秒ごと', '· every 60 s'],
  ['部分即時資料暫時延遲，已保留最近一次有效報價', '一部のリアルタイムデータが遅延しています。直近の有効な価格を表示中', 'Some live data is delayed; showing the last valid quotes'], ['等待更新', '更新待ち', 'Waiting for update'], ['暫時沒有歷史資料', '履歴データはまだありません', 'No history yet'],
  ['美國公債10年期', '米国債10年', 'US 10-year Treasury'], ['美國公債30年期', '米国債30年', 'US 30-year Treasury'], ['殖利率（%）', '利回り（%）', 'Yield (%)'],
  ['美元／日圓顯示至小數點後 2 位；美國 10 年與 30 年公債顯示殖利率、變動點數與漲跌幅。', 'ドル円は小数点以下2桁。米国債10年・30年は利回り、変化幅（ポイント）と騰落率を表示。', 'USD/JPY shows 2 decimals; US 10- and 30-year Treasuries show the yield, its change in points and the percent change.'], ['圓餅圖', '円グラフ', 'Pie chart'], ['長條圖', '棒グラフ', 'Bar chart'],
  ['1 個月', '1か月', '1 month'], ['3 個月', '3か月', '3 months'], ['歷史日期', '履歴日付', 'History date'],
  ['目前曝險', '現在のエクスポージャー', 'Current exposure'], ['其他', 'その他', 'Other'], ['股票按目前價格、選擇權按擔保金、現金按原幣餘額計算；日圓部位會換算為 USD。', '株式は現在値、オプションは証拠金、現金は現地通貨残高で計算。円建てポジションは USD に換算。', 'Stocks at current price, options at collateral, cash at its original-currency balance; yen positions are converted to USD.'],
  ['匯入', 'インポート', 'Import'], ['等待走勢', 'チャート待ち', 'Waiting for chart'], ['現金／稅後股息', '現金／税引後配当', 'Cash / after-tax dividends'],
  ['現金不用查股價。股息會照你持有的期間和除息日，扣掉設定裡的外國人預扣稅後自動估算。', '現金は株価を調べません。配当は保有期間と権利落ち日から、設定した外国人向けの源泉税を引いて自動で見積もります。', 'Cash needs no share price. Dividends are estimated from how long you held and the ex-dividend dates, minus the foreign withholding tax set in Settings.'], ['筆 · 持倉數量', '件 · 保有数量', 'trades · quantity held'], ['股票 API 報價', '株価 API', 'Stock API quote'],
  ['加入背景圖片', '背景画像を追加', 'Add background image'], ['點擊編輯網頁標題', 'クリックしてページタイトルを編集', 'Click to edit the page title'], ['編輯網頁標題', 'ページタイトルを編集', 'Edit page title'],
  ['切換即時時區', 'タイムゾーンを切り替え', 'Switch time zone'], ['投資組合摘要', 'ポートフォリオ概要', 'Portfolio summary'], ['計算明細', '計算の明細', 'calculation details'],
  ['收益率期間', 'リターン期間', 'Return period'], ['宏觀歷史期間', 'マクロ履歴期間', 'Macro history period'], ['調整收益圖與持倉配置寬度', 'リターンチャートと構成の幅を調整', 'Resize the returns chart and allocation'],
  ['持倉配置圖表類型', '構成チャートの種類', 'Allocation chart type'], ['持倉配置歷史日期', '構成の履歴日付', 'Allocation history date'], ['按標的計算的互動持倉圓環', '銘柄別のインタラクティブ保有リング', 'Interactive holdings ring by symbol'],
  ['持倉顯示方式', '保有の表示方法', 'Holdings view'], ['搜尋 ticker、策略或備註', 'ティッカー、戦略、メモを検索', 'Search ticker, strategy or notes'], ['搜尋交易', '取引を検索', 'Search trades'],
  ['頁面切換', 'ページ切替', 'Page navigation'], ['OptionFlow 首頁', 'OptionFlow ホーム', 'OptionFlow home'], ['向上切換至黃金與原油期貨', '金・原油先物に切り替え', 'Switch to gold and crude oil futures'],
  ['欄位', '列', 'Columns'], ['標的', '銘柄', 'Symbol'], ['交易／策略', '取引／戦略', 'Trade / strategy'],
  ['開倉／到期', '建玉日／満期', 'Opened / expiry'], ['履約價', '権利行使価格', 'Strike'], ['買入／成交價', '取得／約定価格', 'Entry / fill price'],
  ['損益', '損益', 'P&L'], ['操作', '操作', 'Actions'], ['選擇要啟用的擴充工作區。', '有効にする拡張ワークスペースを選択します。', 'Choose which extra workspaces to turn on.'],
  ['預設關閉', '既定でオフ', 'Off by default'], ['已開啟', 'オン', 'On'], ['暫定 30%，可依適用協定修改', '暫定 30%。適用される租税条約に合わせて変更可能', '30% for now; change it to your treaty rate'],
  ['上市股票預設 15.315%，可自行修改', '上場株式は既定 15.315%。変更可能', 'Listed stocks default to 15.315%; you can change it'], ['確認登入狀態中…', 'ログイン状態を確認中…', 'Checking sign-in…'], 
  ['金鑰、ChatGPT 模型與財報解讀問題在下方「AI 設定」。', 'キー、ChatGPT モデル、決算分析の質問は下の「AI 設定」にあります。', 'Keys, the ChatGPT model and the earnings-analysis questions are in “AI settings” below.'], ['金鑰只存在這個瀏覽器，使用時經 HTTPS 送到本站伺服器轉呼叫，伺服器不保存。任何能在此網頁執行的程式都讀得到它；共用電腦請勿保存。', 'キーはこのブラウザにのみ保存され、使用時に HTTPS で本サイトのサーバーへ送られます。サーバーは保存しません。このページで動くスクリプトは読み取れるため、共用のコンピューターでは保存しないでください。', 'Keys stay in this browser and reach this site\'s server over HTTPS only when used; the server does not keep them. Any script on this page can read them, so don\'t save them on a shared computer.'], ['每次產生財報解讀時，AI 會逐題回答這些問題。', '決算分析のたびに、AI がこれらの質問に順に答えます。', 'Each earnings analysis answers these questions one by one.'],
  ['（留空則用伺服器金鑰）', '（空欄ならサーバーのキーを使用）', '(leave empty to use the server key)'], ['伺服器尚未設定 Cloudflare Access（ACCESS_TEAM_DOMAIN、ACCESS_AUD），AI 查詢已停用。', 'サーバーに Cloudflare Access（ACCESS_TEAM_DOMAIN、ACCESS_AUD）が未設定のため、AI 検索は無効です。', 'Cloudflare Access is not set up on the server (ACCESS_TEAM_DOMAIN, ACCESS_AUD), so AI lookups are off.'], ['AI 查詢：', 'AI 検索：', 'AI lookup: '],
  ['把不同券商的手動部位聚合成單一全景，提供 USD／JPY 平抑檢視、偏離診斷、只買不賣試算與跨券商待辦清單。', '複数の証券会社の手動ポジションを一つにまとめ、USD／JPY 中立ビュー、乖離診断、買い増しのみのリバランス試算、証券会社横断の ToDo を提供します。', 'Combines manual positions from different brokers into one view, with a USD/JPY neutral view, drift check, buy-only rebalancing and a cross-broker to-do list.'], ['關閉時不載入資料、不啟動額外計算；再次開啟時會保留原資料。', 'オフの間はデータを読み込まず、追加の計算もしません。再びオンにすると以前のデータが残っています。', 'While off, no data loads and nothing extra runs; turning it on again keeps the earlier data.'], ['依美股與日股持倉在除息事件日的股數，分別計算稅後股息並自動加入 USD／JPY 現金。稅率可依券商、稅務身分或租稅協定自行調整。', '米国株・日本株の権利落ち日の保有株数から税引後配当を計算し、USD／JPY 現金に自動で加えます。税率は証券会社、税務上の身分、租税条約に合わせて調整できます。', 'Calculates after-tax dividends from US and Japanese holdings on each ex-dividend date and adds them to USD / JPY cash. Adjust the tax rates for your broker, tax status or treaty.'],
  ['目前為手動聚合與試算工具，不會登入券商、讀取券商帳密或送出真實訂單。', '手動の集約・試算ツールです。証券会社へのログイン、認証情報の読み取り、実際の注文は行いません。', 'A manual aggregation and planning tool: it never signs in to brokers, reads broker credentials or sends real orders.'], ['的股息資料暫時無法取得', 'の配当データは現在取得できません', ' dividend data is unavailable for now'], ['走勢', '推移', 'trend'],
  ['日走勢', '日足推移', 'Daily trend'], ['週走勢', '週足推移', 'Weekly trend'], ['月走勢', '月足推移', 'Monthly trend'], ['年走勢', '年足推移', 'Yearly trend'],
  ['目前', '現在', 'Now'], ['預設', '既定', 'Default'], ['（每行一題，最多', '（1行に1問、最大', ' (one per line, up to'], ['題）', '問）', ')'],
  // Guide bar, quick sheet, tabbed settings and the research drawer.
  ['左右滑切換區塊，點一下回頂部，往上滑或長按開啟快捷面板', '左右スワイプでセクション切替、タップで先頭へ、上スワイプか長押しでクイックメニュー', 'Swipe left or right to switch sections, tap for the top, swipe up or hold for the quick menu'],
  ['匯入 CSV／截圖', 'CSV・画像取込', 'Import CSV / screenshot'], ['AI 助手', 'AI アシスタント', 'AI assistant'], ['個股研究', '銘柄リサーチ', 'Stock research'], ['通知與休市', '通知・休場', 'Notices & closures'],
  ['底部導覽', 'ボトムナビ', 'Bottom navigation'], ['引導條（預設）', 'ホームバー（既定）', 'Guide bar (default)'], ['關閉（預設）', 'オフ（既定）', 'Off (default)'],
  ['歷史紀錄', '履歴', 'History'], ['全部已平倉', '決済済みすべて', 'All closed'], ['全部交易', '全取引', 'All trades'], ['所有交易（含未平倉）', '全取引（保有中を含む）', 'All trades (open included)'], ['只看已平倉', '決済済みのみ', 'Closed only'],
 ['選單列（手機）', 'メニューバー（スマホ）', 'Menu bar (phone)'], ['引導條', 'ホームバー', 'Guide bar'], ['選單列', 'メニューバー', 'Menu bar'],
  ['匯入與匯出', '取込と書出', 'Import and export'], ['外觀', '外観', 'Look'], ['模組', 'モジュール', 'Modules'], ['資料', 'データ', 'Data'], ['音樂', '音楽', 'Music'],
  ['技術面', 'テクニカル', 'Technical'], ['基本面', 'ファンダメンタルズ', 'Fundamentals'], ['DCF 估值', 'DCF 評価', 'DCF valuation'], ['購買紀錄', '購入履歴', 'Purchase lots'], ['關閉個股研究', '銘柄リサーチを閉じる', 'Close stock research'],
  ['平均取得', '平均取得', 'Avg cost'], ['效能模式', 'パフォーマンスモード', 'Performance mode'],
  // AI settings: master switch, bring-your-own-key mode, key checks and model detection.
  ['AI 功能總開關：關閉後所有 AI 按鈕都會隱藏，不送出任何 AI 請求。', 'AI 機能のマスタースイッチ：オフにするとすべての AI ボタンが隠れ、AI リクエストは送信されません。', 'Master switch for AI: when off, every AI button is hidden and no AI request is sent.'],
  ['AI 功能已關閉：不顯示財報解讀、AI 查財報日、AI 記錄交易與 AI 助理，也不會送出任何 AI 請求。其他功能照常。', 'AI 機能はオフです：決算解説、AI 決算日検索、AI 取引記録、AI アシスタントは表示されず、AI リクエストも送信されません。ほかの機能は通常どおりです。', 'AI is off: filing analysis, AI earnings dates, AI trade entry and the AI assistant are hidden, and no AI request is sent. Everything else works as usual.'],
  ['開啟後可用 Claude 或 ChatGPT；金鑰只存在這個瀏覽器。', 'オンにすると Claude または ChatGPT を使えます。キーはこのブラウザにだけ保存されます。', 'Turn on to use Claude or ChatGPT; keys stay in this browser only.'],
  ['OpenAI 管理金鑰（選填，只用來讀今日用量、檢查免費額度）', 'OpenAI 管理キー（任意。本日の使用量を読んで無料枠を確認するためだけに使用）', 'OpenAI admin key (optional; only reads today\'s usage to check the free tier)'],
  ['重新檢查金鑰', 'キーを再確認', 'Check keys again'], ['正在檢查金鑰並偵測可用模型…', 'キーを確認し、使えるモデルを検出中…', 'Checking keys and detecting models…'],
  ['輸入金鑰後會自動檢查是否有效，並偵測可用的模型。', 'キーを入力すると有効か自動で確認し、使えるモデルを検出します。', 'Keys are checked automatically once entered, and their models detected.'],
  ['（列出模型不花 token）', '（モデル一覧の取得はトークンを消費しません）', ' (listing models costs no tokens)'], ['金鑰與模型清單檢查於', 'キーとモデル一覧の確認時刻', 'Keys and models checked at'],
  ['無法檢查金鑰：', 'キーを確認できません：', 'Cannot check keys: '], ['其他可用（會計費）', 'その他（課金されます）', 'Other models (billed)'], ['其他可用（不在免費額度，會被擋下）', 'その他（無料枠外のためブロック）', 'Other models (outside the free tier, blocked)'],
  ['免費額度內', '無料枠内', 'Free tier'], ['（依金鑰偵測）', '（キーから検出）', ' (detected from key)'], ['自備金鑰模式', '自前キーモード', 'Bring-your-own-key mode'], ['自備金鑰', '自前キー', 'Own keys'], ['待設定金鑰', 'キー未設定', 'Key needed'],
  ['請先取得有效的股票報價', '先に有効な株価を取得してください', 'Get a valid stock quote first'], ['請輸入有效價格', '有効な価格を入力してください', 'Enter a valid price'], ['請選擇有效的買入日期', '有効な購入日を選んでください', 'Choose a valid purchase date'], ['請輸入有效的買入均價', '有効な平均取得単価を入力してください', 'Enter a valid average cost'],
  ['請輸入有效的股息入帳金額', '有効な配当入金額を入力してください', 'Enter a valid dividend amount'], ['請輸入有效的股票代號。', '有効な銘柄コードを入力してください。', 'Enter a valid ticker.'], ['請輸入有效成交價', '有効な約定価格を入力してください', 'Enter a valid fill price'], ['請選擇有效的開始與結束日期。', '有効な開始日と終了日を選んでください。', 'Choose valid start and end dates.'],
  ['日圓匯率目前為估算值，取得有效匯率後才能產生清單', '円レートは現在推定値です。有効なレートを取得するとリストを作成できます', 'The yen rate is only an estimate now; the list needs a valid rate'], ['有無效的價格', '無効な価格があります', 'Some prices are invalid'], ['即時資料暫時延遲，目前顯示最近一次有效報價', 'リアルタイムデータが遅延中のため、直近の有効な価格を表示しています', 'Live data is delayed; showing the last valid quotes'],
  ['OpenAI 管理金鑰無效或權限不足，無法確認今日用量。', 'OpenAI 管理キーが無効か権限不足のため、本日の使用量を確認できません。', "The OpenAI admin key is invalid or lacks permission, so today's usage is unknown."], ['尚未設定 OpenAI 管理金鑰（OPENAI_ADMIN_KEY），無法確認今日用量。', 'OpenAI 管理キー（OPENAI_ADMIN_KEY）が未設定のため、本日の使用量を確認できません。', "No OpenAI admin key (OPENAI_ADMIN_KEY) is set, so today's usage is unknown."],
  ['OpenAI 管理金鑰無效或權限不足，讀不到費用。', 'OpenAI 管理キーが無効か権限不足のため、費用を読めません。', 'The OpenAI admin key is invalid or lacks permission, so costs cannot be read.'], ['暫時無法確認，請稍後再試。', '一時的に確認できません。しばらくしてからお試しください。', 'Cannot be checked right now; please try again later.'],
  ['檢查中…', '確認中…', 'Checking…'], ['有效', '有効', 'Valid'], ['無效', '無効', 'Invalid'], ['權限不足', '権限不足', 'Not permitted'], ['額度或速率受限', '残高・レート制限', 'Quota or rate limited'], ['無法確認', '確認不可', 'Unknown'], ['（伺服器金鑰）', '（サーバーキー）', ' (server key)'],
  ['已通過 Cloudflare Access（可使用伺服器金鑰）。', 'Cloudflare Access 認証済み（サーバーキーを使用可）。', 'Signed in through Cloudflare Access (server keys available).'],
  ['未設定 OpenAI 管理金鑰，無法檢查免費額度：', 'OpenAI 管理キーが未設定のため無料枠を確認できません：', 'No OpenAI admin key, so the free tier cannot be checked: '], ['照常使用，用量由你的 OpenAI 帳戶計費。', 'は通常どおり使え、使用量はあなたの OpenAI アカウントに課金されます。', ' works as usual and is billed to your OpenAI account.'],
  // 完整備份與還原 (components/BackupCard).
  ['完整備份與還原', 'フルバックアップと復元', 'Full backup and restore'], ['匯出完整備份', 'フルバックアップを書き出す', 'Export full backup'], ['從備份還原…', 'バックアップから復元…', 'Restore from backup…'],
  ['把交易、存提款、DCF 情境、跨券商與股息設定、背景圖、和風素材與音樂，以及這個瀏覽器的顯示設定，存成一個 ZIP。可在網站版與桌面版之間搬移。API 金鑰與 AI 對話不會放進備份。', '取引、入出金、DCF シナリオ、複数口座と配当の設定、背景画像、和風素材と音楽、このブラウザの表示設定を1つの ZIP に保存します。Web 版とデスクトップ版の間で移せます。API キーと AI の会話は含めません。', 'Saves trades, deposits and withdrawals, DCF scenarios, cross-broker and dividend settings, the background, 和風 art and music, and this browser\'s display settings in one ZIP. Move it between the website and the desktop app. API keys and AI chats are left out.'],
  ['還原會取代目前所有的資料與素材，完成後重新載入頁面。', '復元すると現在のデータと素材はすべて置き換わり、完了後にページを再読み込みします。', 'Restoring replaces all current data and art, then reloads the page.'], ['還原前先下載目前資料的備份', '復元の前に現在のデータをバックアップする', 'Download a backup of the current data first'],
  ['素材與音樂', '素材と音楽', 'Art and music'], ['顯示設定', '表示設定', 'Display settings'], ['DCF 情境', 'DCF シナリオ', 'DCF scenarios'], ['備份時間', 'バックアップ日時', 'Backed up'],
  ['讀取備份檔…', 'バックアップを読み込み中…', 'Reading the backup…'], ['已還原，重新載入頁面…', '復元しました。再読み込みします…', 'Restored; reloading…'], ['先備份目前的資料…', '現在のデータをバックアップ中…', 'Backing up the current data…'],
  // Import comparison, 整理選擇權紀錄, 清除所有交易資料 and 存提款紀錄.
  ['已記錄', '記録しました：', 'Recorded '], [' 換算）', ' で換算）', ')'], ['已刪除 ', '削除しました：', 'Deleted '],
  ['預覽與比對', 'プレビューと照合', 'Preview and compare'], ['比對與檢查', '照合とチェック', 'Comparison and checks'], ['依結果篩選', '結果で絞り込み', 'Filter by result'], ['勾選這些列', 'これらの行を選択', 'Select these rows'],
  ['有差異', '差異あり', 'Differs'], ['已合併', '統合済み', 'Merged'], ['已匯入', '取込済み', 'Imported'], ['相同', '同一', 'Same'],
  ['錯誤', 'エラー', 'Error'], ['更新', '更新', 'Update'], ['結果', '結果', 'Result'], ['買回（平倉）', '買戻し（決済）', 'Buy to close'],
  ['賣出（平倉）', '売り（決済）', 'Sell to close'], ['更新現有交易 #', '既存の取引を更新 #', 'Updates existing trade #'], ['沒有符合的列。', '該当する行はありません。', 'No matching rows.'], ['已勾選 ', '選択済み ', 'Selected '],
  [' 列：', ' 行：', ' rows: '], ['相同的列不會重複匯入。', '同じ行は重複して取り込みません。', 'Unchanged rows are not imported again.'], ['按下「匯入」前不會寫入。', '「インポート」を押すまで保存されません。', 'Nothing is saved until you press Import.'], ['已完成：', '完了：', 'Done: '],
  ['持倉與圖表已更新。', '保有資産とチャートを更新しました。', 'Holdings and charts are updated.'], ['匯入中…', 'インポート中…', 'Importing…'], ['筆重複紀錄', '件の重複記録', 'duplicate records'], ['匯入完成：', 'インポート完了：', 'Import done: '],
  ['沒有變更', '変更なし', 'No changes'], ['存提款紀錄：', '入出金記録：', 'Deposits & withdrawals: '], ['加入存提款紀錄（不影響交易與現金餘額）', '入出金記録に追加（取引と現金残高には影響しません）', 'Goes to deposits & withdrawals (trades and cash unchanged)'], ['與現有的存提款紀錄相同', '既存の入出金記録と同じ', 'Same as an existing deposit or withdrawal'],
  ['金額（存提款）', '金額（入出金）', 'Amount (deposits / withdrawals)'], ['已和現有的 ', '既存の ', 'Compared one by one with your '], [' 筆交易逐筆比對：', ' 件の取引と1件ずつ照合：', ' stored trades: '], ['會把現有交易改成檔案內容（例如補上平倉、刪除重複的平倉成交）；', 'は既存の取引をファイルの内容に置き換えます（決済の追加、重複した決済約定の削除など）。', ' replaces the stored trade with the file\'s version (adding a close, deleting a duplicate closing fill); '],
  ['已在資料中，不會重複匯入；', 'はすでにデータにあり、重複して取り込みません。', ' is already in your data and is not imported again; '], ['是其他欄位不同（可能是你手動改過），預設不覆寫。變動的欄位以顏色標示，小字是現有的值。開倉與平倉互相關聯的列會一起勾選。', 'はその他の項目が異なる行です（手動で編集した可能性があります）。既定では上書きしません。変わる項目は色付きで、小さい文字が現在の値です。建玉と決済が関連する行はまとめて選択されます。', ' means other fields differ (perhaps edited by hand) and is not overwritten by default. Changed values are coloured, with the stored value in small type. Rows whose opens and closes belong together are selected together.'], ['原 ', '元 ', 'was '], ['現有資料：', '現在のデータ：', 'Stored: '],
  ['與這些列一起匯入', 'これらの行と一緒に取り込み', 'Imported together with these rows'], ['整理選擇權紀錄', 'オプション記録を整理', 'Tidy option records'], ['有選擇權紀錄需要整理', '整理が必要なオプション記録があります', 'Some option records need tidying: '], ['筆平倉成交還沒和開倉配對', '件の決済約定が建玉と未照合', ' closing fills not yet matched to an open position'],
  ['筆選擇權已過到期日仍顯示未平倉', '件のオプションが満期後も保有中のまま', ' options still open after expiry'], ['檢視並整理', '確認して整理', 'Review and tidy'], ['合併開倉與平倉成交', '建玉と決済約定を統合', 'Merge opening and closing fills'], ['與已平倉紀錄對應', '決済済み記録と照合', 'Matched to closed records'],
  ['找不到開倉的平倉成交', '建玉が見つからない決済約定', 'Closing fills with no opening'], ['已過到期日仍未平倉', '満期後も未決済', 'Open past expiry'], ['券商把開倉（OPEN CONTRACT）與平倉（CLOSING CONTRACT）記成兩筆；合併成一筆已平倉交易，平倉成交那筆刪除。', '証券会社は建玉（OPEN CONTRACT）と決済（CLOSING CONTRACT）を別々に記録します。1件の決済済み取引にまとめ、決済約定の行は削除します。', 'Brokers record the opening (OPEN CONTRACT) and closing (CLOSING CONTRACT) fills separately; they become one closed trade and the closing fill is deleted.'], ['這些平倉成交和已記錄的已平倉交易是同一筆：平倉日或平倉價不同時以券商的資料更新那筆紀錄；重複的平倉成交刪除。', 'これらの決済約定は記録済みの決済済み取引と同じものです。決済日や決済価格が違う場合は証券会社のデータで更新し、重複した決済約定は削除します。', 'These closing fills are the same as closed trades already recorded: a different close date or price is updated from the broker\'s data, and the duplicate fill is deleted.'],
  ['開倉在資料起點之前，無法計算損益。可轉為已平倉（損益以 0 計，之後可編輯補上開倉價），或直接刪除。', '建玉がデータの開始前のため損益を計算できません。決済済みにする（損益 0、後で建玉価格を編集可）か、削除できます。', 'Opened before the data starts, so there is no P&L to work out. Mark them closed (P&L 0; add the opening price later) or delete them.'], ['到期日已過的選擇權：以 0 平倉。有「ASSIGNED」股票紀錄的標為被指派，平倉日用指派當天。', '満期を過ぎたオプションは 0 で決済します。「ASSIGNED」の株式記録があるものは割当として、割当日を決済日にします。', 'Options past expiry close at 0. Those with an "ASSIGNED" stock purchase are marked assigned, closing on the assignment date.'], ['依券商描述（OPEN／CLOSING CONTRACT）配對開倉與平倉，並把到期日已過的選擇權平倉。每項都列出會改變的欄位；取消勾選的項目維持原樣。套用前會自動下載目前資料的 CSV 備份。', '証券会社の説明（OPEN／CLOSING CONTRACT）から建玉と決済を照合し、満期を過ぎたオプションを決済します。各項目に変わる内容を表示し、チェックを外した項目はそのままです。適用前に現在のデータの CSV バックアップを自動保存します。', 'Pairs opening and closing fills from the broker descriptions (OPEN / CLOSING CONTRACT) and closes options past expiry. Each item lists the fields that change; unchecked items stay as they are. A CSV backup of the current data downloads before applying.'], ['沒有需要整理的紀錄：每筆平倉成交都已配對，也沒有過了到期日仍未平倉的選擇權。', '整理が必要な記録はありません。すべての決済約定が照合済みで、満期後も未決済のオプションもありません。', 'Nothing to tidy: every closing fill is paired and no option is open past expiry.'],
  ['轉為已平倉（損益 0）', '決済済みに変更（損益 0）', 'Mark as closed (P&L 0)'], ['收合明細', '詳細を閉じる', 'Hide details'], ['整理中…', '整理中…', 'Tidying…'], [' 項變更', ' 件の変更', ' changes'],
  [' 組，共 ', ' グループ、計 ', ' groups, '], ['整理失敗，請稍後再試。', '整理に失敗しました。しばらくしてから再試行してください。', 'Tidying failed; try again later.'], ['清除所有交易資料', 'すべての取引データを削除', 'Clear all trade data'], ['刪除全部交易，方便重新匯入更新後的資料；會先自動下載備份 CSV。設定、素材與 DCF 情境不受影響。', 'すべての取引を削除し、更新したデータを取り込み直せるようにします。先にバックアップ CSV を自動保存します。設定、素材、DCF シナリオはそのままです。', 'Deletes every trade so updated data can be imported from scratch; a backup CSV downloads first. Settings, art and DCF scenarios are not affected.'],
  ['清除…', '削除…', 'Clear…'], ['會刪除全部 ', 'すべての ', 'Deletes all '], [' 筆交易，方便重新匯入更新後的資料。按下清除時會先下載一份備份 CSV（之後可再匯入還原）。', ' 件の取引を削除し、更新したデータを取り込み直せるようにします。削除前にバックアップ CSV を保存します（取り込めば元に戻せます）。', ' trades so updated data can be imported from scratch. A backup CSV downloads first (import it to restore).'], ['交易紀錄（股票、選擇權、現金）', '取引記録（株式・オプション・現金）', 'Trade records (stocks, options, cash) '],
  ['同時清除存提款紀錄（', '入出金記録も削除（', 'Also clear deposits & withdrawals ('], [' 筆，也會先下載備份）', ' 件、先にバックアップを保存）', ', backed up first)'], ['保留：設定、素材、DCF 情境、AI 金鑰', '保持：設定、素材、DCF シナリオ、AI キー', 'Kept: settings, art, DCF scenarios, AI keys'], ['、存提款紀錄', '、入出金記録', ', deposits & withdrawals'],
  ['輸入「清除」以確認', '確認のため「清除」と入力', 'Type 清除 to confirm'], ['清除後重新匯入', '削除して取り込み直す', 'Clear, then import'], ['清除中…', '削除中…', 'Clearing…'], ['已清除 ', '削除しました：', 'Cleared '],
  [' 筆交易與 ', ' 件の取引と ', ' trades and '], [' 筆存提款紀錄', ' 件の入出金記録', ' deposit/withdrawal records'], ['（已先下載備份 CSV）', '（バックアップ CSV を保存済み）', ' (backup CSV downloaded)'], ['存提款紀錄', '入出金記録', 'Deposits & withdrawals'],
  ['存提款', '入出金', 'Deposits'], ['記錄存入與提領，看帳戶相對投入資金的表現。', '入金と出金を記録し、投入資金に対する口座の成績を確認します。', 'Record deposits and withdrawals to see how the account has done against the money put in.'], ['從 CSV 加入', 'CSV から追加', 'Add from CSV'], ['累計存入', '累計入金', 'Total deposited'],
  ['累計提領', '累計出金', 'Total withdrawn'], ['淨投入', '純投入額', 'Net contributions'], ['存入 − 提領', '入金 − 出金', 'Deposits − withdrawals'], ['帳戶淨值（估）', '口座純資産（推定）', 'Account value (est.)'],
  ['投入報酬', '投入リターン', 'Return on contributions'], ['先記錄存入金額', 'まず入金額を記録', 'Record a deposit first'], ['（日圓以 ', '（円は ', ' (yen at '], ['存入', '入金', 'Deposit'],
  ['提領', '出金', 'Withdrawal'], ['金額', '金額', 'Amount'], ['日期', '日付', 'Date'], ['類型', 'タイプ', 'Type'],
  ['例：ACH 入金', '例：ACH 入金', 'e.g. ACH deposit'], ['同步調整現金餘額', '現金残高も調整', 'Also adjust the cash balance'], ['記錄', '記録', 'Record'], ['還沒有紀錄。在上方填入第一筆存入金額。', 'まだ記録がありません。上で最初の入金額を入力してください。', 'No records yet. Enter your first deposit above.'],
  ['正在讀取存提款紀錄…', '入出金記録を読み込み中…', 'Loading deposits and withdrawals…'], ['帳戶淨值', '口座純資産', 'Account value'], ['＝未平倉的現金列＋股票市值＋買方選擇權市值−賣方選擇權目前權利金，日圓以 ', '＝保有中の現金行＋株式時価＋買いオプション時価−売りオプションの現在プレミアム。円は ', ' = open cash rows + stocks at market + long options at market − short options at their current premium; yen at '], [' 換算；現金列要是最新的才準。', ' で換算。現金行が最新のときだけ正確です。', '. Only as accurate as your latest cash rows.'],
  ['開啟時，新增、修改或刪除紀錄會把差額加到最新一筆同幣別的現金列（沒有現金列時，存入會新增一筆）。從 CSV 加入的紀錄不會調整現金。', 'がオンのとき、記録の追加・変更・削除で差額を同じ通貨の最新の現金行に反映します（現金行がなければ入金時に新規作成）。CSV から追加した記録は現金を調整しません。', ' when on: adding, editing or deleting a record moves the latest cash row in that currency by the difference (a deposit creates one if there is none). Records added from CSV do not adjust cash.'], ['已更新存提款紀錄', '入出金記録を更新しました', 'Deposit/withdrawal updated'], ['新增現金列 ', '現金行を追加 ', 'Added cash row '], ['金額要大於 0', '金額は 0 より大きくしてください', 'Amount must be above 0'],
  ['請填日期', '日付を入力してください', 'Enter a date'], ['（不調整現金餘額）', '（現金残高は調整しません）', ' (cash not adjusted)'], ['已從 CSV 加入 ', 'CSV から追加しました：', 'Added from CSV: '],
  // 持倉風險
  ['持倉風險・類現金', 'ポジションリスク・現金同等物', 'Exposure · cash-like'], ['持倉風險', 'ポジションリスク', 'Exposure'], ['含類現金', '現金同等物を含む', 'Include cash-like'], ['類現金代號', '現金同等物のティッカー', 'Cash-like tickers'],
  ['類現金可擔保 put', '現金同等物で担保できるプット', 'Cash-like for secured puts'], ['類現金', '現金同等物', 'Cash-like'], ['未分類', '未分類', 'Unclassified'],
  ['最大產業', '最大セクター', 'Largest sector'], ['最大主題', '最大テーマ', 'Largest theme'], ['產業', 'セクター', 'Sector'], ['主題', 'テーマ', 'Theme'],
  ['展開', '展開', 'Expand'], ['收合', '折りたたむ', 'Collapse'], ['集中度偏高', '集中度が高い', 'Concentrated'], ['略為集中', 'やや集中', 'Somewhat concentrated'], ['分散良好', '分散良好', 'Well spread'],
  ['集中度', '集中度', 'Concentration'], ['最差預設情境', '最悪のプリセットシナリオ', 'Worst preset scenario'], ['天內事件', '日以内のイベント', '-day events'], ['最大單一', '最大銘柄', 'Largest position'],
  ['前三大', '上位3銘柄', 'Top three'], ['有效檔數', '実効銘柄数', 'Effective positions'], ['檔部位', '銘柄', ' positions'], ['權重越平均越接近總數', 'ウェイトが均等なほど総数に近づく', 'nearer the total when weights are even'],
  ['壓力情境', 'ストレスシナリオ', 'Stress scenarios'], ['等幅下跌', '一律下落', 'Equal drop'], ['非現金全部', '現金以外すべて', 'Everything but cash'], ['自訂：', 'カスタム：', 'Custom: '], ['占組合', 'ポートフォリオ比', 'Portfolio'],
  ['相當於未實現損益', '含み損益の', 'unrealized P&L'], ['未實現損益還剩', '含み損益の残り', 'unrealized left'], ['筆選擇權等待標的報價，尚未計入。', '件のオプションは原資産価格待ちのため未計上です。', ' options are waiting for the underlying price and are not counted yet.'],
  ['不含類現金時沒有其他部位。', '現金同等物を除くとポジションがありません。', 'Without cash-like there are no other positions.'], ['只有類現金時沒有可計算的情境。', '現金同等物だけではシナリオを計算できません。', 'With only cash-like there is no scenario to work out.'],
  ['天內沒有持股的財報或自訂事件。', '日以内に保有銘柄の決算やカスタムイベントはありません。', ' days hold no earnings or custom events for your holdings.'], ['自訂事件', 'カスタムイベント', 'Custom event'],
  ['例如 新品發表', '例：新製品発表', 'e.g. product launch'], ['例如 AI 鏈', '例：AI 関連', 'e.g. AI chain'], ['盤前', 'プレマーケット', 'pre-market'], ['盤後', 'アフターマーケット', 'after-hours'], ['今天', '今日', 'today'], ['天後', '日後', ' days out'],
  ['的主題', 'のテーマ', ' theme'], ['只影響這個面板', 'このパネルだけに反映', 'Only this panel uses it'], ['新主題', '新しいテーマ', 'New theme'], ['加入', '追加', 'Add'], ['清除主題', 'テーマを外す', 'Clear theme'], ['完成', '完了', 'Done'],
  ['沒指定主題的代號沿用產業分類；主題會跟著完整備份一起保存。', 'テーマのない銘柄はセクター分類のまま。テーマはフルバックアップに含まれます。', 'Tickers without a theme keep their sector. Themes travel with the full backup.'],
  ['名稱', '名称', 'Name'], ['代號', 'ティッカー', 'Ticker'], ['選擇代號', 'ティッカーを選択', 'Choose a ticker'], ['可賣 covered call', 'カバードコール可能', 'Covered calls possible'], ['每檔都不到 100 股', 'どの銘柄も 100 株未満', 'every holding is under 100 shares'],
  ['單口履約價上限約', '1枚あたりの権利行使価格上限 約', 'one contract up to a strike of about'], ['還沒有未平倉持倉。新增交易後，這裡會顯示曝險、集中度與壓力情境。', 'まだ保有ポジションがありません。取引を追加すると、エクスポージャー・集中度・ストレスシナリオが表示されます。', 'No open positions yet. Add a trade to see exposure, concentration and stress scenarios here.'],
  ['依目前報價計算，不構成投資建議。公式見 設定 → 資料 → 計算與標示說明。', '現在の価格で計算。投資助言ではありません。計算式は 設定 → データ → 計算と表示の説明 へ。', 'Worked out from current prices; not investment advice. Formulas are in Settings → Data → How figures are worked out.'],
  ['這些代號在持倉風險面板裡算作類現金：不進產業或主題分組，也不套用壓力情境。用逗號或空白分隔。', 'これらのティッカーはポジションリスクで現金同等物として扱い、セクターやテーマに入れず、ストレスシナリオも適用しません。カンマか空白で区切ります。', 'The exposure panel counts these tickers as cash-like: they stay out of sector and theme groups and out of the stress scenarios. Separate them with commas or spaces.'],
  ['恢復預設', 'デフォルトに戻す', 'Restore defaults'], ['保存', '保存', 'Save'],
  ['股票按目前市值、選擇權按 Delta 換算的標的金額（Delta × 100 × 口數 × 標的價格）、現金按餘額計算；類現金代號與現金另外歸成一組，不套用情境。有效檔數 ＝ 1 ÷ 各部位權重平方和；集中度燈號：前三大 ≥ 75% 偏高、≥ 50% 略為集中。壓力情境是等幅下跌：最大分組 −25%、第二大分組 −15%、非現金全部 −20%，綠色刻度是目前未實現損益。產業取自 Yahoo，主題由你指定。單口 cash-secured put 的履約價上限 ＝ 類現金 ÷ 100。',
    '株式は現在の時価、オプションはデルタ換算の原資産金額（デルタ × 100 × 枚数 × 原資産価格）、現金は残高で計算。現金同等物と現金は別グループにまとめ、シナリオは適用しません。実効銘柄数 ＝ 1 ÷ 各ポジションのウェイトの二乗和。集中度：上位3銘柄が 75% 以上で高い、50% 以上でやや集中。ストレスシナリオは一律下落で、最大グループ −25%、2番目のグループ −15%、現金以外すべて −20%。緑の目盛りは現在の含み損益です。セクターは Yahoo から、テーマはあなたが指定します。キャッシュ・セキュアード・プット1枚の権利行使価格上限 ＝ 現金同等物 ÷ 100。',
    'Stocks at market value, options at delta-equivalent notional (delta × 100 × contracts × underlying price), cash at its balance; cash-like tickers and cash form their own group and get no scenario. Effective positions = 1 ÷ the sum of squared weights; concentration is high when the top three reach 75% and somewhat concentrated from 50%. Scenarios are equal drops: largest group −25%, second group −15%, everything but cash −20%; the green tick is current unrealized P&L. Sectors come from Yahoo; themes are yours. One cash-secured put can carry a strike of up to cash-like ÷ 100.'],
  ['科技', 'テクノロジー', 'Technology'], ['通訊服務', '通信サービス', 'Communication services'], ['公用事業', '公益事業', 'Utilities'], ['非必需消費', '一般消費財', 'Consumer cyclical'], ['必需消費', '生活必需品', 'Consumer defensive'],
  ['醫療保健', 'ヘルスケア', 'Healthcare'], ['原物料', '素材', 'Basic materials'], ['不動產', '不動産', 'Real estate'],
  // 六項指標
  ['含稅前股息 ', '税引前配当 ', 'pre-tax dividends '], ['月報酬', '月次リターン', 'Monthly return'], ['SPY 月報酬', 'SPY 月次リターン', 'SPY monthly return'], ['回撤曲線', 'ドローダウン曲線', 'Drawdown curve'], ['個股 ', '個別株 ', 'Stocks '], ['大賺：個股漲幅 ≥ 20%、選擇權獲利 ≥ $100。看少數交易貢獻了多少獲利。', '大勝ち：個別株は上昇率 20% 以上、オプションは利益 $100 以上。少数の取引がどれだけ利益に寄与したかを示します。', 'Big win: a stock up ≥ 20%, an option making ≥ $100. How much of the profit came from a few trades.'], ['漲幅 ≥ ', '上昇率 ≥ ', 'Up ≥ '], ['淨值從歷史高點跌到低點的最大幅度', '純資産が過去の高値から安値まで下落した最大幅', 'The largest fall of the portfolio from a high to a low'], ['六項指標', '6つの指標', 'Six metrics'], ['已平倉：個股', '決済済み：個別株', 'Closed: stocks'], ['股價資料讀取中，數字暫為估算', '株価データを読み込み中のため、数値は暫定の推定です', 'Loading prices; figures are estimates for now'], ['平均獲利', '平均利益', 'Average win'], ['平均虧損', '平均損失', 'Average loss'], ['兩平勝率', '損益分岐勝率', 'Break-even win rate'], ['大賺比例', '大勝ち比率', 'Big-win share'], ['回撤水位', 'ドローダウン水準', 'Drawdown level'], ['淨值曲線', '純資産曲線', 'Equity curve'], ['淨值', '純資産', 'Net equity'], ['逐月', '月次', 'Monthly'], ['近一年', '直近1年', 'Past year'], ['今年以來', '年初来', 'Year to date'], ['獲利交易', '利益の出た取引', 'Winning trades'], ['賺賠比', 'ペイオフレシオ', 'Payoff ratio'], ['實際勝率', '実際の勝率', 'Actual win rate'], [' · 安全邊際 ', ' · 安全余裕 ', ' · Margin of safety '], [' 百分點', ' ポイント', ' pts'], ['貢獻獲利', '利益への寄与', 'Share of profits'], ['BOXX 等', 'BOXX など', 'BOXX etc.'], ['累積損益（美元），含已實現、未實現與股息', '累積損益（米ドル）。実現・未実現損益と配当を含む', 'Cumulative P&L (USD): realized, unrealized and dividends'], ['累積損益走勢', '累積損益の推移', 'Cumulative P&L'], ['累積損益', '累積損益', 'Cumulative P&L'], ['期間損益', '期間損益', 'Period P&L'], ['估計帳戶淨值', '推定口座純資産', 'Est. account value'], ['在高點', '高値圏', 'At the high'], ['金額最大回撤', '金額ベースの最大ドローダウン', 'Max drawdown in $'], ['SPY 同期最大回撤', '同期間の SPY 最大ドローダウン', 'SPY max drawdown, same period'], ['尚未回到高點', 'まだ高値に戻っていない', 'not yet back at the high'], ['回到高點 ', '高値回復 ', 'back at the high '], ['起算日 ', '起算日 ', 'from '], ['帳戶（時間加權）', '口座（時間加重）', 'Account (time-weighted)'], ['SPY（含息）', 'SPY（配当込み）', 'SPY (total return)'], ['當日損益', '当日損益', 'Day P&L'], ['距最高點', '高値からの差', 'From the high'], ['帳戶回撤', '口座ドローダウン', 'Account drawdown'], ['SPY 回撤', 'SPY ドローダウン', 'SPY drawdown'], ['月底回撤', '月末ドローダウン', 'Month-end drawdown'], ['月份', '月', 'Month'], ['時間加權報酬還沒有足夠的天數', '時間加重リターンの日数がまだ足りません', 'Not enough days of time-weighted returns yet'], ['還沒有可計算的期間', '計算できる期間がまだありません', 'No period to calculate yet'], ['還沒有可計算的月份', '計算できる月がまだありません', 'No month to calculate yet'], ['正在讀取交易紀錄…', '取引記録を読み込み中…', 'Loading trades…'], ['平倉第一筆交易後，就會算出平均獲利、平均虧損、兩平勝率、大賺比例、淨值與回撤水位。', '最初の取引を決済すると、平均利益・平均損失・損益分岐勝率・大勝ち比率・純資産・ドローダウン水準を計算します。', 'Once your first trade is closed, the average win, average loss, break-even win rate, big-win share, net equity and drawdown level appear here.'], ['指標期間', '指標の期間', 'Metric period'], ['圖表檢視', 'グラフ表示', 'Chart view'], ['時間加權回撤走勢，與 SPY 比較', '時間加重ドローダウンの推移（SPY と比較）', 'Time-weighted drawdown vs SPY'], ['；用左右方向鍵逐日查看', '。左右キーで日ごとに表示', '; use the arrow keys to step through days'], ['賺錢的已平倉交易平均賺多少。個股以每個 FIFO 批次為一筆（不含 BOXX），百分比是相對成本；選擇權以一開一平為一筆。', '利益の出た決済済み取引の平均利益。個別株は FIFO ロットごとに 1 件（BOXX を除く）、% は取得原価に対する比率。オプションは建玉から決済までを 1 件とします。', 'Mean gain of closed trades that made money. Stocks count each FIFO lot (BOXX excluded), the % is on cost; an option counts open to close as one trade.'], ['賠錢的已平倉交易平均賠多少。賺賠比＝平均獲利 ÷ |平均虧損|。', '損失の出た決済済み取引の平均損失。ペイオフレシオ＝平均利益 ÷ |平均損失|。', 'Mean loss of closed trades that lost money. Payoff ratio = average win ÷ |average loss|.'], ['勝率至少要這麼高，平均獲利才抵得過平均虧損：|平均虧損| ÷（平均獲利＋|平均虧損|）。實際勝率高出越多，安全邊際越大。', '平均利益で平均損失を補うのに必要な勝率：|平均損失| ÷（平均利益＋|平均損失|）。実際の勝率がこれを上回るほど余裕があります。', 'The win rate at which the average win just covers the average loss: |avg loss| ÷ (avg win + |avg loss|). The further the actual win rate is above it, the wider the margin.'], ['時間加權淨值離最高點跌了多少；資本＝個股市值＋max（BOXX, 賣權擔保金）。金額回撤看累積損益離最高點多遠。', '時間加重の純資産が最高値からどれだけ下がったか。資本＝個別株の時価＋max（BOXX, 売りプットの証拠金）。金額ベースは累積損益の最高値からの差です。', 'How far the time-weighted value is below its high; capital = stocks at market + max(BOXX, put collateral). The $ drawdown is cumulative P&L below its high.'], ['交易統計：已平倉的個股 FIFO 批次（不含 BOXX）與選擇權交易；大賺＝個股報酬 ≥ 20%、選擇權獲利 ≥ $100。淨值與回撤：每個交易日以收盤估值，股價還原分割與分拆、含股息，選擇權以內含價值＋時間價值（隨 √剩餘天數 遞減）估值；時間加權報酬的資本＝個股市值＋max（BOXX, 賣權擔保金）。回撤百分比從資本第一次達到最高的 10% 起算，避免初期小部位放大百分比。', '取引統計：決済済みの個別株 FIFO ロット（BOXX を除く）とオプション取引。大勝ち＝個別株のリターン 20% 以上、オプションの利益 $100 以上。純資産とドローダウン：各取引日の終値で評価し、株価は分割・スピンオフを戻して配当を含め、オプションは本質的価値＋時間価値（√残存日数で減衰）で評価。時間加重リターンの資本＝個別株の時価＋max（BOXX, 売りプットの証拠金）。ドローダウン（%）は資本が初めて最高額の 10% に達した日から計算し、初期の小さなポジションで % が膨らまないようにしています。', 'Trade statistics: closed stock FIFO lots (BOXX excluded) and option trades; a big win is a stock return ≥ 20% or an option profit ≥ $100. Net equity and drawdown: every trading day valued at the close, with splits and spin-offs undone and dividends included, options at intrinsic plus time value (decaying with √days left); capital for the time-weighted return = stocks at market + max(BOXX, put collateral). The % drawdown starts when capital first reaches 10% of its peak, so a tiny early book does not blow the percentages up.'], ['單期報酬標準差 × √(每年期數)，越高代表淨值起伏越大', '単期リターンの標準偏差 × √(年間期数)。高いほど純資産の変動が大きい', 'Standard deviation of period returns × √(periods per year); higher means a bumpier portfolio value'], ['獲利期平均報酬 ÷ 虧損期平均虧損', '利益期の平均リターン ÷ 損失期の平均損失', 'Mean return of winning periods ÷ mean loss of losing periods'], ['持倉市值＝未平倉股票（含 BOXX）×現價，不含現金。累積損益＝每日估值加總（含稅前股息）。有存提款紀錄時，估計帳戶淨值＝淨投入＋累積損益。', '保有時価＝保有中の株式（BOXX を含む）×現在値。現金は含みません。累積損益＝日々の評価損益の合計（税引前配当込み）。入出金記録があれば、推定口座純資産＝純入金＋累積損益。', 'Market value = open shares (BOXX included) × price, cash excluded. Cumulative P&L = the sum of daily valuations (pre-tax dividends included). With deposit records, est. account value = net deposits + cumulative P&L.'],
  // 匯入與匯出: 最後更改／記錄截止
  ['最後更改', '最終更新', 'Last changed'], ['記錄截止', '記録の最終日', 'Records through'], ['還沒有更改紀錄', '更新記録はまだありません', 'No changes recorded yet'],
  ['依最新新增的交易推算', '最後に追加した取引から推定', 'Estimated from the newest trade'], ['最新一筆開倉或平倉日', '最新の建玉日または決済日', 'Latest open or close date'], ['還沒有交易', '取引はまだありません', 'No trades yet'],
  ['清除全部交易', 'すべての取引を削除', 'Cleared all trades'], ['批次更新', '一括更新', 'Batch update'], ['還原備份', 'バックアップを復元', 'Restored a backup'], ['・1 筆', '・1 件', '・1 item'],
  // 市場定調
  ['市場定調 · VIX 期限結構', 'マーケットレジーム · VIX 期間構造', 'Market regime · VIX term structure'], [' 盤中 · 延遲約 15 分鐘', ' ザラ場 · 約15分遅延', ' intraday · ~15 min delayed'], [' 收盤', ' 終値', ' close'],
  [' 盤中', ' ザラ場', ' intraday'], ['市場定調', 'マーケットレジーム', 'Market regime'], ['用它定調風險和倉位，不能當唯一的買賣觸發條件。', 'リスクとポジションの基調を決めるためのもので、売買の唯一のきっかけにはしません。', 'Use it to set the tone for risk and position size, never as the only trigger to buy or sell.'],
  ['比率 = VIX ÷ VIX3M', '比率 = VIX ÷ VIX3M', 'Ratio = VIX ÷ VIX3M'], ['查看期限結構 →', '期間構造を見る →', 'See the term structure →'], ['暫時讀不到 VIX 資料', 'VIX のデータを一時的に取得できません', 'VIX data is unavailable for now'],
  ['暫時讀不到 VIX 資料。', 'VIX のデータを一時的に取得できません。', 'VIX data is unavailable for now.'], ['正在讀取 VIX 期限結構…', 'VIX 期間構造を読み込み中…', 'Loading the VIX term structure…'], ['正在讀取 VIX…', 'VIX を読み込み中…', 'Loading VIX…'],
  ['重新讀取', '再読み込み', 'Try again'], ['正常偏緊張', '平常（やや緊張）', 'Normal, slightly tense'], ['近端恐慌開始', '短期パニックの始まり', 'Near-term panic starting'],
  ['持續倒掛', '逆転が継続', 'Lasting inversion'], ['恐慌消退', 'パニック収束', 'Panic fading'], ['倒掛觀察', '逆転を観察', 'Inversion watch'],
  ['比率過 1.0，留意倒掛是否持續', '比率が 1.0 超え、逆転が続くか注視', 'Ratio above 1.0; watch whether the inversion lasts'], ['維持正常倉位，保護便宜', '通常のポジション、保護は割安', 'Normal positions; protection is cheap'], ['倉位不動也可以，少重倉追高', 'ポジション維持で可、集中・高値追いは控えめに', 'Positions can stay; avoid heavy bets and chasing highs'],
  ['降低高 Beta、垃圾債、小型股', '高ベータ・ジャンク債・小型株を減らす', 'Cut high-beta, junk bonds and small caps'], ['以標普 5–10% 修正預期管理倉位', 'S&P の 5–10% 調整を想定して管理', 'Manage positions for a 5–10% S&P correction'], ['恐慌消退，適合分批加倉', 'パニック収束、分割で買い増し', 'Panic fading; add in stages'],
  ['目前定調', '現在の基調', 'Current regime'], [' · 目前', ' · 現在', ' · now'], ['比率已在 1.0 以上，但還不符合 ③（VIX 快速衝破 25）或 ④（連續三週）；留意倒掛會不會持續、VIX 會不會急升。', '比率は 1.0 以上ですが、③（VIX が急に 25 超え）にも ④（3 週間連続）にも当てはまりません。逆転が続くか、VIX が急騰するかに注意。', 'The ratio is at or above 1.0 but meets neither ③ (VIX quickly above 25) nor ④ (three weeks in a row); watch whether the inversion lasts and whether VIX jumps.'],
  ['維持正常倉位；保護便宜，適合買遠期價外 put，或把部分成長股利潤換成高品質大型公司。', '通常のポジションを維持。保護が割安なので、期近でない OTM プットを買うか、グロース株の利益の一部を高品質な大型株に移すのに向いています。', 'Keep normal positions; protection is cheap, a good time to buy longer-dated out-of-the-money puts or move some growth-stock profits into high-quality large caps.'], ['倉位不動也可以，少做重倉／滿倉追高。', 'ポジションはそのままで構いませんが、集中投資やフルポジションでの高値追いは控えめに。', 'Positions can stay as they are; go easy on heavy or fully invested bets chasing highs.'], ['降低高 Beta、垃圾債、小型股持倉。', '高ベータ株、ジャンク債、小型株の保有を減らす。', 'Reduce high-beta, junk-bond and small-cap holdings.'],
  ['以標普至少 5–10% 修正預期管理倉位；下跌途中抄底要慎重，等止跌形態與關鍵價位測試。', 'S&P の少なくとも 5–10% の調整を想定してポジションを管理。下落途中の押し目買いは慎重に、下げ止まりの形と重要な価格帯の確認を待つ。', 'Manage positions expecting at least a 5–10% S&P correction; be careful buying the dip on the way down and wait for a base and a test of key levels.'], ['恐慌消退、價格止跌，適合分批加倉。', 'パニックが収まり価格が下げ止まったら、分割で買い増しに向いています。', 'Panic is fading and prices have stopped falling: a time to add in stages.'], ['VIX < 16 且比率 < 0.90：維持正常倉位；保護便宜，適合買遠期價外 put，或把部分成長股利潤換成高品質大型公司。', 'VIX < 16 かつ比率 < 0.90：通常のポジションを維持。保護が割安なので、期近でない OTM プットを買うか、グロース株の利益の一部を高品質な大型株に移す。', 'VIX < 16 and ratio < 0.90: keep normal positions; protection is cheap, so buy longer-dated OTM puts or move some growth-stock profits into high-quality large caps.'],
  ['VIX 16–22 且比率 0.90–1.00：倉位不動也可以，少做重倉／滿倉追高。', 'VIX 16–22 かつ比率 0.90–1.00：ポジションはそのままで構いませんが、集中投資やフルポジションでの高値追いは控えめに。', 'VIX 16–22 and ratio 0.90–1.00: positions can stay; go easy on heavy or fully invested bets chasing highs.'], ['比率剛過 1.0，且 VIX 快速衝破 25：降低高 Beta、垃圾債、小型股持倉。', '比率が 1.0 を超えたばかりで VIX が急に 25 を突破：高ベータ株、ジャンク債、小型株の保有を減らす。', 'Ratio just above 1.0 and VIX quickly through 25: reduce high-beta, junk-bond and small-cap holdings.'], ['比率 > 1.0 持續三週以上：以標普至少 5–10% 修正預期管理倉位；下跌途中抄底要慎重，等止跌形態與關鍵價位測試。', '比率 > 1.0 が 3 週間以上続く：S&P の少なくとも 5–10% の調整を想定して管理。下落途中の押し目買いは慎重に、下げ止まりと重要な価格帯の確認を待つ。', 'Ratio > 1.0 for three weeks or more: manage positions expecting at least a 5–10% S&P correction; be careful buying the dip and wait for a base and a test of key levels.'],
  ['比率從 1.1 以上回到 1.0 以下：恐慌消退、價格止跌，適合分批加倉。', '比率が 1.1 以上から 1.0 未満に戻る：パニックが収まり価格が下げ止まったら、分割で買い増し。', 'Ratio back below 1.0 from 1.1 or more: panic fading and prices stabilising, a time to add in stages.'], ['比率剛過 1.0', '比率が 1.0 を超えたばかり', 'Ratio just crossed 1.0'], ['比率過 1.0 已超過 5 天', '比率の 1.0 超えが 5 日以上', 'Ratio above 1.0 for over 5 days'],
  ['比率未過 1.0', '比率は 1.0 以下', 'Ratio not above 1.0'], ['VIX 快速衝破 25', 'VIX が急に 25 突破', 'VIX quickly broke 25'], ['VIX 在 25 以上，但不是一週內急升', 'VIX は 25 以上だが 1 週間での急騰ではない', 'VIX above 25, but not a one-week spike'],
  ['VIX 未破 25', 'VIX は 25 未満', 'VIX below 25'], ['組合 Beta ', 'ポートフォリオ β ', 'Portfolio beta '], [' 天（需 ≥ 15）', ' 日（15 以上が必要）', ' days (needs ≥ 15)'],
  ['近 30 天最高 ', '直近 30 日の最高 ', '30-day high '], ['（需 ≥ 1.10）', '（1.10 以上が必要）', ' (needs ≥ 1.10)'], ['比率在 1.0 以下', '比率は 1.0 未満', 'Ratio below 1.0'],
  ['比率仍在 1.0 以上', '比率はまだ 1.0 以上', 'Ratio still at or above 1.0'], ['VIX 高於 22，偏高', 'VIX が 22 超え、高め', 'VIX above 22: elevated'], ['事件提醒：VIX9D ÷ VIX ', 'イベント注意：VIX9D ÷ VIX ', 'Event alert: VIX9D ÷ VIX '],
  ['，短期壓力偏高', '、短期の圧力が高め', ', near-term stress elevated'], ['歷史資料不足 30 天，④⑤ 僅供參考', '履歴が 30 日未満のため ④⑤ は参考程度', 'Under 30 days of history: ④⑤ are indicative only'], ['比率 > 1.0 連續天數：', '比率 > 1.0 の連続日数：', 'Days in a row with ratio > 1.0: '],
  [' 天 · 近 30 天最高：', ' 日 · 直近 30 日の最高：', ' · 30-day high: '], ['比率 ', '比率 ', 'Ratio '], ['連續 ', '連続 ', 'Streak '],
  ['平靜', '平穏', 'Calm'], ['偏緊', 'やや緊張', 'Tense'], ['倒掛', '逆転', 'Inverted'],
  ['恐慌', 'パニック', 'Panic'], ['VIX 指數期限結構', 'VIX 指数の期間構造', 'VIX index term structure'], ['9 天 → 1 年', '9 日 → 1 年', '9 days → 1 year'],
  ['VIX 期貨期限結構', 'VIX 先物の期間構造', 'VIX futures term structure'], [' 結算', ' 清算値', ' settlement'], [' · 虛線 ', ' · 破線 ', ' · dashed '],
  ['暫無結算資料', '清算値なし', 'No settlement data'], ['指數報價暫時不完整。', '指数の価格が一時的にそろっていません。', 'Index quotes are incomplete for now.'], ['期貨結算暫時讀不到。', '先物の清算値を一時的に取得できません。', 'Futures settlements are unavailable for now.'],
  ['九天高於一個月：近端有事件壓力。', '9 日が 1 か月より高い：短期にイベントの圧力。', 'Nine-day above one-month: near-term event stress. '], ['九天低於一個月：近端沒有特別的事件壓力。', '9 日が 1 か月より低い：短期に目立つイベント圧力なし。', 'Nine-day below one-month: no particular near-term event stress. '], ['一個月高於三個月：期限結構倒掛。', '1 か月が 3 か月より高い：期間構造が逆転。', 'One-month above three-month: the term structure is inverted. '],
  ['一個月以後一路往上，仍是正價差。', '1 か月以降は右肩上がりで、まだコンタンゴ。', 'Rising from one month out: still in contango. '], ['三個月高於一個月，仍是正價差。', '3 か月が 1 か月より高く、まだコンタンゴ。', 'Three-month above one-month: still in contango. '], ['：近月倒掛。', '：期近が逆転。', ': front months inverted. '],
  ['：近月正價差。', '：期近はコンタンゴ。', ': front months in contango. '], ['之後逐月往上。', '以降は月ごとに上昇。', 'Rising month by month after that.'], [' 到期 · ', ' 満期 · ', ' expiry · '],
  ['影片的「比率」· ', '動画の「比率」· ', 'The video\'s ratio · '], ['> 1：近端事件壓力', '> 1：短期のイベント圧力', '> 1: near-term event stress'], ['近月期貨價差（2 ÷ 1 − 1）', '期近先物スプレッド（2 ÷ 1 − 1）', 'Front futures spread (2 ÷ 1 − 1)'],
  ['負值＝近月倒掛', 'マイナス＝期近が逆転', 'Negative = front months inverted'], ['比率近 1 年', '比率の直近 1 年', 'Ratio, last year'], ['最高 ', '最高 ', 'High '], [' · 虛線為 1.0', ' · 破線は 1.0', ' · dashed line is 1.0'],
  ['歷史資料不足', '履歴データ不足', 'Not enough history'], ['基本面參考', 'ファンダメンタルズ参考', 'Fundamentals'], ['看盈餘預估有沒有跟著走弱', '利益予想も弱まっていないか確認', 'Check whether earnings estimates are weakening too'],
  ['S&P 500 前瞻營收、盈餘、利潤率', 'S&P 500 予想売上高・利益・利益率', 'S&P 500 forward revenues, earnings, margins'], ['S&P／MSCI 前瞻盈餘', 'S&P／MSCI 予想利益', 'S&P / MSCI forward earnings'], ['營業 EPS：前瞻與實際', '営業 EPS：予想と実績', 'Operating EPS: forward and actual'],
  ['EPS 預估（每週分析師共識）', 'EPS 予想（週次のアナリスト・コンセンサス）', 'EPS estimates (weekly analyst consensus)'], ['前瞻與年度營業利潤率', '予想と年間の営業利益率', 'Forward and annual operating margins'], ['S&P 500 營業 EPS（逐年共識預估）', 'S&P 500 営業 EPS（年ごとのコンセンサス予想）', 'S&P 500 operating EPS (annual consensus estimates)'],
  ['前瞻盈餘：S&P 500、S&P 493 與七巨頭', '予想利益：S&P 500、S&P 493、マグニフィセント 7', 'Forward earnings: S&P 500, S&P 493 and the Magnificent 7'], ['打開圖表', 'チャートを開く', 'Open charts'], ['打開最新一期 PDF', '最新号の PDF を開く', 'Open the latest PDF'],
  [' · 上一期', ' · 前号', ' · previous issue'], ['前瞻 12 個月本益比', '予想 12 か月 PER', 'Forward 12-month P/E'], ['5 年均 ', '5 年平均 ', '5-yr avg '],
  [' · 10 年均 ', ' · 10 年平均 ', ' · 10-yr avg '], [' EPS 成長預估', ' EPS 成長予想', ' EPS growth estimate'], [' 預估 ', ' 予想 ', ' est. '],
  [' 盈餘優於預期', ' 予想を上回った企業', ' beat EPS estimates'], ['已公布 ', '発表済み ', 'Reported: '], ['% 公司', '% の企業', '% of companies'],
  ['預估 EPS 成長', '予想 EPS 成長', 'estimated EPS growth'], ['綜合 EPS 成長', '実績＋予想の EPS 成長', 'blended EPS growth'], [' EPS 財測', ' EPS ガイダンス', ' EPS guidance'],
  ['負面 / 正面 家數', '下方 / 上方の社数', 'negative / positive'], ['這週的報告暫時讀不到，請直接打開 PDF。', '今週のレポートを一時的に読めません。PDF を直接開いてください。', 'This week\'s report can\'t be read right now; open the PDF directly.'], ['正在讀取本週 FactSet 報告…', '今週の FactSet レポートを読み込み中…', 'Reading this week\'s FactSet report…'],
  ['Yardeni 的條款不允許轉貼或嵌入圖表，所以這裡只放連結和要看的圖號。FactSet 的數字每週從最新一期 PDF 自動讀出。', 'Yardeni の規約ではチャートの転載や埋め込みができないため、リンクと見るべき図番号だけを載せています。FactSet の数字は毎週最新号の PDF から自動で読み取ります。', 'Yardeni\'s terms don\'t allow charts to be reposted or embedded, so only the links and chart numbers are here. FactSet\'s figures are read automatically from the latest PDF every week.'], ['資料：Cboe 編製的 VIX 各期限指數，經 Yahoo Finance 的延遲報價（約 15 分鐘）與每日收盤，Yahoo 讀不到時 VIX 與 VIX3M 改用 FRED 的每日收盤；VX 期貨用 Cboe 的每日結算。只是定調參考，不是買賣建議。', 'データ：Cboe が算出する各期間の VIX 指数（Yahoo Finance の遅延価格（約 15 分）と日次終値。Yahoo を取得できないときは VIX と VIX3M に FRED の日次終値を使用）と、Cboe の VX 先物の日次清算値。基調の参考であり、売買の推奨ではありません。', 'Data: Cboe\'s VIX indices across maturities, via Yahoo Finance delayed quotes (about 15 minutes) and daily closes, with FRED\'s daily closes for VIX and VIX3M when Yahoo can\'t be read; VX futures use Cboe\'s daily settlements. A guide to the overall tone, not a recommendation to buy or sell.'], ['比率＝VIX ÷ VIX3M（Cboe 編製的指數，經 Yahoo Finance 的延遲報價與每日收盤）。① 平靜：VIX < 16 且比率 < 0.90。② 正常偏緊張：VIX 16–22 且比率 0.90–1.00，其他比率在 1.0 以下的組合也歸這裡（VIX 高於 22 標「偏高」）。③ 近端恐慌開始：比率今天高於 1.0、前 5 個交易日內曾在 1.0 以下，且 VIX 今天 ≥ 25、5 個交易日前 < 20。④ 持續倒掛：比率連續 15 個交易日高於 1.0。⑤ 恐慌消退：近 30 個交易日比率最高到 1.10 以上，今天回到 1.0 以下。比率在 1.0 以上但不符合 ③④ 時標「倒掛觀察」。只用來定調風險和倉位，不是買賣訊號。期貨曲線用 Cboe 的 VX 每月合約結算價；基本面參考的 FactSet 數字每週從最新一期 Earnings Insight PDF 自動讀出，Yardeni 只放連結。', '比率＝VIX ÷ VIX3M（Cboe が算出する指数。Yahoo Finance の遅延価格と日次終値）。① 平穏：VIX < 16 かつ比率 < 0.90。② 平常（やや緊張）：VIX 16–22 かつ比率 0.90–1.00。比率が 1.0 未満のその他の組み合わせもここ（VIX が 22 超えなら「高め」）。③ 短期パニックの始まり：比率が今日 1.0 超で、直前 5 営業日のどこかで 1.0 以下、かつ VIX が今日 25 以上で 5 営業日前は 20 未満。④ 逆転が継続：比率が 15 営業日連続で 1.0 超。⑤ パニック収束：直近 30 営業日で比率が 1.10 以上に達し、今日 1.0 未満に戻った。比率が 1.0 以上で ③④ に当てはまらないときは「逆転を観察」。リスクとポジションの基調を決めるためのもので、売買シグナルではありません。先物カーブは Cboe の VX 月限の清算値。ファンダメンタルズ参考の FactSet の数字は毎週最新の Earnings Insight PDF から自動で読み取り、Yardeni はリンクのみ。', 'Ratio = VIX ÷ VIX3M (Cboe\'s indices, via Yahoo Finance delayed quotes and daily closes). ① Calm: VIX < 16 and ratio < 0.90. ② Normal, slightly tense: VIX 16–22 and ratio 0.90–1.00, plus every other mix with the ratio below 1.0 (marked “elevated” when VIX is above 22). ③ Near-term panic starting: ratio above 1.0 today, at or below 1.0 on one of the previous 5 trading days, and VIX ≥ 25 today but < 20 five trading days ago. ④ Lasting inversion: ratio above 1.0 for 15 trading days in a row. ⑤ Panic fading: the ratio reached 1.10 or more within the last 30 trading days and is back below 1.0 today. Ratio at or above 1.0 without ③ or ④ is shown as “inversion watch”. It sets the tone for risk and position size; it is not a trading signal. The futures curve uses Cboe\'s monthly VX settlements; FactSet\'s figures in Fundamentals are read automatically each week from the latest Earnings Insight PDF, and Yardeni is linked only.'],
];

const column: Record<Language, 0 | 1 | 2> = { 'zh-TW': 0, 'ja-JP': 1, en: 2 };
const pairCache = new Map<Language, ReadonlyArray<readonly [string, string]>>();

/** Chinese → another language, longest source first so phrases win over their parts. */
function pairsFor(to: Language) {
  const cached = pairCache.get(to);
  if (cached) return cached;
  const seen = new Set<string>();
  const pairs = translations.flatMap((entry) => {
    const source = entry[0];
    const target = entry[column[to]];
    // A pair whose result contains its own source would match again on every pass and make the text flicker.
    if (!source || !target || seen.has(source) || target.includes(source)) return [];
    seen.add(source);
    return [[source, target] as const];
  }).sort((a, b) => b[0].length - a[0].length);
  pairCache.set(to, pairs);
  return pairs;
}

/** Everything the interface can say in the language it shows now: the characters its fonts must have ready. */
export function interfaceText() {
  const saved = window.localStorage.getItem(storageKey);
  const shown = column[isLanguage(saved) ? saved : 'zh-TW'];
  return translations.map((entry) => entry[shown] ?? '').join('');
}

const skipElement = (element: Element | null) => !element || Boolean(element.closest('[data-i18n-skip],script,style,textarea,[contenteditable="true"]'));

function translateValue(value: string, pairs: ReadonlyArray<readonly [string, string]>) {
  return pairs.reduce((next, [source, target]) => next.includes(source) ? next.replaceAll(source, target) : next, value);
}

/**
 * What each translated text node or attribute said before translation, and what was written over it.
 * A switch starts again from the original instead of translating a translation, so English text
 * that was on the page all along (such as the "Holdings" eyebrow) is never turned into Chinese.
 */
const originals = new WeakMap<Node, { source: string; written: string }>();
const attributeOriginals = new WeakMap<Element, Map<string, { source: string; written: string }>>();

/** New text for a value: from its recorded original while our last write is still in place. */
function retranslate(current: string, record: { source: string; written: string } | undefined, language: Language) {
  const source = record && record.written === current ? record.source : current;
  return { source, next: language === 'zh-TW' ? source : translateValue(source, pairsFor(language)) };
}

const translatedAttributes = ['placeholder', 'aria-label', 'title', 'data-label'] as const;

function translateText(node: Text, language: Language) {
  const current = node.nodeValue ?? '';
  if (skipElement(node.parentElement) || !current.trim()) return;
  const { source, next } = retranslate(current, originals.get(node), language);
  if (next === source) originals.delete(node);
  else originals.set(node, { source, written: next });
  if (next !== current) node.nodeValue = next;
}

function translateAttributes(element: Element, language: Language) {
  if (skipElement(element)) return;
  translatedAttributes.forEach((attribute) => {
    const current = element.getAttribute(attribute);
    if (!current) return;
    const records = attributeOriginals.get(element);
    const { source, next } = retranslate(current, records?.get(attribute), language);
    if (next === source) records?.delete(attribute);
    else if (records) records.set(attribute, { source, written: next });
    else attributeOriginals.set(element, new Map([[attribute, { source, written: next }]]));
    if (next !== current) element.setAttribute(attribute, next);
  });
}

/** Every text node and translated attribute under `root` (the whole page on a language switch). */
function translateRoot(root: Element, language: Language) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  nodes.forEach((node) => translateText(node, language));
  [root, ...root.querySelectorAll('*')].forEach((element) => translateAttributes(element, language));
}

const globe = <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9s1.3-6.4 3.9-9Z" /></svg>;
const chevron = <svg className="language-picker-chevron" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>;
const check = <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;

/** Interface language, as a pill that folds open into an iOS-style menu of 中文／日本語／English. */
export default function LanguageSwitcher() {
  const [language, setLanguage] = useState<Language>('zh-TW');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const translated = useRef(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(storageKey);
    if (isLanguage(saved) && saved !== 'zh-TW') queueMicrotask(() => setLanguage(saved));
  }, []);

  // Written only when a language is chosen, never while starting: until the saved one is read this shows Chinese, and in the
  // desktop app the whole thing is mounted a second time right after.
  const keep = (next: Language) => { window.localStorage.setItem(storageKey, next); setLanguage(next); };

  // The desktop app's 「⋯」 menu chooses the language from outside.
  useEffect(() => {
    const pick = (event: Event) => { const next = (event as CustomEvent).detail; if (isLanguage(next)) keep(next); };
    window.addEventListener('optionflow-language', pick);
    return () => window.removeEventListener('optionflow-language', pick);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    // The page is written in Chinese: showing that takes one walk, to put back what was translated, and none after it.
    if (language === 'zh-TW') {
      if (translated.current) translateRoot(document.body, language);
      translated.current = false;
      return undefined;
    }
    // Any other language: the whole page once; after that only what changes (lib/i18n-changes.ts), on the next frame.
    translated.current = true;
    translateRoot(document.body, language);
    let frame = 0;
    const pending = createPendingChanges<Node>();
    const apply = () => {
      frame = 0;
      const changed = pending.take();
      if (changed.whole) translateRoot(document.body, language);
      else {
        changed.texts.forEach((node) => translateText(node as Text, language));
        changed.subtrees.forEach((node) => translateRoot(node as Element, language));
        changed.attributes.forEach((node) => translateAttributes(node as Element, language));
      }
      // The writes above are changes too; they are already translated, so they are not read again.
      observer.takeRecords();
    };
    const observer = new MutationObserver((records) => {
      pending.add(records);
      if (!frame) frame = window.requestAnimationFrame(apply);
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: [...translatedAttributes] });
    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [language]);

  // Folds closed on a tap outside, like an iOS menu.
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    const current = languages.findIndex((item) => item.id === language);
    window.requestAnimationFrame(() => itemRefs.current[current]?.focus());
    return () => document.removeEventListener('pointerdown', outside);
  }, [language, open]);

  const choose = (next: Language) => {
    keep(next);
    setOpen(false);
    toggleRef.current?.focus();
  };

  const onMenuKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = itemRefs.current.filter((item): item is HTMLButtonElement => Boolean(item));
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); toggleRef.current?.focus(); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); items[(index + 1) % items.length]?.focus(); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); items[(index - 1 + items.length) % items.length]?.focus(); }
    else if (event.key === 'Tab') setOpen(false);
  };

  const current = languages.find((item) => item.id === language) ?? languages[0];
  return <div ref={rootRef} className={`language-picker${open ? ' is-open' : ''}`} data-i18n-skip>
    <button ref={toggleRef} type="button" className="language-picker-toggle" aria-haspopup="menu" aria-expanded={open} aria-label={`介面語言 · Language：${current.label}`} onClick={() => setOpen((value) => !value)}>
      {globe}<span>{current.label}</span>{chevron}
    </button>
    <div className="language-picker-menu" role="menu" aria-label="介面語言 · Language" aria-hidden={!open} inert={!open} onKeyDown={onMenuKey}>
      {languages.map((item, index) => <button key={item.id} ref={(node) => { itemRefs.current[index] = node; }} type="button" role="menuitemradio" aria-checked={item.id === language} tabIndex={open ? 0 : -1} lang={item.id} onClick={() => choose(item.id)}>
        <span>{item.label}</span>{item.id === language && check}
      </button>)}
    </div>
  </div>;
}
