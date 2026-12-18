# 官網源檔

- `template.html` — 版面模板，文字用 `{{token}}`
- `strings.py` — 八個語言嘅文案
- `webbook.py` — 首頁「網頁預約」區塊：講明客人唔使裝 App、逐步教點用（8 語）。文案要跟 `/b/index.html` 實際行為；`/b/` 改咗就要跟住改
- `shoot_webbook.py` — 重影「網頁預約」區塊嘅截圖（示範店嘅真實 `/b/` 頁面，唔會提交預約）
- `about.py` — 「關於我們」頁（/about/、/ja/about/ …，8 語）：團隊口吻、公司理念、堅持、時間線。只寫核實過嘅事實，唔出個人名
- `social.py` — 首頁「社交平台」區塊＋footer 社交圖示：帳號清單、8 語文案、品牌 glyph（Simple Icons，CC0，黑色單色）。加減帳號改 `ACCOUNTS`
- `seo.py` — 公開頁面 canonical、Open Graph／Twitter 分享標記、JSON-LD、sitemap 及 robots；品牌資料沿用 `social.py` 嘅帳號清單
- `landing/seo-llms.txt` — `docs/llms.txt` 嘅來源；產品事實及頁面連結須同公開網站一致。Google AI 搜尋並不要求此檔案，不能代替一般 SEO。
- `render.py` — 生成器：`PYTHONDONTWRITEBYTECODE=1 python3 docs/_src/render.py`（repo 根目錄執行）會重建公開頁面、網站地圖及 noindex 設計方案

共用骨架用 `strings.py` 同 `template.html`。正式首頁另用下列 `landing/` 檔案，修改後要完整重建。
「關於我們」嘅搜尋摘要獨立放喺 `about.py` 嘅 `desc`；唔好直接用整段 `lead`。
首頁及關於頁嘅搜尋摘要、分享標題同 JSON-LD 都由同一份文案生成。
私隱政策及條款保留獨立 HTML；修改時保留預設可見嘅英文內容，避免 JavaScript 未載入時頁面空白。
`docs/google2e26d24906c57931.html` 係 Google Search Console 擁有權驗證檔；驗證成功後亦要保留，唔加入 sitemap。
內容跟 `BOOKINGYOU-TEMP/投資者簡報-INVESTOR-DECK/2026-09-14/BookingYou-投資者簡介-繁中.pptx`，
但唔公開市場數字、經營數字，亦冇簡報第 11–14 頁（進度、定位、團隊、融資需求）。

## 新版中文及日文首頁

`landing/template.html` 是完整共用版面及互動程式的來源；中文預設文字在模板，翻譯及覆寫在 `landing/seo-copy.json`。正式首頁的搜尋標題、摘要、主標文字及語言選項在 `landing/search.py` 的 HOME。`landing/seo-v11.css` 補充響應式樣式，`landing/seo-runtime.js` 處理語言路由。

完整生成前需要安裝 `python3 -m pip install -r docs/_src/landing/requirements.txt`。執行原有 `python3 docs/_src/render.py` 會先更新八語共用頁面，再生成新版中文及日文首頁。只修改新版時亦可執行 `python3 docs/_src/landing/build.py`。兩個入口均可重複執行。輸出 CSS/JS 使用內容雜湊檔名；正式首頁不含預覽標籤或 noindex。

相片和裝置素材在 `docs/preview-assets/`（沿用預覽階段檔名），App 截圖在 `docs/app-screens/`。`landing/assets.json` 管理品牌、商店徽章等資源路徑。修改互動程式後請執行 `node --check`，並驗證手機版、語言切換、圖片放大及裝置畫面切換。

## 行業專頁

`industry_guides/content.py` 維護五個重點行業的繁中及日文專頁內容；`style.css` 為共用響應式樣式。每頁包含獨立痛點、服務設定例子、客人與商戶流程及 FAQ。服務時間是示例，不能寫成標準或自動排程承諾。

完整 `render.py` 會生成 40 個專頁及 8 個行業總覽。`industry_guides/scope.py` 提供行業分組同排期例子。新增行業時，同步更新首頁 `landing/build.py` 的卡片路由。執行 `python3 docs/_src/industry_guides/validate.py` 檢查路由、SEO、圖片、內容及語言配對。

## 內容閱讀次序（2026-10-07 首頁精簡）

八語首頁由 `landing/compact_home.py` 整合成九個主要部分：品牌首屏 → 五個重點行業 → 六項核心功能 → App 畫面 → 網頁預約 → 收費 → 七條 FAQ → 宣傳及社交內容 → 三步開始／下載。下載區放在所有內容之後、Footer 之前。主選單依序為行業指南、功能介紹、App 畫面、FB／IG 帖文、收費、FAQ；關於頁入口仍在頁尾。

原有重複功能介紹合併到六張功能卡；改期及確認規則以原生 `details` 展開。完整十二個行業分組、122 個服務例子移到八語行業總覽，重點行業的客人與商戶流程保留於各自專頁。首頁移除靜態 UPDATE 和重複長篇產品簡介；Pro 只保留未推出、定價未定的簡短狀態。

`landing/compact-home.css` 處理整合版面，`compact-home.js` 處理三個內容頁籤、鍵盤選擇及舊錨點。全部 140 張貼文、三張宣傳海報及官方社交入口保留；貼文初次顯示六張，可按語言篩選及逐次增加。獨立 U 仔介紹段已移除。App 畫廊的客人／商戶切換保留，多裝置展示移到開始使用區的展開內容。

