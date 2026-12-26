/**
 * 多轮结果页的界面文案（中文原文为键）。
 * 其余共用文案（轮次、每日期望利润、变体等）已在 queue.ts / triggerOptimizer.ts 中登记，
 * 本文件只登记多轮结果页专属词条；简体中文只登记带占位符的键。
 */
const zhCn: Record<string, string> = {
  "#多轮结果说明":
    "展示最近一次队列运行的多轮结果：上方是评分模型与基准摘要，下方是带排序的评分排名表与每轮原始数据。综合分由性能、稳定、成本三部分按权重合成（性能看 DPS、每日期望利润、经验/小时、击杀/小时的增幅；稳定看四项指标波动；成本看升级成本、回本时间与每 0.01% 提升所需金币），点击列头可切换排序，也可把当前排序结果导出为 Excel。需要先在「队列」页设置基准并运行一次队列才会产生数据。",
  "{0}：镜子方案总成本（含基准件，按出售价值计入）": "{0}：镜子方案总成本（含基准件，按出售价值计入）",
  "{0}：右一价（收购价）": "{0}：右一价（收购价）",
  "{0}：左一价（买入参考价）": "{0}：左一价（买入参考价）",
  "截尾均值 {0}% + 中位数 {1}%": "截尾均值 {0}% + 中位数 {1}%",
  "收益 {0}% · 经验 {1}% · DPS {2}% · 击杀 {3}%": "收益 {0}% · 经验 {1}% · DPS {2}% · 击杀 {3}%",
  "性能 {0}% · 稳定 {1}% · 成本 {2}%": "性能 {0}% · 稳定 {1}% · 成本 {2}%",
  "有 {0} 个装备价格为手动输入（合计 {1}），未经市场数据验证。": "有 {0} 个装备价格为手动输入（合计 {1}），未经市场数据验证。"
}

const zhTw: Record<string, string> = {
  "{0}：镜子方案总成本（含基准件，按出售价值计入）": "{0}：鏡子方案總成本（含基準件，按出售價值計入）",
  "{0}：右一价（收购价）": "{0}：右一價（收購價）",
  "{0}：左一价（买入参考价）": "{0}：左一價（買入參考價）",
  "#多轮结果说明":
    "顯示最近一次佇列執行的多輪結果：上方是評分模型與基準摘要，下方是帶排序的評分排名表與每輪原始資料。綜合分由性能、穩定、成本三部分依權重合成（性能看 DPS、每日期望利潤、經驗/小時、擊殺/小時的增幅；穩定看四項指標波動；成本看升級成本、回本時間與每 0.01% 提升所需金幣），點擊欄頭可切換排序，也可把目前排序結果匯出為 Excel。需要先在「佇列」頁設定基準並執行一次佇列才會產生資料。",
  "成本分": "成本分",
  "成本评分口径": "成本評分口徑",
  "导出 Excel": "匯出 Excel",
  "导出 Excel 失败，请重试。": "匯出 Excel 失敗，請重試。",
  "导出中…": "匯出中…",
  "队列产生首批有效样本后，排行表和原始轮次数据会显示在这里。":
    "佇列產生首批有效樣本後，排行表和原始輪次資料會顯示在這裡。",
  "多轮模拟汇总": "多輪模擬彙總",
  "多轮排行正在准备中": "多輪排行正在準備中",
  "分项权重": "分項權重",
  "换下装备售价": "換下裝備售價",
  "回本时间": "回本時間",
  "击杀变化%": "擊殺變化%",
  "价格方式": "價格方式",
  "截尾均值 {0}% + 中位数 {1}%": "截尾均值 {0}% + 中位數 {1}%",
  "经验变化%": "經驗變化%",
  "利润变化%": "利潤變化%",
  "每轮原始数据": "每輪原始資料",
  "模拟次数": "模擬次數",
  "目标装备买入价": "目標裝備買入價",
  "评分模型": "評分模型",
  "评分排名": "評分排名",
  "前往队列": "前往佇列",
  "尚未设置基准，请先在「队列」页运行基准模拟。": "尚未設定基準，請先在「佇列」頁執行基準模擬。",
  "尚无多轮模拟结果。请先在「队列」页设置基准并运行队列。":
    "尚無多輪模擬結果。請先在「佇列」頁設定基準並執行佇列。",
  "升级成本": "升級成本",
  "收益 {0}% · 经验 {1}% · DPS {2}% · 击杀 {3}%": "收益 {0}% · 經驗 {1}% · DPS {2}% · 擊殺 {3}%",
  "四项全正时每0.01%所需金币": "四項全正時每0.01%所需金幣",
  "提升后EPH": "提升後EPH",
  "稳定分": "穩定分",
  "稳健聚合": "穩健聚合",
  "性能 {0}% · 稳定 {1}% · 成本 {2}%": "性能 {0}% · 穩定 {1}% · 成本 {2}%",
  "性能分": "性能分",
  "性能子权重": "性能子權重",
  "严格": "嚴格",
  "有 {0} 个装备价格为手动输入（合计 {1}），未经市场数据验证。": "有 {0} 個裝備價格為手動輸入（合計 {1}），未經市場資料驗證。",
  "装备净成本": "裝備淨成本",
  "综合": "綜合",
  "综合每0.01%所需金币": "綜合每0.01%所需金幣",
  "DPS变化%": "DPS變化%",
  "Δ利润/小时": "Δ利潤/小時"
}

