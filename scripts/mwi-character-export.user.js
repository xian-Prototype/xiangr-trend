// ==UserScript==
// @name         Xiangr 角色数据导出
// @namespace    https://xiangr.pages.dev/
// @version      1.0.0
// @description  在 Milky Way Idle 页面抓取角色数据，导出 JSON 供 xiangr 做资产估值
// @match        https://www.milkywayidle.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

/**
 * 用法：
 * 1. 装好 Tampermonkey 后新建脚本，粘贴本文件全部内容并保存；
 * 2. 打开游戏页面（若已在游戏内需刷新一次，脚本必须早于 WebSocket 连接注入）；
 * 3. 进入游戏后，右下角会出现「导出角色数据」按钮，点击即可下载 xiangr-character.json。
 *
 * 说明：角色数据只在游戏内通过 WebSocket 的 init_character_data 下发（localStorage 里只有静态数据），
 * 所以要靠钩住 WebSocket 才能拿到，这也是油猴脚本存在的唯一原因。
 */
(function () {
  "use strict"

  var snapshot = null

  var OrigWebSocket = window.WebSocket
  if (!OrigWebSocket) {
    return
  }

  function PatchedWebSocket(url, protocols) {
    var socket = protocols === undefined ? new OrigWebSocket(url) : new OrigWebSocket(url, protocols)
    socket.addEventListener("message", function (event) {
      var raw = event && event.data
      if (typeof raw !== "string" || raw.length < 64) {
        return
      }
      if (raw.indexOf("init_character_data") === -1 && raw.indexOf("character_updated") === -1) {
        return
      }
      var message
      try {
        message = JSON.parse(raw)
      } catch (error) {
        return
      }
      if (!message || (message.type !== "init_character_data" && message.type !== "character_updated")) {
        return
      }
      snapshot = {
        source: "milkywayidle",
        type: message.type,
        capturedAt: new Date().toISOString(),
        payload: message
      }
      refreshButton()
    })
    return socket
  }

  PatchedWebSocket.prototype = OrigWebSocket.prototype
  ;["CONNECTING", "OPEN", "CLOSING", "CLOSED"].forEach(function (key) {
    PatchedWebSocket[key] = OrigWebSocket[key]
  })
  window.WebSocket = PatchedWebSocket

  var button = null

  function refreshButton() {
    if (!button) {
      return
    }
    button.textContent = snapshot ? "导出角色数据" : "等待角色数据…"
    button.style.opacity = snapshot ? "1" : "0.55"
    button.style.cursor = snapshot ? "pointer" : "default"
  }

  function exportSnapshot() {
    if (!snapshot) {
      return
    }
    var blob = new Blob([JSON.stringify(snapshot)], { type: "application/json" })
    var url = URL.createObjectURL(blob)
    var link = document.createElement("a")
    link.href = url
    link.download = "xiangr-character.json"
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(function () {
      URL.revokeObjectURL(url)
    }, 4000)
  }

  function mount() {
    if (button || !document.body) {
      return
    }
    button = document.createElement("button")
    button.type = "button"
    button.style.cssText = [
      "position:fixed",
      "right:16px",
      "bottom:16px",
      "z-index:2147483647",
      "padding:8px 14px",
      "border:1px solid rgba(255,224,140,.45)",
      "border-radius:999px",
      "background:rgba(10,12,18,.86)",
      "color:#ffe08c",
      "font:500 12px/1.2 system-ui,sans-serif",
      "letter-spacing:.08em",
      "box-shadow:0 6px 20px rgba(0,0,0,.35)"
    ].join(";")
    button.addEventListener("click", function () {
      if (snapshot) {
        exportSnapshot()
      }
    })
    document.body.appendChild(button)
    refreshButton()
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount)
  } else {
    mount()
  }
})()
