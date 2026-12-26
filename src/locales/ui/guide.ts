/**
 * 指南页的界面文案（中文原文为键）。
 * 简体中文只登记 "#指南说明"（其余键原样返回中文键名）。
 */
const zhCn: Record<string, string> = {
  "#指南说明":
    "站内各工具的使用顺序与要点：导入角色快照 → 战斗模拟／优化器 → 队列与多轮结果，以及刷图推荐、设置与常见问题。"
}

const zhTw: Record<string, string> = {
  "指南": "指南",
  "#指南说明":
    "站內各工具的使用順序與要點：匯入角色快照 → 戰鬥模擬／優化器 → 佇列與多輪結果，以及刷圖推薦、設定與常見問題。",
  "站内工具使用指南": "站內工具使用指南",
  "从导入角色快照开始，按推荐顺序了解战斗模拟、优化器、队列与多轮结果，其余章节可按需查阅。":
    "從匯入角色快照開始，依推薦順序了解戰鬥模擬、優化器、佇列與多輪結果，其餘章節可依需要查閱。",
  "推荐阅读顺序": "推薦閱讀順序",
  "首次使用 → 战斗模拟 → 优化器 → 队列与多轮结果；其余章节可按需查阅。":
    "首次使用 → 戰鬥模擬 → 優化器 → 佇列與多輪結果；其餘章節可依需要查閱。",
  "目录": "目錄",
  "快速开始": "快速開始",
  "开始之前": "開始之前",
  "导入角色快照": "匯入角色快照",
  "站内所有工具共用同一份角色快照：装备、技能、食物饮料、房间与等级都来自它。先在战斗模拟页导入角色，或使用油猴脚本从游戏页一键读取。":
    "站內所有工具共用同一份角色快照：裝備、技能、食物飲料、房間與等級都來自它。先在戰鬥模擬頁匯入角色，或使用油猴腳本從遊戲頁一鍵讀取。",
  "在「战斗模拟」页的导入入口导入当前角色；组队模拟时一并导入队友快照。":
    "在「戰鬥模擬」頁的匯入入口匯入目前角色；組隊模擬時一併匯入隊友快照。",
  "导入成功后，各工具页会显示已导入状态，可直接开始计算。":
    "匯入成功後，各工具頁會顯示已匯入狀態，可直接開始計算。",
  "强化模拟、生活技能页按其页面提示单独导入；刷新后如提示未导入，重新导入一次即可。":
    "強化模擬、生活技能頁依其頁面提示單獨匯入；重新整理後如提示未匯入，重新匯入一次即可。",
  "打开战斗模拟": "開啟戰鬥模擬",
  "核心流程": "核心流程",
  "战斗模拟": "戰鬥模擬",
  "在战斗模拟页选择区域或地下城与难度，按需调整配装、技能与触发器，然后运行模拟查看 DPS、收益、经验与死亡等指标。":
    "在戰鬥模擬頁選擇區域或地下城與難度，依需要調整配裝、技能與觸發器，然後執行模擬查看 DPS、收益、經驗與死亡等指標。",
  "设置目标": "設定目標",
  "选择单个区域或批量范围、难度与模拟时长；批量范围适合横向比较多个区域。":
    "選擇單一區域或批次範圍、難度與模擬時長；批次範圍適合橫向比較多個區域。",
  "调整配装与触发器": "調整配裝與觸發器",
  "可套用配装或逐项调整食物、饮品、技能，并编辑技能触发器覆盖。":
    "可套用配裝或逐項調整食物、飲品、技能，並編輯技能觸發器覆蓋。",
  "查看结果": "檢視結果",
  "运行后查看关键指标与完整结果明细；结果可作为后续优化的依据。":
    "執行後查看關鍵指標與完整結果明細；結果可作為後續優化的依據。",
  "提升建议": "提升建議",
  "优化器": "優化器",
  "食物、预算、触发器三个优化器都基于当前角色快照与同一套战斗模拟引擎，给出可直接应用的建议。":
    "食物、預算、觸發器三個優化器都基於目前角色快照與同一套戰鬥模擬引擎，給出可直接套用的建議。",
  "食物优化器": "食物優化器",
  "在角色存活的前提下，寻找最省钱的食物组合。": "在角色存活的前提下，尋找最省錢的食物組合。",
  "预算优化器": "預算優化器",
  "在给定预算内，按性价比逐步挑选装备强化、技能书与房屋升级，并自动写回主角配置，可一键撤销。":
    "在給定預算內，依性價比逐步挑選裝備強化、技能書與房屋升級，並自動寫回主角設定，可一鍵撤銷。",
  "触发器优化器": "觸發器優化器",
  "为每个已佩戴技能搜索触发条件组合，配对模拟并用独立随机种子复验，只改主角触发器。":
    "為每個已佩戴技能搜尋觸發條件組合，配對模擬並用獨立隨機種子複驗，只改主角觸發器。",
  "应用与对比": "套用與對比",
  "应用方案会修改当前角色配置；之后可到队列页点「加入队列」，用多轮结果验证改动是否真的有收益。":
    "套用方案會修改目前角色設定；之後可到佇列頁點「加入佇列」，用多輪結果驗證改動是否真的有收益。",
  "打开食物优化器": "開啟食物優化器",
  "打开预算优化器": "開啟預算優化器",
  "打开触发器优化器": "開啟觸發器優化器",
  "方案比较": "方案比較",
  "队列与多轮结果": "佇列與多輪結果",
  "队列用于比较同一目标下的配装或技能变体：先记录基准，再让每个变体跑与基准相同轮数的配对模拟。":
    "佇列用於比較同一目標下的配裝或技能變體：先記錄基準，再讓每個變體跑與基準相同輪數的配對模擬。",
  "加入变体": "加入變體",
  "在队列页导入角色并选择目标场景，点击「设为基准」保存当前配置为基准。":
    "在佇列頁匯入角色並選擇目標場景，點擊「設為基準」儲存目前設定為基準。",
  "到优化器页面点「应用方案」（或在战斗模拟里修改配置），再回到队列页点「加入队列」。":
    "到優化器頁面點「套用方案」（或在戰鬥模擬裡修改設定），再回到佇列頁點「加入佇列」。",
  "运行队列": "執行佇列",
  "点击「运行队列」，页面会显示进度与上次运行状态。":
    "點擊「執行佇列」，頁面會顯示進度與上次執行狀態。",
  "阅读多轮结果": "閱讀多輪結果",
  "比较综合分、利润与经验变化、稳定性与成本，需要留档时可导出 Excel。":
    "比較綜合分、利潤與經驗變化、穩定性與成本，需要留檔時可匯出 Excel。",
  "比较装备收益时尽量一次只改一个因素；修改轮数后建议重新「设为基准」。":
    "比較裝備收益時盡量一次只改一個因素；修改輪數後建議重新「設為基準」。",
  "打开队列": "開啟佇列",
  "打开多轮结果": "開啟多輪結果",
  "目标筛选": "目標篩選",
  "刷图推荐": "刷圖推薦",
  "使用当前配装、加成与市场价格扫描范围内的区域与难度：先少量轮次粗排，再对排名靠前的目标追加多轮精算。":
    "使用目前配裝、加成與市場價格掃描範圍內的區域與難度：先少量輪次粗排，再對排名靠前的目標追加多輪精算。",
  "选择偏好与范围": "選擇偏好與範圍",
  "按需选择推荐偏好与扫描范围（单刷区域、星球区域等），并设置复核数量与轮次。":
    "依需要選擇推薦偏好與掃描範圍（單刷區域、星球區域等），並設定複核數量與輪次。",
  "查看推荐结果": "檢視推薦結果",
  "查看综合分、收益、经验、安全性与置信度，再把合适的目标带回战斗模拟验证。":
    "查看綜合分、收益、經驗、安全性與信心度，再把合適的目標帶回戰鬥模擬驗證。",
  "打开刷图推荐": "開啟刷圖推薦",
  "全局口径": "全域口徑",
  "设置": "設定",
  "设置页决定队列如何评分、用多少线程与轮次，以及收益计算使用哪类市场价格。":
    "設定頁決定佇列如何評分、用多少執行緒與輪次，以及收益計算使用哪類市場價格。",
  "评分模型": "評分模型",
  "性能、稳定、成本权重合计 100%，性能内部还可细分收益、经验、DPS 与击杀。":
    "效能、穩定、成本權重合計 100%，效能內部還可細分收益、經驗、DPS 與擊殺。",
  "执行与线程": "執行與執行緒",
  "并行更快、串行更省资源；并行线程上限也会影响批量模拟。":
    "並行更快、串行更省資源；並行執行緒上限也會影響批次模擬。",
  "采样与统计": "取樣與統計",
  "轮次由基准与队列项共用；中位数融合越高，越不易被极端轮次带偏。":
    "輪次由基準與佇列項共用；中位數融合越高，越不易被極端輪次帶偏。",
  "价格与装备预设": "價格與裝備預設",
  "可切换消耗品与掉落的取价口径、手动覆盖价格，并保存或恢复装备预设。":
    "可切換消耗品與掉落的取價口徑、手動覆蓋價格，並儲存或恢復裝備預設。",
  "打开设置": "開啟設定",
  "排障": "排障",
  "常见问题": "常見問題",
  "多数空状态或按钮不可用，是因为没有导入角色快照、尚未设置基准，或已有其他任务在运行。":
    "多數空狀態或按鈕不可用，是因為沒有匯入角色快照、尚未設定基準，或已有其他任務在執行。",
  "为什么「设为基准」或其他计算按钮不可用？": "為什麼「設為基準」或其他計算按鈕不可用？",
  "先确认已在战斗模拟页导入当前角色；再检查队列页是否已选择目标场景、运行范围是否为「单一目标」，以及是否有其他模拟或行情任务正在运行。":
    "先確認已在戰鬥模擬頁匯入目前角色；再檢查佇列頁是否已選擇目標場景、執行範圍是否為「單一目標」，以及是否有其他模擬或行情任務正在執行。",
  "为什么多轮结果没有排名？": "為什麼多輪結果沒有排名？",
  "需要先在队列页设置基准、至少加入一个变体，并完成一次运行；多轮结果不会读取战斗模拟页的单次结果。":
    "需要先在佇列頁設定基準、至少加入一個變體，並完成一次執行；多輪結果不會讀取戰鬥模擬頁的單次結果。",
  "为什么「加入队列」提示没有差异？": "為什麼「加入佇列」提示沒有差異？",
  "当前角色配置与基准完全一致。请先在某个优化器里点「应用方案」，或在战斗模拟里修改配置后再回来加入队列。":
    "目前角色設定與基準完全一致。請先在某個優化器裡點「套用方案」，或在戰鬥模擬裡修改設定後再回來加入佇列。",
  "刷新页面后设置或角色数据会丢失吗？": "重新整理頁面後設定或角色資料會遺失嗎？",
  "全局设置、价格与配装预设保存在本地浏览器存储中，刷新后保留；角色快照需要在战斗模拟页重新导入。":
    "全域設定、價格與配裝預設儲存在本機瀏覽器儲存中，重新整理後保留；角色快照需要在戰鬥模擬頁重新匯入。",
  "开始一次模拟": "開始一次模擬",
  "检查运行设置": "檢查執行設定",
  "利润排行": "利潤排行"
}

