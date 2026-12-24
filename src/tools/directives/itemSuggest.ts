import type { Directive } from "vue"
import { getGameDataApi } from "@/tools/apis/game"
import { getIconOf } from "@/tools/utils/game"
import { getTrans } from "@/locales"

/** 一次最多渲染的候选项数量 */
const MAX_OPTIONS = 80
const MAX_PANEL_HEIGHT = 260

interface SuggestItem {
  hrid: string
  name: string
}

let panel: HTMLDivElement | null = null
let currentInput: HTMLInputElement | null = null
let allItems: SuggestItem[] = []
let options: SuggestItem[] = []
let activeIndex = -1

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

/** 当前语言下的全部物品，按名称排序 */
function getItems(): SuggestItem[] {
  let map: Record<string, { name: string }> | undefined
  try {
    map = getGameDataApi()?.itemDetailMap
  } catch {
    return []
  }
  if (!map) {
    return []
  }
  const items: SuggestItem[] = []
  for (const hrid in map) {
    const name = getTrans(map[hrid].name)
    if (name) {
      items.push({ hrid, name })
    }
  }
  items.sort((a, b) => a.name.localeCompare(b.name))
  return items
}

function ensurePanel() {
  if (panel) {
    return panel
  }
  panel = document.createElement("div")
  panel.className = "item-suggest"
  // 阻止默认行为，避免点击候选时输入框失焦
  panel.addEventListener("mousedown", event => event.preventDefault())
  panel.addEventListener("click", onPanelClick)
  document.body.appendChild(panel)
  return panel
}

function onPanelClick(event: MouseEvent) {
  const target = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-item]")
  const input = currentInput
  if (!target || !input) {
    return
  }
  input.value = target.dataset.item ?? ""
  // 派发原生 input 事件，让 v-model 与页面筛选逻辑照常响应
  input.dispatchEvent(new Event("input", { bubbles: true }))
  close()
}

function position() {
  if (!panel || !currentInput) {
    return
  }
  const rect = currentInput.getBoundingClientRect()
  panel.style.minWidth = `${Math.max(rect.width, 168)}px`
  panel.style.maxWidth = `${Math.max(rect.width, 320)}px`
  panel.style.left = `${rect.left}px`
  const spaceBelow = window.innerHeight - rect.bottom
  if (spaceBelow < MAX_PANEL_HEIGHT + 12 && rect.top > spaceBelow) {
    panel.style.top = "auto"
    panel.style.bottom = `${window.innerHeight - rect.top + 4}px`
  } else {
    panel.style.bottom = "auto"
    panel.style.top = `${rect.bottom + 4}px`
  }
}

function render() {
  const box = ensurePanel()
  if (!options.length) {
    box.style.display = "none"
    return
  }
  box.innerHTML = options.map((item, index) => {
    const active = index === activeIndex ? " is-active" : ""
    const name = escapeHtml(item.name)
    const icon = escapeHtml(getIconOf(item.hrid))
    return `<div class="item-suggest-option${active}" data-item="${name}">`
      + `<svg class="item-suggest-icon" width="18" height="18" aria-hidden="true"><use href="${icon}" xlink:href="${icon}"></use></svg>`
      + `<span class="item-suggest-name">${name}</span>`
      + "</div>"
  }).join("")
  position()
  box.style.display = "block"
}

/** 按输入框当前内容重新计算候选 */
function refresh() {
  const query = (currentInput?.value ?? "").trim().toLowerCase()
  const matched = query ? allItems.filter(item => item.name.toLowerCase().includes(query)) : allItems
  options = matched.slice(0, MAX_OPTIONS)
  activeIndex = options.length ? 0 : -1
  render()
}

function open(input: HTMLInputElement) {
  currentInput = input
  allItems = getItems()
  refresh()
}

function close() {
  if (panel) {
    panel.style.display = "none"
  }
  currentInput = null
  options = []
  activeIndex = -1
}

function moveActive(step: number) {
  if (!options.length) {
    return
  }
  activeIndex = (activeIndex + step + options.length) % options.length
  render()
  panel?.querySelector<HTMLElement>(".item-suggest-option.is-active")?.scrollIntoView({ block: "nearest" })
}

function commitActive() {
  const input = currentInput
  if (!input || activeIndex < 0 || activeIndex >= options.length) {
    return
  }
  input.value = options[activeIndex].name
  input.dispatchEvent(new Event("input", { bubbles: true }))
  close()
}

function onReposition() {
  if (currentInput) {
    position()
  }
}

const listeners = new WeakMap<HTMLElement, Record<string, EventListener>>()

function bind(el: HTMLInputElement) {
  const on: Record<string, EventListener> = {
    focus: () => open(el),
    click: () => {
      if (currentInput !== el) {
        open(el)
      }
    },
    input: () => {
      if (currentInput === el) {
        refresh()
      }
    },
    keydown: (event: Event) => {
      const key = (event as KeyboardEvent).key
      if (!currentInput || currentInput !== el) {
        return
      }
      if (key === "ArrowDown") {
        event.preventDefault()
        moveActive(1)
      } else if (key === "ArrowUp") {
        event.preventDefault()
        moveActive(-1)
      } else if (key === "Enter") {
        if (panel?.style.display === "block" && options.length) {
          event.preventDefault()
          commitActive()
        }
      } else if (key === "Escape") {
        close()
      }
    },
    blur: () => close()
  }
  for (const name in on) {
    el.addEventListener(name, on[name])
  }
  listeners.set(el, on)
}

function unbind(el: HTMLInputElement) {
  const on = listeners.get(el)
  if (!on) {
    return
  }
  for (const name in on) {
    el.removeEventListener(name, on[name])
  }
  listeners.delete(el)
}

/**
 * v-item-suggest：把物品筛选输入框变成可点选的候选下拉
 * 选中候选项后派发原生 input 事件，保持页面原有筛选逻辑不变
 */
export const vItemSuggest: Directive<HTMLInputElement> = {
  mounted(el) {
    bind(el)
  },
  unmounted(el) {
    if (currentInput === el) {
      close()
    }
    unbind(el)
  }
}

// 页面滚动 / 窗口尺寸变化时跟随输入框重新定位（模块级单例监听）
if (typeof window !== "undefined") {
  window.addEventListener("scroll", onReposition, true)
  window.addEventListener("resize", onReposition)
}
