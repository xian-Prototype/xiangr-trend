/** 脚本管理器安装教程与说明文案 */
const keys = [
  "安装脚本管理器",
  "#脚本管理器说明",
  "#脚本管理器步骤1",
  "#脚本管理器步骤2",
  "#脚本管理器步骤3",
  "#脚本管理器Tampermonkey说明",
  "#脚本管理器Violentmonkey说明",
  "前往安装",
  "#脚本管理器检测提示",
  "继续安装导入脚本"
]

const values: Record<string, string[]> = {
  zhCn: [
    "安装脚本管理器",
    "「从主站导入」是一段纯文本脚本，不是浏览器插件，必须借助脚本管理器（如 Tampermonkey、暴力猴）才能在浏览器中运行。请只从下方官方渠道安装脚本管理器，本站不会要求你安装任何来源不明的扩展。",
    "选择下方任意一款脚本管理器，前往对应浏览器的扩展商店安装。",
    "安装完成后在浏览器扩展管理中启用它，再回到本页面。",
    "点击下方「继续安装导入脚本」，在新标签页中确认安装脚本。",
    "功能全面，支持 Chrome、Edge、Firefox、Safari 等主流浏览器。",
    "开源轻量，支持 Chrome、Edge、Firefox。",
    "前往安装",
    "如果已经安装过脚本管理器，无需重复安装，直接点击下方「继续安装导入脚本」即可。",
    "继续安装导入脚本"
  ],
  zhTw: [
    "安裝腳本管理器",
    "「從主站匯入」是一段純文字腳本，不是瀏覽器擴充功能，必須藉助腳本管理器（如 Tampermonkey、暴力猴）才能在瀏覽器中執行。請只從下方官方管道安裝腳本管理器，本站不會要求你安裝任何來源不明的擴充功能。",
    "選擇下方任一款腳本管理器，前往對應瀏覽器的擴充商店安裝。",
    "安裝完成後在瀏覽器擴充功能管理中啟用它，再回到本頁面。",
    "點擊下方「繼續安裝匯入腳本」，在新分頁中確認安裝腳本。",
    "功能完整，支援 Chrome、Edge、Firefox、Safari 等主流瀏覽器。",
    "開源輕量，支援 Chrome、Edge、Firefox。",
    "前往安裝",
    "如果已經安裝過腳本管理器，無需重複安裝，直接點擊下方「繼續安裝匯入腳本」即可。",
    "繼續安裝匯入腳本"
  ],
  en: [
    "Install script manager",
    "\"Import from main site\" is a plain-text script, not a browser extension. It requires a userscript manager such as Tampermonkey or Violentmonkey to run. Please install the manager only from the official links below; this site will not ask you to install any unknown extension.",
    "Choose a userscript manager below and install it from your browser's extension store.",
    "Enable it in your browser's extension settings after installation, then return to this page.",
    "Click \"Continue to install import script\" below and confirm the installation on the new tab.",
    "Full-featured and works with Chrome, Edge, Firefox, Safari and other major browsers.",
    "Lightweight and open source, supports Chrome, Edge and Firefox.",
    "Install",
    "If you already have a userscript manager installed, skip the installation steps and click \"Continue to install import script\" below.",
    "Continue to install import script"
  ],
  ja: [
    "スクリプトマネージャーをインストール",
    "「本サイトから取り込み」はブラウザ拡張ではなくプレーンテキストのスクリプトであり、実行には Tampermonkey や Violentmonkey などのユーザースクリプトマネージャーが必要です。マネージャーは下記の公式リンクからのみインストールしてください。当サイトが不明な拡張機能のインストールを求めることはありません。",
    "下記からユーザースクリプトマネージャーを選び、お使いのブラウザの拡張機能ストアからインストールしてください。",
    "インストール後、ブラウザの拡張機能設定で有効にしてからこのページに戻ってください。",
    "下の「取り込みスクリプトのインストールを続ける」をクリックし、新しいタブでインストールを確認してください。",
    "高機能で、Chrome、Edge、Firefox、Safari などの主要ブラウザに対応しています。",
    "オープンソースで軽量、Chrome、Edge、Firefox に対応しています。",
    "インストールへ",
    "ユーザースクリプトマネージャーをインストール済みの場合は、インストール作業は不要です。下の「取り込みスクリプトのインストールを続ける」をクリックしてください。",
    "取り込みスクリプトのインストールを続ける"
  ],
  ko: [
    "스크립트 매니저 설치",
    "'본 사이트에서 가져오기'는 브라우저 확장 프로그램이 아닌 일반 텍스트 스크립트이며, 실행하려면 Tampermonkey나 Violentmonkey 같은 사용자 스크립트 매니저가 필요합니다. 아래 공식 링크에서만 매니저를 설치하세요. 이 사이트는 출처가 불분명한 확장 프로그램 설치를 요구하지 않습니다.",
    "아래에서 사용자 스크립트 매니저를 선택하고 사용 중인 브라우저의 확장 프로그램 스토어에서 설치하세요.",
    "설치 후 브라우저 확장 프로그램 관리에서 활성화한 다음 이 페이지로 돌아오세요.",
    "아래의 \"가져오기 스크립트 설치 계속하기\"를 클릭하고 새 탭에서 설치를 확인하세요.",
    "다양한 기능을 제공하며 Chrome, Edge, Firefox, Safari 등 주요 브라우저를 지원합니다.",
    "오픈 소스의 경량 도구로 Chrome, Edge, Firefox를 지원합니다.",
    "설치하러 가기",
    "사용자 스크립트 매니저를 이미 설치했다면 설치 단계를 건너뛰고 아래의 \"가져오기 스크립트 설치 계속하기\"를 클릭하세요.",
    "가져오기 스크립트 설치 계속하기"
  ],
  fr: [
    "Installez un gestionnaire de scripts",
    "« Importer depuis le site principal » est un script en texte brut, pas une extension de navigateur. Il nécessite un gestionnaire de scripts utilisateur comme Tampermonkey ou Violentmonkey pour s'exécuter. Installez le gestionnaire uniquement via les liens officiels ci-dessous ; ce site ne vous demandera jamais d'installer une extension inconnue.",
    "Choisissez un gestionnaire de scripts ci-dessous et installez-le depuis la boutique d'extensions de votre navigateur.",
    "Activez-le dans les paramètres des extensions du navigateur après l'installation, puis revenez sur cette page.",
    "Cliquez sur « Continuer l'installation du script d'import » ci-dessous et confirmez l'installation dans le nouvel onglet.",
    "Complet et compatible avec Chrome, Edge, Firefox, Safari et les autres navigateurs majeurs.",
    "Léger et open source, compatible avec Chrome, Edge et Firefox.",
    "Installer",
    "Si vous avez déjà installé un gestionnaire de scripts, ignorez les étapes d'installation et cliquez sur « Continuer l'installation du script d'import » ci-dessous.",
    "Continuer l'installation du script d'import"
  ],
  es: [
    "Instala un gestor de scripts",
    "«Importar desde el sitio principal» es un script de texto plano, no una extensión del navegador. Necesita un gestor de scripts de usuario como Tampermonkey o Violentmonkey para ejecutarse. Instala el gestor solo desde los enlaces oficiales de abajo; este sitio no te pedirá instalar ninguna extensión desconocida.",
    "Elige un gestor de scripts abajo e instálalo desde la tienda de extensiones de tu navegador.",
    "Actívalo en la gestión de extensiones del navegador tras instalarlo y vuelve a esta página.",
    "Haz clic en «Continuar con la instalación del script de importación» abajo y confirma la instalación en la nueva pestaña.",
    "Completo y compatible con Chrome, Edge, Firefox, Safari y otros navegadores principales.",
    "Ligero y de código abierto, compatible con Chrome, Edge y Firefox.",
    "Instalar",
    "Si ya tienes instalado un gestor de scripts, omite los pasos de instalación y haz clic en «Continuar con la instalación del script de importación» abajo.",
    "Continuar con la instalación del script de importación"
  ],
  pt: [
    "Instale um gerenciador de scripts",
    "\"Importar do site principal\" é um script de texto simples, não uma extensão do navegador. Ele precisa de um gerenciador de scripts de usuário como Tampermonkey ou Violentmonkey para rodar. Instale o gerenciador apenas pelos links oficiais abaixo; este site não pedirá que você instale nenhuma extensão desconhecida.",
    "Escolha um gerenciador de scripts abaixo e instale-o na loja de extensões do seu navegador.",
    "Ative-o nas configurações de extensões do navegador após a instalação e volte a esta página.",
    "Clique em \"Continuar a instalação do script de importação\" abaixo e confirme a instalação na nova aba.",
    "Completo e compatível com Chrome, Edge, Firefox, Safari e outros navegadores principais.",
    "Leve e de código aberto, compatível com Chrome, Edge e Firefox.",
    "Instalar",
    "Se você já instalou um gerenciador de scripts, pule as etapas de instalação e clique em \"Continuar a instalação do script de importação\" abaixo.",
    "Continuar a instalação do script de importação"
  ],
  ru: [
    "Установите менеджер скриптов",
    "«Импорт с основного сайта» — это обычный текстовый скрипт, а не расширение браузера. Для его запуска нужен менеджер пользовательских скриптов, например Tampermonkey или Violentmonkey. Устанавливайте менеджер только по официальным ссылкам ниже; этот сайт не просит устанавливать неизвестные расширения.",
    "Выберите менеджер скриптов ниже и установите его из магазина расширений вашего браузера.",
    "После установки включите его в управлении расширениями браузера и вернитесь на эту страницу.",
    "Нажмите «Продолжить установку скрипта импорта» ниже и подтвердите установку на новой вкладке.",
    "Широкие возможности, поддерживает Chrome, Edge, Firefox, Safari и другие основные браузеры.",
    "Открытый и лёгкий, поддерживает Chrome, Edge и Firefox.",
    "Установить",
    "Если менеджер скриптов уже установлен, пропустите шаги установки и нажмите «Продолжить установку скрипта импорта» ниже.",
    "Продолжить установку скрипта импорта"
  ]
}

function build(lang: keyof typeof values): Record<string, string> {
  const list = values[lang]
  if (list.length !== keys.length) {
    throw new Error(`scriptManager ${String(lang)} length mismatch: ${list.length} vs ${keys.length}`)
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