const en: Record<string, string> = {
  "指南": "Guide",
  "#指南说明":
    "Recommended order and key points for the tools on this site: import a character snapshot, combat simulation and optimizers, queue and multi-round results, plus run advisor, settings and FAQ.",
  "站内工具使用指南": "Site Tools User Guide",
  "从导入角色快照开始，按推荐顺序了解战斗模拟、优化器、队列与多轮结果，其余章节可按需查阅。":
    "Start with importing a character snapshot, then follow the recommended order through combat simulation, optimizers, and queue / multi-round results; read other sections as needed.",
  "推荐阅读顺序": "Recommended Order",
  "首次使用 → 战斗模拟 → 优化器 → 队列与多轮结果；其余章节可按需查阅。":
    "Getting started → Combat simulation → Optimizers → Queue and multi-round results; read other sections as needed.",
  "目录": "Contents",
  "快速开始": "Quick Start",
  "开始之前": "Before You Start",
  "导入角色快照": "Import Character Snapshot",
  "站内所有工具共用同一份角色快照：装备、技能、食物饮料、房间与等级都来自它。先在战斗模拟页导入角色，或使用油猴脚本从游戏页一键读取。":
    "All tools on this site share one character snapshot: gear, abilities, food and drinks, house rooms and levels all come from it. Import your character on the Combat Simulation page, or read it from the game page in one click with the userscript.",
  "在「战斗模拟」页的导入入口导入当前角色；组队模拟时一并导入队友快照。":
    "Import the current character from the import entry on the Combat Simulation page; for party simulation, import teammate snapshots too.",
  "导入成功后，各工具页会显示已导入状态，可直接开始计算。":
    "After a successful import, every tool page shows the imported state and you can start calculating right away.",
  "强化模拟、生活技能页按其页面提示单独导入；刷新后如提示未导入，重新导入一次即可。":
    "Enhancement and Skilling pages import their own data as prompted; if they say not imported after a refresh, import once more.",
  "打开战斗模拟": "Open Combat Simulation",
  "核心流程": "Core Flow",
  "战斗模拟": "Combat Simulation",
  "在战斗模拟页选择区域或地下城与难度，按需调整配装、技能与触发器，然后运行模拟查看 DPS、收益、经验与死亡等指标。":
    "On the Combat Simulation page, choose a zone or dungeon and difficulty, adjust the loadout, abilities and triggers as needed, then run the simulation to see DPS, profit, XP, deaths and more.",
  "设置目标": "Set Target",
  "选择单个区域或批量范围、难度与模拟时长；批量范围适合横向比较多个区域。":
    "Pick a single zone or a batch range, plus difficulty and simulated time; batch ranges are good for comparing several zones side by side.",
  "调整配装与触发器": "Adjust Loadout & Triggers",
  "可套用配装或逐项调整食物、饮品、技能，并编辑技能触发器覆盖。":
    "Apply a loadout or adjust food, drinks and abilities item by item, and edit ability trigger overrides.",
  "查看结果": "View Results",
  "运行后查看关键指标与完整结果明细；结果可作为后续优化的依据。":
    "After running, check key metrics and the full result breakdown; use them as the basis for further optimization.",
  "提升建议": "Optimization Tips",
  "优化器": "Optimizers",
  "食物、预算、触发器三个优化器都基于当前角色快照与同一套战斗模拟引擎，给出可直接应用的建议。":
    "The Food, Budget and Trigger optimizers all use the current character snapshot and the same combat engine to give directly applicable suggestions.",
  "食物优化器": "Food Optimizer",
  "在角色存活的前提下，寻找最省钱的食物组合。": "Finds the cheapest food combination that keeps the character alive.",
  "预算优化器": "Budget Optimizer",
  "在给定预算内，按性价比逐步挑选装备强化、技能书与房屋升级，并自动写回主角配置，可一键撤销。":
    "Within a given budget, picks gear enhancements, skill books and house upgrades step by step by value for money, writes the result back to the main character automatically, and can be reverted in one click.",
  "触发器优化器": "Trigger Optimizer",
  "为每个已佩戴技能搜索触发条件组合，配对模拟并用独立随机种子复验，只改主角触发器。":
    "Searches trigger condition combinations for each equipped ability, simulates them in pairs and re-verifies with independent seeds; only the main character's triggers change.",
  "应用与对比": "Apply & Compare",
  "应用方案会修改当前角色配置；之后可到队列页点「加入队列」，用多轮结果验证改动是否真的有收益。":
    "Applying a plan changes the current character build; then click “Add to queue” on the Queue page to verify the gain with multi-round results.",
  "打开食物优化器": "Open Food Optimizer",
  "打开预算优化器": "Open Budget Optimizer",
  "打开触发器优化器": "Open Trigger Optimizer",
  "方案比较": "Compare Variants",
  "队列与多轮结果": "Queue & Multi-round Results",
  "队列用于比较同一目标下的配装或技能变体：先记录基准，再让每个变体跑与基准相同轮数的配对模拟。":
    "The queue compares loadout or ability variants on the same target: record the baseline first, then simulate every variant over the same paired rounds as the baseline.",
  "加入变体": "Add Variant",
  "在队列页导入角色并选择目标场景，点击「设为基准」保存当前配置为基准。":
    "On the Queue page, import the character and pick the target, then click “Set baseline” to save the current build as the baseline.",
  "到优化器页面点「应用方案」（或在战斗模拟里修改配置），再回到队列页点「加入队列」。":
    "Apply a result on an optimizer page (or edit the build on the Combat Simulation page), then come back to the Queue page and click “Add to queue”.",
  "运行队列": "Run Queue",
  "点击「运行队列」，页面会显示进度与上次运行状态。":
    "Click “Run queue”; the page shows progress and the last run status.",
  "阅读多轮结果": "Read Results",
  "比较综合分、利润与经验变化、稳定性与成本，需要留档时可导出 Excel。":
    "Compare the overall score, profit and XP changes, stability and cost; export to Excel when you need a record.",
  "比较装备收益时尽量一次只改一个因素；修改轮数后建议重新「设为基准」。":
    "When comparing gear gains, change only one factor at a time; after changing rounds, click “Set baseline” again.",
  "打开队列": "Open Queue",
  "打开多轮结果": "Open Multi-round Results",
  "目标筛选": "Target Selection",
  "刷图推荐": "Run Advisor",
  "使用当前配装、加成与市场价格扫描范围内的区域与难度：先少量轮次粗排，再对排名靠前的目标追加多轮精算。":
    "Scans zones and difficulty tiers in range with your current loadout, buffs and market prices: a few quick rounds rank them first, then the top targets get more rounds of refinement.",
  "选择偏好与范围": "Choose Preset & Scope",
  "按需选择推荐偏好与扫描范围（单刷区域、星球区域等），并设置复核数量与轮次。":
    "Pick a recommendation preset and scan scope (solo zones, star zones, etc.), and set how many top targets and rounds to refine.",
  "查看推荐结果": "View Recommendations",
  "查看综合分、收益、经验、安全性与置信度，再把合适的目标带回战斗模拟验证。":
    "Check the overall score, profit, XP, safety and confidence, then bring suitable targets back to the combat simulator to verify.",
  "打开刷图推荐": "Open Run Advisor",
  "全局口径": "Global Settings",
  "设置": "Settings",
  "设置页决定队列如何评分、用多少线程与轮次，以及收益计算使用哪类市场价格。":
    "The Settings page decides how the queue scores, how many threads and rounds to use, and which market price type profit calculations use.",
  "评分模型": "Score Model",
  "性能、稳定、成本权重合计 100%，性能内部还可细分收益、经验、DPS 与击杀。":
    "Performance, stability and cost weights add up to 100%; performance can be further split into profit, XP, DPS and kills.",
  "执行与线程": "Execution & Workers",
  "并行更快、串行更省资源；并行线程上限也会影响批量模拟。":
    "Parallel is faster and serial uses fewer resources; the parallel worker limit also affects batch simulations.",
  "采样与统计": "Sampling & Stats",
  "轮次由基准与队列项共用；中位数融合越高，越不易被极端轮次带偏。":
    "Rounds are shared by the baseline and queue items; a higher median blend is less swayed by extreme rounds.",
  "价格与装备预设": "Prices & Equipment Presets",
  "可切换消耗品与掉落的取价口径、手动覆盖价格，并保存或恢复装备预设。":
    "Switch how consumables and drops are priced, manually override prices, and save or restore equipment presets.",
  "打开设置": "Open Settings",
  "排障": "Troubleshooting",
  "常见问题": "FAQ",
  "多数空状态或按钮不可用，是因为没有导入角色快照、尚未设置基准，或已有其他任务在运行。":
    "Most empty states or disabled buttons come from a missing character snapshot, no baseline yet, or another task already running.",
  "为什么「设为基准」或其他计算按钮不可用？": "Why is “Set baseline” or another calculate button disabled?",
  "先确认已在战斗模拟页导入当前角色；再检查队列页是否已选择目标场景、运行范围是否为「单一目标」，以及是否有其他模拟或行情任务正在运行。":
    "First confirm the current character is imported on the Combat Simulation page; then check that the Queue page has a target selected, the run scope is “single target”, and no other simulation or price task is running.",
  "为什么多轮结果没有排名？": "Why does Multi-round Results have no ranking?",
  "需要先在队列页设置基准、至少加入一个变体，并完成一次运行；多轮结果不会读取战斗模拟页的单次结果。":
    "Set the baseline on the Queue page, add at least one variant and finish a run first; Multi-round Results does not read single runs from the Combat Simulation page.",
  "为什么「加入队列」提示没有差异？": "Why does “Add to queue” say there is no difference?",
  "当前角色配置与基准完全一致。请先在某个优化器里点「应用方案」，或在战斗模拟里修改配置后再回来加入队列。":
    "The current build is identical to the baseline. Apply a result in an optimizer, or edit the build on the Combat Simulation page, then come back and add it to the queue.",
  "刷新页面后设置或角色数据会丢失吗？": "Will settings or character data be lost after a refresh?",
  "全局设置、价格与配装预设保存在本地浏览器存储中，刷新后保留；角色快照需要在战斗模拟页重新导入。":
    "Global settings, prices and equipment presets are kept in local browser storage and survive a refresh; character snapshots need to be re-imported on the Combat Simulation page.",
  "开始一次模拟": "Run a Simulation",
  "检查运行设置": "Check Run Settings"
}

