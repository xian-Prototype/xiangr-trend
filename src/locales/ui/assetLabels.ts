/** 资产估值页的分组、表头与建筑（房屋房间）名称文案 */
const keys = [
  "全部",
  "背包",
  "装备栏",
  "工具",
  "房屋",
  "物品",
  "分类",
  "单价",
  "小计",
  "暂无数据",
  "Archery Range",
  "Armory",
  "Brewery",
  "Dairy Barn",
  "Dining Room",
  "Dojo",
  "Forge",
  "Garden",
  "Gym",
  "Kitchen",
  "Laboratory",
  "Library",
  "Log Shed",
  "Mystical Study",
  "Observatory",
  "Sewing Parlor",
  "Workshop"
]

const values: Record<string, string[]> = {
  zhCn: [
    "全部", "背包", "装备栏", "工具", "房屋", "物品", "分类", "单价", "小计", "暂无数据",
    "射箭场", "军械库", "酿酒厂", "奶牛棚", "餐厅", "道场", "锻造坊", "花园", "健身房",
    "厨房", "实验室", "图书馆", "木料棚", "神秘书房", "观星台", "缝纫室", "工坊"
  ],
  zhTw: [
    "全部", "背包", "裝備欄", "工具", "房屋", "物品", "分類", "單價", "小計", "暫無資料",
    "射箭場", "軍械庫", "釀酒廠", "奶牛棚", "餐廳", "道場", "鍛造坊", "花園", "健身房",
    "廚房", "實驗室", "圖書館", "木料棚", "神祕書房", "觀星台", "縫紉室", "工坊"
  ],
  en: [
    "All", "Inventory", "Equipment", "Tool", "House", "Item", "Category", "Unit price", "Subtotal", "No data",
    "Archery Range", "Armory", "Brewery", "Dairy Barn", "Dining Room", "Dojo", "Forge", "Garden", "Gym",
    "Kitchen", "Laboratory", "Library", "Log Shed", "Mystical Study", "Observatory", "Sewing Parlor", "Workshop"
  ],
  ja: [
    "すべて", "バッグ", "装備欄", "ツール", "家", "アイテム", "分類", "単価", "小計", "データなし",
    "アーチェリー場", "武器庫", "醸造所", "酪農舎", "食堂", "道場", "鍛冶場", "庭園", "ジム",
    "厨房", "実験室", "図書室", "木材小屋", "神秘の書斎", "天文台", "裁縫室", "作業場"
  ],
  ko: [
    "전체", "가방", "장비", "도구", "하우스", "아이템", "분류", "단가", "소계", "데이터 없음",
    "양궁장", "무기고", "양조장", "낙농 헛간", "식당", "도장", "단야장", "정원", "체육관",
    "주방", "실험실", "도서관", "목재 창고", "신비한 서재", "천문대", "재봉실", "작업장"
  ],
  fr: [
    "Tout", "Inventaire", "Équipement", "Outils", "Maison", "Objet", "Catégorie", "Prix unitaire", "Sous-total", "Aucune donnée",
    "Stand de tir à l'arc", "Armurerie", "Brasserie", "Étable laitière", "Salle à manger", "Dojo", "Forge", "Jardin", "Salle de sport",
    "Cuisine", "Laboratoire", "Bibliothèque", "Remise à bois", "Cabinet mystique", "Observatoire", "Atelier de couture", "Atelier"
  ],
  es: [
    "Todo", "Inventario", "Equipo", "Herramientas", "Casa", "Objeto", "Categoría", "Precio unitario", "Subtotal", "Sin datos",
    "Campo de tiro con arco", "Armería", "Cervecería", "Establo lechero", "Comedor", "Dojo", "Forja", "Jardín", "Gimnasio",
    "Cocina", "Laboratorio", "Biblioteca", "Cobertizo de troncos", "Estudio místico", "Observatorio", "Sala de costura", "Taller"
  ],
  pt: [
    "Tudo", "Inventário", "Equipamento", "Ferramentas", "Casa", "Item", "Categoria", "Preço unitário", "Subtotal", "Sem dados",
    "Campo de arco e flecha", "Armaria", "Cervejaria", "Estábulo leiteiro", "Sala de jantar", "Dojo", "Forja", "Jardim", "Academia",
    "Cozinha", "Laboratório", "Biblioteca", "Galpão de toras", "Gabinete místico", "Observatório", "Sala de costura", "Oficina"
  ],
  ru: [
    "Все", "Инвентарь", "Снаряжение", "Инструменты", "Дом", "Предмет", "Категория", "Цена за штуку", "Итого", "Нет данных",
    "Стрельбище", "Оружейная", "Пивоварня", "Молочная ферма", "Столовая", "Додзё", "Кузница", "Сад", "Спортзал",
    "Кухня", "Лаборатория", "Библиотека", "Дровяной сарай", "Мистический кабинет", "Обсерватория", "Швейная мастерская", "Мастерская"
  ]
}

function build(lang: keyof typeof values): Record<string, string> {
  const list = values[lang]
  if (list.length !== keys.length) {
    throw new Error(`assetLabels ${String(lang)} length mismatch: ${list.length} vs ${keys.length}`)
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
