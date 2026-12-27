/** 「还原默认值」按钮与确认弹框的界面文案 */
const keys = [
  "还原默认值",
  "将把当前区域的参数恢复为默认值，是否继续？"
]

const values: Record<string, string[]> = {
  zhCn: [
    "还原默认值",
    "将把当前区域的参数恢复为默认值，是否继续？"
  ],
  zhTw: [
    "還原預設值",
    "將把目前區域的參數恢復為預設值，是否繼續？"
  ],
  en: [
    "Restore defaults",
    "This will reset the parameters in this section to their defaults. Continue?"
  ],
  ja: [
    "既定値に戻す",
    "このセクションのパラメータを既定値に戻します。続行しますか？"
  ],
  ko: [
    "기본값으로 복원",
    "이 영역의 매개변수를 기본값으로 되돌립니다. 계속할까요?"
  ],
  fr: [
    "Rétablir les valeurs par défaut",
    "Les paramètres de cette section seront rétablis à leurs valeurs par défaut. Continuer ?"
  ],
  es: [
    "Restaurar valores predeterminados",
    "Los parámetros de esta sección se restablecerán a sus valores predeterminados. ¿Continuar?"
  ],
  pt: [
    "Restaurar padrões",
    "Os parâmetros desta seção serão restaurados para os padrões. Continuar?"
  ],
  ru: [
    "Сбросить к значениям по умолчанию",
    "Параметры этого раздела будут сброшены к значениям по умолчанию. Продолжить?"
  ]
}

function build(lang: keyof typeof values): Record<string, string> {
  const list = values[lang]
  if (list.length !== keys.length) {
    throw new Error(`resetParams ${String(lang)} length mismatch: ${list.length} vs ${keys.length}`)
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