const ja: Record<string, string> = {
  "指南": "ガイド",
  "#指南说明":
    "サイト内ツールの推奨手順と要点：キャラクタースナップショットの取り込み → 戦闘シミュレーション／オプティマイザー → キューと複数ラウンド結果、さらに周回おすすめ・設定・よくある質問。",
  "站内工具使用指南": "サイト内ツールガイド",
  "从导入角色快照开始，按推荐顺序了解战斗模拟、优化器、队列与多轮结果，其余章节可按需查阅。":
    "キャラクタースナップショットの取り込みから始め、推奨順に戦闘シミュレーション・オプティマイザー・キューと複数ラウンド結果を理解します。その他の章は必要に応じて参照してください。",
  "推荐阅读顺序": "おすすめの閲覧順",
  "首次使用 → 战斗模拟 → 优化器 → 队列与多轮结果；其余章节可按需查阅。":
    "初めて使う → 戦闘シミュレーション → オプティマイザー → キューと複数ラウンド結果。その他の章は必要に応じて。",
  "目录": "目次",
  "快速开始": "クイックスタート",
  "开始之前": "始める前に",
  "导入角色快照": "キャラクタースナップショットを取り込む",
  "站内所有工具共用同一份角色快照：装备、技能、食物饮料、房间与等级都来自它。先在战斗模拟页导入角色，或使用油猴脚本从游戏页一键读取。":
    "サイト内のすべてのツールは同じキャラクタースナップショットを共有します。装備・スキル・食事/飲み物・部屋・レベルはすべてそこから取得されます。まず戦闘シミュレーターページで読み込むか、ユーザースクリプトでゲームページからワンクリックで取得してください。",
  "在「战斗模拟」页的导入入口导入当前角色；组队模拟时一并导入队友快照。":
    "「戦闘シミュレーター」ページの取り込み口から現在のキャラクターを読み込みます。パーティシミュレーションでは仲間のスナップショットも同時に読み込みます。",
  "导入成功后，各工具页会显示已导入状态，可直接开始计算。":
    "取り込みに成功すると各ツールページに「読み込み済み」と表示され、すぐに計算を始められます。",
  "强化模拟、生活技能页按其页面提示单独导入；刷新后如提示未导入，重新导入一次即可。":
    "強化シミュレーターと生活スキルページは各ページの案内に従って個別に読み込みます。再読み込み後に未読み込みと表示されたら、もう一度読み込んでください。",
  "打开战斗模拟": "戦闘シミュレーターを開く",
  "核心流程": "基本の流れ",
  "战斗模拟": "戦闘シミュレーション",
  "在战斗模拟页选择区域或地下城与难度，按需调整配装、技能与触发器，然后运行模拟查看 DPS、收益、经验与死亡等指标。":
    "戦闘シミュレーターページでエリアまたはダンジョンと難易度を選び、必要に応じて装備・スキル・トリガーを調整して実行すると、DPS・収益・経験値・死亡数などを確認できます。",
  "设置目标": "目標を設定",
  "选择单个区域或批量范围、难度与模拟时长；批量范围适合横向比较多个区域。":
    "単一エリアまたは一括範囲、難易度、シミュレーション時間を選択します。一括範囲は複数エリアの横断比較に適しています。",
  "调整配装与触发器": "装備とトリガーを調整",
  "可套用配装或逐项调整食物、饮品、技能，并编辑技能触发器覆盖。":
    "装備構成を適用するか、食事・飲み物・スキルを個別に調整し、スキルトリガーの上書きも編集できます。",
  "查看结果": "結果を見る",
  "运行后查看关键指标与完整结果明细；结果可作为后续优化的依据。":
    "実行後に主要指標と詳細結果を確認します。結果は今後の最適化の判断材料になります。",
  "提升建议": "改善のヒント",
  "优化器": "オプティマイザー",
  "食物、预算、触发器三个优化器都基于当前角色快照与同一套战斗模拟引擎，给出可直接应用的建议。":
    "食事・予算・トリガーの 3 つのオプティマイザーは、現在のキャラクタースナップショットと同じ戦闘シミュレーションエンジンを使い、そのまま適用できる提案を返します。",
  "食物优化器": "食事オプティマイザー",
  "在角色存活的前提下，寻找最省钱的食物组合。": "キャラクターが生き残る前提で、最も安く済む食事構成を探します。",
  "预算优化器": "予算オプティマイザー",
  "在给定预算内，按性价比逐步挑选装备强化、技能书与房屋升级，并自动写回主角配置，可一键撤销。":
    "予算内で費用対効果の高い順に装備強化・スキルブック・家のアップグレードを 1 ステップずつ選び、結果をキャラクターへ自動で書き戻します。ワンクリックで取り消せます。",
  "触发器优化器": "トリガーオプティマイザー",
  "为每个已佩戴技能搜索触发条件组合，配对模拟并用独立随机种子复验，只改主角触发器。":
    "装備中の各スキルについてトリガー条件の組み合わせを探索し、ペアでシミュレーションして別シードで再検証します。変更するのはメインキャラクターのトリガーのみです。",
  "应用与对比": "適用と比較",
  "应用方案会修改当前角色配置；之后可到队列页点「加入队列」，用多轮结果验证改动是否真的有收益。":
    "プランを適用すると現在のキャラクター設定が変わります。その後キューページで「キューに追加」を押し、複数ラウンド結果で本当に効果があるか確認できます。",
  "打开食物优化器": "食事オプティマイザーを開く",
  "打开预算优化器": "予算オプティマイザーを開く",
  "打开触发器优化器": "トリガーオプティマイザーを開く",
  "方案比较": "プラン比較",
  "队列与多轮结果": "キューと複数ラウンド結果",
  "队列用于比较同一目标下的配装或技能变体：先记录基准，再让每个变体跑与基准相同轮数的配对模拟。":
    "キューは同じ目標での装備やスキルのバリエーションを比較する機能です。まずベースラインを記録し、各バリエーションを同じラウンド数でペア評価します。",
  "加入变体": "バリエーションを追加",
  "在队列页导入角色并选择目标场景，点击「设为基准」保存当前配置为基准。":
    "キューページでキャラクターを読み込み対象シーンを選び、「ベースラインを設定」で現在の構成を基準として保存します。",
  "到优化器页面点「应用方案」（或在战斗模拟里修改配置），再回到队列页点「加入队列」。":
    "オプティマイザーページで「プランを適用」（または戦闘シミュレーションで設定を変更）し、キューページに戻って「キューに追加」を押します。",
  "运行队列": "キューを実行",
  "点击「运行队列」，页面会显示进度与上次运行状态。":
    "「キューを実行」を押すと、進捗と前回の実行状態が表示されます。",
  "阅读多轮结果": "複数ラウンド結果を読む",
  "比较综合分、利润与经验变化、稳定性与成本，需要留档时可导出 Excel。":
    "総合スコア、利益と経験値の変化、安定性、コストを比較し、記録が必要なら Excel にエクスポートします。",
  "比较装备收益时尽量一次只改一个因素；修改轮数后建议重新「设为基准」。":
    "装備の効果を比べる際は一度に 1 要素だけ変えましょう。ラウンド数を変更した後は「ベースラインを設定」を再クリックすることをおすすめします。",
  "打开队列": "キューを開く",
  "打开多轮结果": "複数ラウンド結果を開く",
  "目标筛选": "目標の絞り込み",
  "刷图推荐": "周回おすすめ",
  "使用当前配装、加成与市场价格扫描范围内的区域与难度：先少量轮次粗排，再对排名靠前的目标追加多轮精算。":
    "現在の装備・バフ・市場価格を使って範囲内のエリアと難易度を走査し、まず少ないラウンドで粗く順位付けし、上位の目標に追加のラウンドで精算します。",
  "选择偏好与范围": "好みと範囲を選択",
  "按需选择推荐偏好与扫描范围（单刷区域、星球区域等），并设置复核数量与轮次。":
    "好みのプリセットとスキャン範囲（ソロエリア・星エリアなど）を選び、精算する件数とラウンド数を設定します。",
  "查看推荐结果": "おすすめ結果を見る",
  "查看综合分、收益、经验、安全性与置信度，再把合适的目标带回战斗模拟验证。":
    "総合スコア・収益・経験値・安全性・信頼度を確認し、適した目標を戦闘シミュレーターに戻して検証します。",
  "打开刷图推荐": "周回おすすめを開く",
  "全局口径": "全体設定",
  "设置": "設定",
  "设置页决定队列如何评分、用多少线程与轮次，以及收益计算使用哪类市场价格。":
    "設定ページで、キューの評価方法、スレッド数とラウンド数、収益計算に使う市場価格の種類を決めます。",
  "评分模型": "評価モデル",
  "性能、稳定、成本权重合计 100%，性能内部还可细分收益、经验、DPS 与击杀。":
    "性能・安定・コストの重みは合計 100% で、性能の中はさらに収益・経験値・DPS・撃破に分けられます。",
  "执行与线程": "実行とスレッド",
  "并行更快、串行更省资源；并行线程上限也会影响批量模拟。":
    "並列は速く、直列はリソース消費が少なくなります。並列スレッド上限はバッチシミュレーションにも影響します。",
  "采样与统计": "サンプリングと統計",
  "轮次由基准与队列项共用；中位数融合越高，越不易被极端轮次带偏。":
    "ラウンド数はベースラインとキュー項目で共通です。中央値ブレンドが高いほど、極端なラウンドに左右されにくくなります。",
  "价格与装备预设": "価格と装備プリセット",
  "可切换消耗品与掉落的取价口径、手动覆盖价格，并保存或恢复装备预设。":
    "消耗品とドロップの価格方式の切り替え、価格の手動上書き、装備プリセットの保存・復元ができます。",
  "打开设置": "設定を開く",
  "排障": "トラブル対応",
  "常见问题": "よくある質問",
  "多数空状态或按钮不可用，是因为没有导入角色快照、尚未设置基准，或已有其他任务在运行。":
    "空の表示やボタンが使えない多くは、キャラクタースナップショット未読み込み、ベースライン未設定、または他のタスク実行中が原因です。",
  "为什么「设为基准」或其他计算按钮不可用？": "「ベースラインを設定」や他の計算ボタンが使えないのはなぜ？",
  "先确认已在战斗模拟页导入当前角色；再检查队列页是否已选择目标场景、运行范围是否为「单一目标」，以及是否有其他模拟或行情任务正在运行。":
    "まず戦闘シミュレーターページで現在のキャラクターを読み込んでいるか確認します。次にキューページで対象シーンが選択されているか、実行範囲が「単一ターゲット」か、他のシミュレーションや相場タスクが実行中でないかを確認してください。",
  "为什么多轮结果没有排名？": "複数ラウンド結果にランキングがないのはなぜ？",
  "需要先在队列页设置基准、至少加入一个变体，并完成一次运行；多轮结果不会读取战斗模拟页的单次结果。":
    "キューページでベースラインを設定し、バリエーションを 1 つ以上追加して一度実行する必要があります。複数ラウンド結果は戦闘シミュレーターページの単発結果を読み込みません。",
  "为什么「加入队列」提示没有差异？": "「キューに追加」で差異がないと言われるのはなぜ？",
  "当前角色配置与基准完全一致。请先在某个优化器里点「应用方案」，或在战斗模拟里修改配置后再回来加入队列。":
    "現在のキャラクター設定がベースラインと完全に同じです。まずいずれかのオプティマイザーで「プランを適用」するか、戦闘シミュレーションで設定を変更してから戻って追加してください。",
  "刷新页面后设置或角色数据会丢失吗？": "ページ再読み込みで設定やキャラクターデータは消えますか？",
  "全局设置、价格与配装预设保存在本地浏览器存储中，刷新后保留；角色快照需要在战斗模拟页重新导入。":
    "全体設定・価格・装備プリセットはブラウザのローカルストレージに保存され、再読み込み後も残ります。キャラクタースナップショットは戦闘シミュレーターページで再読み込みが必要です。",
  "开始一次模拟": "シミュレーションを開始",
  "检查运行设置": "実行設定を確認"
}

