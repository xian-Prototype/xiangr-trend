/**
 * 与「Xiangr 角色一键导入」油猴脚本（移植自 MWICombatSimulator 的主站导入脚本）对接。
 * 脚本在页面锚点上注入导入按钮，拿到角色后通过 postMessage 把 payload 交给页面；
 * 这里负责落盘成站内快照并回执，脚本据此显示成功/失败。
 */
import { readJSON, writeJSON } from "@/lib/storage"

const SNAPSHOT_KEY = "xiangr-trend:character-snapshot"
const PARTY_KEY = "xiangr-trend:character-party"
const BRIDGE_CHANNEL = "mwi-tm-bridge"
const IMPORT_MESSAGE = "mwi-tm-import"
const RESULT_MESSAGE = "mwi-tm-import-result"

/** 导入成功事件：页面监听后刷新自己的数据 */
export const CHARACTER_IMPORTED_EVENT = "xiangr-character-imported"
/** 组队导入事件：主站团队导入逐个成员写入后触发，战斗模拟据此刷新队友列表 */
export const PARTY_IMPORTED_EVENT = "xiangr-character-party-imported"

export interface PartySnapshotEntry {
  /** 主站分配的角色槽位：1=当前角色，2..5=队友 */
  playerId: number
  text: string
  savedAt: number
}

interface PartyStore {
  members: PartySnapshotEntry[]
}

interface ImportMessage {
  channel?: string
  type?: string
  requestId?: string
  payload?: Record<string, any>
  importTarget?: string
  targetPlayerId?: string | number
  clearPlayerIds?: Array<string | number>
  resetTeamSelection?: boolean
  clearOtherPlayers?: boolean
}

function readPartyStore(): PartyStore {
  const saved = readJSON<PartyStore>(PARTY_KEY, { members: [] })
  const members = Array.isArray(saved?.members) ? saved.members : []
  return {
    members: members
      .filter(entry => entry && typeof entry.text === "string" && Number(entry.playerId) > 0)
      .map(entry => ({
        playerId: Math.floor(Number(entry.playerId)),
        text: entry.text,
        savedAt: Number(entry.savedAt) || 0
      }))
  }
}

function writePartyStore(store: PartyStore) {
  writeJSON(PARTY_KEY, {
    members: store.members
      .filter(entry => entry.playerId >= 2 && entry.playerId <= 5)
      .sort((left, right) => left.playerId - right.playerId)
  })
}

/** 读取组队导入的队友快照（player2..player5） */
export function readPartySnapshots(): PartySnapshotEntry[] {
  return readPartyStore().members
}

/** 手动追加一份队友快照到下一个空槽位 */
export function appendPartySnapshot(text: string) {
  const store = readPartyStore()
  const used = new Set(store.members.map(member => member.playerId))
  let playerId = 2
  while (used.has(playerId) && playerId <= 5) {
    playerId += 1
  }
  if (playerId > 5) {
    return false
  }
  store.members.push({ playerId, text, savedAt: Date.now() })
  writePartyStore(store)
  window.dispatchEvent(new CustomEvent(PARTY_IMPORTED_EVENT))
  return true
}

export function removePartySnapshot(playerId: number) {
  const store = readPartyStore()
  const next = store.members.filter(member => member.playerId !== playerId)
  if (next.length !== store.members.length) {
    writePartyStore({ members: next })
    window.dispatchEvent(new CustomEvent(PARTY_IMPORTED_EVENT))
  }
}

export function clearPartySnapshots() {
  writePartyStore({ members: [] })
  window.dispatchEvent(new CustomEvent(PARTY_IMPORTED_EVENT))
}

/** 脚本的 payload 直接是角色数据；个别格式会多包一层 profile */
function resolveCharacterPayload(payload: Record<string, any> | undefined) {
  if (!payload || typeof payload !== "object") {
    return null
  }
  const candidate = Array.isArray(payload.characterItems) || Array.isArray(payload.characterSkills)
    ? payload
    : payload.profile && typeof payload.profile === "object"
      ? (payload.profile as Record<string, any>)
      : null
  if (!candidate) {
    return null
  }
  return Array.isArray(candidate.characterItems) || Array.isArray(candidate.characterSkills) ? candidate : null
}

