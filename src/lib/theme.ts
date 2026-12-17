import { computed, ref } from "vue"

export type ThemeMode = "light" | "dark" | "system"
export type ResolvedTheme = "light" | "dark"

const STORAGE_KEY = "xiangr-trend:theme"

const lightQuery = typeof window === "undefined" ? null : window.matchMedia("(prefers-color-scheme: light)")

function readMode(): ThemeMode {
  const saved = localStorage.getItem(STORAGE_KEY)
  return saved === "light" || saved === "dark" ? saved : "system"
}

export const themeMode = ref<ThemeMode>(readMode())

const systemTheme = ref<ResolvedTheme>(lightQuery?.matches ? "light" : "dark")

/** 实际生效的主题：跟随系统时由系统偏好决定 */
export const resolvedTheme = computed<ResolvedTheme>(() =>
  themeMode.value === "system" ? systemTheme.value : themeMode.value
)

function apply() {
  const theme = resolvedTheme.value
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#f7f2e7" : "#07080b")
}

export function setTheme(mode: ThemeMode) {
  themeMode.value = mode
  localStorage.setItem(STORAGE_KEY, mode)
  apply()
}

export function initTheme() {
  apply()
  lightQuery?.addEventListener("change", (event) => {
    systemTheme.value = event.matches ? "light" : "dark"
    if (themeMode.value === "system") {
      apply()
    }
  })
}