const ko: Record<string, string> = {
  "指南": "가이드",
  "#指南说明":
    "사이트 도구 사용 순서와 핵심 요약: 캐릭터 스냅샷 가져오기 → 전투 시뮬레이션/옵티마이저 → 대기열과 다중 라운드 결과, 그리고 사냥터 추천·설정·자주 묻는 질문.",
  "站内工具使用指南": "사이트 도구 사용 가이드",
  "从导入角色快照开始，按推荐顺序了解战斗模拟、优化器、队列与多轮结果，其余章节可按需查阅。":
    "캐릭터 스냅샷 가져오기부터 시작해 추천 순서대로 전투 시뮬레이션, 옵티마이저, 대기열과 다중 라운드 결과를 익혀 보세요. 나머지 장은 필요할 때 보면 됩니다.",
  "推荐阅读顺序": "추천 읽기 순서",
  "首次使用 → 战斗模拟 → 优化器 → 队列与多轮结果；其余章节可按需查阅。":
    "처음 사용 → 전투 시뮬레이션 → 옵티마이저 → 대기열과 다중 라운드 결과; 나머지 장은 필요할 때 확인하세요.",
  "目录": "목차",
  "快速开始": "빠른 시작",
  "开始之前": "시작하기 전에",
  "导入角色快照": "캐릭터 스냅샷 가져오기",
  "站内所有工具共用同一份角色快照：装备、技能、食物饮料、房间与等级都来自它。先在战斗模拟页导入角色，或使用油猴脚本从游戏页一键读取。":
    "사이트의 모든 도구는 같은 캐릭터 스냅샷을 공유합니다. 장비, 스킬, 음식/음료, 방, 레벨이 모두 여기서 나옵니다. 먼저 전투 시뮬레이터 페이지에서 가져오거나 유저스크립트로 게임 페이지에서 한 번에 읽어오세요.",
  "在「战斗模拟」页的导入入口导入当前角色；组队模拟时一并导入队友快照。":
    "「전투 시뮬레이터」 페이지의 가져오기入口에서 현재 캐릭터를 가져오세요. 파티 시뮬레이션 시 동료 스냅샷도 함께 가져옵니다.",
  "导入成功后，各工具页会显示已导入状态，可直接开始计算。":
    "가져오기에 성공하면 각 도구 페이지에 가져옴 상태가 표시되어 바로 계산할 수 있습니다.",
  "强化模拟、生活技能页按其页面提示单独导入；刷新后如提示未导入，重新导入一次即可。":
    "강화 시뮬레이터와 생활 기술 페이지는 각 페이지 안내대로 따로 가져옵니다. 새로고침 후 미가져옴으로 표시되면 다시 한 번 가져오세요.",
  "打开战斗模拟": "전투 시뮬레이터 열기",
  "核心流程": "핵심 흐름",
  "战斗模拟": "전투 시뮬레이션",
  "在战斗模拟页选择区域或地下城与难度，按需调整配装、技能与触发器，然后运行模拟查看 DPS、收益、经验与死亡等指标。":
    "전투 시뮬레이터 페이지에서 지역 또는 던전과 난이도를 고르고, 필요하면 장비·스킬·트리거를 조정한 뒤 실행해 DPS, 이익, 경험치, 사망 등을 확인하세요.",
  "设置目标": "대상 설정",
  "选择单个区域或批量范围、难度与模拟时长；批量范围适合横向比较多个区域。":
    "단일 지역 또는 일괄 범위, 난이도, 시뮬레이션 시간을 선택하세요. 일괄 범위는 여러 지역을 나란히 비교할 때 적합합니다.",
  "调整配装与触发器": "장비와 트리거 조정",
  "可套用配装或逐项调整食物、饮品、技能，并编辑技能触发器覆盖。":
    "장비 구성을 적용하거나 음식·음료·스킬을 항목별로 조정하고, 스킬 트리거 덮어쓰기를 편집할 수 있습니다.",
  "查看结果": "결과 보기",
  "运行后查看关键指标与完整结果明细；结果可作为后续优化的依据。":
    "실행 후 핵심 지표와 상세 결과를 확인하세요. 결과는 이후 최적화의 판단 근거가 됩니다.",
  "提升建议": "개선 제안",
  "优化器": "옵티마이저",
  "食物、预算、触发器三个优化器都基于当前角色快照与同一套战斗模拟引擎，给出可直接应用的建议。":
    "음식, 예산, 트리거 옵티마이저는 모두 현재 캐릭터 스냅샷과 같은 전투 시뮬레이션 엔진을 기반으로 바로 적용할 수 있는 제안을 줍니다.",
  "食物优化器": "음식 최적화",
  "在角色存活的前提下，寻找最省钱的食物组合。": "캐릭터가 생존하는 조건에서 가장 저렴한 음식 조합을 찾습니다.",
  "预算优化器": "예산 최적화",
  "在给定预算内，按性价比逐步挑选装备强化、技能书与房屋升级，并自动写回主角配置，可一键撤销。":
    "주어진 예산 안에서 가성비 순으로 장비 강화, 스킬북, 집 업그레이드를 단계별로 선택하고 결과를 캐릭터에 자동으로 기록하며 한 번에 되돌릴 수 있습니다.",
  "触发器优化器": "트리거 최적화",
  "为每个已佩戴技能搜索触发条件组合，配对模拟并用独立随机种子复验，只改主角触发器。":
    "장착한 각 스킬의 트리거 조건 조합을 탐색하고 짝지은 시뮬레이션과 다른 난수 시드로 재검증합니다. 변경되는 것은 주인공 트리거뿐입니다.",
  "应用与对比": "적용과 비교",
  "应用方案会修改当前角色配置；之后可到队列页点「加入队列」，用多轮结果验证改动是否真的有收益。":
    "방안을 적용하면 현재 캐릭터 설정이 바뀝니다. 이후 대기열 페이지에서 「대기열에 추가」를 눌러 다중 라운드 결과로 실제 이득이 있는지 확인하세요.",
  "打开食物优化器": "음식 최적화 열기",
  "打开预算优化器": "예산 최적화 열기",
  "打开触发器优化器": "트리거 최적화 열기",
  "方案比较": "방안 비교",
  "队列与多轮结果": "대기열과 다중 라운드 결과",
  "队列用于比较同一目标下的配装或技能变体：先记录基准，再让每个变体跑与基准相同轮数的配对模拟。":
    "대기열은 같은 대상에서 장비나 스킬 변형을 비교하는 기능입니다. 먼저 기준을 기록하고 각 변형을 기준과 같은 라운드 수로 페어 시뮬레이션합니다.",
  "加入变体": "변형 추가",
  "在队列页导入角色并选择目标场景，点击「设为基准」保存当前配置为基准。":
    "대기열 페이지에서 캐릭터를 가져오고 대상 시나리오를 선택한 뒤 「기준 설정」으로 현재 구성을 기준으로 저장합니다.",
  "到优化器页面点「应用方案」（或在战斗模拟里修改配置），再回到队列页点「加入队列」。":
    "옵티마이저 페이지에서 「방안 적용」(또는 전투 시뮬레이션에서 설정 변경) 후 대기열 페이지로 돌아와 「대기열에 추가」를 누르세요.",
  "运行队列": "대기열 실행",
  "点击「运行队列」，页面会显示进度与上次运行状态。":
    "「대기열 실행」을 누르면 진행률과 마지막 실행 상태가 표시됩니다.",
  "阅读多轮结果": "다중 라운드 결과 읽기",
  "比较综合分、利润与经验变化、稳定性与成本，需要留档时可导出 Excel。":
    "종합 점수, 이익·경험치 변화, 안정성, 비용을 비교하고 기록이 필요하면 Excel로 내보내세요.",
  "比较装备收益时尽量一次只改一个因素；修改轮数后建议重新「设为基准」。":
    "장비 이득을 비교할 때는 한 번에 한 요소만 바꾸세요. 라운드 수를 변경한 뒤에는 「기준 설정」을 다시 누르길 권장합니다.",
  "打开队列": "대기열 열기",
  "打开多轮结果": "다중 라운드 결과 열기",
  "目标筛选": "대상 필터링",
  "刷图推荐": "사냥터 추천",
  "使用当前配装、加成与市场价格扫描范围内的区域与难度：先少量轮次粗排，再对排名靠前的目标追加多轮精算。":
    "현재 장비, 버프, 시장 가격으로 범위 내 지역과 난이도를 훑어 적은 라운드로 대략 순위를 매기고, 상위 목표에 더 많은 라운드로 정밀 계산합니다.",
  "选择偏好与范围": "선호도와 범위 선택",
  "按需选择推荐偏好与扫描范围（单刷区域、星球区域等），并设置复核数量与轮次。":
    "추천 선호도와 스캔 범위(솔로 지역, 행성 지역 등)를 선택하고 정밀 계산할 개수와 라운드를 설정합니다.",
  "查看推荐结果": "추천 결과 보기",
  "查看综合分、收益、经验、安全性与置信度，再把合适的目标带回战斗模拟验证。":
    "종합 점수, 이익, 경험치, 안전성, 신뢰도를 확인한 뒤 적합한 목표를 전투 시뮬레이터로 가져가 검증하세요.",
  "打开刷图推荐": "사냥터 추천 열기",
  "全局口径": "전역 기준",
  "设置": "설정",
  "设置页决定队列如何评分、用多少线程与轮次，以及收益计算使用哪类市场价格。":
    "설정 페이지에서 대기열 평가 방식, 스레드와 라운드 수, 이익 계산에 쓰는 시장 가격 종류를 정합니다.",
  "评分模型": "평가 모델",
  "性能、稳定、成本权重合计 100%，性能内部还可细分收益、经验、DPS 与击杀。":
    "성능·안정·비용 가중치는 합계 100%이며 성능 안에서 이익, 경험치, DPS, 처치로 다시 나눌 수 있습니다.",
  "执行与线程": "실행과 스레드",
  "并行更快、串行更省资源；并行线程上限也会影响批量模拟。":
    "병렬은 더 빠르고 직렬은 자원을 덜 씁니다. 병렬 스레드 한도는 일괄 시뮬레이션에도 영향을 줍니다.",
  "采样与统计": "샘플링과 통계",
  "轮次由基准与队列项共用；中位数融合越高，越不易被极端轮次带偏。":
    "라운드는 기준과 대기열 항목이 공유합니다. 중앙값 결합이 높을수록 극단적인 라운드에 덜 휘둘립니다.",
  "价格与装备预设": "가격과 장비 프리셋",
  "可切换消耗品与掉落的取价口径、手动覆盖价格，并保存或恢复装备预设。":
    "소비품과 드롭의 가격 기준을 전환하고 가격을 수동으로 덮어쓰며, 장비 프리셋을 저장하거나 복원할 수 있습니다.",
  "打开设置": "설정 열기",
  "排障": "문제 해결",
  "常见问题": "자주 묻는 질문",
  "多数空状态或按钮不可用，是因为没有导入角色快照、尚未设置基准，或已有其他任务在运行。":
    "대부분의 빈 화면이나 비활성 버튼은 캐릭터 스냅샷 미가져옴, 기준 미설정, 또는 다른 작업 실행 중 때문입니다.",
  "为什么「设为基准」或其他计算按钮不可用？": "「기준 설정」이나 다른 계산 버튼이 비활성인 이유는?",
  "先确认已在战斗模拟页导入当前角色；再检查队列页是否已选择目标场景、运行范围是否为「单一目标」，以及是否有其他模拟或行情任务正在运行。":
    "먼저 전투 시뮬레이터 페이지에서 현재 캐릭터를 가져왔는지 확인하세요. 그다음 대기열 페이지에서 대상 시나리오가 선택됐는지, 실행 범위가 '단일 대상'인지, 다른 시뮬레이션·시세 작업이 실행 중인지 확인하세요.",
  "为什么多轮结果没有排名？": "다중 라운드 결과에 순위가 없는 이유는?",
  "需要先在队列页设置基准、至少加入一个变体，并完成一次运行；多轮结果不会读取战斗模拟页的单次结果。":
    "대기열 페이지에서 기준을 설정하고 변형을 최소 1개 추가해 한 번 실행해야 합니다. 다중 라운드 결과는 전투 시뮬레이터 페이지의 단일 결과를 읽지 않습니다.",
  "为什么「加入队列」提示没有差异？": "「대기열에 추가」에서 차이가 없다고 나오는 이유는?",
  "当前角色配置与基准完全一致。请先在某个优化器里点「应用方案」，或在战斗模拟里修改配置后再回来加入队列。":
    "현재 캐릭터 설정이 기준과 완전히 같습니다. 먼저 옵티마이저에서 「방안 적용」을 누르거나 전투 시뮬레이션에서 설정을 바꾼 뒤 돌아와 추가하세요.",
  "刷新页面后设置或角色数据会丢失吗？": "새로고침 후 설정이나 캐릭터 데이터가 사라지나요?",
  "全局设置、价格与配装预设保存在本地浏览器存储中，刷新后保留；角色快照需要在战斗模拟页重新导入。":
    "전역 설정, 가격, 장비 프리셋은 브라우저 로컬 저장소에 보관되어 새로고침 후에도 남습니다. 캐릭터 스냅샷은 전투 시뮬레이터 페이지에서 다시 가져와야 합니다.",
  "开始一次模拟": "시뮬레이션 시작",
  "检查运行设置": "실행 설정 확인"
}