const en: Record<string, string> = {
  "{0}：镜子方案总成本（含基准件，按出售价值计入）":
    "{0}: mirror plan total cost (incl. baseline piece, counted at sale value)",
  "{0}：右一价（收购价）": "{0}: right 1 (bid price)",
  "{0}：左一价（买入参考价）": "{0}: left 1 (reference ask price)",
  "#多轮结果说明":
    "Shows the multi-round results of the latest queue run: the score model and baseline summary on top, a sortable scored ranking table and raw per-round data below. The overall score combines performance, stability and cost by weights (performance looks at DPS, daily no-RNG profit, XP/h and kills/h gains; stability looks at the spread of those four metrics; cost looks at upgrade cost, payback time and gold per 0.01% gain). Click a column header to sort, or export the current sorted view to Excel. Set the baseline and run the queue once on the Queue page first to produce data.",
  "成本分": "Cost score",
  "成本评分口径": "Cost score mode",
  "导出 Excel": "Export Excel",
  "导出 Excel 失败，请重试。": "Exporting to Excel failed; try again.",
  "导出中…": "Exporting…",
  "队列产生首批有效样本后，排行表和原始轮次数据会显示在这里。":
    "The ranking and raw round tables will appear here once the queue produces its first useful samples.",
  "多轮模拟汇总": "Multi-round Summary",
  "多轮排行正在准备中": "Multi-round ranking is being prepared",
  "分项权重": "Component weights",
  "换下装备售价": "Replaced gear sale value",
  "回本时间": "Payback time",
  "击杀变化%": "Kills Δ%",
  "价格方式": "Price method",
  "截尾均值 {0}% + 中位数 {1}%": "Winsorized mean {0}% + median {1}%",
  "经验变化%": "XP Δ%",
  "利润变化%": "Profit Δ%",
  "每轮原始数据": "Raw Round Data",
  "模拟次数": "Sim Count",
  "目标装备买入价": "Target gear buy price",
  "评分模型": "Score Model",
  "评分排名": "Scored Ranking",
  "前往队列": "Go to Queue",
  "尚未设置基准，请先在「队列」页运行基准模拟。":
    "No baseline yet. Run the baseline simulation on the Queue page first.",
  "尚无多轮模拟结果。请先在「队列」页设置基准并运行队列。":
    "No multi-round results yet. Set the baseline and run the queue on the Queue page first.",
  "升级成本": "Upgrade cost",
  "收益 {0}% · 经验 {1}% · DPS {2}% · 击杀 {3}%": "Profit {0}% · XP {1}% · DPS {2}% · Kills {3}%",
  "四项全正时每0.01%所需金币": "Gold per 0.01% (all four > 0)",
  "提升后EPH": "EPH (Upgraded)",
  "稳定分": "Stability score",
  "稳健聚合": "Robust stats",
  "性能 {0}% · 稳定 {1}% · 成本 {2}%": "Performance {0}% · Stability {1}% · Cost {2}%",
  "性能分": "Performance score",
  "性能子权重": "Performance subweights",
  "严格": "Strict",
  "有 {0} 个装备价格为手动输入（合计 {1}），未经市场数据验证。":
    "{0} equipment price(s) (total {1}) were entered manually and were not verified against market data.",
  "装备净成本": "Gear net cost",
  "综合": "Composite",
  "综合每0.01%所需金币": "Gold per 0.01% (composite)",
  "DPS变化%": "DPS Δ%",
  "Δ利润/小时": "Δ Profit/h"
}

