/** 资产估值页「价值曲线」卡片文案 */
const keys = [
  "价值曲线",
  "#价值曲线说明",
  "总资产价值",
  "正在计算价值曲线",
  "价值曲线计算失败，请稍后重试",
  "该时间段内暂无足够的价格历史"
]

const values: Record<string, string[]> = {
  zhCn: [
    "价值曲线",
    "按当前持有的物品与装备数量，结合最近的历史行情估算总资产随时间的走势；恶意抬价、压价的报价会自动按邻近价格修正。房屋按当前材料价另计，不计入曲线。",
    "总资产价值",
    "正在计算价值曲线",
    "价值曲线计算失败，请稍后重试",
    "该时间段内暂无足够的价格历史"
  ],
  zhTw: [
    "價值曲線",
    "依目前持有的物品與裝備數量，結合最近的歷史行情估算總資產隨時間的走勢；惡意抬價、壓價的報價會自動依鄰近價格修正。房屋依目前材料價另計，不計入曲線。",
    "總資產價值",
    "正在計算價值曲線",
    "價值曲線計算失敗，請稍後重試",
    "該時間段內暫無足夠的價格歷史"
  ],
  en: [
    "Value trend",
    "Estimates how your total assets changed over time from the items and equipment you hold and recent market history. Prices pushed up or down maliciously are corrected from nearby quotes. House value (current material prices) is not included.",
    "Total asset value",
    "Calculating value trend",
    "Failed to calculate the value trend. Please try again later",
    "Not enough price history in this period"
  ],
  ja: [
    "価値推移",
    "現在のアイテム・装備の所持数と最近の相場履歴から、総資産の推移を推定します。悪意のある高値・安値の出品は近隣の価格で自動補正されます。家は現在の材料価格で別計算のため、グラフには含まれません。",
    "総資産価値",
    "価値推移を計算中",
    "価値推移の計算に失敗しました。しばらくして再試行してください",
    "この期間には十分な価格履歴がありません"
  ],
  ko: [
    "가치 추이",
    "현재 보유한 아이템·장비 수량과 최근 시세 이력을 바탕으로 총자산의 변화를 추정합니다. 악의적인 고가·저가 호가는 주변 가격으로 자동 보정됩니다. 집은 현재 재료 가격으로 별도 계산되어 그래프에 포함되지 않습니다.",
    "총자산 가치",
    "가치 추이 계산 중",
    "가치 추이 계산에 실패했습니다. 잠시 후 다시 시도하세요",
    "이 기간에는 충분한 가격 이력이 없습니다"
  ],
  fr: [
    "Évolution de la valeur",
    "Estime l'évolution de vos actifs à partir des objets et équipements détenus et de l'historique récent du marché. Les prix artificiellement haussés ou baissés sont corrigés d'après les cotations voisines. La maison (prix actuels des matériaux) n'est pas incluse.",
    "Valeur totale des actifs",
    "Calcul de l'évolution de la valeur",
    "Échec du calcul de l'évolution de la valeur. Veuillez réessayer plus tard",
    "Pas assez d'historique de prix sur cette période"
  ],
  es: [
    "Evolución del valor",
    "Estima la evolución de tus activos a partir de los objetos y equipos que tienes y del historial reciente del mercado. Los precios inflados o hundidos se corrigen con las cotizaciones cercanas. La casa (precios actuales de materiales) no se incluye.",
    "Valor total de los activos",
    "Calculando la evolución del valor",
    "No se pudo calcular la evolución del valor. Inténtalo de nuevo más tarde",
    "No hay suficiente historial de precios en este periodo"
  ],
  pt: [
    "Evolução do valor",
    "Estima a evolução dos seus ativos a partir dos itens e equipamentos que possui e do histórico recente do mercado. Preços inflados ou derrubados são corrigidos pelas cotações próximas. A casa (preços atuais dos materiais) não é incluída.",
    "Valor total dos ativos",
    "Calculando a evolução do valor",
    "Falha ao calcular a evolução do valor. Tente novamente mais tarde",
    "Não há histórico de preços suficiente neste período"
  ],
  ru: [
    "Динамика стоимости",
    "Оценивает изменение стоимости активов по имеющимся предметам и снаряжению с учётом недавней истории рынка. Завышенные и заниженные цены автоматически корректируются по соседним котировкам. Дом (по текущим ценам материалов) не учитывается.",
    "Общая стоимость активов",
    "Расчёт динамики стоимости",
    "Не удалось рассчитать динамику стоимости. Повторите попытку позже",
    "За этот период недостаточно истории цен"
  ]
}

function build(lang: keyof typeof values): Record<string, string> {
  const list = values[lang]
  if (list.length !== keys.length) {
    throw new Error(`assetValue ${String(lang)} length mismatch: ${list.length} vs ${keys.length}`)
  }
  const result: Record<string, string> = {}
  keys.forEach((key, index) => {
    result[key] = list[index]
  })
  return result
}

export default {
  zhCn: build("zhCn"),
  zhTw: build("zhTw"),
  en: build("en"),
  ja: build("ja"),
  ko: build("ko"),
  fr: build("fr"),
  es: build("es"),
  pt: build("pt"),
  ru: build("ru")
}