const fr: Record<string, string> = {
  "指南": "Guide",
  "#指南说明":
    "Ordre recommandé et points clés des outils du site : importer un instantané, simulateur de combat et optimiseurs, file et résultats multi-manches, puis conseiller de farm, paramètres et FAQ.",
  "站内工具使用指南": "Guide des outils du site",
  "从导入角色快照开始，按推荐顺序了解战斗模拟、优化器、队列与多轮结果，其余章节可按需查阅。":
    "Commencez par importer un instantané de personnage, puis suivez l'ordre recommandé : simulateur de combat, optimiseurs, file et résultats multi-manches ; consultez le reste au besoin.",
  "推荐阅读顺序": "Ordre de lecture recommandé",
  "首次使用 → 战斗模拟 → 优化器 → 队列与多轮结果；其余章节可按需查阅。":
    "Première utilisation → Simulateur de combat → Optimiseurs → File et résultats multi-manches ; le reste selon vos besoins.",
  "目录": "Sommaire",
  "快速开始": "Démarrage rapide",
  "开始之前": "Avant de commencer",
  "导入角色快照": "Importer un instantané de personnage",
  "站内所有工具共用同一份角色快照：装备、技能、食物饮料、房间与等级都来自它。先在战斗模拟页导入角色，或使用油猴脚本从游戏页一键读取。":
    "Tous les outils du site partagent le même instantané : équipement, compétences, nourriture et boissons, pièces et niveaux en proviennent. Importez le personnage depuis la page Simulateur de combat, ou lisez-le en un clic depuis la page du jeu avec le userscript.",
  "在「战斗模拟」页的导入入口导入当前角色；组队模拟时一并导入队友快照。":
    "Importez le personnage actuel depuis l'entrée d'import de la page Simulateur de combat ; pour une simulation en équipe, importez aussi les instantanés des coéquipiers.",
  "导入成功后，各工具页会显示已导入状态，可直接开始计算。":
    "Une fois l'import réussi, chaque page d'outil affiche l'état importé et vous pouvez calculer immédiatement.",
  "强化模拟、生活技能页按其页面提示单独导入；刷新后如提示未导入，重新导入一次即可。":
    "Les pages Amélioration et Métiers importent leurs propres données selon leurs indications ; si elles signalent « non importé » après un rafraîchissement, importez à nouveau.",
  "打开战斗模拟": "Ouvrir le simulateur de combat",
  "核心流程": "Flux principal",
  "战斗模拟": "Simulateur de combat",
  "在战斗模拟页选择区域或地下城与难度，按需调整配装、技能与触发器，然后运行模拟查看 DPS、收益、经验与死亡等指标。":
    "Sur la page Simulateur de combat, choisissez une zone ou un donjon et la difficulté, ajustez équipement, compétences et déclencheurs si besoin, puis lancez la simulation pour voir DPS, profit, XP, morts et plus.",
  "设置目标": "Définir la cible",
  "选择单个区域或批量范围、难度与模拟时长；批量范围适合横向比较多个区域。":
    "Choisissez une zone unique ou une plage par lot, la difficulté et la durée simulée ; les plages par lot conviennent pour comparer plusieurs zones.",
  "调整配装与触发器": "Ajuster équipement et déclencheurs",
  "可套用配装或逐项调整食物、饮品、技能，并编辑技能触发器覆盖。":
    "Appliquez une configuration ou ajustez nourriture, boissons et compétences une par une, et modifiez les déclencheurs de compétences.",
  "查看结果": "Voir les résultats",
  "运行后查看关键指标与完整结果明细；结果可作为后续优化的依据。":
    "Après l'exécution, consultez les indicateurs clés et le détail complet ; ces résultats servent de base aux optimisations.",
  "提升建议": "Suggestions d'amélioration",
  "优化器": "Optimiseurs",
  "食物、预算、触发器三个优化器都基于当前角色快照与同一套战斗模拟引擎，给出可直接应用的建议。":
    "Les optimiseurs Nourriture, Budget et Déclencheurs utilisent tous l'instantané actuel et le même moteur de combat pour proposer des suggestions applicables directement.",
  "食物优化器": "Optimiseur de nourriture",
  "在角色存活的前提下，寻找最省钱的食物组合。": "Trouve la combinaison de nourriture la moins chère qui garde le personnage en vie.",
  "预算优化器": "Optimiseur de budget",
  "在给定预算内，按性价比逐步挑选装备强化、技能书与房屋升级，并自动写回主角配置，可一键撤销。":
    "Dans un budget donné, choisit pas à pas les améliorations d'équipement, livres de compétence et améliorations de maison les plus rentables, réécrit le résultat sur le personnage principal et peut être annulé en un clic.",
  "触发器优化器": "Optimiseur de déclencheurs",
  "为每个已佩戴技能搜索触发条件组合，配对模拟并用独立随机种子复验，只改主角触发器。":
    "Cherche des combinaisons de conditions de déclenchement pour chaque compétence équipée, les simule en paires et les revérifie avec des graines indépendantes ; seuls les déclencheurs du personnage principal changent.",
  "应用与对比": "Appliquer et comparer",
  "应用方案会修改当前角色配置；之后可到队列页点「加入队列」，用多轮结果验证改动是否真的有收益。":
    "Appliquer un plan modifie la configuration actuelle ; cliquez ensuite sur « Ajouter à la file » dans la page File pour vérifier le gain avec les résultats multi-manches.",
  "打开食物优化器": "Ouvrir l'optimiseur de nourriture",
  "打开预算优化器": "Ouvrir l'optimiseur de budget",
  "打开触发器优化器": "Ouvrir l'optimiseur de déclencheurs",
  "方案比较": "Comparer les variantes",
  "队列与多轮结果": "File et résultats multi-manches",
  "队列用于比较同一目标下的配装或技能变体：先记录基准，再让每个变体跑与基准相同轮数的配对模拟。":
    "La file compare des variantes d'équipement ou de compétences sur la même cible : enregistrez d'abord la référence, puis simulez chaque variante sur le même nombre de manches appariées.",
  "加入变体": "Ajouter une variante",
  "在队列页导入角色并选择目标场景，点击「设为基准」保存当前配置为基准。":
    "Sur la page File, importez le personnage, choisissez la cible, puis cliquez sur « Définir la référence » pour enregistrer la configuration actuelle.",
  "到优化器页面点「应用方案」（或在战斗模拟里修改配置），再回到队列页点「加入队列」。":
    "Cliquez sur « Appliquer le plan » dans un optimiseur (ou modifiez la configuration dans la simulation de combat), puis revenez sur la page File pour « Ajouter à la file ».",
  "运行队列": "Lancer la file",
  "点击「运行队列」，页面会显示进度与上次运行状态。":
    "Cliquez sur « Lancer la file » ; la page affiche la progression et l'état de la dernière exécution.",
  "阅读多轮结果": "Lire les résultats",
  "比较综合分、利润与经验变化、稳定性与成本，需要留档时可导出 Excel。":
    "Comparez le score global, l'évolution du profit et de l'XP, la stabilité et le coût ; exportez vers Excel si vous voulez garder une trace.",
  "比较装备收益时尽量一次只改一个因素；修改轮数后建议重新「设为基准」。":
    "Pour comparer l'apport d'un équipement, ne changez qu'un facteur à la fois ; après avoir modifié les manches, cliquez à nouveau sur « Définir la référence ».",
  "打开队列": "Ouvrir la file",
  "打开多轮结果": "Ouvrir les résultats multi-manches",
  "目标筛选": "Sélection des cibles",
  "刷图推荐": "Conseiller de farm",
  "使用当前配装、加成与市场价格扫描范围内的区域与难度：先少量轮次粗排，再对排名靠前的目标追加多轮精算。":
    "Analyse les zones et paliers de difficulté de la plage avec votre équipement, vos bonus et les prix du marché : quelques manches rapides classent d'abord, puis les meilleures cibles sont affinées.",
  "选择偏好与范围": "Choisir préréglage et plage",
  "按需选择推荐偏好与扫描范围（单刷区域、星球区域等），并设置复核数量与轮次。":
    "Choisissez un préréglage de recommandation et une plage d'analyse (zones solo, zones planétaires, etc.), ainsi que le nombre de cibles et de manches à affiner.",
  "查看推荐结果": "Voir les recommandations",
  "查看综合分、收益、经验、安全性与置信度，再把合适的目标带回战斗模拟验证。":
    "Consultez le score global, le profit, l'XP, la sécurité et la confiance, puis ramenez les cibles adaptées dans le simulateur de combat pour vérifier.",
  "打开刷图推荐": "Ouvrir le conseiller de farm",
  "全局口径": "Paramètres globaux",
  "设置": "Paramètres",
  "设置页决定队列如何评分、用多少线程与轮次，以及收益计算使用哪类市场价格。":
    "La page Paramètres détermine le calcul du score de la file, le nombre de threads et de manches, et le type de prix du marché utilisé pour le profit.",
  "评分模型": "Modèle de score",
  "性能、稳定、成本权重合计 100%，性能内部还可细分收益、经验、DPS 与击杀。":
    "Les poids Performance, Stabilité et Coût totalisent 100 % ; la performance peut être répartie entre profit, XP, DPS et éliminations.",
  "执行与线程": "Exécution et threads",
  "并行更快、串行更省资源；并行线程上限也会影响批量模拟。":
    "Le mode parallèle est plus rapide, le séquentiel plus économe ; la limite de threads influence aussi les simulations par lots.",
  "采样与统计": "Échantillonnage et statistiques",
  "轮次由基准与队列项共用；中位数融合越高，越不易被极端轮次带偏。":
    "Les manches sont partagées par la référence et les éléments de la file ; un mélange médian plus élevé résiste mieux aux manches extrêmes.",
  "价格与装备预设": "Prix et presets d'équipement",
  "可切换消耗品与掉落的取价口径、手动覆盖价格，并保存或恢复装备预设。":
    "Basculez la valorisation des consommables et des butins, remplacez manuellement des prix et enregistrez ou restaurez des presets d'équipement.",
  "打开设置": "Ouvrir les paramètres",
  "排障": "Dépannage",
  "常见问题": "FAQ",
  "多数空状态或按钮不可用，是因为没有导入角色快照、尚未设置基准，或已有其他任务在运行。":
    "La plupart des états vides ou boutons grisés viennent d'un instantané manquant, d'une référence non définie ou d'une autre tâche en cours.",
  "为什么「设为基准」或其他计算按钮不可用？": "Pourquoi « Définir la référence » ou un autre bouton de calcul est-il grisé ?",
  "先确认已在战斗模拟页导入当前角色；再检查队列页是否已选择目标场景、运行范围是否为「单一目标」，以及是否有其他模拟或行情任务正在运行。":
    "Vérifiez d'abord que le personnage actuel est importé sur la page Simulateur de combat ; puis que la page File a une cible sélectionnée, que la portée est « cible unique » et qu'aucune autre simulation ou tâche de marché n'est en cours.",
  "为什么多轮结果没有排名？": "Pourquoi les résultats multi-manches n'ont-ils pas de classement ?",
  "需要先在队列页设置基准、至少加入一个变体，并完成一次运行；多轮结果不会读取战斗模拟页的单次结果。":
    "Définissez d'abord la référence sur la page File, ajoutez au moins une variante et terminez une exécution ; les résultats multi-manches ne lisent pas les exécutions uniques du simulateur de combat.",
  "为什么「加入队列」提示没有差异？": "Pourquoi « Ajouter à la file » indique-t-il aucune différence ?",
  "当前角色配置与基准完全一致。请先在某个优化器里点「应用方案」，或在战斗模拟里修改配置后再回来加入队列。":
    "La configuration actuelle est identique à la référence. Appliquez d'abord un résultat dans un optimiseur, ou modifiez la configuration dans la simulation de combat, puis revenez ajouter à la file.",
  "刷新页面后设置或角色数据会丢失吗？": "Les paramètres ou les données de personnage disparaissent-ils après actualisation ?",
  "全局设置、价格与配装预设保存在本地浏览器存储中，刷新后保留；角色快照需要在战斗模拟页重新导入。":
    "Les paramètres globaux, les prix et les presets d'équipement sont conservés dans le stockage local du navigateur ; l'instantané du personnage doit être réimporté sur la page Simulateur de combat.",
  "开始一次模拟": "Lancer une simulation",
  "检查运行设置": "Vérifier les paramètres d'exécution"
}

