/** 「清除当前角色数据」按钮与多角色询问弹框的界面文案 */
const keys = [
  "清除当前角色数据",
  "清除角色数据",
  "当前存在多角色数据，是否要清除？",
  "清除后各工具页需要重新导入角色快照，该操作不可撤销。",
  "清除队友数据",
  "清除个人数据",
  "全部清除"
]

const values: Record<string, string[]> = {
  zhCn: [
    "清除当前角色数据",
    "清除角色数据",
    "当前存在多角色数据，是否要清除？",
    "清除后各工具页需要重新导入角色快照，该操作不可撤销。",
    "清除队友数据",
    "清除个人数据",
    "全部清除"
  ],
  zhTw: [
    "清除目前角色資料",
    "清除角色資料",
    "目前存在多角色資料，是否要清除？",
    "清除後各工具頁需要重新匯入角色快照，此操作無法復原。",
    "清除隊友資料",
    "清除個人資料",
    "全部清除"
  ],
  en: [
    "Clear current character data",
    "Clear character data",
    "Multiple characters exist. Do you want to clear them?",
    "After clearing, each tool page needs a character snapshot imported again. This cannot be undone.",
    "Clear party data",
    "Clear personal data",
    "Clear all"
  ],
  ja: [
    "現在のキャラクターデータを消去",
    "キャラクターデータを消去",
    "複数のキャラクターデータがあります。消去しますか？",
    "消去後は各ツールページでキャラクタースナップショットを再取り込みする必要があります。この操作は元に戻せません。",
    "チームメンバーのデータを消去",
    "個人データを消去",
    "すべて消去"
  ],
  ko: [
    "현재 캐릭터 데이터 지우기",
    "캐릭터 데이터 지우기",
    "여러 캐릭터 데이터가 있습니다. 지우시겠습니까?",
    "지운 뒤에는 각 도구 페이지에서 캐릭터 스냅샷을 다시 가져와야 하며, 되돌릴 수 없습니다.",
    "파티 데이터 지우기",
    "개인 데이터 지우기",
    "전체 지우기"
  ],
  fr: [
    "Effacer les données du personnage actuel",
    "Effacer les données de personnage",
    "Plusieurs personnages existent. Voulez-vous les effacer ?",
    "Après l'effacement, chaque page d'outil devra réimporter un instantané de personnage. Cette action est irréversible.",
    "Effacer les données d'équipe",
    "Effacer les données personnelles",
    "Tout effacer"
  ],
  es: [
    "Borrar los datos del personaje actual",
    "Borrar datos de personaje",
    "Hay varios personajes. ¿Quieres borrarlos?",
    "Tras borrarlos, cada página de herramienta necesitará importar de nuevo una instantánea del personaje. Esta acción no se puede deshacer.",
    "Borrar datos del equipo",
    "Borrar datos personales",
    "Borrar todo"
  ],
  pt: [
    "Limpar os dados do personagem atual",
    "Limpar dados de personagem",
    "Existem vários personagens. Deseja limpá-los?",
    "Após limpar, cada página de ferramenta precisará importar novamente um snapshot do personagem. Esta ação não pode ser desfeita.",
    "Limpar dados da equipe",
    "Limpar dados pessoais",
    "Limpar tudo"
  ],
  ru: [
    "Очистить данные текущего персонажа",
    "Очистить данные персонажа",
    "Обнаружено несколько персонажей. Очистить их?",
    "После очистки на каждой странице инструмента потребуется заново импортировать снимок персонажа. Действие необратимо.",
    "Очистить данные команды",
    "Очистить личные данные",
    "Очистить всё"
  ]
}

function build(lang: keyof typeof values): Record<string, string> {
  const list = values[lang]
  if (list.length !== keys.length) {
    throw new Error(`characterClear ${String(lang)} length mismatch: ${list.length} vs ${keys.length}`)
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
