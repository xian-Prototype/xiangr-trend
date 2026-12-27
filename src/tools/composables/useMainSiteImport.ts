import { translate } from "@/locales"
import { isImportScriptInjectedInPage, probeImportScriptInstall, requestImportViaProbe } from "@/lib/characterBridge"
import { useImportScriptState } from "@/tools/composables/useImportScriptState"

const BRIDGE_CHANNEL = "mwi-tm-bridge"
const REQUEST_TYPE = "mwi-tm-import-request"
const RESULT_TYPE = "mwi-tm-import-request-result"
/** 脚本可能弹出选角框并等待主站标签页响应，超时给得宽一些 */
const REQUEST_TIMEOUT_MS = 180000

export interface MainSiteImportResult {
  ok: boolean
  cancelled?: boolean
  message?: string
}

interface PendingImport {
  resolve: (result: MainSiteImportResult) => void
  timer: number
}

/**
 * 从当前工具页直接向油猴脚本发起「从主站导入」请求。
 * 脚本收到请求后走与注入按钮相同的取数与写入流程；成功后
 * characterBridge 会写入 localStorage 并广播 CHARACTER_IMPORTED_EVENT。
 */
export function useMainSiteImport() {
  const { state, refresh } = useImportScriptState()
  const importing = ref(false)
  const pending = new Map<string, PendingImport>()

  function settle(requestId: string, result: MainSiteImportResult) {
    const entry = pending.get(requestId)
    if (!entry) {
      return
    }
    window.clearTimeout(entry.timer)
    pending.delete(requestId)
    entry.resolve(result)
  }

  function onMessage(event: MessageEvent) {
    if (event.origin !== window.location.origin) {
      return
    }
    const data = event.data
    if (!data || typeof data !== "object" || data.channel !== BRIDGE_CHANNEL || data.type !== RESULT_TYPE) {
      return
    }
    const requestId = String(data.requestId || "")
    if (!requestId) {
      return
    }
    settle(requestId, {
      ok: Boolean(data.ok),
      cancelled: Boolean(data.cancelled),
      message: String(data.message || "")
    })
  }

  onMounted(() => {
    window.addEventListener("message", onMessage)
  })

  onBeforeUnmount(() => {
    window.removeEventListener("message", onMessage)
    for (const entry of pending.values()) {
      window.clearTimeout(entry.timer)
      entry.resolve({ ok: false, cancelled: true })
    }
    pending.clear()
  })

  async function requestImport(): Promise<MainSiteImportResult> {
    if (importing.value) {
      return { ok: false, cancelled: true }
    }
    importing.value = true
    try {
      await refresh()
      let scriptState = state.value
      if (!scriptState?.installed) {
        // 当前页面没被注入不代表脚本没安装（刚安装但还没刷新本页），用隐藏 iframe 复核一次
        const probed = await probeImportScriptInstall()
        if (probed?.installed) {
          state.value = probed
          scriptState = probed
        }
      }
      if (!scriptState?.installed) {
        return { ok: false, message: translate("未检测到导入脚本，请先安装") }
      }
      if (scriptState.outdated) {
        return { ok: false, message: translate("导入脚本版本过旧，请先更新导入脚本") }
      }
      if (!isImportScriptInjectedInPage()) {
        // 脚本已安装但当前主页面尚未刷新、没有常驻脚本实例，走同源探针 iframe 内的脚本完成导入
        return await requestImportViaProbe({
          timeoutMs: REQUEST_TIMEOUT_MS,
          timeoutMessage: translate("等待导入脚本响应超时，请刷新页面后重试"),
          unavailableMessage: translate("未检测到导入脚本，请先安装")
        })
      }
      const requestId = `page-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      return await new Promise<MainSiteImportResult>((resolve) => {
        const timer = window.setTimeout(() => {
          settle(requestId, { ok: false, message: translate("等待导入脚本响应超时，请刷新页面后重试") })
        }, REQUEST_TIMEOUT_MS)
        pending.set(requestId, { resolve, timer })
        window.postMessage(
          { channel: BRIDGE_CHANNEL, type: REQUEST_TYPE, requestId, mode: "player" },
          window.location.origin
        )
      })
    } finally {
      importing.value = false
    }
  }

  return { importing, state, requestImport }
}