const es: Record<string, string> = {
  "指南": "Guía",
  "#指南说明":
    "Orden recomendado y puntos clave de las herramientas del sitio: importar instantánea, simulador de combate y optimizadores, cola y resultados multirronda, además de asesor de farmeo, ajustes y preguntas frecuentes.",
  "站内工具使用指南": "Guía de herramientas del sitio",
  "从导入角色快照开始，按推荐顺序了解战斗模拟、优化器、队列与多轮结果，其余章节可按需查阅。":
    "Empieza importando una instantánea del personaje y sigue el orden recomendado: simulador de combate, optimizadores y cola / resultados multirronda; consulta el resto cuando lo necesites.",
  "推荐阅读顺序": "Orden de lectura recomendado",
  "首次使用 → 战斗模拟 → 优化器 → 队列与多轮结果；其余章节可按需查阅。":
    "Primer uso → Simulador de combate → Optimizadores → Cola y resultados multirronda; el resto según necesidad.",
  "目录": "Contenido",
  "快速开始": "Inicio rápido",
  "开始之前": "Antes de empezar",
  "导入角色快照": "Importar instantánea del personaje",
  "站内所有工具共用同一份角色快照：装备、技能、食物饮料、房间与等级都来自它。先在战斗模拟页导入角色，或使用油猴脚本从游戏页一键读取。":
    "Todas las herramientas del sitio comparten una misma instantánea del personaje: equipo, habilidades, comida y bebidas, salas y niveles salen de ella. Impórtalo en la página Simulador de combate o léelo con un clic desde la página del juego con el userscript.",
  "在「战斗模拟」页的导入入口导入当前角色；组队模拟时一并导入队友快照。":
    "Importa el personaje actual desde la entrada de importación de la página Simulador de combate; para simulación en grupo, importa también las instantáneas de los compañeros.",
  "导入成功后，各工具页会显示已导入状态，可直接开始计算。":
    "Tras importar correctamente, cada página de herramienta muestra el estado importado y puedes calcular de inmediato.",
  "强化模拟、生活技能页按其页面提示单独导入；刷新后如提示未导入，重新导入一次即可。":
    "Las páginas de mejora y oficios importan sus propios datos según su aviso; si tras refrescar dicen «sin importar», vuelve a importar.",
  "打开战斗模拟": "Abrir simulador de combate",
  "核心流程": "Flujo principal",
  "战斗模拟": "Simulador de combate",
  "在战斗模拟页选择区域或地下城与难度，按需调整配装、技能与触发器，然后运行模拟查看 DPS、收益、经验与死亡等指标。":
    "En la página Simulador de combate elige zona o mazmorra y dificultad, ajusta equipo, habilidades y disparadores si hace falta y ejecuta para ver DPS, beneficio, XP, muertes y más.",
  "设置目标": "Definir objetivo",
  "选择单个区域或批量范围、难度与模拟时长；批量范围适合横向比较多个区域。":
    "Elige zona única o rango por lotes, dificultad y horas simuladas; los rangos por lotes sirven para comparar varias zonas.",
  "调整配装与触发器": "Ajustar equipo y disparadores",
  "可套用配装或逐项调整食物、饮品、技能，并编辑技能触发器覆盖。":
    "Aplica una configuración o ajusta comida, bebidas y habilidades una a una, y edita los disparadores de habilidades.",
  "查看结果": "Ver resultados",
  "运行后查看关键指标与完整结果明细；结果可作为后续优化的依据。":
    "Tras ejecutar, revisa las métricas clave y el detalle completo; sirven de base para optimizar.",
  "提升建议": "Sugerencias de mejora",
  "优化器": "Optimizadores",
  "食物、预算、触发器三个优化器都基于当前角色快照与同一套战斗模拟引擎，给出可直接应用的建议。":
    "Los optimizadores de comida, presupuesto y disparadores usan la instantánea actual y el mismo motor de combate para dar sugerencias aplicables directamente.",
  "食物优化器": "Optimizador de comida",
  "在角色存活的前提下，寻找最省钱的食物组合。": "Busca la combinación de comida más barata que mantiene vivo al personaje.",
  "预算优化器": "Optimizador de presupuesto",
  "在给定预算内，按性价比逐步挑选装备强化、技能书与房屋升级，并自动写回主角配置，可一键撤销。":
    "Con un presupuesto dado, elige paso a paso mejoras de equipo, libros de habilidad y mejoras de casa con mejor relación calidad-precio, escribe el resultado en el personaje principal y se puede revertir con un clic.",
  "触发器优化器": "Optimizador de disparadores",
  "为每个已佩戴技能搜索触发条件组合，配对模拟并用独立随机种子复验，只改主角触发器。":
    "Busca combinaciones de condiciones de disparo para cada habilidad equipada, las simula emparejadas y las reverifica con semillas independientes; solo cambian los disparadores del personaje principal.",
  "应用与对比": "Aplicar y comparar",
  "应用方案会修改当前角色配置；之后可到队列页点「加入队列」，用多轮结果验证改动是否真的有收益。":
    "Aplicar un plan cambia la configuración actual; luego pulsa «Añadir a la cola» en la página Cola para verificar la ganancia con resultados multirronda.",
  "打开食物优化器": "Abrir optimizador de comida",
  "打开预算优化器": "Abrir optimizador de presupuesto",
  "打开触发器优化器": "Abrir optimizador de disparadores",
  "方案比较": "Comparar variantes",
  "队列与多轮结果": "Cola y resultados multirronda",
  "队列用于比较同一目标下的配装或技能变体：先记录基准，再让每个变体跑与基准相同轮数的配对模拟。":
    "La cola compara variantes de equipo o habilidades sobre el mismo objetivo: registra primero la referencia y simula cada variante con las mismas rondas emparejadas.",
  "加入变体": "Añadir variante",
  "在队列页导入角色并选择目标场景，点击「设为基准」保存当前配置为基准。":
    "En la página Cola importa el personaje, elige el objetivo y pulsa «Definir referencia» para guardar la configuración actual.",
  "到优化器页面点「应用方案」（或在战斗模拟里修改配置），再回到队列页点「加入队列」。":
    "Pulsa «Aplicar plan» en un optimizador (o edita la configuración en la simulación de combate) y vuelve a la página Cola para «Añadir a la cola».",
  "运行队列": "Ejecutar cola",
  "点击「运行队列」，页面会显示进度与上次运行状态。":
    "Pulsa «Ejecutar cola»; la página muestra el progreso y el estado de la última ejecución.",
  "阅读多轮结果": "Leer resultados",
  "比较综合分、利润与经验变化、稳定性与成本，需要留档时可导出 Excel。":
    "Compara la puntuación global, el cambio de beneficio y XP, la estabilidad y el coste; exporta a Excel si necesitas guardar un registro.",
  "比较装备收益时尽量一次只改一个因素；修改轮数后建议重新「设为基准」。":
    "Al comparar el beneficio de un equipo, cambia solo un factor a la vez; tras cambiar las rondas, vuelve a pulsar «Definir referencia».",
  "打开队列": "Abrir cola",
  "打开多轮结果": "Abrir resultados multirronda",
  "目标筛选": "Selección de objetivos",
  "刷图推荐": "Asesor de farmeo",
  "使用当前配装、加成与市场价格扫描范围内的区域与难度：先少量轮次粗排，再对排名靠前的目标追加多轮精算。":
    "Analiza las zonas y niveles de dificultad del rango con tu equipo, bonificaciones y precios de mercado: unas rondas rápidas clasifican y luego refina los mejores objetivos.",
  "选择偏好与范围": "Elegir preajuste y alcance",
  "按需选择推荐偏好与扫描范围（单刷区域、星球区域等），并设置复核数量与轮次。":
    "Elige un preajuste de recomendación y el alcance del análisis (zonas en solitario, zonas planetarias, etc.), y define cuántos objetivos y rondas refinar.",
  "查看推荐结果": "Ver recomendaciones",
  "查看综合分、收益、经验、安全性与置信度，再把合适的目标带回战斗模拟验证。":
    "Revisa la puntuación global, el beneficio, la XP, la seguridad y la confianza, y luego lleva los objetivos adecuados al simulador de combate para verificar.",
  "打开刷图推荐": "Abrir asesor de farmeo",
  "全局口径": "Ajustes globales",
  "设置": "Ajustes",
  "设置页决定队列如何评分、用多少线程与轮次，以及收益计算使用哪类市场价格。":
    "La página Ajustes decide cómo puntúa la cola, cuántos hilos y rondas usar y qué tipo de precio de mercado usan los cálculos de beneficio.",
  "评分模型": "Modelo de puntuación",
  "性能、稳定、成本权重合计 100%，性能内部还可细分收益、经验、DPS 与击杀。":
    "Los pesos de rendimiento, estabilidad y coste suman 100 %; el rendimiento se puede dividir en beneficio, XP, DPS y bajas.",
  "执行与线程": "Ejecución e hilos",
  "并行更快、串行更省资源；并行线程上限也会影响批量模拟。":
    "El paralelo es más rápido y el secuencial consume menos recursos; el límite de hilos también afecta a las simulaciones por lotes.",
  "采样与统计": "Muestreo y estadística",
  "轮次由基准与队列项共用；中位数融合越高，越不易被极端轮次带偏。":
    "Las rondas son compartidas por la referencia y los elementos de la cola; una mezcla de mediana mayor resiste mejor las rondas extremas.",
  "价格与装备预设": "Precios y presets de equipo",
  "可切换消耗品与掉落的取价口径、手动覆盖价格，并保存或恢复装备预设。":
    "Cambia cómo se valoran consumibles y botín, sobrescribe precios a mano y guarda o restaura presets de equipo.",
  "打开设置": "Abrir ajustes",
  "排障": "Solución de problemas",
  "常见问题": "Preguntas frecuentes",
  "多数空状态或按钮不可用，是因为没有导入角色快照、尚未设置基准，或已有其他任务在运行。":
    "La mayoría de estados vacíos o botones desactivados se deben a que falta la instantánea del personaje, no hay referencia o hay otra tarea en ejecución.",
  "为什么「设为基准」或其他计算按钮不可用？": "¿Por qué «Definir referencia» u otro botón de cálculo está desactivado?",
  "先确认已在战斗模拟页导入当前角色；再检查队列页是否已选择目标场景、运行范围是否为「单一目标」，以及是否有其他模拟或行情任务正在运行。":
    "Confirma primero que el personaje actual está importado en la página Simulador de combate; luego comprueba que la página Cola tiene un objetivo seleccionado, el alcance es «objetivo único» y no hay otra simulación o tarea de mercado en curso.",
  "为什么多轮结果没有排名？": "¿Por qué los resultados multirronda no tienen clasificación?",
  "需要先在队列页设置基准、至少加入一个变体，并完成一次运行；多轮结果不会读取战斗模拟页的单次结果。":
    "Define primero la referencia en la página Cola, añade al menos una variante y completa una ejecución; los resultados multirronda no leen ejecuciones únicas del simulador de combate.",
  "为什么「加入队列」提示没有差异？": "¿Por qué «Añadir a la cola» dice que no hay diferencias?",
  "当前角色配置与基准完全一致。请先在某个优化器里点「应用方案」，或在战斗模拟里修改配置后再回来加入队列。":
    "La configuración actual es idéntica a la referencia. Aplica primero un resultado en un optimizador o edita la configuración en la simulación de combate y luego vuelve a añadir a la cola.",
  "刷新页面后设置或角色数据会丢失吗？": "¿Se pierden los ajustes o los datos del personaje al refrescar?",
  "全局设置、价格与配装预设保存在本地浏览器存储中，刷新后保留；角色快照需要在战斗模拟页重新导入。":
    "Los ajustes globales, precios y presets de equipo se guardan en el almacenamiento local del navegador y se conservan al refrescar; la instantánea del personaje debe reimportarse en la página Simulador de combate.",
  "开始一次模拟": "Iniciar una simulación",
  "检查运行设置": "Revisar ajustes de ejecución"
}