export interface CharacterImportApplyResult {
  ok: boolean
  message: string
  itemCount: number
}

/** 将脚本发来的角色载荷落盘为站内快照，并广播导入事件 */
export function applyCharacterImportPayload(data: ImportMessage): CharacterImportApplyResult {
  const character = resolveCharacterPayload(data?.payload)
  if (character) {
    const text = JSON.stringify({
      source: "milkywayidle",
      type: "init_character_data",
      capturedAt: new Date().toISOString(),
      payload: character
    })
    const targetPlayerId = Math.floor(Number(data.targetPlayerId) || 0)
    const isTeamMember = targetPlayerId > 0

    if (isTeamMember) {
      // 主站团队导入：脚本按槽位逐个发消息，1=当前角色，2..5=队友
      const clearIds = Array.isArray(data.clearPlayerIds)
        ? data.clearPlayerIds.map(value => Math.floor(Number(value) || 0))
        : []
      const store = readPartyStore()
      let members = store.members.filter(member => !clearIds.includes(member.playerId))
      if (targetPlayerId === 1) {
        writeJSON(SNAPSHOT_KEY, { savedAt: Date.now(), text })
      }
      if (targetPlayerId >= 2 && targetPlayerId <= 5) {
        members = members.filter(member => member.playerId !== targetPlayerId)
        members.push({ playerId: targetPlayerId, text, savedAt: Date.now() })
      }
      writePartyStore({ members })
      if (targetPlayerId === 1) {
        window.dispatchEvent(new CustomEvent(CHARACTER_IMPORTED_EVENT))
      }
      window.dispatchEvent(new CustomEvent(PARTY_IMPORTED_EVENT))
    } else {
      writeJSON(SNAPSHOT_KEY, { savedAt: Date.now(), text })
      window.dispatchEvent(new CustomEvent(CHARACTER_IMPORTED_EVENT))
      if (data.clearOtherPlayers === true) {
        writePartyStore({ members: [] })
        window.dispatchEvent(new CustomEvent(PARTY_IMPORTED_EVENT))
      }
    }
  }
  return {
    ok: Boolean(character),
    message: character ? "" : "角色数据格式无法识别",
    itemCount: character?.characterItems?.length ?? 0
  }
}

function handleMessage(event: MessageEvent) {
  if (event.origin !== window.location.origin) {
    return
  }
  const data = event.data as ImportMessage
  if (!data || data.channel !== BRIDGE_CHANNEL || data.type !== IMPORT_MESSAGE) {
    return
  }
  const applied = applyCharacterImportPayload(data)
  window.postMessage(
    {
      channel: BRIDGE_CHANNEL,
      type: RESULT_MESSAGE,
      requestId: data.requestId,
      ...applied
    },
    window.location.origin
  )
}

export function registerCharacterImportBridge() {
  window.addEventListener("message", handleMessage)
}

export function readCharacterSnapshot<T = Record<string, any>>(): T | null {
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_KEY)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

/** 是否已导入当前角色（个人）快照 */
export function hasCharacterSnapshot(): boolean {
  const saved = readCharacterSnapshot<{ text?: string }>()
  return Boolean(saved && typeof saved.text === "string" && saved.text)
}

/** 只清除当前角色（个人）快照 */
export function clearCharacterSnapshot() {
  writeJSON(SNAPSHOT_KEY, {})
  window.dispatchEvent(new CustomEvent(CHARACTER_IMPORTED_EVENT))
}

/** 同时清除当前角色与队友快照 */
export function clearAllCharacterSnapshots() {
  writeJSON(SNAPSHOT_KEY, {})
  writePartyStore({ members: [] })
  window.dispatchEvent(new CustomEvent(CHARACTER_IMPORTED_EVENT))
  window.dispatchEvent(new CustomEvent(PARTY_IMPORTED_EVENT))
}