const ja: Record<string, string> = {
  "{0}：镜子方案总成本（含基准件，按出售价值计入）":
    "{0}：鏡合成プランの総コスト（基準装備を含み、売却価値で計上）",
  "{0}：右一价（收购价）": "{0}：右一価（買取価格）",
  "{0}：左一价（买入参考价）": "{0}：左一価（買い参考価格）",
  "#多轮结果说明":
    "直近のキュー実行の複数ラウンド結果を表示します：上に評価モデルとベースライン概要、下に並べ替え可能なスコアランキング表と毎ラウンドの生データがあります。総合スコアは性能・安定・コストを重み付けで合成します（性能は DPS・1日の期待利益・経験値/時間・撃破/時間の伸び、安定は4指標のばらつき、コストは強化コスト・回収時間・0.01% 向上あたりの必要ゴールド）。列見出しをクリックで並べ替え、表示中の順序のまま Excel にエクスポートできます。データを表示するには、先に「キュー」ページでベースラインを設定してキューを一度実行してください。",
  "成本分": "コストスコア",
  "成本评分口径": "コスト評価方式",
  "导出 Excel": "Excel にエクスポート",
  "导出 Excel 失败，请重试。": "Excel へのエクスポートに失敗しました。再試行してください。",
  "导出中…": "エクスポート中…",
  "队列产生首批有效样本后，排行表和原始轮次数据会显示在这里。":
    "キューが最初の有効なサンプルを生成すると、ランキング表と生データがここに表示されます。",
  "多轮模拟汇总": "複数ラウンド集計",
  "多轮排行正在准备中": "ランキングを準備中",
  "分项权重": "項目別重み",
  "换下装备售价": "外した装備の売却価値",
  "回本时间": "回収時間",
  "击杀变化%": "撃破変化%",
  "价格方式": "価格方式",
  "截尾均值 {0}% + 中位数 {1}%": "外れ値処理平均 {0}% + 中央値 {1}%",
  "经验变化%": "経験値変化%",
  "利润变化%": "利益変化%",
  "每轮原始数据": "ラウンド別生データ",
  "模拟次数": "シミュレーション回数",
  "目标装备买入价": "対象装備の購入価格",
  "评分模型": "評価モデル",
  "评分排名": "スコアランキング",
  "前往队列": "キューへ移動",
  "尚未设置基准，请先在「队列」页运行基准模拟。":
    "ベースラインが未設定です。先に「キュー」ページでベースラインを実行してください。",
  "尚无多轮模拟结果。请先在「队列」页设置基准并运行队列。":
    "複数ラウンドの結果はまだありません。まず「キュー」ページでベースラインを設定し、キューを実行してください。",
  "升级成本": "強化コスト",
  "收益 {0}% · 经验 {1}% · DPS {2}% · 击杀 {3}%": "収益 {0}% · 経験値 {1}% · DPS {2}% · 撃破 {3}%",
  "四项全正时每0.01%所需金币": "4項目すべて正の場合の 0.01% 当たり必要ゴールド",
  "提升后EPH": "向上後EPH",
  "稳定分": "安定スコア",
  "稳健聚合": "ロバスト集計",
  "性能 {0}% · 稳定 {1}% · 成本 {2}%": "性能 {0}% · 安定 {1}% · コスト {2}%",
  "性能分": "性能スコア",
  "性能子权重": "性能の内訳",
  "严格": "厳格",
  "有 {0} 个装备价格为手动输入（合计 {1}），未经市场数据验证。":
    "{0} 件の装備価格が手動入力です（合計 {1}）。市場データで検証されていません。",
  "装备净成本": "装備の純コスト",
  "综合": "総合",
  "综合每0.01%所需金币": "総合 0.01% 当たり必要ゴールド",
  "DPS变化%": "DPS変化%",
  "Δ利润/小时": "Δ利益/時間"
}

