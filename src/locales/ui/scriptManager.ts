/** 脚本管理器安装教程与检测提示文案 */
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
  "继续安装导入脚本",
  "正在检测脚本管理器…"
]

const values: Record<string, string[]> = {
  zhCn: [
    "安装脚本管理器",
    "浏览器需要先安装脚本管理器扩展，才能安装并运行「从主站导入」脚本。",
    "选择下方任意一款脚本管理器，前往对应浏览器的扩展商店安装。",
    "安装完成后在浏览器扩展管理中启用它，再回到本页面。",
    "点击下方「继续安装导入脚本」，在新标签页中确认安装脚本。",
    "功能全面，支持 Chrome、Edge、Firefox、Safari 等主流浏览器。",
    "开源轻量，支持 Chrome、Edge、Firefox。",
    "前往安装",
    "如果已安装脚本管理器仍看到此提示，可能是浏览器限制了检测，直接点击下方按钮打开脚本安装页即可。",
    "继续安装导入脚本",
    "正在检测脚本管理器…"
  ],
  zhTw: [
    "安裝腳本管理器",
    "瀏覽器需要先安裝腳本管理器擴充功能，才能安裝並執行「從主站匯入」腳本。",
    "選擇下方任一款腳本管理器，前往對應瀏覽器的擴充商店安裝。",
    "安裝完成後在瀏覽器擴充功能管理中啟用它，再回到本頁面。",
    "點擊下方「繼續安裝匯入腳本」，在新分頁中確認安裝腳本。",
    "功能完整，支援 Chrome、Edge、Firefox、Safari 等主流瀏覽器。",
    "開源輕量，支援 Chrome、Edge、Firefox。",
    "前往安裝",
    "如果已安裝腳本管理器仍看到此提示，可能是瀏覽器限制了偵測，直接點擊下方按鈕開啟腳本安裝頁即可。",
    "繼續安裝匯入腳本",
    "正在偵測腳本管理器…"
  ],
  en: [
    "Install script manager",
    "Your browser needs a userscript manager extension to install and run the \"Import from main site\" script.",
    "Choose a userscript manager below and install it from your browser's extension store.",
    "Enable it in your browser's extension settings after installation, then return to this page.",
    "Click \"Continue to install import script\" below and confirm the installation on the new tab.",
    "Full-featured and works with Chrome, Edge, Firefox, Safari and other major browsers.",
    "Lightweight and open source, supports Chrome, Edge and Firefox.",
    "Install",
    "If you already have a userscript manager and still see this prompt, your browser may be restricting detection. Click the button below to open the script installation page directly.",
    "Continue to install import script",
    "Checking userscript manager…"
  ],
  ja: [
    "スクリプトマネージャーをインストール",
    "「本サイトから取り込み」スクリプトをインストールして実行するには、ブラウザにユーザースクリプトマネージャーの拡張機能が必要です。",
    "下記からユーザースクリプトマネージャーを選び、お使いのブラウザの拡張機能ストアからインストールしてください。",
    "インストール後、ブラウザの拡張機能設定で有効にしてからこのページに戻ってください。",
    "下の「取り込みスクリプトのインストールを続ける」をクリックし、新しいタブでインストールを確認してください。",
    "高機能で、Chrome、Edge、Firefox、Safari などの主要ブラウザに対応しています。",
    "オープンソースで軽量、Chrome、Edge、Firefox に対応しています。",
    "インストールへ",
    "ユーザースクリプトマネージャーをインストール済みなのにこの表示が出る場合は、ブラウザが検出を制限している可能性があります。下のボタンからスクリプトのインストールページを直接開いてください。",
    "取り込みスクリプトのインストールを続ける",
    "ユーザースクリプトマネージャーを確認中…"
  ],
  ko: [
    "스크립트 매니저 설치",
    "'본 사이트에서 가져오기' 스크립트를 설치하고 실행하려면 브라우저에 사용자 스크립트 매니저 확장 프로그램이 필요합니다.",
    "아래에서 사용자 스크립트 매니저를 선택하고 사용 중인 브라우저의 확장 프로그램 스토어에서 설치하세요.",
    "설치 후 브라우저 확장 프로그램 관리에서 활성화한 다음 이 페이지로 돌아오세요.",
    "아래의 \"가져오기 스크립트 설치 계속하기\"를 클릭하고 새 탭에서 설치를 확인하세요.",
    "다양한 기능을 제공하며 Chrome, Edge, Firefox, Safari 등 주요 브라우저를 지원합니다.",
    "오픈 소스의 경량 도구로 Chrome, Edge, Firefox를 지원합니다.",
    "설치하러 가기",
    "사용자 스크립트 매니저를 이미 설치했는데도 이 안내가 보이면 브라우저가 감지를 제한하고 있을 수 있습니다. 아래 버튼을 눌러 스크립트 설치 페이지를 직접 여세요.",
    "가져오기 스크립트 설치 계속하기",
    "사용자 스크립트 매니저 확인 중…"
  ],
  fr: [
    "Installez un gestionnaire de scripts",
    "Une extension de gestionnaire de scripts utilisateur est nécessaire pour installer et exécuter le script « Importer depuis le site principal ».",
    "Choisissez un gestionnaire de scripts ci-dessous et installez-le depuis la boutique d'extensions de votre navigateur.",
    "Activez-le dans les paramètres des extensions du navigateur après l'installation, puis revenez sur cette page.",
    "Cliquez sur « Continuer l'installation du script d'import » ci-dessous et confirmez l'installation dans le nouvel onglet.",
    "Complet et compatible avec Chrome, Edge, Firefox, Safari et les autres navigateurs majeurs.",
    "Léger et open source, compatible avec Chrome, Edge et Firefox.",
    "Installer",
    "Si vous avez déjà un gestionnaire de scripts et voyez encore ce message, votre navigateur limite peut-être la détection. Cliquez sur le bouton ci-dessous pour ouvrir directement la page d'installation du script.",
    "Continuer l'installation du script d'import",
    "Vérification du gestionnaire de scripts…"
  ],
  es: [
    "Instala un gestor de scripts",
    "El navegador necesita una extensión gestora de scripts de usuario para instalar y ejecutar el script «Importar desde el sitio principal».",
    "Elige un gestor de scripts abajo e instálalo desde la tienda de extensiones de tu navegador.",
    "Actívalo en la gestión de extensiones del navegador tras instalarlo y vuelve a esta página.",
    "Haz clic en «Continuar con la instalación del script de importación» abajo y confirma la instalación en la nueva pestaña.",
    "Completo y compatible con Chrome, Edge, Firefox, Safari y otros navegadores principales.",
    "Ligero y de código abierto, compatible con Chrome, Edge y Firefox.",
    "Instalar",
    "Si ya tienes un gestor de scripts y sigues viendo este aviso, puede que tu navegador esté limitando la detección. Haz clic en el botón de abajo para abrir directamente la página de instalación del script.",
    "Continuar con la instalación del script de importación",
    "Comprobando gestor de scripts…"
  ],
  pt: [
    "Instale um gerenciador de scripts",
    "O navegador precisa de uma extensão gerenciadora de scripts de usuário para instalar e executar o script \"Importar do site principal\".",
    "Escolha um gerenciador de scripts abaixo e instale-o na loja de extensões do seu navegador.",
    "Ative-o nas configurações de extensões do navegador após a instalação e volte a esta página.",
    "Clique em \"Continuar a instalação do script de importação\" abaixo e confirme a instalação na nova aba.",
    "Completo e compatível com Chrome, Edge, Firefox, Safari e outros navegadores principais.",
    "Leve e de código aberto, compatível com Chrome, Edge e Firefox.",
    "Instalar",
    "Se você já tem um gerenciador de scripts e ainda vê este aviso, o navegador pode estar limitando a detecção. Clique no botão abaixo para abrir diretamente a página de instalação do script.",
    "Continuar a instalação do script de importação",
    "Verificando gerenciador de scripts…"
  ],
  ru: [
    "Установите менеджер скриптов",
    "Для установки и запуска скрипта «Импорт с основного сайта» в браузере необходимо расширение-менеджер пользовательских скриптов.",
    "Выберите менеджер скриптов ниже и установите его из магазина расширений вашего браузера.",
    "После установки включите его в управлении расширениями браузера и вернитесь на эту страницу.",
    "Нажмите «Продолжить установку скрипта импорта» ниже и подтвердите установку на новой вкладке.",
    "Широкие возможности, поддерживает Chrome, Edge, Firefox, Safari и другие основные браузеры.",
    "Открытый и лёгкий, поддерживает Chrome, Edge и Firefox.",
    "Установить",
    "Если менеджер скриптов уже установлен, но вы всё ещё видите это сообщение, возможно, браузер ограничивает обнаружение. Нажмите кнопку ниже, чтобы открыть страницу установки скрипта напрямую.",
    "Продолжить установку скрипта импорта",
    "Проверка менеджера скриптов…"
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