export const IMPORT_SCRIPT_URL = `${import.meta.env.BASE_URL}userscript/mwi-main-site-import.user.js`

export interface ImportScriptState {
  /** 脚本是否已在当前页面注入 */
  installed: boolean
  /** 已安装脚本的版本（读 <html> 上脚本自写的属性） */
  version: string
  /** 站点上的最新版本（读脚本头部 @version） */
  latest: string
  outdated: boolean
}

function parseVersion(value: string) {
  return String(value || "")
    .split(".")
    .map(part => Number.parseInt(part, 10) || 0)
}

function isOlderVersion(installed: string, latest: string) {
  if (!installed || !latest) {
    return false
  }
  const left = parseVersion(installed)
  const right = parseVersion(latest)
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const a = left[index] ?? 0
    const b = right[index] ?? 0
    if (a !== b) {
      return a < b
    }
  }
  return false
}

/** 只取脚本头部解析 @version，避免每次加载整份 200KB 脚本 */
async function fetchLatestScriptVersion() {
  try {
    const response = await fetch(IMPORT_SCRIPT_URL, { headers: { Range: "bytes=0-1024" } })
    if (!response.ok && response.status !== 206) {
      return ""
    }
    const text = await response.text()
    const matched = text.match(/@version\s+(\S+)/)
    return matched ? matched[1].trim() : ""
  } catch {
    return ""
  }
}

/**
 * 主站「复制角色数据」按钮导出的分享档案（`sharableCharacter` + `currentCombatLoadout`）
 * 是否可直接作为模拟快照。官方「分享档案」只带公开字段，没有装配数据，不能用于模拟。
 */
export interface PartySnapshotParseResult {
  ok: boolean
  name: string
  payload: Record<string, any>
  /** true 表示是官方分享档案但缺少装配（currentCombatLoadout）数据 */
  needsLoadout: boolean
}

/** 兼容两类载荷：本站快照（含 characterItems）与主站复制出的分享装配档案 */
export function parsePartySnapshotText(text: string): PartySnapshotParseResult {
  const trimmed = String(text || "").trim()
  const failed: PartySnapshotParseResult = { ok: false, name: "", payload: {}, needsLoadout: false }
  if (!trimmed) {
    return failed
  }
  let parsed: any
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return failed
  }
  const body = parsed && typeof parsed === "object" && parsed.payload && typeof parsed.payload === "object"
    ? parsed.payload
    : parsed
  if (!body || typeof body !== "object") {
    return failed
  }
  if (Array.isArray(body.characterItems)) {
    return { ok: true, name: String(body.character?.name || ""), payload: body, needsLoadout: false }
  }
  const loadout = body.currentCombatLoadout || body.combatLoadout || body.currentLoadout || body.loadout
  if (body.sharableCharacter && loadout && typeof loadout === "object") {
    return { ok: true, name: String(body.sharableCharacter.name || ""), payload: body, needsLoadout: false }
  }
  // 主站资料弹窗下发的分享档案是「扁平」结构：sharableCharacter + wearableItemMap/
  // equippedAbilities/combatConsumables 直接挂在顶层（引擎 selectShareableCombatSnapshot
  // 在该结构下以自身为装配来源），因此有装备表即可导入。
  if (body.sharableCharacter && body.hideWearableItems !== true) {
    const wearables = body.wearableItemMap
    const hasWearables = Boolean(wearables && typeof wearables === "object" && Object.keys(wearables).length > 0)
    if (hasWearables || Array.isArray(body.equippedAbilities)) {
      return { ok: true, name: String(body.sharableCharacter.name || ""), payload: body, needsLoadout: false }
    }
  }
  if (body.sharableCharacter) {
    return { ...failed, needsLoadout: true }
  }
  return failed
}