const ko: Record<string, string> = {
  "{0}：镜子方案总成本（含基准件，按出售价值计入）":
    "{0}: 거울 합성안 총비용(기준 장비 포함, 판매 가치로 계산)",
  "{0}：右一价（收购价）": "{0}: 우측 1가(매입가)",
  "{0}：左一价（买入参考价）": "{0}: 좌측 1가(매수 참고가)",
  "#多轮结果说明":
    "최근 대기열 실행의 다중 라운드 결과를 표시합니다: 위쪽은 평가 모델과 기준 요약, 아래쪽은 정렬 가능한 점수 순위표와 라운드별 원시 데이터입니다. 종합 점수는 성능·안정·비용을 가중치로 합성합니다(성능은 DPS·일일 기대 이익·경험치/시간·처치/시간 증가, 안정은 네 지표의 변동, 비용은 강화 비용·회수 시간·0.01% 향상당 필요 골드). 열 머리글을 클릭해 정렬을 바꾸고, 현재 정렬 상태 그대로 Excel로 내보낼 수 있습니다. 데이터를 보려면 먼저 「대기열」 페이지에서 기준을 설정하고 대기열을 한 번 실행하세요.",
  "成本分": "비용 점수",
  "成本评分口径": "비용 평가 기준",
  "导出 Excel": "Excel로 내보내기",
  "导出 Excel 失败，请重试。": "Excel 내보내기에 실패했습니다. 다시 시도하세요.",
  "导出中…": "내보내는 중…",
  "队列产生首批有效样本后，排行表和原始轮次数据会显示在这里。":
    "대기열에서 첫 유효 샘플이 생성되면 순위표와 원시 라운드 데이터가 여기에 표시됩니다.",
  "多轮模拟汇总": "다중 라운드 요약",
  "多轮排行正在准备中": "순위 준비 중",
  "分项权重": "항목별 가중치",
  "换下装备售价": "교체된 장비 판매 가치",
  "回本时间": "회수 시간",
  "击杀变化%": "처치 변화%",
  "价格方式": "가격 방식",
  "截尾均值 {0}% + 中位数 {1}%": "절사 평균 {0}% + 중앙값 {1}%",
  "经验变化%": "경험치 변화%",
  "利润变化%": "이익 변화%",
  "每轮原始数据": "라운드별 원시 데이터",
  "模拟次数": "시뮬레이션 횟수",
  "目标装备买入价": "대상 장비 매입가",
  "评分模型": "평가 모델",
  "评分排名": "점수 순위",
  "前往队列": "대기열로 이동",
  "尚未设置基准，请先在「队列」页运行基准模拟。":
    "기준이 아직 없습니다. 먼저 「대기열」 페이지에서 기준 시뮬레이션을 실행하세요.",
  "尚无多轮模拟结果。请先在「队列」页设置基准并运行队列。":
    "아직 다중 라운드 결과가 없습니다. 먼저 「대기열」 페이지에서 기준을 설정하고 대기열을 실행하세요.",
  "升级成本": "강화 비용",
  "收益 {0}% · 经验 {1}% · DPS {2}% · 击杀 {3}%": "이익 {0}% · 경험치 {1}% · DPS {2}% · 처치 {3}%",
  "四项全正时每0.01%所需金币": "네 항목 모두 양수일 때 0.01%당 필요 골드",
  "提升后EPH": "향상 후 EPH",
  "稳定分": "안정 점수",
  "稳健聚合": "견고 집계",
  "性能 {0}% · 稳定 {1}% · 成本 {2}%": "성능 {0}% · 안정 {1}% · 비용 {2}%",
  "性能分": "성능 점수",
  "性能子权重": "성능 세부 가중치",
  "严格": "엄격",
  "有 {0} 个装备价格为手动输入（合计 {1}），未经市场数据验证。":
    "장비 가격 {0}건이 수동 입력되었습니다(합계 {1}). 시세 데이터로 검증되지 않았습니다.",
  "装备净成本": "장비 순비용",
  "综合": "종합",
  "综合每0.01%所需金币": "종합 0.01%당 필요 골드",
  "DPS变化%": "DPS 변화%",
  "Δ利润/小时": "Δ이익/시간"
}