const pt: Record<string, string> = {
  "指南": "Guia",
  "#指南说明":
    "Ordem recomendada e pontos principais das ferramentas do site: importar snapshot, simulador de combate e otimizadores, fila e resultados de várias rodadas, além de conselheiro de farm, configurações e perguntas frequentes.",
  "站内工具使用指南": "Guia das ferramentas do site",
  "从导入角色快照开始，按推荐顺序了解战斗模拟、优化器、队列与多轮结果，其余章节可按需查阅。":
    "Comece importando um snapshot de personagem e siga a ordem recomendada: simulador de combate, otimizadores e fila / resultados de várias rodadas; consulte o restante quando precisar.",
  "推荐阅读顺序": "Ordem de leitura recomendada",
  "首次使用 → 战斗模拟 → 优化器 → 队列与多轮结果；其余章节可按需查阅。":
    "Primeiro uso → Simulador de combate → Otimizadores → Fila e resultados de várias rodadas; o restante conforme necessário.",
  "目录": "Sumário",
  "快速开始": "Início rápido",
  "开始之前": "Antes de começar",
  "导入角色快照": "Importar snapshot do personagem",
  "站内所有工具共用同一份角色快照：装备、技能、食物饮料、房间与等级都来自它。先在战斗模拟页导入角色，或使用油猴脚本从游戏页一键读取。":
    "Todas as ferramentas do site compartilham o mesmo snapshot do personagem: equipamento, habilidades, comida e bebidas, salas e níveis vêm dele. Importe o personagem na página Simulador de Combate ou leia-o com um clique da página do jogo usando o userscript.",
  "在「战斗模拟」页的导入入口导入当前角色；组队模拟时一并导入队友快照。":
    "Importe o personagem atual pela entrada de importação da página Simulador de Combate; para simulação em grupo, importe também os snapshots dos colegas.",
  "导入成功后，各工具页会显示已导入状态，可直接开始计算。":
    "Após importar com sucesso, cada página de ferramenta mostra o estado importado e você pode calcular na hora.",
  "强化模拟、生活技能页按其页面提示单独导入；刷新后如提示未导入，重新导入一次即可。":
    "As páginas de aprimoramento e ofícios importam seus próprios dados conforme o aviso; se após atualizar disserem “não importado”, importe novamente.",
  "打开战斗模拟": "Abrir simulador de combate",
  "核心流程": "Fluxo principal",
  "战斗模拟": "Simulador de combate",
  "在战斗模拟页选择区域或地下城与难度，按需调整配装、技能与触发器，然后运行模拟查看 DPS、收益、经验与死亡等指标。":
    "Na página Simulador de Combate, escolha zona ou masmorra e dificuldade, ajuste equipamento, habilidades e gatilhos se quiser e execute para ver DPS, lucro, XP, mortes e mais.",
  "设置目标": "Definir alvo",
  "选择单个区域或批量范围、难度与模拟时长；批量范围适合横向比较多个区域。":
    "Escolha uma zona única ou um intervalo em lote, dificuldade e horas simuladas; intervalos em lote servem para comparar várias zonas.",
  "调整配装与触发器": "Ajustar equipamento e gatilhos",
  "可套用配装或逐项调整食物、饮品、技能，并编辑技能触发器覆盖。":
    "Aplique uma configuração ou ajuste comida, bebidas e habilidades item a item, e edite gatilhos de habilidades.",
  "查看结果": "Ver resultados",
  "运行后查看关键指标与完整结果明细；结果可作为后续优化的依据。":
    "Após executar, veja as métricas principais e o detalhamento completo; eles servem de base para otimizar.",
  "提升建议": "Sugestões de melhoria",
  "优化器": "Otimizadores",
  "食物、预算、触发器三个优化器都基于当前角色快照与同一套战斗模拟引擎，给出可直接应用的建议。":
    "Os otimizadores de comida, orçamento e gatilhos usam o mesmo snapshot atual e o mesmo motor de combate para dar sugestões aplicáveis diretamente.",
  "食物优化器": "Otimizador de comida",
  "在角色存活的前提下，寻找最省钱的食物组合。": "Encontra a combinação de comida mais barata que mantém o personagem vivo.",
  "预算优化器": "Otimizador de orçamento",
  "在给定预算内，按性价比逐步挑选装备强化、技能书与房屋升级，并自动写回主角配置，可一键撤销。":
    "Dentro de um orçamento, escolhe passo a passo melhorias de equipamento, livros de habilidade e melhorias da casa com melhor custo-benefício, grava o resultado no personagem principal e pode ser revertido com um clique.",
  "触发器优化器": "Otimizador de gatilhos",
  "为每个已佩戴技能搜索触发条件组合，配对模拟并用独立随机种子复验，只改主角触发器。":
    "Busca combinações de condições de gatilho para cada habilidade equipada, simula em pares e reverifica com sementes independentes; só os gatilhos do personagem principal mudam.",
  "应用与对比": "Aplicar e comparar",
  "应用方案会修改当前角色配置；之后可到队列页点「加入队列」，用多轮结果验证改动是否真的有收益。":
    "Aplicar um plano altera a configuração atual; depois clique em “Adicionar à fila” na página Fila para confirmar o ganho com resultados de várias rodadas.",
  "打开食物优化器": "Abrir otimizador de comida",
  "打开预算优化器": "Abrir otimizador de orçamento",
  "打开触发器优化器": "Abrir otimizador de gatilhos",
  "方案比较": "Comparar variantes",
  "队列与多轮结果": "Fila e resultados de várias rodadas",
  "队列用于比较同一目标下的配装或技能变体：先记录基准，再让每个变体跑与基准相同轮数的配对模拟。":
    "A fila compara variantes de equipamento ou habilidades no mesmo alvo: registre primeiro a linha de base e simule cada variante com as mesmas rodadas emparelhadas.",
  "加入变体": "Adicionar variante",
  "在队列页导入角色并选择目标场景，点击「设为基准」保存当前配置为基准。":
    "Na página Fila, importe o personagem, escolha o alvo e clique em “Definir linha de base” para salvar a configuração atual.",
  "到优化器页面点「应用方案」（或在战斗模拟里修改配置），再回到队列页点「加入队列」。":
    "Clique em “Aplicar plano” em um otimizador (ou altere a configuração na simulação de combate) e volte à página Fila para “Adicionar à fila”.",
  "运行队列": "Executar fila",
  "点击「运行队列」，页面会显示进度与上次运行状态。":
    "Clique em “Executar fila”; a página mostra o progresso e o estado da última execução.",
  "阅读多轮结果": "Ler resultados",
  "比较综合分、利润与经验变化、稳定性与成本，需要留档时可导出 Excel。":
    "Compare a pontuação geral, a variação de lucro e XP, a estabilidade e o custo; exporte para Excel quando precisar de registro.",
  "比较装备收益时尽量一次只改一个因素；修改轮数后建议重新「设为基准」。":
    "Ao comparar ganhos de equipamento, mude apenas um fator por vez; após alterar as rodadas, clique novamente em “Definir linha de base”.",
  "打开队列": "Abrir fila",
  "打开多轮结果": "Abrir resultados de várias rodadas",
  "目标筛选": "Seleção de alvos",
  "刷图推荐": "Conselheiro de farm",
  "使用当前配装、加成与市场价格扫描范围内的区域与难度：先少量轮次粗排，再对排名靠前的目标追加多轮精算。":
    "Analisa zonas e níveis de dificuldade do intervalo com seu equipamento, bônus e preços de mercado: algumas rodadas rápidas classificam e depois refina os melhores alvos.",
  "选择偏好与范围": "Escolher preset e escopo",
  "按需选择推荐偏好与扫描范围（单刷区域、星球区域等），并设置复核数量与轮次。":
    "Escolha um preset de recomendação e o escopo da análise (zonas solo, zonas planetárias etc.) e defina quantos alvos e rodadas refinar.",
  "查看推荐结果": "Ver recomendações",
  "查看综合分、收益、经验、安全性与置信度，再把合适的目标带回战斗模拟验证。":
    "Veja a pontuação geral, o lucro, o XP, a segurança e a confiança e depois leve os alvos adequados ao simulador de combate para confirmar.",
  "打开刷图推荐": "Abrir conselheiro de farm",
  "全局口径": "Configurações globais",
  "设置": "Configurações",
  "设置页决定队列如何评分、用多少线程与轮次，以及收益计算使用哪类市场价格。":
    "A página Configurações define como a fila pontua, quantas threads e rodadas usar e que tipo de preço de mercado o cálculo de lucro usa.",
  "评分模型": "Modelo de pontuação",
  "性能、稳定、成本权重合计 100%，性能内部还可细分收益、经验、DPS 与击杀。":
    "Os pesos de desempenho, estabilidade e custo somam 100%; o desempenho pode ser dividido em lucro, XP, DPS e abates.",
  "执行与线程": "Execução e threads",
  "并行更快、串行更省资源；并行线程上限也会影响批量模拟。":
    "O paralelo é mais rápido e o serial consome menos recursos; o limite de threads paralelas também afeta simulações em lote.",
  "采样与统计": "Amostragem e estatística",
  "轮次由基准与队列项共用；中位数融合越高，越不易被极端轮次带偏。":
    "As rodadas são compartilhadas pela linha de base e pelos itens da fila; uma mistura de mediana maior resiste melhor a rodadas extremas.",
  "价格与装备预设": "Preços e presets de equipamento",
  "可切换消耗品与掉落的取价口径、手动覆盖价格，并保存或恢复装备预设。":
    "Alterne como consumíveis e drops são precificados, sobrescreva preços manualmente e salve ou restaure presets de equipamento.",
  "打开设置": "Abrir configurações",
  "排障": "Solução de problemas",
  "常见问题": "Perguntas frequentes",
  "多数空状态或按钮不可用，是因为没有导入角色快照、尚未设置基准，或已有其他任务在运行。":
    "A maioria dos estados vazios ou botões desativados vem de snapshot ausente, linha de base não definida ou outra tarefa em execução.",
  "为什么「设为基准」或其他计算按钮不可用？": "Por que “Definir linha de base” ou outro botão de cálculo está desativado?",
  "先确认已在战斗模拟页导入当前角色；再检查队列页是否已选择目标场景、运行范围是否为「单一目标」，以及是否有其他模拟或行情任务正在运行。":
    "Confirme primeiro que o personagem atual foi importado na página Simulador de Combate; depois verifique se a página Fila tem alvo selecionado, escopo “alvo único” e nenhuma outra simulação ou tarefa de preços em execução.",
  "为什么多轮结果没有排名？": "Por que os resultados de várias rodadas não têm ranking?",
  "需要先在队列页设置基准、至少加入一个变体，并完成一次运行；多轮结果不会读取战斗模拟页的单次结果。":
    "Defina a linha de base na página Fila, adicione pelo menos uma variante e conclua uma execução; os resultados de várias rodadas não leem execuções únicas do simulador de combate.",
  "为什么「加入队列」提示没有差异？": "Por que “Adicionar à fila” diz que não há diferenças?",
  "当前角色配置与基准完全一致。请先在某个优化器里点「应用方案」，或在战斗模拟里修改配置后再回来加入队列。":
    "A configuração atual é idêntica à linha de base. Aplique primeiro um resultado em um otimizador ou altere a configuração na simulação de combate e depois volte para adicionar à fila.",
  "刷新页面后设置或角色数据会丢失吗？": "Configurações ou dados do personagem se perdem ao atualizar a página?",
  "全局设置、价格与配装预设保存在本地浏览器存储中，刷新后保留；角色快照需要在战斗模拟页重新导入。":
    "Configurações globais, preços e presets de equipamento ficam no armazenamento local do navegador e permanecem após atualizar; o snapshot do personagem precisa ser reimportado na página Simulador de Combate.",
  "开始一次模拟": "Iniciar uma simulação",
  "检查运行设置": "Verificar configurações de execução"
}

