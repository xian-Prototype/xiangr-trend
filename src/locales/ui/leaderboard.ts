/** 利润排行页个性化与等级过滤文案 */
const keys = [
  "个性化",
  "#利润排行个性化提示",
  "不显示高于当前等级的行动",
  "#按等级过滤提示",
  "#个性化安装脚本说明",
  "#个性化导入数据说明",
  "#个性化脚本安装后提示",
  "#个性化导入保持主站登录"
]

const values: Record<string, string[]> = {
  zhCn: [
    "个性化",
    "使用已导入的角色数据（装备、职业等级、成就、房屋、社区与公会加成）重新计算利润排行；未勾选时沿用默认配置。",
    "不显示高于当前等级的行动",
    "勾选后隐藏要求等级高于当前职业等级的行动；当前等级已计入所选饮料的临时等级加成与等级要求变化。",
    "未检测到「从主站导入」脚本。安装并启用脚本后刷新页面，即可读取角色数据并开启个性化计算。",
    "已检测到导入脚本。请从已登录的游戏主站标签页读取当前角色数据，导入成功后会自动开启个性化计算。",
    "安装或更新后请刷新当前页面。",
    "请保持游戏主站标签页处于登录状态。"
  ],
  zhTw: [
    "個人化",
    "使用已匯入的角色資料（裝備、職業等級、成就、房屋、社群與公會加成）重新計算利潤排行；未勾選時沿用預設設定。",
    "不顯示高於目前等級的行動",
    "勾選後隱藏要求等級高於目前職業等級的行動；目前等級已計入所選飲料的臨時等級加成與等級要求變化。",
    "未偵測到「從主站匯入」腳本。安裝並啟用腳本後重新整理頁面，即可讀取角色資料並開啟個人化計算。",
    "已偵測到匯入腳本。請從已登入的遊戲主站分頁讀取目前角色資料，匯入成功後會自動開啟個人化計算。",
    "安裝或更新後請重新整理目前頁面。",
    "請保持遊戲主站分頁處於登入狀態。"
  ],
  en: [
    "Personalized",
    "Recalculates the profit ranking from your imported character data (equipment, skill levels, achievements, house, community and guild bonuses). When unchecked, the default configuration is used.",
    "Hide actions above current level",
    "Hides actions whose required level is higher than your current skill level. Temporary level bonuses and increased level requirements from selected drinks are included.",
    "The \"Import from main site\" script was not detected. Install and enable it, then refresh this page to read your character data and enable personalized calculation.",
    "Import script detected. Read your character data from a logged-in main site tab; personalized calculation will be enabled automatically after a successful import.",
    "Refresh this page after installing or updating the script.",
    "Keep the game's main site tab logged in."
  ],
  ja: [
    "パーソナライズ",
    "インポートしたキャラクターデータ（装備、スキルレベル、実績、家、コミュニティ・ギルドのボーナス）を使って利益ランキングを再計算します。チェックを外すとデフォルト設定を使用します。",
    "現在のレベルを超えるアクションを非表示",
    "必要レベルが現在のスキルレベルを上回るアクションを非表示にします。選択したドリンクによる一時的なレベル上昇と必要レベルの上昇も考慮されます。",
    "「本サイトから取り込み」スクリプトが見つかりません。インストールして有効にした後、このページを再読み込みするとキャラクターデータを読み込んでパーソナライズ計算を有効にできます。",
    "取り込みスクリプトを検出しました。ログイン済みの本サイトのタブから現在のキャラクターデータを読み込んでください。取り込みが成功するとパーソナライズ計算が自動的に有効になります。",
    "インストールまたは更新後、このページを再読み込みしてください。",
    "ゲーム本サイトのタブはログインしたままにしてください。"
  ],
  ko: [
    "개인화",
    "가져온 캐릭터 데이터(장비, 스킬 레벨, 업적, 집, 커뮤니티·길드 보너스)로 수익 순위를 다시 계산합니다. 선택을 해제하면 기본 설정을 사용합니다.",
    "현재 레벨보다 높은 행동 숨기기",
    "요구 레벨이 현재 스킬 레벨보다 높은 행동을 숨깁니다. 선택한 음료의 일시적 레벨 상승과 레벨 요구량 증가도 반영됩니다.",
    "'본 사이트에서 가져오기' 스크립트를 찾을 수 없습니다. 설치하고 활성화한 뒤 이 페이지를 새로 고침하면 캐릭터 데이터를 읽고 개인화 계산을 사용할 수 있습니다.",
    "가져오기 스크립트를 감지했습니다. 로그인된 본 사이트 탭에서 현재 캐릭터 데이터를 가져오세요. 성공적으로 가져오면 개인화 계산이 자동으로 활성화됩니다.",
    "설치 또는 업데이트 후 이 페이지를 새로 고침하세요.",
    "게임 본 사이트 탭의 로그인 상태를 유지하세요."
  ],
  fr: [
    "Personnalisé",
    "Recalcule le classement des profits à partir des données importées de votre personnage (équipement, niveaux de compétence, succès, maison, bonus de communauté et de guilde). Décoché, la configuration par défaut est utilisée.",
    "Masquer les actions au-dessus du niveau actuel",
    "Masque les actions dont le niveau requis dépasse votre niveau de compétence actuel. Les bonus temporaires de niveau et les exigences accrues des boissons sélectionnées sont pris en compte.",
    "Le script « Importer depuis le site principal » n'a pas été détecté. Installez-le et activez-le, puis actualisez cette page pour lire les données de votre personnage et activer le calcul personnalisé.",
    "Script d'import détecté. Lisez les données de votre personnage depuis un onglet du site principal connecté ; le calcul personnalisé sera activé automatiquement après une importation réussie.",
    "Actualisez cette page après avoir installé ou mis à jour le script.",
    "Gardez l'onglet du site principal du jeu connecté."
  ],
  es: [
    "Personalizado",
    "Recalcula la clasificación de ganancias usando los datos importados de tu personaje (equipo, niveles de habilidad, logros, casa, bonificaciones de comunidad y gremio). Si se desmarca, se usa la configuración predeterminada.",
    "Ocultar acciones por encima del nivel actual",
    "Oculta las acciones cuyo nivel requerido supera tu nivel de habilidad actual. Se incluyen las bonificaciones temporales de nivel y los requisitos adicionales de las bebidas seleccionadas.",
    "No se detectó el script «Importar desde el sitio principal». Instálalo y actívalo, luego actualiza esta página para leer los datos de tu personaje y activar el cálculo personalizado.",
    "Script de importación detectado. Lee los datos de tu personaje desde una pestaña del sitio principal con sesión iniciada; el cálculo personalizado se activará automáticamente tras una importación correcta.",
    "Actualiza esta página después de instalar o actualizar el script.",
    "Mantén iniciada la sesión en la pestaña del sitio principal del juego."
  ],
  pt: [
    "Personalizado",
    "Recalcula o ranking de lucros com os dados importados do seu personagem (equipamento, níveis de habilidade, conquistas, casa, bônus de comunidade e guilda). Desmarcado, a configuração padrão é usada.",
    "Ocultar ações acima do nível atual",
    "Oculta as ações cujo nível exigido é maior que seu nível de habilidade atual. Bônus temporários de nível e requisitos extras das bebidas selecionadas são considerados.",
    "O script \"Importar do site principal\" não foi detectado. Instale e ative-o, depois atualize esta página para ler os dados do seu personagem e ativar o cálculo personalizado.",
    "Script de importação detectado. Leia os dados do seu personagem em uma aba do site principal com sessão iniciada; o cálculo personalizado será ativado automaticamente após uma importação bem-sucedida.",
    "Atualize esta página após instalar ou atualizar o script.",
    "Mantenha a sessão iniciada na aba do site principal do jogo."
  ],
  ru: [
    "Персонализация",
    "Пересчитывает рейтинг прибыли по импортированным данным персонажа (снаряжение, уровни навыков, достижения, дом, бонусы сообщества и гильдии). Если снять флажок, используются настройки по умолчанию.",
    "Скрыть действия выше текущего уровня",
    "Скрывает действия, требуемый уровень которых выше текущего уровня навыка. Учитываются временные бонусы к уровню и повышенные требования от выбранных напитков.",
    "Скрипт «Импорт с основного сайта» не обнаружен. Установите и включите его, затем обновите эту страницу, чтобы прочитать данные персонажа и включить персонализированный расчёт.",
    "Скрипт импорта обнаружен. Прочитайте данные персонажа из вкладки основного сайта с выполненным входом; после успешного импорта персонализированный расчёт включится автоматически.",
    "Обновите эту страницу после установки или обновления скрипта.",
    "Держите вкладку основного сайта игры в состоянии входа."
  ]
}

function build(lang: keyof typeof values): Record<string, string> {
  const list = values[lang]
  if (list.length !== keys.length) {
    throw new Error(`leaderboard ${String(lang)} length mismatch: ${list.length} vs ${keys.length}`)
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