行業專頁依序為情境介紹 → 痛點 → 客人預約 → 商戶處理 → 服務設定例子 → FAQ → 其他行業 → 下載。修改順序時保留原有錨點與圖片尺寸。

首頁與行業專頁的主題底框、放大字級及手機規則共用 `landing/section-titles.css`；兩個生成器均會載入並更新 CSS 雜湊。

## 八語言新版（2026-10-07）

八語版包括 8 個首頁、8 個行業總覽、40 個行業專頁及 8 個關於頁。使用 `python3 docs/_src/render.py` 一次重建全部語言。

- `landing/localization.py` 集中管理語言代碼、URL、官方下載徽章、原有網頁預約截圖及語言選單。
- `landing/locales/{en,zh-CN,ko,ms,th,vi}.json` 包含新版精確文字對照及五篇完整行業指南。更新來源文案時同步更新六種翻譯，不能留空或回退中文。
- `landing/build.py` 維護繁中／日文共用版面；`build_remaining()` 以繁中結構生成其餘六語，靜態 HTML 及互動 JS 都替換成同一份翻譯。JS 使用完整已知字串替換，不使用正則表達式解析 JavaScript。
- 原有 App 截圖、裝置展示及社交素材保留原圖文字；新語言頁面附說明。網頁預約教學使用各自現有語言截圖，徽章使用官方各語言檔案。
- 語言切換保留首頁章節，行業專頁切換保留相同行業。所有專頁都有八語言 hreflang 及 x-default。

驗證：`python3 docs/_src/landing/validate_locales.py` 及 `python3 docs/_src/industry_guides/validate.py`。另以 Node 檢查生成的 JS，瀏覽器確認八語切換、手機排版、內容頁籤、貼文篩選、圖片放大及滾動標頭。正式發佈前仍需批准；本機預覽另加 noindex。


### Homepage industry photo carousel

`landing/hero_carousel.py` defines six photos (existing salon + five generated
industry scenes) and all eight locales. `hero-carousel.js` rotates every five
seconds with an 850 ms opacity transition and decodes each next image before
showing it. Previous/next manually pause, keyboard focus pauses, and the play
button resumes. The name/control strip is visually hidden during ordinary
browsing and revealed only when its controls receive keyboard focus, preserving
accessible pause/resume without cluttering the hero. Reduced-motion preference
starts paused and disables fades;
background tabs and an offscreen photo suspend the timer. Without JavaScript,
the original salon photo remains and controls stay hidden. A failed image keeps
the current image visible and retries later. Photos use `object-fit: cover`.

Five project-owned WebP assets live in `docs/assets/hero-industries/` (900 × 900,
about 288 KB combined). They are fictional AI-generated scenes, described as
such in localized alt text. Generation used built-in imagegen; prompt manifest:
`output/bookingyou-hero-carousel-prompts.json` in the parent AI workspace.
Rebuild with the existing `render.py`; this work remains a local draft.


## BookingYou 應用系列

`app_suite/content.py` 維護共同產品資料、方案價格、港繁及英文文案。`app_suite/locales/` 維護其餘 13 種語言，生成時會驗證翻譯欄位及項目數。`app_suite/page.html` 為共用模板。完整 `render.py` 會生成 15 語應用系列頁、首頁導覽入口及 sitemap。單獨重建系列頁可從 `docs/_src` 執行 `python3 -B -m app_suite.build`。

BOOKING-POS 官方 Icon 及繁中／英文截圖原檔位於 `docs/apps/assets/`。互動示範位於 `docs/demo/`。其他語言頁引用現有原圖並標明截圖語言。BookingYou 使用 `docs/assets/webbook/` 內的官方網頁預約截圖。下載連結依正式發佈狀態更新。

## 搜尋及內容驗證（2026-12-18）

- `booking_guide/copy.py`、`build.py` 及 `guide.css` 生成八語 `qr-booking/` 教學。核對商戶公開網址、顧客私人連結及網頁申請的確認流程。教學使用現有示範店截圖。
- `app_suite/metadata.py` 配合系列頁文案，生成兩款 App 的結構化資料。月費及年費表與 `llms.txt` 共用 `app_suite/content.py` 的 PLANS。不要加入未核實的評分或跨 App 同步功能。
- 八語首頁、關於、行業總覽、五個行業專頁、收費說明及 QR 教學共 80 頁。連同 15 個系列頁及 2 個法律頁，網站地圖共 97 個網址。分開表述八語官網、網頁預約的 15 個語言選項，以及各安裝版本在 App 內可用的語言。
- 完整重建後執行 `python3 -B docs/_src/validate_search.py`。它會離線檢查網站地圖、語言對應、搜尋引擎存取設定、標題與摘要、結構化資料、站內連結、圖片及頁內錨點。舊有兩組語言與行業測試也要執行。
- 預覽圖由 Pillow 按原圖生成，小圖使用 srcset，放大時繼續使用原圖。執行兩次完整建置後應沒有新差異。正式收錄進度要另查 Google Search Console 及 Bing Webmaster Tools。
- `merchant/copy.json` 用於八語收費及預約規則，`examples.json` 提供每個行業的示例。時間及名額均是假設例子。名額試算只在瀏覽器運行，不讀寫預約，亦不代替每次申請的人數及審批限制。改動後執行 `python3 -B docs/_src/merchant/validate.py`。