const ru: Record<string, string> = {
  "指南": "Руководство",
  "#指南说明":
    "Рекомендуемый порядок и ключевые моменты инструментов сайта: импорт слепка персонажа, симулятор боя и оптимизаторы, очередь и многораундовые результаты, а также советник фарма, настройки и частые вопросы.",
  "站内工具使用指南": "Руководство по инструментам сайта",
  "从导入角色快照开始，按推荐顺序了解战斗模拟、优化器、队列与多轮结果，其余章节可按需查阅。":
    "Начните с импорта слепка персонажа, затем в рекомендуемом порядке изучите симулятор боя, оптимизаторы и очередь с многораундовыми результатами; остальные разделы читайте по необходимости.",
  "推荐阅读顺序": "Рекомендуемый порядок чтения",
  "首次使用 → 战斗模拟 → 优化器 → 队列与多轮结果；其余章节可按需查阅。":
    "Первое использование → Симулятор боя → Оптимизаторы → Очередь и многораундовые результаты; остальное по необходимости.",
  "目录": "Содержание",
  "快速开始": "Быстрый старт",
  "开始之前": "Перед началом",
  "导入角色快照": "Импорт слепка персонажа",
  "站内所有工具共用同一份角色快照：装备、技能、食物饮料、房间与等级都来自它。先在战斗模拟页导入角色，或使用油猴脚本从游戏页一键读取。":
    "Все инструменты сайта используют один слепок персонажа: экипировка, навыки, еда и напитки, комнаты и уровни берутся из него. Сначала импортируйте персонажа на странице симулятора боя или считайте его одним кликом со страницы игры через userscript.",
  "在「战斗模拟」页的导入入口导入当前角色；组队模拟时一并导入队友快照。":
    "Импортируйте текущего персонажа через вход импорта на странице симулятора боя; для групповой симуляции импортируйте также слепки союзников.",
  "导入成功后，各工具页会显示已导入状态，可直接开始计算。":
    "После успешного импорта страницы инструментов показывают статус «импортирован», и можно сразу считать.",
  "强化模拟、生活技能页按其页面提示单独导入；刷新后如提示未导入，重新导入一次即可。":
    "Страницы улучшения и профессий импортируют свои данные по своим подсказкам; если после обновления написано «не импортирован», импортируйте ещё раз.",
  "打开战斗模拟": "Открыть симулятор боя",
  "核心流程": "Основной процесс",
  "战斗模拟": "Симулятор боя",
  "在战斗模拟页选择区域或地下城与难度，按需调整配装、技能与触发器，然后运行模拟查看 DPS、收益、经验与死亡等指标。":
    "На странице симулятора боя выберите зону или подземелье и сложность, при необходимости настройте экипировку, навыки и триггеры, затем запустите симуляцию и смотрите DPS, прибыль, опыт, смерти и другое.",
  "设置目标": "Настройка цели",
  "选择单个区域或批量范围、难度与模拟时长；批量范围适合横向比较多个区域。":
    "Выберите одну зону или пакетный диапазон, сложность и часы симуляции; пакетные диапазоны удобны для сравнения нескольких зон.",
  "调整配装与触发器": "Настройка экипировки и триггеров",
  "可套用配装或逐项调整食物、饮品、技能，并编辑技能触发器覆盖。":
    "Примените сборку или по очереди измените еду, напитки и навыки, а также отредактируйте переопределения триггеров навыков.",
  "查看结果": "Просмотр результатов",
  "运行后查看关键指标与完整结果明细；结果可作为后续优化的依据。":
    "После запуска посмотрите ключевые метрики и полную детализацию; результаты служат основой для оптимизации.",
  "提升建议": "Рекомендации по улучшению",
  "优化器": "Оптимизаторы",
  "食物、预算、触发器三个优化器都基于当前角色快照与同一套战斗模拟引擎，给出可直接应用的建议。":
    "Оптимизаторы еды, бюджета и триггеров используют текущий слепок персонажа и один и тот же движок боя, давая готовые к применению рекомендации.",
  "食物优化器": "Оптимизатор еды",
  "在角色存活的前提下，寻找最省钱的食物组合。": "Находит самую дешёвую комбинацию еды, при которой персонаж выживает.",
  "预算优化器": "Оптимизатор бюджета",
  "在给定预算内，按性价比逐步挑选装备强化、技能书与房屋升级，并自动写回主角配置，可一键撤销。":
    "В рамках бюджета шаг за шагом выбирает улучшения экипировки, книги навыков и улучшения дома по соотношению цена/качество, автоматически записывает результат главному персонажу и отменяется одним нажатием.",
  "触发器优化器": "Оптимизатор триггеров",
  "为每个已佩戴技能搜索触发条件组合，配对模拟并用独立随机种子复验，只改主角触发器。":
    "Ищет комбинации условий срабатывания для каждого надетого навыка, симулирует их парами и перепроверяет на независимых сидах; меняются только триггеры главного персонажа.",
  "应用与对比": "Применение и сравнение",
  "应用方案会修改当前角色配置；之后可到队列页点「加入队列」，用多轮结果验证改动是否真的有收益。":
    "Применение плана меняет текущую сборку; затем нажмите «Добавить в очередь» на странице очереди, чтобы проверить выгоду по многораундовым результатам.",
  "打开食物优化器": "Открыть оптимизатор еды",
  "打开预算优化器": "Открыть оптимизатор бюджета",
  "打开触发器优化器": "Открыть оптимизатор триггеров",
  "方案比较": "Сравнение вариантов",
  "队列与多轮结果": "Очередь и многораундовые результаты",
  "队列用于比较同一目标下的配装或技能变体：先记录基准，再让每个变体跑与基准相同轮数的配对模拟。":
    "Очередь сравнивает варианты экипировки или навыков на одной цели: сначала фиксируется эталон, затем каждый вариант симулируется на том же числе парных раундов.",
  "加入变体": "Добавление варианта",
  "在队列页导入角色并选择目标场景，点击「设为基准」保存当前配置为基准。":
    "На странице очереди импортируйте персонажа, выберите цель и нажмите «Задать эталон», чтобы сохранить текущую сборку как эталон.",
  "到优化器页面点「应用方案」（或在战斗模拟里修改配置），再回到队列页点「加入队列」。":
    "Нажмите «Применить план» в оптимизаторе (или измените сборку в симуляции боя) и вернитесь на страницу очереди, чтобы нажать «Добавить в очередь».",
  "运行队列": "Запуск очереди",
  "点击「运行队列」，页面会显示进度与上次运行状态。":
    "Нажмите «Запустить очередь» — страница покажет прогресс и статус последнего запуска.",
  "阅读多轮结果": "Чтение результатов",
  "比较综合分、利润与经验变化、稳定性与成本，需要留档时可导出 Excel。":
    "Сравните итоговую оценку, изменение прибыли и опыта, стабильность и стоимость; при необходимости экспортируйте в Excel.",
  "比较装备收益时尽量一次只改一个因素；修改轮数后建议重新「设为基准」。":
    "При сравнении прироста от экипировки меняйте только один фактор за раз; после изменения числа раундов снова нажмите «Задать эталон».",
  "打开队列": "Открыть очередь",
  "打开多轮结果": "Открыть многораундовые результаты",
  "目标筛选": "Отбор целей",
  "刷图推荐": "Советник фарма",
  "使用当前配装、加成与市场价格扫描范围内的区域与难度：先少量轮次粗排，再对排名靠前的目标追加多轮精算。":
    "Сканирует зоны и уровни сложности диапазона с текущей экипировкой, бонусами и ценами рынка: сначала несколько быстрых раундов для чернового рейтинга, затем уточнение лидеров дополнительными раундами.",
  "选择偏好与范围": "Выбор пресета и области",
  "按需选择推荐偏好与扫描范围（单刷区域、星球区域等），并设置复核数量与轮次。":
    "Выберите пресет рекомендаций и область сканирования (одиночные зоны, планетарные зоны и т. д.), а также число целей и раундов для уточнения.",
  "查看推荐结果": "Просмотр рекомендаций",
  "查看综合分、收益、经验、安全性与置信度，再把合适的目标带回战斗模拟验证。":
    "Посмотрите общую оценку, прибыль, опыт, безопасность и уверенность, затем верните подходящие цели в симулятор боя для проверки.",
  "打开刷图推荐": "Открыть советник фарма",
  "全局口径": "Общие параметры",
  "设置": "Настройки",
  "设置页决定队列如何评分、用多少线程与轮次，以及收益计算使用哪类市场价格。":
    "На странице настроек задаётся, как очередь оценивает, сколько потоков и раундов использовать и какой тип рыночной цены применять в расчёте прибыли.",
  "评分模型": "Модель оценки",
  "性能、稳定、成本权重合计 100%，性能内部还可细分收益、经验、DPS 与击杀。":
    "Веса производительности, стабильности и стоимости в сумме дают 100%, а внутри производительности можно разделить прибыль, опыт, DPS и убийства.",
  "执行与线程": "Выполнение и потоки",
  "并行更快、串行更省资源；并行线程上限也会影响批量模拟。":
    "Параллельный режим быстрее, последовательный экономит ресурсы; лимит параллельных потоков влияет и на пакетные симуляции.",
  "采样与统计": "Выборка и статистика",
  "轮次由基准与队列项共用；中位数融合越高，越不易被极端轮次带偏。":
    "Раунды общие для эталона и элементов очереди; чем выше смешение с медианой, тем меньше влияние крайних раундов.",
  "价格与装备预设": "Цены и пресеты экипировки",
  "可切换消耗品与掉落的取价口径、手动覆盖价格，并保存或恢复装备预设。":
    "Переключайте оценку расходников и добычи, задавайте ручные цены и сохраняйте или восстанавливайте пресеты экипировки.",
  "打开设置": "Открыть настройки",
  "排障": "Устранение проблем",
  "常见问题": "Частые вопросы",
  "多数空状态或按钮不可用，是因为没有导入角色快照、尚未设置基准，或已有其他任务在运行。":
    "Большинство пустых состояний и неактивных кнопок — из-за отсутствия слепка персонажа, не заданного эталона или другой выполняющейся задачи.",
  "为什么「设为基准」或其他计算按钮不可用？": "Почему «Задать эталон» или другая кнопка расчёта неактивна?",
  "先确认已在战斗模拟页导入当前角色；再检查队列页是否已选择目标场景、运行范围是否为「单一目标」，以及是否有其他模拟或行情任务正在运行。":
    "Сначала убедитесь, что текущий персонаж импортирован на странице симулятора боя; затем проверьте, что на странице очереди выбрана цель, область — «одна цель», и никакая другая симуляция или задача по ценам не выполняется.",
  "为什么多轮结果没有排名？": "Почему в многораундовых результатах нет рейтинга?",
  "需要先在队列页设置基准、至少加入一个变体，并完成一次运行；多轮结果不会读取战斗模拟页的单次结果。":
    "Сначала задайте эталон на странице очереди, добавьте хотя бы один вариант и завершите запуск; многораундовые результаты не читают одиночные запуски симулятора боя.",
  "为什么「加入队列」提示没有差异？": "Почему «Добавить в очередь» пишет, что различий нет?",
  "当前角色配置与基准完全一致。请先在某个优化器里点「应用方案」，或在战斗模拟里修改配置后再回来加入队列。":
    "Текущая сборка полностью совпадает с эталоном. Сначала нажмите «Применить план» в оптимизаторе или измените сборку в симуляции боя, затем вернитесь и добавьте в очередь.",
  "刷新页面后设置或角色数据会丢失吗？": "Пропадут ли настройки или данные персонажа после обновления страницы?",
  "全局设置、价格与配装预设保存在本地浏览器存储中，刷新后保留；角色快照需要在战斗模拟页重新导入。":
    "Общие настройки, цены и пресеты экипировки сохраняются в локальном хранилище браузера и остаются после обновления; слепок персонажа нужно заново импортировать на странице симулятора боя.",
  "开始一次模拟": "Запустить симуляцию",
  "检查运行设置": "Проверить настройки выполнения"
}

export default { zhCn, zhTw, en, ja, ko, fr, es, pt, ru }