const fr: Record<string, string> = {
  "{0}：镜子方案总成本（含基准件，按出售价值计入）":
    "{0} : coût total du plan miroir (réf. incluse, valorisée à sa valeur de vente)",
  "{0}：右一价（收购价）": "{0} : droite 1 (prix acheteur)",
  "{0}：左一价（买入参考价）": "{0} : gauche 1 (prix ask de référence)",
  "#多轮结果说明":
    "Affiche les résultats multi-manches de la dernière exécution de la file : modèle de score et résumé de référence en haut, tableau de classement triable et données brutes par manche en bas. Le score global combine performance, stabilité et coût selon des poids (performance : gains de DPS, profit quotidien attendu, XP/h et éliminations/h ; stabilité : dispersion de ces quatre indicateurs ; coût : coût d'amélioration, délai de rentabilité et or par gain de 0,01 %). Cliquez sur un en-tête pour trier, ou exportez la vue triée vers Excel. Définissez d'abord la référence et lancez la file une fois depuis la page File d'attente pour obtenir des données.",
  "成本分": "Score de coût",
  "成本评分口径": "Mode du score de coût",
  "导出 Excel": "Exporter Excel",
  "导出 Excel 失败，请重试。": "Échec de l'export Excel ; réessayez.",
  "导出中…": "Exportation…",
  "队列产生首批有效样本后，排行表和原始轮次数据会显示在这里。":
    "Le classement et les données brutes par manche apparaîtront ici dès que la file aura produit ses premiers échantillons valides.",
  "多轮模拟汇总": "Résumé multi-manches",
  "多轮排行正在准备中": "Classement en préparation",
  "分项权重": "Poids des composantes",
  "换下装备售价": "Valeur de revente de l'équipement remplacé",
  "回本时间": "Délai de rentabilité",
  "击杀变化%": "Éliminations Δ%",
  "价格方式": "Méthode de prix",
  "截尾均值 {0}% + 中位数 {1}%": "Moyenne winsorisée {0} % + médiane {1} %",
  "经验变化%": "XP Δ%",
  "利润变化%": "Profit Δ%",
  "每轮原始数据": "Données brutes par manche",
  "模拟次数": "Simulations",
  "目标装备买入价": "Prix d'achat de l'équipement cible",
  "评分模型": "Modèle de score",
  "评分排名": "Classement par score",
  "前往队列": "Aller à la file",
  "尚未设置基准，请先在「队列」页运行基准模拟。":
    "Aucune référence. Lancez d'abord la simulation de référence sur la page File d'attente.",
  "尚无多轮模拟结果。请先在「队列」页设置基准并运行队列。":
    "Aucun résultat multi-manches. Définissez la référence et lancez la file depuis la page File d'attente.",
  "升级成本": "Coût d'amélioration",
  "收益 {0}% · 经验 {1}% · DPS {2}% · 击杀 {3}%":
    "Profit {0} % · XP {1} % · DPS {2} % · Éliminations {3} %",
  "四项全正时每0.01%所需金币": "Or par 0,01 % (quatre > 0)",
  "提升后EPH": "EPH (amélioré)",
  "稳定分": "Score de stabilité",
  "稳健聚合": "Stats robustes",
  "性能 {0}% · 稳定 {1}% · 成本 {2}%": "Performance {0} % · Stabilité {1} % · Coût {2} %",
  "性能分": "Score de performance",
  "性能子权重": "Sous-poids de performance",
  "严格": "Strict",
  "有 {0} 个装备价格为手动输入（合计 {1}），未经市场数据验证。":
    "{0} prix d'équipement (total {1}) ont été saisis manuellement et ne sont pas vérifiés par rapport aux données du marché.",
  "装备净成本": "Coût net de l'équipement",
  "综合": "Composite",
  "综合每0.01%所需金币": "Or par 0,01 % (composite)",
  "DPS变化%": "DPS Δ%",
  "Δ利润/小时": "Δ Profit/h"
}

