export type ScriptManagerDetection = "manager" | "no-manager" | "unknown"

export interface UserScriptOpenResult {
  popup: Window | null
  detection: Promise<ScriptManagerDetection>
}

/**
 * 在新标签页打开导入脚本地址，并判断是否被脚本管理器接管。
 *
 * 浏览器不允许网页直接枚举扩展，但脚本管理器会拦截 `.user.js` 导航并跳转到扩展页面：
 * - 若被接管：新标签页会变成跨域地址，访问 popup.location 会抛出 SecurityError；
 * - 若未安装管理器：新标签页停留在同源的脚本地址，可直接读取 location 与 readyState；
 * - 其余情况返回 unknown，不贸然判定为未安装。
 */
export function openUserScriptWithManagerDetection(url: string, waitMs = 5000): UserScriptOpenResult {
  let popup: Window | null = null
  try {
    popup = window.open(url, "_blank")
  } catch {
    popup = null
  }
  if (!popup) {
    return { popup: null, detection: Promise.resolve("unknown") }
  }

  const win = popup
  const startedAt = Date.now()
  let sameOriginReadyAt = 0

  const detection = new Promise<ScriptManagerDetection>((resolve) => {
    let settled = false
    const finish = (result: ScriptManagerDetection) => {
      if (settled) {
        return
      }
      settled = true
      window.clearInterval(timer)
      if (result === "no-manager") {
        try {
          win.close()
        } catch {
          // 忽略关闭失败
        }
      }
      resolve(result)
    }

    const timer = window.setInterval(() => {
      let closed = false
      try {
        closed = win.closed
      } catch {
        closed = true
      }
      if (closed) {
        finish(sameOriginReadyAt > 0 ? "no-manager" : "unknown")
        return
      }

      let href = ""
      let readyState = ""
      let accessible = true
      try {
        href = win.location.href
        readyState = win.document?.readyState || ""
      } catch {
        accessible = false
      }
      if (!accessible) {
        finish("manager")
        return
      }

      if (href === "about:blank" || href === "") {
        if (Date.now() - startedAt >= waitMs) {
          finish("unknown")
        }
        return
      }

      if (readyState === "complete") {
        const now = Date.now()
        if (!sameOriginReadyAt) {
          sameOriginReadyAt = now
        }
        if (now - sameOriginReadyAt >= 450) {
          finish("no-manager")
        }
        return
      }

      if (Date.now() - startedAt >= waitMs) {
        finish("unknown")
      }
    }, 120)
  })

  return { popup, detection }
}