const SCRIPT_INSTALLED_ATTR = "data-mwi-tm-import-script"
const SCRIPT_VERSION_ATTR = "data-mwi-tm-import-script-version"
const PROBE_CHANNEL = "xiangr-tm-probe"
const PROBE_PAGE_PATH = `${import.meta.env.BASE_URL}tm-probe.html`

/** 当前文档是否已被脚本注入（区别于通过探针帧探测到脚本已安装） */
export function isImportScriptInjectedInPage() {
  const root = document.documentElement
  return root.hasAttribute(SCRIPT_INSTALLED_ATTR) || Boolean(document.getElementById("mwi-tm-import-control"))
}

/** 通过探针 iframe 确认已安装的脚本信息：当前页未刷新时供各处检测共用 */
let probedScriptVersion: string | null = null

export async function inspectImportScript(): Promise<ImportScriptState> {
  const latest = await fetchLatestScriptVersion()
  const directlyInstalled = isImportScriptInjectedInPage()
  const directVersion = String(document.documentElement.getAttribute(SCRIPT_VERSION_ATTR) || "").trim()
  const installed = directlyInstalled || probedScriptVersion !== null
  const version = directlyInstalled ? directVersion : (probedScriptVersion || "")
  return {
    installed,
    version,
    latest,
    outdated: installed && isOlderVersion(version, latest)
  }
}

function createProbeIframe() {
  const iframe = document.createElement("iframe")
  iframe.setAttribute("aria-hidden", "true")
  iframe.tabIndex = -1
  iframe.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none;z-index:-1;"
  return iframe
}

function setProbeIframeVisible(iframe: HTMLIFrameElement, visible: boolean) {
  if (visible) {
    iframe.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;border:0;background:transparent;opacity:1;pointer-events:auto;z-index:9999;"
    iframe.removeAttribute("aria-hidden")
    iframe.tabIndex = 0
  } else {
    iframe.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none;z-index:-1;"
    iframe.setAttribute("aria-hidden", "true")
    iframe.tabIndex = -1
  }
}

