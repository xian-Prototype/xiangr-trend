import { createI18n } from "vue-i18n"
import lang from "./lang"

export type MessageSchema = typeof lang
export type Lang = keyof MessageSchema

const storageKey = "lang-storage-key"
const defaultLang: Lang = "en"

/** 根据浏览器/系统语言推断默认语言：中文与官方支持的其它语言按语言代码匹配，剩余回退英文 */
function detectLang(): Lang {
  const code = (navigator.languages?.[0] || navigator.language || "").toLowerCase()
  if (code.startsWith("zh")) {
    // zh-TW / zh-HK / zh-MO / zh-Hant 视为繁体，其余中文（zh-CN / zh-SG / zh-Hans）视为简体
    const isTraditional = /-(tw|hk|mo)\b/.test(code) || code.includes("hant")
    return isTraditional ? "zhTw" : "zhCn"
  }
  const matched = ["ja", "ko", "fr", "es", "pt", "ru"].find(item => code.startsWith(item))
  return (matched as Lang) || defaultLang
}

export function getLang(): Lang {
  const saved = localStorage.getItem(storageKey) as Lang | null
  return saved && saved in lang ? saved : detectLang()
}

/** 当前语言，同时交给 vue-i18n 作为 locale ref，切换后全局共享同一个 ref */
export const currentLang = ref<Lang>(getLang())

/** 每次切换语言自增；所有文案读取都会依赖它，保证切换后不会残留旧语言 */
export const langTick = ref(0)

export function setLang(value: string) {
  const next = value as Lang
  if (!(next in lang)) {
    return
  }
  currentLang.value = next
  i18n.global.locale.value = next
  langTick.value += 1
  localStorage.setItem(storageKey, next)
}

const i18n = createI18n({
  legacy: false,
  locale: currentLang.value,
  globalInjection: true,
  // 缺省文案直接用键名（中文）兜底，避免回退到英文造成界面语言混杂
  fallbackLocale: false,
  messages: lang,
  missingWarn: false,
  fallbackWarn: false
})
export default i18n

type Translate = (key: string, list?: (string | number)[]) => string

/**
 * 取文案的响应式函数
 * 除了 i18n 自身，还依赖 langTick，语言切换后所有调用点都会重新求值
 */
export function useTrans() {
  return (key: string, list?: (string | number)[]) => {
    // 建立与 langTick 的依赖
    void langTick.value
    const translate = i18n.global.t as unknown as Translate
    return list && list.length > 0 ? translate(key, list) : translate(key)
  }
}

/**
 * 直接获取翻译文本，用于非响应式场景
 * @param key 翻译键
 */
export function getTrans(key: string) {
  const messages = lang[currentLang.value] as Record<string, string>
  return messages[key] || key
}

/** 带占位符参数的翻译，用于非组件逻辑层 */
export function translate(key: string, list?: (string | number)[]) {
  const translateFn = i18n.global.t as unknown as Translate
  return list && list.length > 0 ? translateFn(key, list) : translateFn(key)
}