const es: Record<string, string> = {
  "{0}：镜子方案总成本（含基准件，按出售价值计入）":
    "{0}: coste total del plan espejo (incluye pieza base, valorada a su precio de venta)",
  "{0}：右一价（收购价）": "{0}: derecha 1 (precio de compra)",
  "{0}：左一价（买入参考价）": "{0}: izquierda 1 (precio ask de referencia)",
  "#多轮结果说明":
    "Muestra los resultados multirronda de la última ejecución de la cola: arriba el modelo de puntuación y el resumen de referencia; abajo la tabla de clasificación ordenable y los datos brutos por ronda. La puntuación global combina rendimiento, estabilidad y coste con pesos (rendimiento: mejoras de DPS, beneficio diario esperado, XP/h y bajas/h; estabilidad: dispersión de esas cuatro métricas; coste: coste de mejora, tiempo de amortización y oro por cada 0,01 % de mejora). Pulsa una cabecera para ordenar o exporta la vista ordenada a Excel. Define primero la referencia y ejecuta la cola una vez en la página Cola para obtener datos.",
  "成本分": "Puntuación de coste",
  "成本评分口径": "Modo de puntuación de coste",
  "导出 Excel": "Exportar a Excel",
  "导出 Excel 失败，请重试。": "Falló la exportación a Excel; inténtalo de nuevo.",
  "导出中…": "Exportando…",
  "队列产生首批有效样本后，排行表和原始轮次数据会显示在这里。":
    "La clasificación y los datos brutos por ronda aparecerán aquí en cuanto la cola produzca las primeras muestras válidas.",
  "多轮模拟汇总": "Resumen multirronda",
  "多轮排行正在准备中": "Preparando la clasificación",
  "分项权重": "Pesos por componente",
  "换下装备售价": "Valor de venta del equipo reemplazado",
  "回本时间": "Tiempo de amortización",
  "击杀变化%": "Bajas Δ%",
  "价格方式": "Método de precio",
  "截尾均值 {0}% + 中位数 {1}%": "Media winsorizada {0}% + mediana {1}%",
  "经验变化%": "XP Δ%",
  "利润变化%": "Beneficio Δ%",
  "每轮原始数据": "Datos brutos por ronda",
  "模拟次数": "Simulaciones",
  "目标装备买入价": "Precio de compra del equipo objetivo",
  "评分模型": "Modelo de puntuación",
  "评分排名": "Clasificación por puntuación",
  "前往队列": "Ir a la cola",
  "尚未设置基准，请先在「队列」页运行基准模拟。":
    "Aún no hay referencia. Ejecuta primero la simulación de referencia en la página Cola.",
  "尚无多轮模拟结果。请先在「队列」页设置基准并运行队列。":
    "Aún no hay resultados multirronda. Define la referencia y ejecuta la cola en la página Cola.",
  "升级成本": "Coste de mejora",
  "收益 {0}% · 经验 {1}% · DPS {2}% · 击杀 {3}%": "Beneficio {0}% · XP {1}% · DPS {2}% · Bajas {3}%",
  "四项全正时每0.01%所需金币": "Oro por 0,01 % (los cuatro > 0)",
  "提升后EPH": "EPH (mejorado)",
  "稳定分": "Puntuación de estabilidad",
  "稳健聚合": "Estadística robusta",
  "性能 {0}% · 稳定 {1}% · 成本 {2}%": "Rendimiento {0}% · Estabilidad {1}% · Coste {2}%",
  "性能分": "Puntuación de rendimiento",
  "性能子权重": "Subpesos de rendimiento",
  "严格": "Estricto",
  "有 {0} 个装备价格为手动输入（合计 {1}），未经市场数据验证。":
    "{0} precio(s) de equipo (total {1}) se introdujeron a mano y no se verificaron con datos de mercado.",
  "装备净成本": "Coste neto del equipo",
  "综合": "Combinado",
  "综合每0.01%所需金币": "Oro por 0,01 % (combinado)",
  "DPS变化%": "DPS Δ%",
  "Δ利润/小时": "Δ Beneficio/h"
}