function probeIframeUrl() {
  return `${PROBE_PAGE_PATH}?t=${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function waitForProbeLoad(iframe: HTMLIFrameElement, timeoutMs = 4000) {
  return new Promise<boolean>((resolve) => {
    let settled = false
    const finish = (value: boolean) => {
      if (settled) {
        return
      }
      settled = true
      window.clearTimeout(timer)
      resolve(value)
    }
    const timer = window.setTimeout(() => finish(false), timeoutMs)
    iframe.addEventListener("load", () => finish(true), { once: true })
    iframe.addEventListener("error", () => finish(false), { once: true })
  })
}

function readProbeScriptMarker(iframe: HTMLIFrameElement) {
  try {
    const root = iframe.contentDocument?.documentElement
    if (!root?.hasAttribute(SCRIPT_INSTALLED_ATTR)) {
      return null
    }
    return String(root.getAttribute(SCRIPT_VERSION_ATTR) || "").trim()
  } catch {
    return null
  }
}

async function waitForProbeScriptMarker(iframe: HTMLIFrameElement) {
  for (let attempt = 0; attempt < 7; attempt += 1) {
    if (attempt > 0) {
      await new Promise(resolve => window.setTimeout(resolve, 80))
    }
    const version = readProbeScriptMarker(iframe)
    if (version !== null) {
      return version
    }
  }
  return null
}

/**
 * 通过同源隐藏 iframe 探测油猴脚本是否已安装。
 * 用户刚在另一个标签页安装脚本后，当前页面没有被脚本注入（需要刷新才会注入），
 * 但新加载的 iframe 会匹配 @match 并立刻被脚本注入并写入安装标记，因此无需刷新主页面即可感知。
 */
export async function probeImportScriptInstall(): Promise<ImportScriptState | null> {
  if (typeof document === "undefined" || !document.body) {
    return null
  }
  const iframe = createProbeIframe()
  iframe.src = probeIframeUrl()
  document.body.appendChild(iframe)
  try {
    const loaded = await waitForProbeLoad(iframe)
    if (!loaded) {
      return null
    }
    const version = await waitForProbeScriptMarker(iframe)
    probedScriptVersion = version
    const latest = await fetchLatestScriptVersion()
    if (version === null) {
      return { installed: false, version: "", latest, outdated: false }
    }
    return {
      installed: true,
      version,
      latest,
      outdated: isOlderVersion(version, latest)
    }
  } finally {
    iframe.remove()
  }
}

export interface ProbeImportResult {
  ok: boolean
  cancelled?: boolean
  message?: string
}

/**
 * 当前页面尚未被脚本注入时（刚安装脚本但未刷新），
 * 通过同源探针 iframe 内的脚本实例完成「从主站导入」，并把角色载荷交回主页面落盘。
 */
export async function requestImportViaProbe(options?: {
  timeoutMs?: number
  timeoutMessage?: string
  unavailableMessage?: string
}): Promise<ProbeImportResult> {
  if (typeof document === "undefined" || !document.body) {
    return { ok: false, message: options?.unavailableMessage || "未检测到导入脚本，请先安装" }
  }
  const timeoutMs = options?.timeoutMs ?? 180000
  const iframe = createProbeIframe()
  iframe.src = probeIframeUrl()
  document.body.appendChild(iframe)
  const loaded = await waitForProbeLoad(iframe, 5000)
  if (!loaded) {
    iframe.remove()
    return { ok: false, message: options?.unavailableMessage || "未检测到导入脚本，请先安装" }
  }
  const version = await waitForProbeScriptMarker(iframe)
  if (version === null) {
    iframe.remove()
    return { ok: false, message: options?.unavailableMessage || "未检测到导入脚本，请先安装" }
  }

  const requestId = `probe-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  return await new Promise<ProbeImportResult>((resolve) => {
    let settled = false
    let pickerVisible = false
    const pickerTimer = window.setInterval(() => {
      try {
        const hasPicker = Boolean(iframe.contentDocument?.getElementById("mwi-tm-account-picker"))
        if (hasPicker !== pickerVisible) {
          pickerVisible = hasPicker
          setProbeIframeVisible(iframe, pickerVisible)
        }
      } catch {
        // iframe 已被移除
      }
    }, 200)

    const finish = (result: ProbeImportResult) => {
      if (settled) {
        return
      }
      settled = true
      window.clearTimeout(timer)
      window.clearInterval(pickerTimer)
      window.removeEventListener("message", onMessage)
      iframe.remove()
      resolve(result)
    }

    const timer = window.setTimeout(() => {
      finish({ ok: false, message: options?.timeoutMessage || "等待导入脚本响应超时，请刷新页面后重试" })
    }, timeoutMs)

    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== iframe.contentWindow) {
        return
      }
      const data = event.data
      if (!data || typeof data !== "object" || data.channel !== PROBE_CHANNEL) {
        return
      }
      if (data.type === "probe-import-payload") {
        const applied = applyCharacterImportPayload((data.payload || {}) as ImportMessage)
        try {
          iframe.contentWindow?.postMessage(
            {
              channel: PROBE_CHANNEL,
              type: "probe-import-ack",
              requestId: data.requestId,
              ok: applied.ok,
              message: applied.message,
              itemCount: applied.itemCount
            },
            window.location.origin
          )
        } catch {
          // iframe 不可用时按失败结果处理
        }
        return
      }
      if (data.type === "probe-import-result") {
        finish({
          ok: Boolean(data.ok),
          cancelled: Boolean(data.cancelled),
          message: String(data.message || "")
        })
      }
    }

    window.addEventListener("message", onMessage)
    try {
      iframe.contentWindow?.postMessage(
        { channel: PROBE_CHANNEL, type: "probe-import-request", requestId },
        window.location.origin
      )
    } catch {
      finish({ ok: false, message: options?.unavailableMessage || "未检测到导入脚本，请先安装" })
    }
  })
}

