import { debounce } from "lodash-es"

/** 与旧站一致的本地存储响应式状态 */
export function useMemory(key: string, defaultValue: any, delay: number = 500) {
  const initialValue = () => {
    try {
      const stored = localStorage.getItem(key)
      return stored ? JSON.parse(stored) : defaultValue
    } catch {
      return defaultValue
    }
  }

  const value = ref(initialValue())
  const saveDebounced = debounce((val) => {
    try {
      localStorage.setItem(key, JSON.stringify(val))
    } catch (e) {
      console.error("LocalStorage 保存失败:", e)
    }
  }, delay)

  watch(value, saveDebounced, { deep: true })

  return value
}