const pt: Record<string, string> = {
  "{0}：镜子方案总成本（含基准件，按出售价值计入）":
    "{0}: custo total do plano espelho (inclui peça base, contada pelo valor de venda)",
  "{0}：右一价（收购价）": "{0}: direita 1 (preço de compra)",
  "{0}：左一价（买入参考价）": "{0}: esquerda 1 (preço ask de referência)",
  "#多轮结果说明":
    "Mostra os resultados de várias rodadas da última execução da fila: acima, o modelo de pontuação e o resumo da linha de base; abaixo, a tabela de classificação ordenável e os dados brutos por rodada. A pontuação geral combina desempenho, estabilidade e custo por pesos (desempenho: ganhos de DPS, lucro diário esperado, XP/h e abates/h; estabilidade: dispersão dessas quatro métricas; custo: custo de aprimoramento, tempo de retorno e ouro por 0,01 % de melhoria). Clique em um cabeçalho para ordenar ou exporte a visualização ordenada para Excel. Defina primeiro a linha de base e execute a fila uma vez na página Fila para gerar dados.",
  "成本分": "Pontuação de custo",
  "成本评分口径": "Modo da pontuação de custo",
  "导出 Excel": "Exportar Excel",
  "导出 Excel 失败，请重试。": "Falha ao exportar para Excel; tente novamente.",
  "导出中…": "Exportando…",
  "队列产生首批有效样本后，排行表和原始轮次数据会显示在这里。":
    "O ranking e os dados brutos por rodada aparecerão aqui assim que a fila produzir as primeiras amostras válidas.",
  "多轮模拟汇总": "Resumo de várias rodadas",
  "多轮排行正在准备中": "Preparando o ranking",
  "分项权重": "Pesos dos componentes",
  "换下装备售价": "Valor de venda do equipamento substituído",
  "回本时间": "Tempo de retorno",
  "击杀变化%": "Abates Δ%",
  "价格方式": "Método de preço",
  "截尾均值 {0}% + 中位数 {1}%": "Média winsorizada {0}% + mediana {1}%",
  "经验变化%": "XP Δ%",
  "利润变化%": "Lucro Δ%",
  "每轮原始数据": "Dados brutos por rodada",
  "模拟次数": "Simulações",
  "目标装备买入价": "Preço de compra do equipamento alvo",
  "评分模型": "Modelo de pontuação",
  "评分排名": "Ranking por pontuação",
  "前往队列": "Ir para a fila",
  "尚未设置基准，请先在「队列」页运行基准模拟。":
    "Nenhuma linha de base. Execute primeiro a simulação da linha de base na página Fila.",
  "尚无多轮模拟结果。请先在「队列」页设置基准并运行队列。":
    "Ainda não há resultados de várias rodadas. Defina a linha de base e execute a fila na página Fila.",
  "升级成本": "Custo de aprimoramento",
  "收益 {0}% · 经验 {1}% · DPS {2}% · 击杀 {3}%": "Lucro {0}% · XP {1}% · DPS {2}% · Abates {3}%",
  "四项全正时每0.01%所需金币": "Ouro por 0,01 % (todos os quatro > 0)",
  "提升后EPH": "EPH (aprimorado)",
  "稳定分": "Pontuação de estabilidade",
  "稳健聚合": "Estatística robusta",
  "性能 {0}% · 稳定 {1}% · 成本 {2}%": "Desempenho {0}% · Estabilidade {1}% · Custo {2}%",
  "性能分": "Pontuação de desempenho",
  "性能子权重": "Subpesos de desempenho",
  "严格": "Estrito",
  "有 {0} 个装备价格为手动输入（合计 {1}），未经市场数据验证。":
    "{0} preço(s) de equipamento (total {1}) foram digitados manualmente e não foram verificados com dados de mercado.",
  "装备净成本": "Custo líquido do equipamento",
  "综合": "Composto",
  "综合每0.01%所需金币": "Ouro por 0,01 % (composto)",
  "DPS变化%": "DPS Δ%",
  "Δ利润/小时": "Δ Lucro/h"
}

