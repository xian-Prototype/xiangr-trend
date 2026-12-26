/** 未导入角色快照提示与主站导入按钮的界面文案 */
const keys = [
  "尚未导入角色快照",
  "安装油猴脚本并打开已登录的游戏页后，点击「从主站导入」即可读取当前角色快照。",
  "前往资产估值并导入",
  "从主站导入",
  "导入脚本版本过旧，请先更新导入脚本",
  "等待导入脚本响应超时，请刷新页面后重试",
  "从主站导入失败，请确认已登录游戏主站标签页"
]

const values: Record<string, string[]> = {
  zhCn: [
    "尚未导入角色快照",
    "安装油猴脚本并打开已登录的游戏页后，点击「从主站导入」即可读取当前角色快照。",
    "前往资产估值并导入",
    "从主站导入",
    "导入脚本版本过旧，请先更新导入脚本",
    "等待导入脚本响应超时，请刷新页面后重试",
    "从主站导入失败，请确认已登录游戏主站标签页"
  ],
  zhTw: [
    "尚未匯入角色快照",
    "安裝油猴腳本並開啟已登入的遊戲頁後，點擊「從主站匯入」即可讀取目前角色快照。",
    "前往資產估值並匯入",
    "從主站匯入",
    "匯入腳本版本過舊，請先更新匯入腳本",
    "等待匯入腳本回應逾時，請重新整理頁面後重試",
    "從主站匯入失敗，請確認已登入遊戲主站分頁"
  ],
  en: [
    "No character snapshot imported",
    "Install the userscript and open the logged-in game page, then click “Import from Main Site” to load the current character snapshot.",
    "Go to Asset Valuation to import",
    "Import from Main Site",
    "The userscript is outdated. Please update it first.",
    "Timed out waiting for the userscript response. Refresh the page and try again.",
    "Import from the main site failed. Make sure a logged-in main-site tab is open."
  ],
  ja: [
    "キャラクタースナップショットが未取り込みです",
    "ユーザースクリプトを入れてログイン済みのゲームページを開き、「メインサイトから取り込み」を押すと、現在のキャラクタースナップショットを読み込めます。",
    "資産集計へ移動して取り込む",
    "メインサイトから取り込み",
    "ユーザースクリプトが古いです。先に更新してください。",
    "ユーザースクリプトの応答待ちがタイムアウトしました。ページを再読み込みして再試行してください。",
    "メインサイトからの取り込みに失敗しました。ログイン済みのメインサイトタブが開いているか確認してください。"
  ],
  ko: [
    "가져온 캐릭터 스냅샷이 없습니다",
    "유저스크립트를 설치하고 로그인한 게임 페이지를 연 뒤 '메인 사이트에서 가져오기'를 누르면 현재 캐릭터 스냅샷을 불러옵니다.",
    "자산 집계로 이동해 가져오기",
    "메인 사이트에서 가져오기",
    "유저스크립트 버전이 오래되었습니다. 먼저 업데이트하세요.",
    "유저스크립트 응답 대기 시간이 초과되었습니다. 페이지를 새로 고친 뒤 다시 시도하세요.",
    "메인 사이트에서 가져오기에 실패했습니다. 로그인한 메인 사이트 탭이 열려 있는지 확인하세요."
  ],
  fr: [
    "Aucun instantané de personnage importé",
    "Installez le userscript et ouvrez la page du jeu connectée, puis cliquez sur « Importer depuis le site principal » pour charger l'instantané du personnage.",
    "Aller à l'évaluation d'actifs pour importer",
    "Importer depuis le site principal",
    "Le userscript est obsolète. Veuillez d'abord le mettre à jour.",
    "Délai d'attente dépassé pour la réponse du userscript. Actualisez la page et réessayez.",
    "Échec de l'import depuis le site principal. Vérifiez qu'un onglet du site principal connecté est ouvert."
  ],
  es: [
    "No se ha importado ninguna instantánea del personaje",
    "Instala el userscript y abre la página del juego con la sesión iniciada; luego pulsa «Importar del sitio principal» para cargar la instantánea del personaje.",
    "Ir a Valoración de activos para importar",
    "Importar del sitio principal",
    "El userscript está desactualizado. Actualízalo primero.",
    "Se agotó el tiempo de espera de la respuesta del userscript. Actualiza la página e inténtalo de nuevo.",
    "Error al importar del sitio principal. Comprueba que haya una pestaña del sitio principal con la sesión iniciada."
  ],
  pt: [
    "Nenhum snapshot de personagem importado",
    "Instale o userscript e abra a página do jogo conectada, depois clique em “Importar do site principal” para carregar o snapshot do personagem.",
    "Ir para Avaliação de ativos para importar",
    "Importar do site principal",
    "O userscript está desatualizado. Atualize-o primeiro.",
    "Tempo esgotado aguardando a resposta do userscript. Atualize a página e tente novamente.",
    "Falha ao importar do site principal. Verifique se há uma aba do site principal conectada aberta."
  ],
  ru: [
    "Снимок персонажа не импортирован",
    "Установите userscript и откройте страницу игры с выполненным входом, затем нажмите «Импорт с основного сайта», чтобы загрузить снимок персонажа.",
    "Перейти к оценке активов и импортировать",
    "Импорт с основного сайта",
    "Userscript устарел. Сначала обновите его.",
    "Время ожидания ответа userscript истекло. Обновите страницу и повторите попытку.",
    "Не удалось импортировать с основного сайта. Убедитесь, что открыта вкладка основного сайта с выполненным входом."
  ]
}

function build(lang: keyof typeof values): Record<string, string> {
  const list = values[lang]
  if (list.length !== keys.length) {
    throw new Error(`importPrompt ${String(lang)} length mismatch: ${list.length} vs ${keys.length}`)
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
