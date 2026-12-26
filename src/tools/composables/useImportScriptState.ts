import type { ImportScriptState } from "@/lib/characterBridge"
import { inspectImportScript } from "@/lib/characterBridge"

/**
 * 检测油猴导入脚本是否已安装 / 是否过期。
 * 脚本在 document-start 注入，可能晚于页面前几步渲染，所以在挂载后延迟复查，
 * 并在页面重新可见 / 获得焦点时再刷新一次。
 */
export function useImportScriptState() {
  const state = ref<ImportScriptState | null>(null)
  let firstTimer: number | undefined
  let secondTimer: number | undefined

  async function refresh() {
    try {
      state.value = await inspectImportScript()
    } catch {
      // 无法读取脚本版本时保留上一次结果
    }
  }

  function onVisibilityChange() {
    if (document.visibilityState === "visible") {
      void refresh()
    }
  }

  function onFocus() {
    void refresh()
  }

  onMounted(() => {
    firstTimer = window.setTimeout(() => void refresh(), 1200)
    secondTimer = window.setTimeout(() => void refresh(), 3000)
    document.addEventListener("visibilitychange", onVisibilityChange)
    window.addEventListener("focus", onFocus)
  })

  onBeforeUnmount(() => {
    window.clearTimeout(firstTimer)
    window.clearTimeout(secondTimer)
    document.removeEventListener("visibilitychange", onVisibilityChange)
    window.removeEventListener("focus", onFocus)
  })

  return {
    state,
    installed: computed(() => state.value?.installed === true),
    outdated: computed(() => Boolean(state.value?.outdated)),
    /** 已检测到脚本未安装（首次检测完成前为 false，避免提示闪动） */
    missing: computed(() => state.value != null && !state.value.installed),
    refresh
  }
}