const ru: Record<string, string> = {
  "{0}：镜子方案总成本（含基准件，按出售价值计入）":
    "{0}: полная стоимость плана зеркала (включая эталонную вещь по цене продажи)",
  "{0}：右一价（收购价）": "{0}: правый 1 (цена покупки)",
  "{0}：左一价（买入参考价）": "{0}: левый 1 (справочный Ask)",
  "#多轮结果说明":
    "Показывает многораундовые результаты последнего запуска очереди: сверху модель оценки и сводка эталона, ниже — сортируемая таблица рейтинга и сырые данные по раундам. Итоговая оценка объединяет производительность, стабильность и стоимость по весам (производительность: прирост DPS, ожидаемой прибыли в день, опыта/ч и убийств/ч; стабильность: разброс этих четырёх метрик; стоимость: затраты на улучшение, срок окупаемости и золото на каждый 0,01 % прироста). Нажмите на заголовок для сортировки или экспортируйте текущий вид в Excel. Чтобы появились данные, сначала задайте эталон и запустите очередь на странице «Очередь».",
  "成本分": "Оценка стоимости",
  "成本评分口径": "Режим оценки стоимости",
  "导出 Excel": "Экспорт в Excel",
  "导出 Excel 失败，请重试。": "Не удалось экспортировать в Excel; повторите попытку.",
  "导出中…": "Экспорт…",
  "队列产生首批有效样本后，排行表和原始轮次数据会显示在这里。":
    "Рейтинг и сырые данные по раундам появятся здесь, как только очередь получит первые пригодные выборки.",
  "多轮模拟汇总": "Сводка по раундам",
  "多轮排行正在准备中": "Рейтинг готовится",
  "分项权重": "Веса компонентов",
  "换下装备售价": "Выручка от проданного снаряжения",
  "回本时间": "Срок окупаемости",
  "击杀变化%": "Убийства Δ%",
  "价格方式": "Способ оценки",
  "截尾均值 {0}% + 中位数 {1}%": "Усечённое среднее {0}% + медиана {1}%",
  "经验变化%": "Опыт Δ%",
  "利润变化%": "Прибыль Δ%",
  "每轮原始数据": "Сырые данные по раундам",
  "模拟次数": "Симуляций",
  "目标装备买入价": "Цена покупки целевой экипировки",
  "评分模型": "Модель оценки",
  "评分排名": "Рейтинг по оценке",
  "前往队列": "Перейти к очереди",
  "尚未设置基准，请先在「队列」页运行基准模拟。":
    "Эталон ещё не задан. Сначала запустите расчёт эталона на странице «Очередь».",
  "尚无多轮模拟结果。请先在「队列」页设置基准并运行队列。":
    "Пока нет многораундовых результатов. Задайте эталон и запустите очередь на странице «Очередь».",
  "升级成本": "Затраты на улучшение",
  "收益 {0}% · 经验 {1}% · DPS {2}% · 击杀 {3}%":
    "Прибыль {0}% · Опыт {1}% · DPS {2}% · Убийства {3}%",
  "四项全正时每0.01%所需金币": "Золото на 0,01 % (все четыре > 0)",
  "提升后EPH": "EPH (после улучшения)",
  "稳定分": "Оценка стабильности",
  "稳健聚合": "Устойчивая статистика",
  "性能 {0}% · 稳定 {1}% · 成本 {2}%":
    "Производительность {0}% · Стабильность {1}% · Стоимость {2}%",
  "性能分": "Оценка производительности",
  "性能子权重": "Подвеса производительности",
  "严格": "Строгий",
  "有 {0} 个装备价格为手动输入（合计 {1}），未经市场数据验证。":
    "Цен экипировки, введённых вручную: {0} (итого {1}); они не сверены с рыночными данными.",
  "装备净成本": "Чистая стоимость экипировки",
  "综合": "Комбинированный",
  "综合每0.01%所需金币": "Золото на 0,01 % (комбинированный)",
  "DPS变化%": "DPS Δ%",
  "Δ利润/小时": "Δ Прибыль/ч"
}

export default { zhCn, zhTw, en, ja, ko, fr, es, pt, ru }
