<script lang="ts" setup>
import type {
  CombatBatchRow,
  CombatBatchTarget,
  CombatLoadoutOverride,
  CombatMode,
  CombatPreviewRow,
  CombatPriceMode,
  CombatSimulationResult,
  CombatTaxMode,
  CombatTriggerRule
} from "@/tools/vendor/combatClient"
import { parseSnapshot } from "@/tools/calculator/assets"
import { useMemory } from "@/tools/composables/useMemory"
import { useToolParams } from "@/tools/composables/useToolParams"
import { useGameStore } from "@/tools/stores/game"
import { getCombatRuntime, getCombatTriggerRuntime } from "@/tools/vendor/load"
import {
  cancelCombatPreview,
  cancelCombatSimulation,
  previewCombatAttributes,
  runCombatBatchSimulation,
  runCombatSimulation
} from "@/tools/vendor/combatClient"
import combatStatNames from "@/tools/vendor/combat/shared/combatStatNames.json"
import { readJSON, writeJSON } from "@/lib/storage"
import {
  appendPartySnapshot,
  CHARACTER_IMPORTED_EVENT,
  PARTY_IMPORTED_EVENT,
  parsePartySnapshotText,
  readPartySnapshots,
  removePartySnapshot
} from "@/lib/characterBridge"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolCombobox from "@/tools/components/tool/ToolCombobox.vue"
import ImportPrompt from "@/tools/components/tool/ImportPrompt.vue"
import ClearCharacterData from "@/tools/components/tool/ClearCharacterData.vue"
import ResetParamsButton from "@/tools/components/tool/ResetParamsButton.vue"
import ScriptInstallHint from "@/tools/components/tool/ScriptInstallHint.vue"
import { useImportScriptState } from "@/tools/composables/useImportScriptState"
import ToolSelect from "@/tools/components/tool/ToolSelect.vue"
import HelpTip from "@/tools/components/tool/HelpTip.vue"
import * as Format from "@/tools/utils/format"
import { resolveCombatIconHrid } from "@/tools/utils/game"
import { currentLang, useTrans } from "@/locales"

type CombatRunScope = "single" | "all_group_zones" | "all_solo_zones" | "all_labyrinths"

interface CombatParams {
  mode: CombatMode
  runScope: CombatRunScope
  useDungeon: boolean
  zoneHrid: string
  difficultyTier: number
  labyrinthHrid: string
  roomLevel: number
  labyrinthCrates: { coffee: string, food: string, tea: string }
  labyrinthUpgrades: Record<string, number>
  simulationMinutes: number
  rounds: number
  seed: number | null
  mooPass: boolean
  comExp: number
  comDrop: number
  combatScrollsEnabled: boolean
  /** 卷轴细项：键存在即启用，数量 null 表示无限；空对象表示沿用快照配置 */
  scrollSelection: Record<string, number | null>
  /** 批量范围里显式勾选的区域；空数组表示全选 */
  batchZoneSelection: string[]
  /** 公会神殿 / 房屋房间等级覆盖：空对象表示沿用角色快照 */
  guildBuffLevels: Record<string, number>
  houseRoomLevels: Record<string, number>
  /** 成就完成状态覆盖：空对象表示沿用角色快照 */
  achievementStates: Record<string, boolean>
  /** 触发器覆盖：{ 目标hrid: 规则数组 }，空数组表示不触发；空对象表示沿用角色快照 */
  triggerOverrides: Record<string, CombatTriggerRule[]>
  /** 选中的游戏内配装 id；空字符串表示沿用快照当前配置 */
  loadoutId: string
  /** 手动微调的食物/饮品/技能槽；null 表示沿用配装或快照 */
  combatLoadout: CombatLoadoutOverride | null
  /** 队友配装覆盖：键为队友槽位（playerId），值同 combatLoadout；缺省表示沿用该队友快照 */
  partyLoadouts: Record<string, CombatLoadoutOverride>
  /** 装备槽覆盖：只记录改动过的槽位，未出现的槽位沿用快照与配装 */
  equipmentOverrides: Record<string, { itemHrid: string, enhancementLevel: number }>
  /** 等级覆盖：只记录改动过的技能等级，未出现的技能沿用快照 */
  levelOverrides: Record<string, number>
  dropMode: CombatPriceMode
  consumableMode: CombatPriceMode
  taxMode: CombatTaxMode
  nonTradableValuation: boolean
}

const DEFAULT_PARAMS: CombatParams = {
  mode: "zone",
  runScope: "single",
  useDungeon: false,
  zoneHrid: "",
  difficultyTier: 0,
  labyrinthHrid: "",
  roomLevel: 100,
  labyrinthCrates: { coffee: "", food: "", tea: "" },
  labyrinthUpgrades: {},
  simulationMinutes: 1440,
  rounds: 1,
  seed: null,
  mooPass: false,
  comExp: 0,
  comDrop: 0,
  combatScrollsEnabled: false,
  scrollSelection: {},
  batchZoneSelection: [],
  guildBuffLevels: {},
  houseRoomLevels: {},
  achievementStates: {},
  triggerOverrides: {},
  loadoutId: "",
  combatLoadout: null,
  partyLoadouts: {},
  equipmentOverrides: {},
  levelOverrides: {},
  dropMode: "bid",
  consumableMode: "ask",
  taxMode: "market",
  nonTradableValuation: true
}

const t = useTrans()
const gameStore = useGameStore()
const { missing: importScriptMissing } = useImportScriptState()

/** 队友配装覆盖归一化：只保留食物/饮品/技能三类槽位，键为队友槽位号 */
function normalizePartyLoadouts(raw: unknown): Record<string, CombatLoadoutOverride> {
  const result: Record<string, CombatLoadoutOverride> = {}
  if (!raw || typeof raw !== "object") {
    return result
  }
  for (const [playerId, value] of Object.entries(raw as Record<string, any>)) {
    if (!value || typeof value !== "object") {
      continue
    }
    result[String(playerId)] = {
      food: [0, 1, 2].map(index => String(value.food?.[index] || "")),
      drinks: [0, 1, 2].map(index => String(value.drinks?.[index] || "")),
      abilities: [0, 1, 2, 3, 4].map(index => ({
        abilityHrid: String(value.abilities?.[index]?.abilityHrid || ""),
        level: Math.max(1, Math.floor(Number(value.abilities?.[index]?.level) || 1))
      }))
    }
  }
  return result
}

/** 装备槽覆盖归一化：强化等级钳到 0..20（与引擎倍率表 0-20 级同口径） */
function normalizeEquipmentOverrides(raw: unknown): Record<string, { itemHrid: string, enhancementLevel: number }> {
  const result: Record<string, { itemHrid: string, enhancementLevel: number }> = {}
  if (!raw || typeof raw !== "object") {
    return result
  }
  for (const [slot, value] of Object.entries(raw as Record<string, any>)) {
    if (!slot || !value || typeof value !== "object") {
      continue
    }
    const parsed = Math.floor(Number(value.enhancementLevel) || 0)
    result[slot] = {
      itemHrid: String(value.itemHrid || ""),
      enhancementLevel: Number.isFinite(parsed) ? Math.min(20, Math.max(0, parsed)) : 0
    }
  }
  return result
}

/** 等级覆盖归一化：技能等级钳到 1..400（与技能等级输入上限同口径） */
function normalizeLevelOverrides(raw: unknown): Record<string, number> {
  const result: Record<string, number> = {}
  if (!raw || typeof raw !== "object") {
    return result
  }
  for (const [key, value] of Object.entries(raw as Record<string, any>)) {
    const parsed = Math.floor(Number(value))
    if (!key || !Number.isFinite(parsed)) {
      continue
    }
    result[key] = Math.min(400, Math.max(1, parsed))
  }
  return result
}

/** 旧存档 / 导入存档缺新键时补默认值，并归一化嵌套结构 */
function normalizeCombatParams(raw: Partial<CombatParams> | null | undefined): CombatParams {
  const source = raw && typeof raw === "object" ? raw : {}
  const next = { ...DEFAULT_PARAMS, ...source } as CombatParams
  for (const [key, value] of Object.entries(DEFAULT_PARAMS)) {
    if ((next as unknown as Record<string, unknown>)[key] === undefined) {
      (next as unknown as Record<string, unknown>)[key] = value
    }
  }
  next.labyrinthCrates = { ...DEFAULT_PARAMS.labyrinthCrates, ...(next.labyrinthCrates || {}) }
  next.labyrinthUpgrades = { ...(next.labyrinthUpgrades || {}) }
  next.scrollSelection = { ...(next.scrollSelection || {}) }
  next.batchZoneSelection = Array.isArray(next.batchZoneSelection) ? next.batchZoneSelection : []
  next.guildBuffLevels = { ...(next.guildBuffLevels || {}) }
  next.houseRoomLevels = { ...(next.houseRoomLevels || {}) }
  next.achievementStates = { ...(next.achievementStates || {}) }
  next.triggerOverrides = { ...(next.triggerOverrides || {}) }
  next.loadoutId = typeof next.loadoutId === "string" ? next.loadoutId : ""
  next.partyLoadouts = normalizePartyLoadouts(next.partyLoadouts)
  next.equipmentOverrides = normalizeEquipmentOverrides(next.equipmentOverrides)
  next.levelOverrides = normalizeLevelOverrides(next.levelOverrides)
  const rawLoadout = next.combatLoadout
  next.combatLoadout = rawLoadout && typeof rawLoadout === "object"
    ? {
        food: [0, 1, 2].map(index => String(rawLoadout.food?.[index] || "")),
        drinks: [0, 1, 2].map(index => String(rawLoadout.drinks?.[index] || "")),
        abilities: [0, 1, 2, 3, 4].map(index => ({
          abilityHrid: String(rawLoadout.abilities?.[index]?.abilityHrid || ""),
          level: Math.max(1, Math.floor(Number(rawLoadout.abilities?.[index]?.level) || 1))
        }))
      }
    : null
  return next
}

const { params, reset: resetParams } = useToolParams("combat-params", DEFAULT_PARAMS)
params.value = normalizeCombatParams(params.value)

type CombatAction = { hrid: string, name: string, maxDifficulty: number, maxSpawnCount: number }

const combatIndex = shallowRef<Record<string, any> | null>(null)
const zones = shallowRef<CombatAction[]>([])
const dungeons = shallowRef<CombatAction[]>([])
const labyrinths = shallowRef<Array<{ hrid: string, name: string }>>([])
const crateOptions = shallowRef<Record<"coffee" | "food" | "tea", Array<{ hrid: string, name: string }>>>({
  coffee: [],
  food: [],
  tea: []
})
const upgradeTypes = shallowRef<Array<{ key: string, maxLevel: number }>>([])
/** 可配置的战斗卷轴目录（来自官方 items + personalBuffTypes 投影） */
const scrollOptions = shallowRef<Array<{ hrid: string, name: string }>>([])
/** 公会神殿与房屋房间的等级上限目录（用于手动覆盖编辑） */
const guildBuffOptions = shallowRef<Array<{ hrid: string, name: string, labelHrid: string, maxLevel: number }>>([])
const houseRoomOptions = shallowRef<Array<{ hrid: string, name: string, labelHrid: string, maxLevel: number }>>([])
/** 成就阶级与条目（参考实现成就弹窗同口径：按阶级分组，阶内按 sortIndex） */
const achievementTiers = shallowRef<Array<{
  tierHrid: string,
  tierName: string,
  details: Array<{ hrid: string, name: string }>
}>>([])
const roomLevelMin = ref(20)
const roomLevelMax = ref(220)
const loadError = ref("")
const runError = ref("")
const running = ref(false)
const outcome = shallowRef<CombatSimulationResult | null>(null)

/** 与技能页共用的角色快照（主站一键导入写入 localStorage） */
const snapshot = shallowRef<Record<string, any> | null>(null)

function loadSnapshot() {
  const saved = readJSON<{ text?: string }>("xiangr-trend:character-snapshot", {})
  if (!saved?.text) {
    return null
  }
  const parsed = parseSnapshot(saved.text)
  return parsed.ok ? (parsed.payload as Record<string, any>) : null
}

const COMMUNITY_EXP_HRID = "/community_buff_types/experience"
const COMMUNITY_DROP_HRID = "/community_buff_types/combat_drop_quantity"

/** 主站快照的 communityBuffs 是 [{ hrid, level }] 数组，直接给出当前等级 */
function communityBuffLevel(payload: Record<string, any> | null, hrid: string) {
  const list = Array.isArray(payload?.communityBuffs) ? payload!.communityBuffs : []
  const entry = list.find((item: any) => String(item?.hrid || "") === hrid)
  const level = Math.floor(Number(entry?.level) || 0)
  return Math.min(20, Math.max(0, level))
}

function hasMooPass(payload: Record<string, any> | null) {
  const map = payload?.mooPassActionTypeBuffsMap
  return Boolean(map && typeof map === "object" && Object.keys(map).length > 0)
}

/** 迷宫商店升级：characterInfo 上的 5 个战斗向等级字段（与参考实现导入映射同口径） */
const LABYRINTH_UPGRADE_FIELDS: Record<string, string> = {
  damage: "labyrinthCombatDamageLevel",
  attack_speed: "labyrinthAttackSpeedLevel",
  cast_speed: "labyrinthCastSpeedLevel",
  critical_rate: "labyrinthCriticalRateLevel",
  experience: "labyrinthExperienceLevel"
}

function readLabyrinthUpgradeLevels(payload: Record<string, any> | null) {
  const info = payload?.characterInfo
  const levels: Record<string, number> = {}
  if (!info || typeof info !== "object") {
    return levels
  }
  for (const [key, field] of Object.entries(LABYRINTH_UPGRADE_FIELDS)) {
    const raw = (info as Record<string, unknown>)[field]
    if (typeof raw !== "number" && typeof raw !== "string") {
      continue
    }
    const parsed = typeof raw === "number" ? raw : raw.trim() === "" ? NaN : Number(raw)
    if (!Number.isFinite(parsed) || parsed <= 0) {
      continue
    }
    levels[key] = Math.min(12, Math.max(1, Math.floor(parsed)))
  }
  return levels
}

/** 社区增益与迷宫升级自动取自角色快照，导入或刷新后重新填一次；用户仍可手动微调 */
function applyAutoExtra() {
  if (!snapshot.value) {
    return
  }
  params.value.comExp = communityBuffLevel(snapshot.value, COMMUNITY_EXP_HRID)
  params.value.comDrop = communityBuffLevel(snapshot.value, COMMUNITY_DROP_HRID)
  params.value.mooPass = hasMooPass(snapshot.value)
  if (snapshot.value?.characterInfo && typeof snapshot.value.characterInfo === "object") {
    params.value.labyrinthUpgrades = readLabyrinthUpgradeLevels(snapshot.value)
  }
}

/** 触发器编辑：依赖/条件/比较符目录（bridge 绑定后才能导入） */
const triggerMapper = shallowRef<Record<string, any> | null>(null)
const combatImporter = shallowRef<Record<string, any> | null>(null)
const loadoutApplier = shallowRef<Record<string, any> | null>(null)
/** 角色当前装备的技能 / 食物 / 饮品（触发目标，已计入配装与手动微调） */
const triggerTargets = shallowRef<Array<{ hrid: string, kind: "ability" | "food" | "drink" }>>([])
/** 生效配置自带的 triggerMap（含已套用配装的触发器），作为未覆盖目标的基线 */
const triggerSnapshotMap = shallowRef<Record<string, CombatTriggerRule[]>>({})
const expandedTriggerTargets = ref<Record<string, boolean>>({})
/** 游戏内可选配装（仅战斗配装与通用配装） */
const loadoutOptions = shallowRef<Array<{ value: string, label: string }>>([])
/** 食物/饮品/技能槽编辑草稿（始终等于当前生效配置） */
const loadoutDraft = ref<CombatLoadoutOverride | null>(null)

function reloadSnapshotOnly() {
  snapshot.value = loadSnapshot()
}

function refreshSnapshot() {
  reloadSnapshotOnly()
  applyAutoExtra()
  rebuildCombatPlayer()
}

function onCharacterImported() {
  refreshSnapshot()
}

function onPartyImported() {
  rebuildPartyMembers()
}

window.addEventListener(CHARACTER_IMPORTED_EVENT, onCharacterImported)
window.addEventListener(PARTY_IMPORTED_EVENT, onPartyImported)
onBeforeUnmount(() => {
  window.removeEventListener(CHARACTER_IMPORTED_EVENT, onCharacterImported)
  window.removeEventListener(PARTY_IMPORTED_EVENT, onPartyImported)
  window.clearTimeout(previewTimer)
  cancelCombatPreview()
  cancelCombatSimulation()
})

const characterName = computed(() => {
  const payload = snapshot.value as Record<string, any> | null
  return String(payload?.character?.name || "")
})

/** 队友快照（同为单人一键导入格式），最多 4 人，与自身组成 1–5 人队伍 */
interface PartyMemberInfo {
  playerId: number
  name: string
  text: string
  payload: Record<string, any>
}

const PARTY_LIMIT = 4
const partyMembers = shallowRef<PartyMemberInfo[]>([])
const partyDraft = ref("")
const partyError = ref("")

/** 主站团队导入与手动粘贴共用同一份组队存储（player2..player5） */
function rebuildPartyMembers() {
  const list: PartyMemberInfo[] = []
  for (const entry of readPartySnapshots()) {
    const parsed = parsePartySnapshotText(String(entry.text || ""))
    if (!parsed.ok) {
      continue
    }
    const payload = parsed.payload as Record<string, any>
    list.push({
      playerId: entry.playerId,
      name: String(parsed.name || payload?.character?.name || `Player ${entry.playerId}`),
      text: entry.text,
      payload
    })
  }
  partyMembers.value = list
}

rebuildPartyMembers()

function addPartyMember() {
  const text = partyDraft.value.trim()
  if (!text) {
    partyError.value = "快照内容为空"
    return
  }
  if (partyMembers.value.length >= PARTY_LIMIT) {
    partyError.value = "最多 4 名队友"
    return
  }
  const parsed = parsePartySnapshotText(text)
  if (!parsed.ok) {
    // 官方「分享档案」只有公开字段，必须先在资料弹窗打开「装备」标签，脚本才拿得到装配。
    partyError.value = parsed.needsLoadout
      ? "分享档案缺少装备数据，请先打开装备标签后再复制"
      : "无法解析该快照"
    return
  }
  if (!appendPartySnapshot(text)) {
    partyError.value = "最多 4 名队友"
    return
  }
  partyDraft.value = ""
  partyError.value = ""
  rebuildPartyMembers()
}

function removePartyMember(playerId: number) {
  removePartySnapshot(playerId)
  if (partyEditorId.value === String(playerId)) {
    partyEditorId.value = ""
  }
  const next = { ...(params.value.partyLoadouts || {}) }
  delete next[String(playerId)]
  params.value.partyLoadouts = next
  partyError.value = ""
  rebuildPartyMembers()
}

const partySnapshots = computed(() => partyMembers.value.map(member => member.payload))

/** 与 partySnapshots 下标对齐的队友配装覆盖；null 表示沿用该队友快照 */
const partyLoadouts = computed<Array<CombatLoadoutOverride | null>>(() => partyMembers.value.map(member =>
  params.value.partyLoadouts?.[String(member.playerId)] || null))

/** 正在编辑配装的队友槽位（空字符串表示未展开） */
const partyEditorId = ref("")

function partyMemberById(playerId: number) {
  return partyMembers.value.find(member => member.playerId === playerId) || null
}

function partyOverrideOf(playerId: number): CombatLoadoutOverride | null {
  return params.value.partyLoadouts?.[String(playerId)] || null
}

/**
 * 从队友快照里读出当前战斗消耗品与技能，作为编辑器的初始值。
 * 消耗品按物品分类拆成食物/饮品；技能按槽位号落位，缺槽位号时顺序填充。
 */
function readPartyLoadoutFromSnapshot(member: PartyMemberInfo): CombatLoadoutOverride {
  const payload = member.payload as Record<string, any>
  const snapshot = payload.currentCombatLoadout || payload.combatLoadout || payload.currentLoadout || payload.loadout || payload
  const itemDetailMap = gameStore.gameData?.itemDetailMap || {}
  const categoryOf = (hrid: string) => String((itemDetailMap as Record<string, any>)[hrid]?.categoryHrid || "")
  const consumables = Array.isArray(snapshot.combatConsumables) ? snapshot.combatConsumables : []
  const consumableHrids = consumables.map((entry: any) => String(entry?.itemHrid || "")).filter(Boolean)
  const food = consumableHrids.filter((hrid: string) => categoryOf(hrid) === "/item_categories/food").slice(0, 3)
  const drinks = consumableHrids.filter((hrid: string) => categoryOf(hrid) === "/item_categories/drink").slice(0, 3)
  const abilities: CombatLoadoutOverride["abilities"] = [0, 1, 2, 3, 4].map(() => ({ abilityHrid: "", level: 1 }))
  const abilityEntries = (Array.isArray(snapshot.equippedAbilities) ? snapshot.equippedAbilities : [])
    .filter((entry: any) => entry && entry.abilityHrid)
    .slice()
    .sort((a: any, b: any) => Number(a.slotNumber || 0) - Number(b.slotNumber || 0))
  let cursor = 0
  for (const entry of abilityEntries) {
    const slot = Math.floor(Number(entry.slotNumber) || 0) - 1
    const target = slot >= 0 && slot < 5 && !abilities[slot].abilityHrid ? slot : -1
    const index = target >= 0 ? target : abilities.findIndex(item => !item.abilityHrid)
    const position = index >= 0 ? index : (cursor < 5 ? cursor : -1)
    if (position < 0) {
      break
    }
    abilities[position] = {
      abilityHrid: String(entry.abilityHrid || ""),
      level: Math.max(1, Math.floor(Number(entry.level) || 1))
    }
    cursor = position + 1
  }
  return {
    food: [0, 1, 2].map(index => food[index] || ""),
    drinks: [0, 1, 2].map(index => drinks[index] || ""),
    abilities
  }
}

/** 展开/收起队友配装编辑区：首次展开时以该队友快照为初始值 */
function togglePartyEditor(playerId: number) {
  const key = String(playerId)
  if (partyEditorId.value === key) {
    partyEditorId.value = ""
    return
  }
  if (!partyOverrideOf(playerId)) {
    const member = partyMemberById(playerId)
    if (member) {
      params.value.partyLoadouts = {
        ...(params.value.partyLoadouts || {}),
        [key]: readPartyLoadoutFromSnapshot(member)
      }
    }
  }
  partyEditorId.value = key
}

function writePartyOverride(playerId: number, next: CombatLoadoutOverride) {
  params.value.partyLoadouts = {
    ...(params.value.partyLoadouts || {}),
    [String(playerId)]: next
  }
}

function setPartyFood(playerId: number, index: number, value: string) {
  const current = partyOverrideOf(playerId)
  if (!current) {
    return
  }
  const food = [...current.food]
  food[index] = String(value || "")
  writePartyOverride(playerId, { ...current, food })
}

function setPartyDrink(playerId: number, index: number, value: string) {
  const current = partyOverrideOf(playerId)
  if (!current) {
    return
  }
  const drinks = [...current.drinks]
  drinks[index] = String(value || "")
  writePartyOverride(playerId, { ...current, drinks })
}

function setPartyAbility(playerId: number, index: number, value: string) {
  const current = partyOverrideOf(playerId)
  if (!current) {
    return
  }
  const abilities = current.abilities.map(entry => ({ ...entry }))
  abilities[index] = { abilityHrid: String(value || ""), level: abilities[index]?.level || 1 }
  writePartyOverride(playerId, { ...current, abilities })
}

function setPartyAbilityLevel(playerId: number, index: number, event: Event) {
  const current = partyOverrideOf(playerId)
  if (!current) {
    return
  }
  const parsed = Math.floor(Number((event.target as HTMLInputElement).value))
  const abilities = current.abilities.map(entry => ({ ...entry }))
  abilities[index] = {
    abilityHrid: abilities[index]?.abilityHrid || "",
    level: Math.min(400, Math.max(1, Number.isFinite(parsed) ? parsed : 1))
  }
  writePartyOverride(playerId, { ...current, abilities })
}

/** 放弃手动覆盖，恢复该队友快照自带配置 */
function resetPartyOverride(playerId: number) {
  const next = { ...(params.value.partyLoadouts || {}) }
  delete next[String(playerId)]
  params.value.partyLoadouts = next
  partyEditorId.value = ""
}

/** 当前模式下的战斗目标列表：区域 / 地下城（参考实现的 Combat Type 切换） */
const actionList = computed(() => params.value.useDungeon ? dungeons.value : zones.value)

const currentAction = computed(() => actionList.value.find(action => action.hrid === params.value.zoneHrid) || actionList.value[0] || null)

const currentLabyrinth = computed(() => labyrinths.value.find(entry => entry.hrid === params.value.labyrinthHrid) || labyrinths.value[0] || null)

const difficultyOptions = computed(() => {
  const max = Math.max(0, Number(currentAction.value?.maxDifficulty) || 0)
  return Array.from({ length: max + 1 }, (_, index) => index)
})

const upgradeLevelOptions = computed(() => {
  const max = Math.max(1, ...upgradeTypes.value.map(upgrade => Number(upgrade.maxLevel) || 12))
  return Array.from({ length: max + 1 }, (_, index) => index)
})

const crateKinds = [
  { key: "coffee", label: "咖啡箱" },
  { key: "food", label: "食物箱" },
  { key: "tea", label: "茶箱" }
] as const

const UPGRADE_LABELS: Record<string, string> = {
  damage: "伤害",
  attack_speed: "攻击速度",
  cast_speed: "施法速度",
  critical_rate: "暴击率",
  experience: "经验值"
}

type CrateKind = "coffee" | "food" | "tea"

// 自绘下拉只接受字符串值：布尔/数字字段在这里折算成字符串代理
const modeProxy = computed({
  get: () => params.value.mode,
  set: (value: string) => {
    params.value.mode = value === "labyrinth" ? "labyrinth" : "zone"
  }
})

const combatTypeProxy = computed({
  get: () => (params.value.useDungeon ? "true" : "false"),
  set: (value: string) => {
    params.value.useDungeon = value === "true"
  }
})

const zoneProxy = computed({
  get: () => params.value.zoneHrid,
  set: (value: string) => {
    params.value.zoneHrid = value
  }
})

const difficultyProxy = computed({
  get: () => String(params.value.difficultyTier ?? 0),
  set: (value: string) => {
    params.value.difficultyTier = Math.max(0, Math.floor(Number(value) || 0))
  }
})

const labyrinthProxy = computed({
  get: () => params.value.labyrinthHrid,
  set: (value: string) => {
    params.value.labyrinthHrid = value
  }
})

const scrollsProxy = computed({
  get: () => (params.value.combatScrollsEnabled ? "true" : "false"),
  set: (value: string) => {
    params.value.combatScrollsEnabled = value === "true"
  }
})

const mooPassProxy = computed({
  get: () => (params.value.mooPass ? "true" : "false"),
  set: (value: string) => {
    params.value.mooPass = value === "true"
  }
})

const dropModeProxy = computed({
  get: () => params.value.dropMode,
  set: (value: string) => {
    params.value.dropMode = value === "ask" ? "ask" : "bid"
  }
})

const consumableModeProxy = computed({
  get: () => params.value.consumableMode,
  set: (value: string) => {
    params.value.consumableMode = value === "bid" ? "bid" : "ask"
  }
})

const taxModeProxy = computed({
  get: () => params.value.taxMode,
  set: (value: string) => {
    params.value.taxMode = value === "none" ? "none" : "market"
  }
})

const valuationProxy = computed({
  get: () => (params.value.nonTradableValuation ? "true" : "false"),
  set: (value: string) => {
    params.value.nonTradableValuation = value === "true"
  }
})

const modeOptions = computed(() => [
  { value: "zone", label: t("区域") },
  { value: "labyrinth", label: t("迷宫") }
])

const combatTypeOptions = computed(() => [
  { value: "false", label: t("区域") },
  { value: "true", label: t("地下城") }
])

const runScopeOptions = computed(() => params.value.mode === "labyrinth"
  ? [
      { value: "single", label: t("单目标") },
      { value: "all_labyrinths", label: t("全部迷宫") }
    ]
  : [
      { value: "single", label: t("单目标") },
      { value: "all_group_zones", label: t("全部组队区域") },
      { value: "all_solo_zones", label: t("全部单人区域") }
    ])

const runScopeProxy = computed({
  get: () => params.value.runScope,
  set: (value: string) => {
    if (digestRunScope(value)) {
      params.value.runScope = value as CombatRunScope
    } else {
      params.value.runScope = "single"
    }
  }
})

function digestRunScope(value: string) {
  if (params.value.mode === "labyrinth") {
    return value === "single" || value === "all_labyrinths"
  }
  return value === "single" || value === "all_group_zones" || value === "all_solo_zones"
}

watch(() => params.value.mode, () => {
  if (!digestRunScope(params.value.runScope)) {
    params.value.runScope = "single"
  }
})

/** 目标图标：单体区域换成同名怪物 hrid，星球 / 地牢沿用 action hrid */
function combatIconHrid(hrid: string) {
  return resolveCombatIconHrid(hrid, gameStore.gameData as Record<string, any> | null) || hrid
}

const actionOptions = computed(() => actionList.value.map(action => ({
  value: action.hrid,
  label: t(action.name),
  hrid: combatIconHrid(action.hrid)
})))

const labyrinthOptions = computed(() => labyrinths.value.map(entry => ({
  value: entry.hrid,
  label: t(entry.name),
  hrid: combatIconHrid(entry.hrid)
})))

const difficultySelectOptions = computed(() => difficultyOptions.value.map(level => ({
  value: String(level),
  label: String(level)
})))

const onOffOptions = computed(() => [
  { value: "true", label: t("开启") },
  { value: "false", label: t("关闭") }
])

const dropModeOptions = computed(() => [
  { value: "bid", label: t("买价") },
  { value: "ask", label: t("卖价") }
])

const consumableModeOptions = computed(() => [
  { value: "ask", label: t("卖价") },
  { value: "bid", label: t("买价") }
])

const taxModeOptions = computed(() => [
  { value: "market", label: t("计税") },
  { value: "none", label: t("免税") }
])

const upgradeLevelChoices = computed(() => upgradeLevelOptions.value.map(level => ({
  value: String(level),
  label: String(level)
})))

function crateOptionsOf(kind: CrateKind) {
  const list = crateOptions.value[kind] || []
  return [
    { value: "", label: t("无") },
    ...list.map(crate => ({ value: crate.hrid, label: t(crate.name), hrid: crate.hrid }))
  ]
}

function setCrate(kind: CrateKind, value: string) {
  params.value.labyrinthCrates[kind] = value
}

function setUpgrade(key: string, value: string) {
  params.value.labyrinthUpgrades[key] = Math.max(0, Math.floor(Number(value) || 0))
}

/** 卷轴细项：勾选即覆盖快照里的卷轴；全部不勾选时沿用快照配置 */
function isScrollSelected(hrid: string) {
  return Object.prototype.hasOwnProperty.call(params.value.scrollSelection || {}, hrid)
}

function scrollQuantityOf(hrid: string) {
  return params.value.scrollSelection?.[hrid] ?? null
}

function toggleScroll(hrid: string) {
  const next = { ...(params.value.scrollSelection || {}) }
  if (Object.prototype.hasOwnProperty.call(next, hrid)) {
    delete next[hrid]
  } else {
    next[hrid] = null
  }
  params.value.scrollSelection = next
}

function setScrollQuantity(hrid: string, event: Event) {
  const raw = (event.target as HTMLInputElement).value.trim()
  const parsed = Number(raw)
  const next = { ...(params.value.scrollSelection || {}) }
  next[hrid] = raw === "" || !Number.isFinite(parsed) || parsed <= 0 ? null : Math.floor(parsed)
  params.value.scrollSelection = next
}

function clearScrollSelection() {
  params.value.scrollSelection = {}
}

/** 公会神殿 / 房屋房间：只记录用户改过的条目，未改的沿用快照等级 */
function boosterLabel(option: { name: string, labelHrid: string }) {
  const translated = t(option.labelHrid)
  // 官方文案表缺失该 hrid 时（未来新增房间）回退到英文名，绝不显示裸 hrid
  return translated === option.labelHrid ? t(option.name) : translated
}

function boosterLevelOf(kind: "guild" | "room", hrid: string) {
  const map = kind === "guild" ? params.value.guildBuffLevels : params.value.houseRoomLevels
  if (Object.prototype.hasOwnProperty.call(map || {}, hrid)) {
    const value = Number(map[hrid])
    return Number.isFinite(value) ? value : 0
  }
  const source = (kind === "guild" ? snapshot.value?.guildBuffs : snapshot.value?.houseRooms) as Record<string, any> | undefined
  const raw = source?.[hrid]
  const value = Number(raw?.level ?? raw)
  return Number.isFinite(value) ? value : 0
}

function isBoosterOverridden(kind: "guild" | "room", hrid: string) {
  const map = kind === "guild" ? params.value.guildBuffLevels : params.value.houseRoomLevels
  return Object.prototype.hasOwnProperty.call(map || {}, hrid)
}

function setBoosterLevel(kind: "guild" | "room", hrid: string, event: Event, maxLevel: number) {
  const raw = (event.target as HTMLInputElement).value.trim()
  const parsed = Math.floor(Number(raw) || 0)
  const next = { ...(kind === "guild" ? params.value.guildBuffLevels : params.value.houseRoomLevels) }
  if (raw === "") {
    delete next[hrid]
  } else {
    next[hrid] = Math.min(Math.max(0, Number(maxLevel) || 0), Math.max(0, parsed))
  }
  if (kind === "guild") {
    params.value.guildBuffLevels = next
  } else {
    params.value.houseRoomLevels = next
  }
}

function clearBoosterOverrides() {
  params.value.guildBuffLevels = {}
  params.value.houseRoomLevels = {}
  params.value.achievementStates = {}
}

/** 成就：未改动的条目沿用快照完成状态 */
function isAchievementOn(hrid: string) {
  const map = params.value.achievementStates || {}
  if (Object.prototype.hasOwnProperty.call(map, hrid)) {
    return Boolean(map[hrid])
  }
  return Boolean((snapshot.value?.achievements || {})[hrid])
}

function setAchievement(hrid: string, value: boolean) {
  params.value.achievementStates = { ...(params.value.achievementStates || {}), [hrid]: value }
}

function toggleAchievement(hrid: string) {
  setAchievement(hrid, !isAchievementOn(hrid))
}

function setTierAchievements(tier: { details: Array<{ hrid: string }> }, value: boolean) {
  const next = { ...(params.value.achievementStates || {}) }
  for (const detail of tier.details) {
    next[detail.hrid] = value
  }
  params.value.achievementStates = next
}

function achievementCheckedCount(tier: { details: Array<{ hrid: string }> }) {
  return tier.details.filter(detail => isAchievementOn(detail.hrid)).length
}

const TRIGGER_KIND_LABELS: Record<"ability" | "food" | "drink", string> = {
  ability: "技能",
  food: "食物",
  drink: "饮品"
}

const triggerMaxRules = computed(() => Number(triggerMapper.value?.MAX_TRIGGER_COUNT) || 4)

/** 装备槽位目录（与引擎 playerConfig 同口径；运行时模块加载前先用静态默认值） */
const EQUIPMENT_SLOTS_DEFAULT = [
  "head",
  "body",
  "legs",
  "feet",
  "hands",
  "weapon",
  "off_hand",
  "pouch",
  "neck",
  "earrings",
  "ring",
  "back",
  "charm",
  "belt"
]
/** 战斗等级技能键（与引擎 playerConfig 同口径） */
const LEVEL_KEYS_DEFAULT = ["stamina", "intelligence", "attack", "melee", "defense", "ranged", "magic"]
const equipmentSlots = shallowRef<string[]>(EQUIPMENT_SLOTS_DEFAULT)
const levelKeys = shallowRef<string[]>(LEVEL_KEYS_DEFAULT)

/** 槽位标签（官方装备类型名缺失时回退英文名由 t() 兜底） */
const EQUIPMENT_SLOT_LABELS: Record<string, string> = {
  head: "头部",
  body: "身体",
  legs: "腿部",
  feet: "脚部",
  hands: "手部",
  weapon: "主手",
  off_hand: "副手",
  pouch: "袋子",
  neck: "项链",
  earrings: "耳环",
  ring: "戒指",
  back: "背部",
  charm: "护符",
  belt: "腰带"
}

/** 装备类型 → 槽位（weapon 槽合并主手与双手武器，与参考实现 equipmentBySlot 投影同口径） */
const EQUIPMENT_TYPE_SLOTS: Record<string, string> = {
  "/equipment_types/head": "head",
  "/equipment_types/body": "body",
  "/equipment_types/legs": "legs",
  "/equipment_types/feet": "feet",
  "/equipment_types/hands": "hands",
  "/equipment_types/main_hand": "weapon",
  "/equipment_types/two_hand": "weapon",
  "/equipment_types/off_hand": "off_hand",
  "/equipment_types/pouch": "pouch",
  "/equipment_types/neck": "neck",
  "/equipment_types/earrings": "earrings",
  "/equipment_types/ring": "ring",
  "/equipment_types/back": "back",
  "/equipment_types/charm": "charm",
  "/equipment_types/belt": "belt"
}

const LEVEL_LABEL_KEYS: Record<string, string> = {
  stamina: "体力",
  intelligence: "智力",
  attack: "攻击",
  melee: "近战",
  defense: "防御",
  ranged: "远程",
  magic: "魔法"
}

function equipmentSlotLabel(slot: string) {
  return t(EQUIPMENT_SLOT_LABELS[slot] || slot)
}

function levelLabel(key: string) {
  return t(LEVEL_LABEL_KEYS[key] || key)
}

/** 各装备槽可选物品：按装备类型现造目录（含「无」选项），选项文字只保留物品名并带图标 */
const equipmentOptionsBySlot = computed<Record<string, Array<{ value: string, label: string, hrid?: string }>>>(() => {
  const itemDetailMap = ((gameStore.gameData as Record<string, any> | null)?.itemDetailMap || {}) as Record<string, any>
  const buckets: Record<string, Array<{ value: string, label: string, name: string, level: number, hrid: string }>> = {}
  for (const slot of equipmentSlots.value) {
    buckets[slot] = []
  }
  for (const [hrid, detail] of Object.entries(itemDetailMap)) {
    const slot = EQUIPMENT_TYPE_SLOTS[String(detail?.equipmentDetail?.type || "")]
    if (!slot || !buckets[slot]) {
      continue
    }
    const name = t(String(detail?.name || hrid))
    const level = Number(detail?.itemLevel) || 0
    buckets[slot].push({ value: hrid, label: name, name, level, hrid })
  }
  const result: Record<string, Array<{ value: string, label: string, hrid?: string }>> = {}
  for (const slot of equipmentSlots.value) {
    const list = buckets[slot]
      .sort((left, right) => left.level - right.level || left.name.localeCompare(right.name))
      .map(item => ({ value: item.value, label: item.label, hrid: item.hrid }))
    result[slot] = [{ value: "", label: t("无") }, ...list]
  }
  return result
})

/** 未叠加装备/等级覆盖的玩家配置（快照 → 配装 → 槽位微调），作为覆盖前的基准值 */
const baseEquipment = shallowRef<Record<string, { itemHrid: string, enhancementLevel: number }>>({})
const baseLevels = shallowRef<Record<string, number>>({})

/**
 * 导入快照并套用选中配装与槽位微调（尚未叠加装备/等级覆盖）。
 * 与 Worker 的 applyLoadoutOverrides 同口径（共用 loadoutApplier）。
 */
function computeBasePlayer(): Record<string, any> | null {
  const importer = combatImporter.value
  if (!importer || !snapshot.value) {
    return null
  }
  let player: Record<string, any> | null = null
  try {
    const imported = importer.importSoloConfig(JSON.stringify(snapshot.value), null, null)
    player = (imported?.player || null) as Record<string, any> | null
  } catch (error) {
    player = null
  }
  if (!player) {
    return null
  }
  const applier = loadoutApplier.value
  if (applier) {
    if (params.value.loadoutId) {
      applier.applyLoadoutToPlayer(player, params.value.loadoutId)
    }
    if (params.value.combatLoadout) {
      applier.applyCustomLoadoutToPlayer(player, params.value.combatLoadout)
    }
  }
  return player
}

/** 叠加页面手动改动的装备槽与等级（与 Worker 的 applyBuildOverrides 同口径） */
function applyBuildOverrides(player: Record<string, any>): Record<string, any> {
  const allowedSlots = new Set(equipmentSlots.value)
  const equipment = { ...(player.equipment || {}) }
  for (const [slot, entry] of Object.entries(params.value.equipmentOverrides || {})) {
    if (!entry || (allowedSlots.size > 0 && !allowedSlots.has(slot))) {
      continue
    }
    const parsed = Math.floor(Number(entry.enhancementLevel) || 0)
    equipment[slot] = {
      ...(equipment[slot] || {}),
      itemHrid: String(entry.itemHrid || ""),
      enhancementLevel: Number.isFinite(parsed) ? Math.min(20, Math.max(0, parsed)) : 0
    }
  }
  player.equipment = equipment
  const allowedLevels = new Set(levelKeys.value)
  const levels = { ...(player.levels || {}) }
  for (const [key, value] of Object.entries(params.value.levelOverrides || {})) {
    if (allowedLevels.size > 0 && !allowedLevels.has(key)) {
      continue
    }
    const parsed = Math.floor(Number(value))
    if (!Number.isFinite(parsed)) {
      continue
    }
    levels[key] = Math.min(400, Math.max(1, parsed))
  }
  player.levels = levels
  return player
}

/** 从玩家配置里摘出装备基准（只保留装备槽的 itemHrid 与强化等级） */
function extractBaseEquipment(player: Record<string, any>) {
  const result: Record<string, { itemHrid: string, enhancementLevel: number }> = {}
  for (const slot of equipmentSlots.value) {
    const entry = player.equipment?.[slot] || {}
    const parsed = Math.floor(Number(entry.enhancementLevel) || 0)
    result[slot] = {
      itemHrid: String(entry.itemHrid || ""),
      enhancementLevel: Number.isFinite(parsed) ? Math.min(20, Math.max(0, parsed)) : 0
    }
  }
  return result
}

/** 从玩家配置里摘出等级基准（钳到 1..400） */
function extractBaseLevels(player: Record<string, any>) {
  const result: Record<string, number> = {}
  for (const key of levelKeys.value) {
    const parsed = Math.floor(Number(player.levels?.[key]))
    result[key] = Number.isFinite(parsed) ? Math.min(400, Math.max(1, parsed)) : 1
  }
  return result
}

/** 生效装备：基准装备叠加改动过的槽位 */
const effectiveEquipment = computed<Record<string, { itemHrid: string, enhancementLevel: number }>>(() => {
  const result: Record<string, { itemHrid: string, enhancementLevel: number }> = {}
  for (const slot of equipmentSlots.value) {
    const override = params.value.equipmentOverrides?.[slot]
    if (override) {
      const parsed = Math.floor(Number(override.enhancementLevel) || 0)
      result[slot] = {
        itemHrid: String(override.itemHrid || ""),
        enhancementLevel: Number.isFinite(parsed) ? Math.min(20, Math.max(0, parsed)) : 0
      }
      continue
    }
    const fallback = baseEquipment.value[slot] || { itemHrid: "", enhancementLevel: 0 }
    result[slot] = { itemHrid: fallback.itemHrid, enhancementLevel: fallback.enhancementLevel }
  }
  return result
})

/** 生效等级：基准等级叠加改动过的技能 */
const effectiveLevels = computed<Record<string, number>>(() => {
  const result: Record<string, number> = {}
  for (const key of levelKeys.value) {
    const override = params.value.levelOverrides?.[key]
    if (override != null) {
      const parsed = Math.floor(Number(override))
      result[key] = Number.isFinite(parsed) ? Math.min(400, Math.max(1, parsed)) : 1
      continue
    }
    result[key] = Math.max(1, Math.floor(Number(baseLevels.value[key]) || 1))
  }
  return result
})

function isEquipmentOverridden(slot: string) {
  return Boolean(params.value.equipmentOverrides?.[slot])
}

function isLevelOverridden(key: string) {
  return Object.prototype.hasOwnProperty.call(params.value.levelOverrides || {}, key)
}

/** 选择装备槽物品：记录该槽覆盖（空值表示卸下），强化等级沿用当前生效值 */
function setEquipmentItem(slot: string, value: string) {
  const current = effectiveEquipment.value[slot] || { itemHrid: "", enhancementLevel: 0 }
  params.value.equipmentOverrides = {
    ...(params.value.equipmentOverrides || {}),
    [slot]: { itemHrid: String(value || ""), enhancementLevel: current.enhancementLevel }
  }
  schedulePreview()
}

function setEquipmentEnhancement(slot: string, event: Event) {
  const input = event.target as HTMLInputElement
  const parsed = Math.floor(Number(input.value))
  const enhancementLevel = Number.isFinite(parsed) ? Math.min(20, Math.max(0, parsed)) : 0
  input.value = String(enhancementLevel)
  const current = effectiveEquipment.value[slot] || { itemHrid: "", enhancementLevel: 0 }
  params.value.equipmentOverrides = {
    ...(params.value.equipmentOverrides || {}),
    [slot]: { itemHrid: current.itemHrid, enhancementLevel }
  }
  schedulePreview()
}

function resetEquipmentOverrides() {
  params.value.equipmentOverrides = {}
  schedulePreview()
}

/** 修改技能等级：留空即清除覆盖并回填快照等级，输入值钳到 1..400 */
function setLevel(key: string, event: Event) {
  const input = event.target as HTMLInputElement
  const raw = input.value.trim()
  const next = { ...(params.value.levelOverrides || {}) }
  if (raw === "") {
    delete next[key]
    params.value.levelOverrides = next
    input.value = String(effectiveLevels.value[key] ?? 1)
  } else {
    const parsed = Math.min(400, Math.max(1, Math.floor(Number(raw)) || 1))
    next[key] = parsed
    params.value.levelOverrides = next
    input.value = String(parsed)
  }
  schedulePreview()
}

function resetLevelOverrides() {
  params.value.levelOverrides = {}
  schedulePreview()
}

const hasEquipmentOverrides = computed(() => Object.keys(params.value.equipmentOverrides || {}).length > 0)
const hasLevelOverrides = computed(() => Object.keys(params.value.levelOverrides || {}).length > 0)

/** 战斗等级：与引擎 calcCombatLevel 同公式（7 项技能中的 5 项战斗向加和） */
const combatLevel = computed(() => {
  const levels = effectiveLevels.value
  const stamina = Number(levels.stamina ?? 1)
  const intelligence = Number(levels.intelligence ?? 1)
  const attack = Number(levels.attack ?? 1)
  const defense = Number(levels.defense ?? 1)
  const melee = Number(levels.melee ?? 1)
  const ranged = Number(levels.ranged ?? 1)
  const magic = Number(levels.magic ?? 1)
  const maxOffense = Math.max(melee, ranged, magic)
  return 0.1 * (stamina + intelligence + attack + defense + maxOffense) + 0.5 * Math.max(attack, defense, maxOffense)
})

const combatLevelLabel = computed(() => {
  const level = Number(combatLevel.value)
  return Number.isFinite(level) ? level.toFixed(1) : "-"
})

/** 主角本次单目标结果的逐技能 XP/H（升级耗时估算用；无结果时为 null） */
const mainResultRow = computed(() => {
  const rows = outcome.value?.summaryRows || []
  return rows.find(row => row.playerHrid === "player1") || null
})

const levelExperienceTable = computed<number[]>(() => {
  const table = (gameStore.gameData as Record<string, any> | null)?.levelExperienceTable
  return Array.isArray(table) ? table.map((value: any) => Number(value) || 0) : []
})

function skillLevelExperience(level: number) {
  const table = levelExperienceTable.value
  if (level < 1 || level >= table.length) {
    return null
  }
  const value = Number(table[level])
  return Number.isFinite(value) ? value : null
}

function formatEtaDuration(hours: number) {
  const totalMinutes = Math.max(1, Math.ceil(hours * 60))
  const years = Math.floor(totalMinutes / (60 * 24 * 365))
  const days = Math.floor((totalMinutes % (60 * 24 * 365)) / (60 * 24))
  const hoursPart = Math.floor((totalMinutes % (60 * 24)) / 60)
  const minutes = totalMinutes % 60
  const parts: string[] = []
  if (years > 0) {
    parts.push(`${years}${t("年")}`)
  }
  if (days > 0) {
    parts.push(`${days}${t("天")}`)
  }
  if (hoursPart > 0) {
    parts.push(`${hoursPart}${t("时")}`)
  }
  parts.push(`${minutes}${t("分")}`)
  return parts.join(" ")
}

function formatEtaCompletionTime(hours: number) {
  const completionDate = new Date(Date.now() + hours * 60 * 60 * 1000)
  const now = new Date()
  return completionDate.toLocaleString(undefined, {
    year: completionDate.getFullYear() === now.getFullYear() ? undefined : "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  })
}

interface LevelEtaCard {
  skillKey: string
  title: string
  tone: "success" | "primary" | "muted"
  details: { totalExperience: string, requiredExperience: string, requiredTime: string, completionTime: string } | null
  message: string
}

/** 等级提升耗时卡：目标等级高于快照等级时，按本次单目标结果的 XP/H 估算所需经验与时间 */
const levelEtaCards = computed<LevelEtaCard[]>(() => {
  const cards: LevelEtaCard[] = []
  const base = baseLevels.value
  const baseXp = (snapshot.value?.skillExperience || {}) as Record<string, unknown>
  const current = effectiveLevels.value
  const resultRow = mainResultRow.value as Record<string, any> | null
  for (const skillKey of levelKeys.value) {
    const baseLevel = Math.max(1, Math.floor(Number(base[skillKey]) || 1))
    const targetLevel = Math.max(1, Math.floor(Number(current[skillKey]) || baseLevel))
    if (targetLevel <= baseLevel) {
      continue
    }
    const title = `${levelLabel(skillKey)} → Lv.${targetLevel}`
    const levelStartExperience = skillLevelExperience(baseLevel)
    const targetExperience = skillLevelExperience(targetLevel)
    if (!Number.isFinite(levelStartExperience) || !Number.isFinite(targetExperience)) {
      cards.push({
        skillKey,
        title,
        tone: "primary",
        details: null,
        message: t("目标等级超出当前经验表范围。")
      })
      continue
    }
    const rawExperience = Number(baseXp?.[skillKey])
    if (baseXp?.[skillKey] == null || baseXp?.[skillKey] === "" || !Number.isFinite(rawExperience)) {
      cards.push({
        skillKey,
        title,
        tone: "primary",
        details: null,
        message: t("当前导入数据缺少该等级的经验进度。")
      })
      continue
    }
    const xpPerHour = Number(resultRow?.[`${skillKey}XpPerHour`])
    if (!resultRow || !Number.isFinite(xpPerHour)) {
      cards.push({
        skillKey,
        title,
        tone: "muted",
        details: null,
        message: t("先运行单目标模拟以显示升级时间。")
      })
      continue
    }
    if (xpPerHour <= 0) {
      cards.push({
        skillKey,
        title,
        tone: "primary",
        details: null,
        message: t("当前模拟中该技能经验为 0，无法估算升级时间。")
      })
      continue
    }
    const effectiveCurrentExperience = Math.max(levelStartExperience!, Math.min(rawExperience, targetExperience!))
    const xpNeeded = Math.max(0, targetExperience! - effectiveCurrentExperience)
    const hoursNeeded = xpNeeded / xpPerHour
    cards.push({
      skillKey,
      title,
      tone: "success",
      details: {
        totalExperience: `${Format.number(effectiveCurrentExperience, 0)} / ${Format.number(targetExperience!, 0)}`,
        requiredExperience: Format.number(xpNeeded, 0),
        requiredTime: formatEtaDuration(hoursNeeded),
        completionTime: formatEtaCompletionTime(hoursNeeded)
      },
      message: ""
    })
  }
  return cards
})

/** 重建配装下拉、槽位草稿与触发目标（快照/配装变化后调用） */
function rebuildCombatPlayer() {
  const basePlayer = computeBasePlayer()
  if (!basePlayer) {
    loadoutOptions.value = []
    loadoutDraft.value = null
    triggerTargets.value = []
    triggerSnapshotMap.value = {}
    baseEquipment.value = {}
    baseLevels.value = {}
    return
  }
  baseEquipment.value = extractBaseEquipment(basePlayer)
  baseLevels.value = extractBaseLevels(basePlayer)
  const player = applyBuildOverrides(basePlayer)

  const applier = loadoutApplier.value
  const allLoadouts = (Array.isArray(player.loadouts) ? player.loadouts : [])
    .filter((entry: Record<string, any>) => String(entry?.id || "") && String(entry?.name || ""))
  // 游戏内配装池包含生活技能配装，只列战斗配装与通用配装（与参考实现同口径）
  const loadouts = applier
    ? allLoadouts.filter((entry: Record<string, any>) => applier.isCombatLoadoutEntry(entry))
    : allLoadouts
  loadoutOptions.value = loadouts.map((entry: Record<string, any>) => ({
    value: String(entry.id),
    label: String(entry.name)
  }))
  // 角色或配装列表变化后，旧的配装 id 可能已不存在
  if (params.value.loadoutId && !loadoutOptions.value.some(option => option.value === params.value.loadoutId)) {
    params.value.loadoutId = ""
    if (params.value.combatLoadout) {
      params.value.combatLoadout = null
      return rebuildCombatPlayer()
    }
  }

  loadoutDraft.value = {
    food: [0, 1, 2].map(index => String(player.food?.[index] || "")),
    drinks: [0, 1, 2].map(index => String(player.drinks?.[index] || "")),
    abilities: [0, 1, 2, 3, 4].map(index => ({
      abilityHrid: String(player.abilities?.[index]?.abilityHrid || ""),
      level: Math.max(1, Math.floor(Number(player.abilities?.[index]?.level) || 1))
    }))
  }

  const list: Array<{ hrid: string, kind: "ability" | "food" | "drink" }> = []
  const seen = new Set<string>()
  const push = (rawHrid: unknown, kind: "ability" | "food" | "drink") => {
    const hrid = String(rawHrid || "").trim()
    if (!hrid || seen.has(hrid)) {
      return
    }
    seen.add(hrid)
    list.push({ hrid, kind })
  }
  for (const entry of Array.isArray(player.abilities) ? player.abilities : []) {
    push(entry?.abilityHrid, "ability")
  }
  for (const hrid of Array.isArray(player.food) ? player.food : []) {
    push(hrid, "food")
  }
  for (const hrid of Array.isArray(player.drinks) ? player.drinks : []) {
    push(hrid, "drink")
  }
  triggerSnapshotMap.value = player.triggerMap && typeof player.triggerMap === "object"
    ? player.triggerMap as Record<string, CombatTriggerRule[]>
    : {}
  triggerTargets.value = list
}

// 首次快照归一放在装备/等级覆盖等响应式状态声明之后，避免 setup 阶段访问尚未初始化的常量
refreshSnapshot()

function triggerKindLabel(kind: "ability" | "food" | "drink") {
  return t(TRIGGER_KIND_LABELS[kind])
}

function triggerTargetName(target: { hrid: string, kind: "ability" | "food" | "drink" }) {
  const index = combatIndex.value as Record<string, any> | null
  const abilityName = index?.abilityDetailIndex?.[target.hrid]?.name
  const itemName = gameStore.gameData?.itemDetailMap?.[target.hrid]?.name
  const raw = target.kind === "ability" ? (abilityName || itemName) : (itemName || abilityName)
  return raw ? t(String(raw)) : target.hrid
}

function hasTriggerOverride(hrid: string) {
  return Object.prototype.hasOwnProperty.call(params.value.triggerOverrides || {}, hrid)
}

/** 页面上实际展示的规则：覆盖优先，否则取快照生效规则（含默认触发） */
function effectiveTriggerRules(hrid: string): CombatTriggerRule[] {
  const overrides = params.value.triggerOverrides || {}
  if (Object.prototype.hasOwnProperty.call(overrides, hrid)) {
    const list = overrides[hrid]
    return Array.isArray(list) ? list : []
  }
  const mapper = triggerMapper.value
  if (!mapper) {
    return []
  }
  const state = mapper.getEffectiveTriggerState(triggerSnapshotMap.value, hrid)
  return (state?.triggers || []) as CombatTriggerRule[]
}

function triggerTargetState(hrid: string): "default" | "custom" | "disabled" {
  if (hasTriggerOverride(hrid)) {
    return effectiveTriggerRules(hrid).length > 0 ? "custom" : "disabled"
  }
  const mapper = triggerMapper.value
  if (!mapper) {
    return "default"
  }
  const state = mapper.getEffectiveTriggerState(triggerSnapshotMap.value, hrid)
  return state?.state === "custom" || state?.state === "disabled" ? state.state : "default"
}

function triggerStateLabel(hrid: string) {
  const state = triggerTargetState(hrid)
  if (state === "custom") {
    return t("自定义")
  }
  if (state === "disabled") {
    return t("无触发")
  }
  return t("默认")
}

function setTriggerRules(hrid: string, rules: CombatTriggerRule[]) {
  params.value.triggerOverrides = {
    ...(params.value.triggerOverrides || {}),
    [hrid]: rules.map(rule => ({ ...rule }))
  }
}

/** 第一次编辑时把当前生效规则落成覆盖，之后再改就只动覆盖 */
function ensureTriggerOverride(hrid: string) {
  if (hasTriggerOverride(hrid)) {
    return
  }
  setTriggerRules(hrid, effectiveTriggerRules(hrid).map(rule => ({ ...rule })))
}

function updateTriggerRule(hrid: string, index: number, patch: Partial<CombatTriggerRule>) {
  ensureTriggerOverride(hrid)
  const next = effectiveTriggerRules(hrid).map(rule => ({ ...rule }))
  if (!next[index]) {
    return
  }
  next[index] = { ...next[index], ...patch }
  setTriggerRules(hrid, next)
}

function addTriggerRule(hrid: string) {
  ensureTriggerOverride(hrid)
  const current = effectiveTriggerRules(hrid)
  if (current.length >= triggerMaxRules.value) {
    return
  }
  setTriggerRules(hrid, [...current.map(rule => ({ ...rule })), { dependencyHrid: "", conditionHrid: "", comparatorHrid: "", value: 0 }])
  expandedTriggerTargets.value = { ...expandedTriggerTargets.value, [hrid]: true }
}

function removeTriggerRule(hrid: string, index: number) {
  ensureTriggerOverride(hrid)
  const next = effectiveTriggerRules(hrid).map(rule => ({ ...rule }))
  next.splice(index, 1)
  setTriggerRules(hrid, next)
}

function setTriggerDependency(hrid: string, index: number, value: string) {
  updateTriggerRule(hrid, index, { dependencyHrid: String(value || ""), conditionHrid: "", comparatorHrid: "", value: 0 })
}

function setTriggerCondition(hrid: string, index: number, value: string) {
  updateTriggerRule(hrid, index, { conditionHrid: String(value || ""), comparatorHrid: "", value: 0 })
}

function setTriggerComparator(hrid: string, index: number, value: string) {
  const comparatorHrid = String(value || "")
  updateTriggerRule(hrid, index, {
    comparatorHrid,
    ...(triggerValueRequired(comparatorHrid) ? {} : { value: 0 })
  })
}

function setTriggerValue(hrid: string, index: number, event: Event) {
  const raw = (event.target as HTMLInputElement).value.trim()
  const parsed = Number(raw)
  updateTriggerRule(hrid, index, { value: raw !== "" && Number.isFinite(parsed) ? parsed : 0 })
}

/** 恢复默认＝删掉该目标的覆盖，回到快照配置 */
function resetTriggerTarget(hrid: string) {
  const next = { ...(params.value.triggerOverrides || {}) }
  delete next[hrid]
  params.value.triggerOverrides = next
}

function disableTriggerTarget(hrid: string) {
  setTriggerRules(hrid, [])
}

function clearTriggerOverrides() {
  params.value.triggerOverrides = {}
}

function toggleTriggerTarget(hrid: string) {
  expandedTriggerTargets.value = { ...expandedTriggerTargets.value, [hrid]: !expandedTriggerTargets.value[hrid] }
}

const triggerDependencySelectOptions = computed(() => {
  const mapper = triggerMapper.value
  const options = [{ value: "", label: t("请选择") }]
  if (!mapper) {
    return options
  }
  for (const dependency of mapper.getTriggerDependencies() as Array<{ hrid: string, name: string }>) {
    options.push({ value: String(dependency.hrid), label: t(String(dependency.name)) })
  }
  return options
})

function triggerConditionOptions(dependencyHrid: string) {
  const mapper = triggerMapper.value
  const options = [{ value: "", label: t("请选择") }]
  if (!mapper || !dependencyHrid) {
    return options
  }
  for (const condition of mapper.getTriggerConditionsForDependency(dependencyHrid) as Array<{ hrid: string, name: string }>) {
    options.push({ value: String(condition.hrid), label: t(String(condition.name)) })
  }
  return options
}

function triggerComparatorOptions(conditionHrid: string) {
  const mapper = triggerMapper.value
  const options = [{ value: "", label: t("请选择") }]
  if (!mapper || !conditionHrid) {
    return options
  }
  for (const comparator of mapper.getTriggerComparatorsForCondition(conditionHrid) as Array<{ hrid: string, name: string }>) {
    options.push({ value: String(comparator.hrid), label: t(String(comparator.name)) })
  }
  return options
}

function triggerValueRequired(comparatorHrid: string) {
  return Boolean(triggerMapper.value?.isComparatorValueRequired(comparatorHrid))
}

// —— 配装与技能槽 ——

function loadoutItemOption(item: Record<string, any>) {
  const hrid = String(item?.hrid || "")
  return {
    value: hrid,
    label: t(String(item?.name || hrid)),
    hrid
  }
}

const loadoutFoodOptions = computed(() => {
  const index = combatIndex.value as Record<string, any> | null
  return [
    { value: "", label: t("无") },
    ...((index?.foodOptions || []) as Record<string, any>[]).map(loadoutItemOption)
  ]
})

const loadoutDrinkOptions = computed(() => {
  const index = combatIndex.value as Record<string, any> | null
  return [
    { value: "", label: t("无") },
    ...((index?.drinkOptions || []) as Record<string, any>[]).map(loadoutItemOption)
  ]
})

const loadoutAbilityOptions = computed(() => {
  const index = combatIndex.value as Record<string, any> | null
  return [
    { value: "", label: t("无") },
    ...((index?.abilityOptions || []) as Record<string, any>[]).map((ability: Record<string, any>) => ({
      value: String(ability?.hrid || ""),
      label: t(String(ability?.name || ability?.hrid || "")),
      hrid: String(ability?.hrid || "")
    }))
  ]
})

const loadoutSpecialAbilityOptions = computed(() => {
  const index = combatIndex.value as Record<string, any> | null
  return [
    { value: "", label: t("无") },
    ...((index?.specialAbilityOptions || []) as Record<string, any>[]).map((ability: Record<string, any>) => ({
      value: String(ability?.hrid || ""),
      label: t(String(ability?.name || ability?.hrid || "")),
      hrid: String(ability?.hrid || "")
    }))
  ]
})

function loadoutAbilityOptionsForSlot(slotIndex: number) {
  return slotIndex === 0 ? loadoutSpecialAbilityOptions.value : loadoutAbilityOptions.value
}

const loadoutSelectOptions = computed(() => [
  { value: "", label: t("快照当前配置") },
  ...loadoutOptions.value
])

/** 切换游戏内配装：整体覆盖装备/食物/饮品/技能/触发器，旧触发覆盖与装备槽覆盖随之失效 */
function setLoadoutId(value: string) {
  params.value.loadoutId = value
  params.value.combatLoadout = null
  params.value.triggerOverrides = {}
  params.value.equipmentOverrides = {}
  rebuildCombatPlayer()
  schedulePreview()
}

function resetLoadout() {
  params.value.loadoutId = ""
  params.value.combatLoadout = null
  params.value.triggerOverrides = {}
  params.value.equipmentOverrides = {}
  rebuildCombatPlayer()
  schedulePreview()
}

function writeLoadoutDraft(next: CombatLoadoutOverride, rebuild: boolean) {
  loadoutDraft.value = {
    food: [...next.food],
    drinks: [...next.drinks],
    abilities: next.abilities.map(entry => ({ ...entry }))
  }
  params.value.combatLoadout = {
    food: [...next.food],
    drinks: [...next.drinks],
    abilities: next.abilities.map(entry => ({ ...entry }))
  }
  if (rebuild) {
    // 技能/食物/饮品替换会改变触发目标，需要重算目标列表
    rebuildCombatPlayer()
  }
  schedulePreview()
}

function cloneLoadoutDraft(): CombatLoadoutOverride | null {
  const draft = loadoutDraft.value
  if (!draft) {
    return null
  }
  return {
    food: [...draft.food],
    drinks: [...draft.drinks],
    abilities: draft.abilities.map(entry => ({ ...entry }))
  }
}

function setLoadoutFood(index: number, value: string) {
  const next = cloneLoadoutDraft()
  if (!next) {
    return
  }
  next.food[index] = String(value || "")
  writeLoadoutDraft(next, true)
}

function setLoadoutDrink(index: number, value: string) {
  const next = cloneLoadoutDraft()
  if (!next) {
    return
  }
  next.drinks[index] = String(value || "")
  writeLoadoutDraft(next, true)
}

function setLoadoutAbility(index: number, value: string) {
  const next = cloneLoadoutDraft()
  if (!next) {
    return
  }
  next.abilities[index] = { abilityHrid: String(value || ""), level: next.abilities[index]?.level || 1 }
  writeLoadoutDraft(next, true)
}

function setLoadoutAbilityLevel(index: number, event: Event) {
  const next = cloneLoadoutDraft()
  if (!next) {
    return
  }
  const parsed = Math.floor(Number((event.target as HTMLInputElement).value))
  next.abilities[index] = {
    abilityHrid: next.abilities[index]?.abilityHrid || "",
    level: Math.min(400, Math.max(1, Number.isFinite(parsed) ? parsed : 1))
  }
  // 等级不影响触发目标，无需重建目标列表
  writeLoadoutDraft(next, false)
}

// —— 参数存档（命名存档 + JSON 导入导出） ——

interface CombatPreset {
  id: string
  name: string
  savedAt: number
  params: CombatParams
}

const PRESET_STORAGE_KEY = "xiangr-trend:combat-presets"
const PRESET_LIMIT = 20

const presets = ref<CombatPreset[]>(readJSON<CombatPreset[]>(PRESET_STORAGE_KEY, []))
const presetName = ref("")
const presetMessage = ref("")
const presetFileInput = ref<HTMLInputElement | null>(null)

function snapshotParams(): CombatParams {
  return JSON.parse(JSON.stringify(params.value)) as CombatParams
}

function savePreset() {
  const name = presetName.value.trim() || new Date().toLocaleString()
  const preset: CombatPreset = {
    id: `preset-${Date.now()}`,
    name,
    savedAt: Date.now(),
    params: snapshotParams()
  }
  presets.value = [preset, ...presets.value.filter(item => item.name !== name)].slice(0, PRESET_LIMIT)
  writeJSON(PRESET_STORAGE_KEY, presets.value)
  presetName.value = ""
  presetMessage.value = t("已保存存档")
}

function applyPreset(preset: CombatPreset) {
  params.value = normalizeCombatParams(preset.params)
  rebuildCombatPlayer()
  schedulePreview()
  presetMessage.value = t("已应用存档")
}

function removePreset(id: string) {
  presets.value = presets.value.filter(item => item.id !== id)
  writeJSON(PRESET_STORAGE_KEY, presets.value)
}

function presetTimeLabel(savedAt: number) {
  const time = Number(savedAt)
  return Number.isFinite(time) && time > 0 ? new Date(time).toLocaleString() : ""
}

function exportPresetFile() {
  const payload = {
    version: 1,
    format: "xiangr-combat-preset",
    exportedAt: new Date().toISOString(),
    params: snapshotParams()
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `xiangr-combat-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  URL.revokeObjectURL(url)
}

function pickPresetFile() {
  presetFileInput.value?.click()
}

async function onPresetFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ""
  if (!file) {
    return
  }
  try {
    const parsed = JSON.parse(await file.text())
    const raw = parsed?.params ?? parsed
    if (!raw || typeof raw !== "object") {
      throw new Error("invalid")
    }
    params.value = normalizeCombatParams(raw as Partial<CombatParams>)
    rebuildCombatPlayer()
    schedulePreview()
    presetMessage.value = t("已导入存档")
  } catch (error) {
    presetMessage.value = t("读取存档失败")
  }
}

/** 批量范围里可勾选的区域（组队区域 / 单人区域 / 迷宫） */
const scopeZoneList = computed(() => {
  if (params.value.mode === "labyrinth") {
    return labyrinths.value.map(entry => ({ hrid: entry.hrid, name: entry.name, icon: combatIconHrid(entry.hrid) }))
  }
  if (params.value.runScope === "single") {
    return []
  }
  const list = params.value.runScope === "all_group_zones"
    ? zones.value.filter(zone => zone.maxSpawnCount > 1)
    : zones.value.filter(zone => zone.maxSpawnCount === 1)
  return list.map(zone => ({ hrid: zone.hrid, name: zone.name, icon: combatIconHrid(zone.hrid) }))
})

function isBatchZoneSelected(hrid: string) {
  const selection = params.value.batchZoneSelection || []
  return selection.length === 0 || selection.includes(hrid)
}

function toggleBatchZone(hrid: string) {
  const all = scopeZoneList.value.map(zone => zone.hrid)
  const current = (params.value.batchZoneSelection || []).length === 0 ? all : [...params.value.batchZoneSelection]
  const next = current.includes(hrid) ? current.filter(item => item !== hrid) : [...current, hrid]
  params.value.batchZoneSelection = next.length === all.length ? [] : next
}

function selectAllBatchZones() {
  params.value.batchZoneSelection = []
}

// 切换范围/模式后旧勾选会失效，直接回到全选
watch([() => params.value.mode, () => params.value.runScope], () => {
  params.value.batchZoneSelection = []
})

// 战斗属性面板：与参考实现 HomeCombatAttributesPanel 相同的 5 个分组
const PREVIEW_SECTIONS = [
  {
    key: "overview",
    title: "战斗概览",
    keys: ["maxHitpoints", "maxManapoints", "attackIntervalSeconds"]
  },
  {
    key: "offense",
    title: "进攻",
    keys: [
      "stabAccuracyRating",
      "stabMaxDamage",
      "slashAccuracyRating",
      "slashMaxDamage",
      "smashAccuracyRating",
      "smashMaxDamage",
      "defensiveMaxDamage",
      "rangedAccuracyRating",
      "rangedMaxDamage",
      "magicAccuracyRating",
      "magicMaxDamage",
      "criticalRate",
      "criticalDamage",
      "armorPenetration",
      "physicalAmplify",
      "waterAmplify",
      "natureAmplify",
      "fireAmplify",
      "waterPenetration",
      "naturePenetration",
      "firePenetration",
      "lifeSteal",
      "taskDamage",
      "attackSpeed",
      "autoAttackDamage",
      "abilityDamage"
    ]
  },
  {
    key: "defense",
    title: "防御",
    keys: [
      "averageEvasion",
      "totalArmor",
      "stabEvasionRating",
      "slashEvasionRating",
      "smashEvasionRating",
      "rangedEvasionRating",
      "magicEvasionRating",
      "totalWaterResistance",
      "totalNatureResistance",
      "totalFireResistance",
      "physicalThorns",
      "elementalThorns",
      "retaliation",
      "tenacity",
      "totalThreat",
      "parry"
    ]
  },
  {
    key: "effects",
    title: "战斗效果",
    keys: [
      "healingAmplify",
      "abilityHaste",
      "manaLeech",
      "castSpeed",
      "mayhem",
      "pierce",
      "curse",
      "fury",
      "weaken",
      "ripple",
      "bloom",
      "blaze",
      "drinkConcentration",
      "foodHaste"
    ]
  },
  {
    key: "rewards",
    title: "奖励与经验",
    keys: [
      "combatDropRate",
      "combatRareFind",
      "combatDropQuantity",
      "combatExperience",
      "staminaExperience",
      "intelligenceExperience",
      "attackExperience",
      "defenseExperience",
      "meleeExperience",
      "rangedExperience",
      "magicExperience"
    ]
  }
] as const

const previewRows = shallowRef<CombatPreviewRow[]>([])
const previewLoading = ref(false)
const previewError = ref("")
let previewTimer: number | undefined
let previewRequestId = 0

function statKeyLabel(labelKey: string, fallback: string) {
  const table = currentLang.value === "zhCn" || currentLang.value === "zhTw"
    ? (combatStatNames as Record<string, Record<string, string>>).zh
    : (combatStatNames as Record<string, Record<string, string>>).en
  return table?.[labelKey] || fallback
}

function statLabel(row: CombatPreviewRow) {
  return statKeyLabel(row.labelKey, row.fallbackLabel)
}

function statValue(row: CombatPreviewRow) {
  if (row.format === "percent") {
    return Format.percent(row.value, 2)
  }
  if (row.format === "seconds") {
    return `${Format.number(row.value, 2)}s`
  }
  if (row.format === "int") {
    return Format.number(row.value)
  }
  return Format.number(row.value, 2)
}

const previewSections = computed(() => {
  const byKey = new Map(previewRows.value.map(row => [row.key, row]))
  return PREVIEW_SECTIONS
    .map(section => ({
      key: section.key,
      title: section.title,
      rows: section.keys
        .map(key => byKey.get(key))
        .filter((row): row is CombatPreviewRow => Boolean(row))
    }))
    .filter(section => section.rows.length > 0)
})

function buildPreviewOptions() {
  return {
    mode: params.value.mode,
    useDungeon: Boolean(params.value.useDungeon),
    zoneHrid: currentAction.value?.hrid || "",
    difficultyTier: Math.max(0, Math.floor(Number(params.value.difficultyTier) || 0)),
    labyrinthHrid: currentLabyrinth.value?.hrid || "",
    roomLevel: Math.min(roomLevelMax.value, Math.max(roomLevelMin.value, Math.floor(Number(params.value.roomLevel) || 100))),
    labyrinthCrates: {
      coffee: String(params.value.labyrinthCrates?.coffee || ""),
      food: String(params.value.labyrinthCrates?.food || ""),
      tea: String(params.value.labyrinthCrates?.tea || "")
    },
    labyrinthUpgrades: { ...(params.value.labyrinthUpgrades || {}) },
    combatScrollsEnabled: Boolean(params.value.combatScrollsEnabled),
    loadoutId: params.value.loadoutId,
    combatLoadout: params.value.combatLoadout,
    equipmentOverrides: { ...(params.value.equipmentOverrides || {}) },
    levelOverrides: { ...(params.value.levelOverrides || {}) },
    snapshot: snapshot.value,
    extra: {
      mooPass: Boolean(params.value.mooPass),
      comExp: Math.min(20, Math.max(0, Math.floor(Number(params.value.comExp) || 0))),
      comDrop: Math.min(20, Math.max(0, Math.floor(Number(params.value.comDrop) || 0)))
    }
  }
}

async function refreshPreview() {
  if (!snapshot.value) {
    previewRows.value = []
    previewError.value = ""
    return
  }
  if (params.value.mode === "zone" && !currentAction.value) {
    return
  }
  if (params.value.mode === "labyrinth" && !currentLabyrinth.value) {
    return
  }
  const requestId = ++previewRequestId
  previewLoading.value = true
  try {
    const rows = await previewCombatAttributes(buildPreviewOptions())
    if (requestId === previewRequestId) {
      previewRows.value = rows
      previewError.value = ""
    }
  } catch (error) {
    if (requestId === previewRequestId) {
      previewRows.value = []
      previewError.value = error instanceof Error ? error.message : String(error)
    }
  } finally {
    if (requestId === previewRequestId) {
      previewLoading.value = false
    }
  }
}

function schedulePreview() {
  window.clearTimeout(previewTimer)
  previewTimer = window.setTimeout(() => {
    void refreshPreview()
  }, 300)
}

watch(
  [
    () => params.value.mode,
    () => params.value.useDungeon,
    () => params.value.zoneHrid,
    () => params.value.difficultyTier,
    () => params.value.labyrinthHrid,
    () => params.value.roomLevel,
    () => params.value.labyrinthCrates,
    () => params.value.labyrinthUpgrades,
    () => params.value.comExp,
    () => params.value.comDrop,
    () => params.value.mooPass,
    () => params.value.combatScrollsEnabled,
    () => params.value.loadoutId,
    () => params.value.combatLoadout,
    () => params.value.equipmentOverrides,
    () => params.value.levelOverrides
  ],
  schedulePreview,
  { deep: true }
)

watch(currentAction, (action) => {
  if (!action) {
    return
  }
  if (params.value.zoneHrid !== action.hrid) {
    params.value.zoneHrid = action.hrid
  }
  const max = Math.max(0, Number(action.maxDifficulty) || 0)
  if (params.value.difficultyTier > max) {
    params.value.difficultyTier = 0
  }
})

watch(() => params.value.useDungeon, () => {
  const first = actionList.value[0]
  params.value.zoneHrid = first?.hrid || ""
  params.value.difficultyTier = 0
})

watch(currentLabyrinth, (entry) => {
  if (entry && params.value.labyrinthHrid !== entry.hrid) {
    params.value.labyrinthHrid = entry.hrid
  }
})

onMounted(async () => {
  try {
    const [runtime, triggerRuntime] = await Promise.all([getCombatRuntime(), getCombatTriggerRuntime()])
    combatIndex.value = runtime.gameDataIndex
    triggerMapper.value = triggerRuntime.triggerMapper
    combatImporter.value = triggerRuntime.importExport
    loadoutApplier.value = triggerRuntime.loadoutApplier
    // 装备槽与技能键目录以引擎侧 playerConfig 为准
    const slotKeys = (triggerRuntime.playerConfig?.EQUIPMENT_SLOT_KEYS || []) as string[]
    if (slotKeys.length > 0) {
      equipmentSlots.value = [...slotKeys]
    }
    const keys = (triggerRuntime.playerConfig?.LEVEL_KEYS || []) as string[]
    if (keys.length > 0) {
      levelKeys.value = [...keys]
    }
    rebuildCombatPlayer()
    zones.value = runtime.zones.map(zone => ({
      hrid: String(zone.hrid || ""),
      name: String(zone.name || zone.hrid || ""),
      maxDifficulty: Number(zone.maxDifficulty) || 0,
      maxSpawnCount: Number((zone as Record<string, unknown>).maxSpawnCount) || 0
    }))
    dungeons.value = runtime.dungeons.map(dungeon => ({
      hrid: String(dungeon.hrid || ""),
      name: String(dungeon.name || dungeon.hrid || ""),
      maxDifficulty: Number(dungeon.maxDifficulty) || 0,
      maxSpawnCount: Number((dungeon as Record<string, unknown>).maxSpawnCount) || 0
    }))
    labyrinths.value = runtime.labyrinths.map(entry => ({
      hrid: String(entry.hrid || ""),
      name: String(entry.name || entry.hrid || "")
    }))
    crateOptions.value = {
      coffee: runtime.labyrinthCrates?.coffee || [],
      food: runtime.labyrinthCrates?.food || [],
      tea: runtime.labyrinthCrates?.tea || []
    }
    upgradeTypes.value = runtime.labyrinthShopUpgrades
    const upgrades = { ...(params.value.labyrinthUpgrades || {}) }
    for (const upgrade of upgradeTypes.value) {
      if (!Number.isFinite(Number(upgrades[upgrade.key]))) {
        upgrades[upgrade.key] = 0
      }
    }
    params.value.labyrinthUpgrades = upgrades
    roomLevelMin.value = runtime.roomLevelMin
    roomLevelMax.value = runtime.roomLevelMax
    scrollOptions.value = (runtime.combatScrolls || []).map(scroll => ({
      hrid: String(scroll.hrid || ""),
      name: String(scroll.name || scroll.hrid || "")
    }))
    guildBuffOptions.value = (runtime.guildBuffs || []).map((buff: { hrid?: string, name?: string, labelHrid?: string, maxLevel?: number }) => ({
      hrid: String(buff.hrid || ""),
      name: String(buff.name || buff.hrid || ""),
      labelHrid: String(buff.labelHrid || buff.hrid || ""),
      maxLevel: Number(buff.maxLevel) || 0
    }))
    houseRoomOptions.value = (runtime.houseRooms || []).map((room: { hrid?: string, name?: string, labelHrid?: string, maxLevel?: number }) => ({
      hrid: String(room.hrid || ""),
      name: String(room.name || room.hrid || ""),
      labelHrid: String(room.labelHrid || room.hrid || ""),
      maxLevel: Number(room.maxLevel) || 0
    }))
    achievementTiers.value = (runtime.achievementTiers || []).map((tier: {
      tierHrid?: string,
      tierName?: string,
      details?: Array<{ hrid?: string, name?: string }>
    }) => ({
      tierHrid: String(tier.tierHrid || ""),
      tierName: String(tier.tierName || tier.tierHrid || ""),
      details: (tier.details || []).map(detail => ({
        hrid: String(detail.hrid || ""),
        name: String(detail.name || detail.hrid || "")
      }))
    }))
    if (!Number.isFinite(Number(params.value.roomLevel)) || Number(params.value.roomLevel) <= 0) {
      params.value.roomLevel = runtime.roomLevelDefault
    }
    if (actionList.value.length > 0 && !actionList.value.some(action => action.hrid === params.value.zoneHrid)) {
      params.value.zoneHrid = actionList.value[0].hrid
    }
    if (labyrinths.value.length > 0 && !labyrinths.value.some(entry => entry.hrid === params.value.labyrinthHrid)) {
      params.value.labyrinthHrid = labyrinths.value[0].hrid
    }
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : String(error)
  }
  schedulePreview()
})

const selectedPlayerHrid = ref("player1")

const playerSelectOptions = computed(() => (outcome.value?.summaryRows || []).map(row => ({
  value: row.playerHrid,
  label: row.playerName || row.playerHrid
})))

const playerSelectProxy = computed<string>({
  get: () => selectedPlayerHrid.value,
  set: (value: string) => {
    selectedPlayerHrid.value = value
  }
})

const selectedSummaryRow = computed(() =>
  outcome.value?.summaryRows?.find(row => row.playerHrid === selectedPlayerHrid.value) || outcome.value?.summary || null
)

const selectedProfit = computed(() =>
  outcome.value?.profitByPlayer?.[selectedPlayerHrid.value]
  || outcome.value?.profit
  || { revenue: 0, expenses: 0, profit: 0, expectedProfit: 0 }
)

const selectedBreakdown = computed(() =>
  outcome.value?.breakdownByPlayer?.[selectedPlayerHrid.value] || outcome.value?.breakdown || null
)

const simulatedHours = computed(() => Number(selectedSummaryRow.value?.simulatedTime ?? 0) / 3_600_000_000_000)

const expectedProfit = computed(() => Number(selectedProfit.value.expectedProfit ?? 0))

const runtimeSeconds = computed(() => (Number(outcome.value?.elapsedMs ?? 0) / 1000).toFixed(1))

function itemNameOf(hrid: string) {
  const name = gameStore.gameData?.itemDetailMap?.[hrid]?.name || hrid
  return t(name)
}

const revenueRows = computed(() => selectedBreakdown.value?.revenueItems || [])
const expenseRows = computed(() => selectedBreakdown.value?.expenseItems || [])

/** 去随机（期望值）明细：与参考实现 buildNoRngProfitBreakdown 同源 */
const selectedNoRngBreakdown = computed(() =>
  outcome.value?.noRngBreakdownByPlayer?.[selectedPlayerHrid.value] || outcome.value?.noRngBreakdown || null
)

const DETAIL_ROW_LIMIT = 12

const noRngDropRows = computed(() => (selectedNoRngBreakdown.value?.revenueItems || []).slice(0, DETAIL_ROW_LIMIT))
const dropTotalRows = computed(() => revenueRows.value.slice(0, DETAIL_ROW_LIMIT))

/** 引擎原始结果（timeSeriesData / deaths / scrollUsage 等参考实现直接读取的字段） */
const simResult = computed(() => (outcome.value?.result || {}) as Record<string, any>)

function formatSpeed(count: number, spanHours: number) {
  return spanHours > 0 ? `${Format.number(count / spanHours)}/h` : "-"
}

function formatMinutes(nanoseconds: number) {
  const minutes = Number(nanoseconds) / 1e9 / 60
  return minutes > 0 ? `${minutes.toFixed(1)}m` : "-"
}

/** 击杀效率：副本看波次/完成数/耗时，普通区域看遭遇/h（参考实现 Kills Per Hour 区块） */
const killMetricRows = computed(() => {
  const result = simResult.value
  if (!outcome.value || !result) {
    return []
  }
  const rows: Array<{ label: string, value: string }> = []
  const hours = simulatedHours.value
  if (result.isDungeon) {
    const completed = Math.max(0, Number(result.dungeonsCompleted) || 0)
    rows.push({ label: t("最大波次"), value: Format.number(Number(result.maxWaveReached) || 0) })
    rows.push({ label: t("完成副本数"), value: Format.number(completed) })
    if (Number(result.dungeonsFailed) > 0) {
      rows.push({ label: t("失败副本数"), value: Format.number(Number(result.dungeonsFailed)) })
    }
    if (Number(result.maxEnrageStack) > 0) {
      rows.push({ label: t("最大激怒层数"), value: Format.number(Number(result.maxEnrageStack)) })
    }
    const finishNs = Number(result.lastDungeonFinishTime) || 0
    const dungeonHours = finishNs > 0 ? finishNs / 1e9 / 3600 : hours
    if (completed > 0 && dungeonHours > 0) {
      rows.push({ label: t("平均耗时"), value: `${((dungeonHours * 60) / completed).toFixed(1)}m` })
    }
    const minDungeonNs = Number(result.minDungenonTime) || 0
    if (minDungeonNs > 0) {
      rows.push({ label: t("最短耗时"), value: formatMinutes(minDungeonNs) })
    }
  } else {
    const finishNs = Number(result.lastEncounterFinishTime) || 0
    const encounterHours = finishNs > 0 ? finishNs / 1e9 / 3600 : hours
    rows.push({ label: t("遭遇每小时"), value: formatSpeed(Number(result.encounters) || 0, encounterHours) })
  }

  const gap = Number(result.debuffOnLevelGap?.[selectedPlayerHrid.value] || 0)
  if (Math.abs(gap) > 1e-9) {
    rows.push({ label: t("等级差减益"), value: `${(gap * 100).toFixed(1)}%` })
  }
  return rows
})

/** 每个怪物的死亡/击杀速度（参考实现 monsterKillRows） */
const monsterKillRows = computed(() => {
  const deaths = (simResult.value?.deaths || {}) as Record<string, number>
  const hours = simulatedHours.value
  return Object.entries(deaths)
    .filter(([hrid]) => !/^player\d+$/.test(String(hrid)))
    .map(([hrid, count]) => ({
      id: hrid,
      label: monsterLabel(hrid),
      value: formatSpeed(Number(count) || 0, hours)
    }))
    .sort((left, right) => left.label.localeCompare(right.label))
    .slice(0, DETAIL_ROW_LIMIT)
})

function formatScrollDuration(nanoseconds: number) {
  const seconds = Math.max(0, Number(nanoseconds) || 0) / 1e9
  if (seconds >= 3600) {
    return `${(seconds / 3600).toFixed(1)}h`
  }
  if (seconds >= 60) {
    return `${(seconds / 60).toFixed(1)}m`
  }
  return `${seconds.toFixed(0)}s`
}

/** 卷轴使用：引擎在 scrollUsage.byPlayer[player1][itemHrid] 上记录开启次数与生效时长 */
const scrollUsage = computed(() => (simResult.value?.scrollUsage || null) as Record<string, any> | null)

const scrollUsageRows = computed(() => {
  const byItem = (scrollUsage.value?.byPlayer?.[selectedPlayerHrid.value] || {}) as Record<string, any>
  return Object.entries(byItem)
    .map(([itemHrid, raw]) => {
      const entry = (raw || {}) as Record<string, any>
      const configured = Number(entry.configuredQuantity)
      const opened = Math.max(0, Math.floor(Number(entry.openedCount) || 0))
      const unlimited = entry.unlimited === true || !Number.isFinite(configured) || configured <= 0
      return {
        itemHrid,
        name: itemNameOf(itemHrid),
        opened,
        activeText: formatScrollDuration(entry.activeDurationNs),
        stockText: unlimited ? t("库存无限") : t("库存：{0}/{1}", [String(opened), String(configured)])
      }
    })
    .filter(row => row.itemHrid)
})

const scrollUsageDisabled = computed(() => scrollUsage.value?.disabled === true)
const scrollUsageIgnored = computed(() => scrollUsage.value?.allowed === false)
const showScrollUsage = computed(() =>
  Boolean(outcome.value) && (scrollUsageDisabled.value || scrollUsageIgnored.value || scrollUsageRows.value.length > 0)
)

const CHART_COLORS = ["#14b8a6", "#f59e0b", "#60a5fa", "#f472b6", "#a78bfa"]
const CHART_MAX_POINTS = 1200
/** 图表上下留白（视口百分比），保证 0 与满值都能画在边框内 */
const CHART_PAD_TOP = 3
const CHART_PAD_BOTTOM = 3

/**
 * HP/MP 曲线：与参考站 TimeSeriesChart 同口径——所有玩家共用同一条纵轴（引擎输出的绝对值），
 * 不逐玩家归一化。引擎每 1000 个事件采样一次（含 maxHp/maxMp），因此：
 * 1）纵轴上限取所有采样中的真实上限（maxHp/maxMp），曲线不会画出超过上限的值；
 * 2）缺失采样保持断线，绝不当作 0（否则会出现凭空掉到 0 的假谷）。
 */
function buildChartSeries(kind: "hp" | "mp") {
  const raw = simResult.value?.timeSeriesData
  const timestamps: number[] = Array.isArray(raw?.timestamps) ? raw.timestamps.map((value: unknown) => Number(value) || 0) : []
  if (timestamps.length < 2) {
    return []
  }
  const players = (raw?.players || {}) as Record<string, Record<string, number[]>>
  const entries = Object.entries(players)
  if (entries.length === 0) {
    return []
  }
  const poolKey = kind === "hp" ? "maxHp" : "maxMp"
  const total = timestamps[timestamps.length - 1] || 0
  const count = Math.min(CHART_MAX_POINTS, timestamps.length)
  const stride = count > 1 ? (timestamps.length - 1) / (count - 1) : 1
  const indices: number[] = []
  for (let index = 0; index < count; index += 1) {
    indices.push(Math.min(timestamps.length - 1, Math.round(index * stride)))
  }

  // 纵轴上限：优先取引擎记录的真实上限，取不到时退回观测峰值
  let axisMax = 0
  for (const [, series] of entries) {
    for (const index of indices) {
      const limit = Number(series?.[poolKey]?.[index])
      if (Number.isFinite(limit) && limit > axisMax) {
        axisMax = limit
      }
    }
  }
  if (axisMax <= 0) {
    for (const [, series] of entries) {
      for (const index of indices) {
        const value = Number(series?.[kind]?.[index])
        if (Number.isFinite(value) && value > axisMax) {
          axisMax = value
        }
      }
    }
  }
  const scale = Math.max(1, axisMax)

  return entries.map(([hrid, series], playerIndex) => {
    const values = indices.map(index => Number(series?.[kind]?.[index]))
    const limits = indices.map(index => Number(series?.[poolKey]?.[index]))
    let peak = 0
    let pool = 0
    const segments: string[] = []
    let current: string[] = []
    indices.forEach((index, position) => {
      const value = values[position]
      if (!Number.isFinite(value)) {
        if (current.length > 0) {
          segments.push(current.join(" "))
          current = []
        }
        return
      }
      const limit = Number.isFinite(limits[position]) && limits[position] > 0 ? limits[position] : scale
      pool = Math.max(pool, limit)
      const clamped = Math.min(Math.max(0, value), limit)
      peak = Math.max(peak, clamped)
      const x = total > 0 ? (timestamps[index] / total) * 100 : (position / Math.max(1, count - 1)) * 100
      // 留出上下各 3% 的边距，避免 0 与满值被 SVG 边框裁掉而看起来"缺一段"
      const ratio = Math.min(100, (clamped / scale) * 100)
      const y = CHART_PAD_TOP + (1 - ratio / 100) * (100 - CHART_PAD_TOP - CHART_PAD_BOTTOM)
      current.push(`${x.toFixed(2)},${y.toFixed(2)}`)
    })
    if (current.length > 0) {
      segments.push(current.join(" "))
    }
    const row = outcome.value?.summaryRows?.find(item => item.playerHrid === hrid)
    return {
      hrid,
      name: row?.playerName || hrid,
      color: CHART_COLORS[playerIndex % CHART_COLORS.length],
      segments,
      peak,
      pool: pool > 0 ? pool : scale,
      scale
    }
  })
}

const hpSeries = computed(() => buildChartSeries("hp"))
const mpSeries = computed(() => buildChartSeries("mp"))

/** 引擎每 1000 个战斗事件采样一次，采样点数决定曲线精细度 */
const seriesSampleCount = computed(() => {
  const raw = (simResult.value as Record<string, any> | null)?.timeSeriesData
  return Array.isArray(raw?.timestamps) ? raw.timestamps.length : 0
})

/** 批量结果顶部统计与 CSV 导出（参考实现 Batch Results 头部的 Targets/Rows/Best Profit） */
const batchBestRow = computed(() => batchSortedRows.value[0] || null)

function csvCell(value: unknown) {
  const text = String(value ?? "")
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function exportBatchCsv() {
  const rows = batchSortedRows.value
  if (rows.length === 0) {
    return
  }
  const header = [t("玩家"), t("目标"), t("难度"), t("战斗次数/H"), t("死亡/H"), t("XP/H"), t("收益/H")]
  const lines = [header.map(csvCell).join(",")]
  for (const row of rows) {
    lines.push([
      row.playerName,
      batchTargetLabel(row),
      batchTargetDifficulty(row),
      row.encountersPerHour,
      row.deathsPerHour,
      row.totalXpPerHour,
      row.profitPerHour
    ].map(csvCell).join(","))
  }
  const blob = new Blob([`\ufeff${lines.join("\n")}`], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = `xiangr-combat-batch-${Date.now()}.csv`
  anchor.click()
  URL.revokeObjectURL(url)
}


const SKILL_ROWS = [
  { key: "staminaXpPerHour", label: "体力" },
  { key: "intelligenceXpPerHour", label: "智力" },
  { key: "attackXpPerHour", label: "攻击" },
  { key: "magicXpPerHour", label: "魔法" },
  { key: "rangedXpPerHour", label: "远程" },
  { key: "meleeXpPerHour", label: "近战" },
  { key: "defenseXpPerHour", label: "防御" }
] as const

const skillRows = computed(() => {
  const row = selectedSummaryRow.value as Record<string, any> | null | undefined
  if (!row) {
    return []
  }
  return SKILL_ROWS
    .map(skill => ({ label: skill.label, value: Number(row[skill.key]) || 0 }))
    .filter(entry => entry.value > 0)
})

const ABILITY_STAT_LABEL_KEYS: Record<string, string> = {
  parry: "parry",
  physicalThorns: "physicalThorns",
  elementalThorns: "elementalThorns",
  retaliation: "retaliation",
  blaze: "blaze",
  bloom: "bloom",
  ripple: "ripple",
  lifeSteal: "lifeSteal",
  manaLeech: "manaLeech"
}

function abilityLabel(hrid: string) {
  if (!hrid) {
    return "-"
  }
  if (hrid === "__total__") {
    return t("总计")
  }
  if (hrid === "autoAttack") {
    return t("普通攻击")
  }
  if (hrid === "damageOverTime") {
    return t("持续伤害")
  }
  const statKey = ABILITY_STAT_LABEL_KEYS[hrid]
  if (statKey) {
    return statKeyLabel(statKey, hrid)
  }
  const name = combatIndex.value?.abilityNameByHrid?.[hrid] || combatIndex.value?.itemDetailIndex?.[hrid]?.name
  return name ? t(name) : hrid
}

function monsterLabel(hrid: string) {
  if (!hrid) {
    return "-"
  }
  if (hrid === "__total__") {
    return t("总计")
  }
  const name = combatIndex.value?.monsterNameByHrid?.[hrid] || hrid
  return t(name)
}

function sourceLabel(source: string, kind: "hp" | "mp") {
  if (!source) {
    return "-"
  }
  if (source === "__total__") {
    return t("总计")
  }
  if (source === "regen") {
    return statKeyLabel(kind === "hp" ? "hpRegenPer10" : "mpRegenPer10", source)
  }
  const statKey = ABILITY_STAT_LABEL_KEYS[source]
  if (statKey) {
    return statKeyLabel(statKey, source)
  }
  const name = combatIndex.value?.itemDetailIndex?.[source]?.name
  return name ? t(name) : abilityLabel(source)
}

function manaCostOf(abilityHrid: string) {
  return Number(combatIndex.value?.abilityDetailIndex?.[abilityHrid]?.manaCost || 0)
}

const analytics = computed(() =>
  outcome.value?.analyticsByPlayer?.[selectedPlayerHrid.value] || outcome.value?.analytics || null
)
const damageDoneTotal = computed(() => analytics.value?.damageDone.total || [])
const damageDoneDetails = computed(() => (analytics.value?.damageDone.details || []).slice(0, 6))
const damageTakenTotal = computed(() => analytics.value?.damageTaken.total || [])
const damageTakenDetails = computed(() => (analytics.value?.damageTaken.details || []).slice(0, 6))
const hpSpentRows = computed(() => analytics.value?.hpSpent || [])
const manaUsedRows = computed(() => analytics.value?.manaUsed || [])
const hpRestoredRows = computed(() => analytics.value?.hpRestored || [])
const mpRestoredRows = computed(() => analytics.value?.mpRestored || [])

const manaStatusRows = computed(() => {
  const status = analytics.value?.manaStatus
  if (!status) {
    return []
  }
  const rows = [{ label: t("法力耗尽"), value: status.ranOut ? t("是") : t("否") }]
  if (status.ranOut) {
    rows.push({ label: t("法力耗尽占比"), value: `${status.ratio.toFixed(2)}%` })
  }
  return rows
})

const bossRows = computed(() => {
  const rows = analytics.value?.bossTime || []
  const totalSeconds = Number(analytics.value?.simulatedSeconds || 0)
  return rows.map((row) => {
    const seconds = Number(row.timeAliveNs || 0) / 1e9
    if (row.isDungeon) {
      const average = row.count > 0 ? seconds / row.count : 0
      return { ...row, extra: String(row.count), valueText: `${average.toFixed(1)}s` }
    }
    const hours = seconds / 3600
    const percentage = totalSeconds > 0 ? (seconds / totalSeconds) * 100 : 0
    return { ...row, extra: "", valueText: `${hours.toFixed(2)}h (${percentage.toFixed(2)}%)` }
  })
})

const EXP_KEYS = ["stamina", "intelligence", "attack", "melee", "defense", "ranged", "magic"] as const

const experienceRows = computed(() => {
  const experience = analytics.value?.experience || {}
  return EXP_KEYS
    .map(key => ({
      label: statKeyLabel(`${key}Experience`, key),
      value: Number(experience[key] || 0)
    }))
    .filter(row => row.value > 0)
})

const selectedWipeIndex = ref("0")

type CombatResultTab = "overview" | "income" | "combat" | "events"

const activeResultTab = ref<CombatResultTab>("overview")

const resultTabs = computed(() => [
  { value: "overview" as const, label: t("汇总") },
  { value: "income" as const, label: t("收益") },
  { value: "combat" as const, label: t("战斗分析") },
  { value: "events" as const, label: t("事件") }
])

watch(() => outcome.value, () => {
  selectedWipeIndex.value = "0"
  activeResultTab.value = "overview"
  selectedPlayerHrid.value = outcome.value?.summaryRows?.[0]?.playerHrid || "player1"
})

const wipeEvents = computed(() => outcome.value?.wipeEvents || [])

const wipeEventOptions = computed(() => wipeEvents.value.map((event, index) => ({
  value: String(index),
  label: `#${index + 1} | ${t("波次")} ${event.wave ?? "?"} | ${((Number(event.simulationTime) || 0) / 1e9).toFixed(2)}s`
})))

const activeWipeEvent = computed(() => wipeEvents.value[Number(selectedWipeIndex.value) || 0] || null)
const wipeLogs = computed(() => (activeWipeEvent.value?.logs || []).slice(0, 600))

function formatNsSeconds(value: number) {
  return (Number(value || 0) / 1e9).toFixed(2)
}

function logSource(log: { source?: string, target?: string, ability?: string }) {
  if (log.ability === "damageOverTime") {
    return monsterLabel(log.target || "")
  }
  if (log.source === "UNKNOWN_SOURCE") {
    return t("未知")
  }
  return monsterLabel(log.source || "")
}

const perRoundRows = computed(() =>
  outcome.value?.multiRound?.perRoundByPlayer?.[selectedPlayerHrid.value]
  || outcome.value?.multiRound?.perRound
  || []
)

const resultZoneName = computed(() => {
  const result = outcome.value
  if (!result) {
    return ""
  }
  if (result.mode === "labyrinth") {
    const entry = labyrinths.value.find(item => item.hrid === result.labyrinthHrid)
    return entry ? t(entry.name) : result.labyrinthHrid
  }
  const action = [...zones.value, ...dungeons.value].find(item => item.hrid === result.zoneHrid)
  return action ? t(action.name) : result.zoneName
})

const resultDifficultyText = computed(() => {
  const result = outcome.value
  if (!result) {
    return ""
  }
  return result.mode === "labyrinth"
    ? `${t("房间等级")}: ${result.roomLevel}`
    : `${t("难度")}: ${result.difficultyTier}`
})

// 批量扫描：组队/单人区域按参考实现展开到全部难度；迷宫展开到 40..220 每 20 级
function buildBatchTargets(): CombatBatchTarget[] {
  if (params.value.mode === "labyrinth") {
    if (params.value.runScope !== "all_labyrinths") {
      return []
    }
    const levels: number[] = []
    for (let level = 40; level <= roomLevelMax.value; level += 20) {
      levels.push(level)
    }
    const crates = Object.values(params.value.labyrinthCrates || {}).filter(Boolean) as string[]
    const shopUpgrades = { ...(params.value.labyrinthUpgrades || {}) }
    return labyrinths.value
      .filter(entry => isBatchZoneSelected(entry.hrid))
      .flatMap(entry =>
        levels.map(level => ({
          mode: "labyrinth" as const,
          labyrinthHrid: entry.hrid,
          roomLevel: level,
          crates,
          shopUpgrades
        }))
      )
  }

  if (params.value.runScope === "single") {
    return []
  }
  const list = params.value.runScope === "all_group_zones"
    ? zones.value.filter(zone => zone.maxSpawnCount > 1)
    : zones.value.filter(zone => zone.maxSpawnCount === 1)
  return list
    .filter(zone => isBatchZoneSelected(zone.hrid))
    .flatMap(zone =>
      Array.from({ length: Math.max(0, zone.maxDifficulty) + 1 }, (_, tier) => ({
        mode: "zone" as const,
        zoneHrid: zone.hrid,
        difficultyTier: tier
      }))
    )
}

const batchTargets = computed(() => buildBatchTargets())

const batchRows = shallowRef<CombatBatchRow[]>([])
const batchDone = ref(0)
const batchTotal = ref(0)
const batchElapsed = ref(0)

const batchSortedRows = computed(() => [...batchRows.value].sort((left, right) => right.profitPerHour - left.profitPerHour))

/** 除「模拟配置」外各栏的折叠状态（true 为已收起），随 memory 持久化 */
const collapsed = useMemory("combat-collapsed", {} as Record<string, boolean>)

function toggleCard(key: string) {
  collapsed.value[key] = !collapsed.value[key]
}

/** 结果区整块：有结果或批量进行中才出现 */
const showResultRegion = computed(() =>
  Boolean(outcome.value) || (params.value.runScope !== "single" && (running.value || batchRows.value.length > 0))
)

const batchActionName = computed(() => {
  if (params.value.mode === "zone") {
    if (params.value.runScope === "all_group_zones") {
      return t("全部组队区域")
    }
    if (params.value.runScope === "all_solo_zones") {
      return t("全部单人区域")
    }
    return t("单目标")
  }
  return params.value.runScope === "all_labyrinths" ? t("全部迷宫") : t("单目标")
})

function batchTargetLabel(row: CombatBatchRow) {
  if (row.mode === "labyrinth") {
    const entry = labyrinths.value.find(item => item.hrid === row.labyrinthHrid)
    return entry ? t(entry.name) : (row.labyrinthName || row.labyrinthHrid)
  }
  const action = [...zones.value, ...dungeons.value].find(item => item.hrid === row.zoneHrid)
  return action ? t(action.name) : (row.zoneName || row.zoneHrid)
}

function batchTargetDifficulty(row: CombatBatchRow) {
  return row.mode === "labyrinth" ? row.roomLevel : row.difficultyTier
}

async function startBatch() {
  const targets = buildBatchTargets()
  if (targets.length === 0) {
    runError.value = "batch-targets-empty"
    return
  }
  running.value = true
  runError.value = ""
  outcome.value = null
  batchRows.value = []
  batchDone.value = 0
  batchTotal.value = targets.length
  batchElapsed.value = 0
  const seedValue = Number(params.value.seed)
  try {
    const result = await runCombatBatchSimulation({
      targets,
      snapshot: snapshot.value,
      partySnapshots: partySnapshots.value,
      partyLoadouts: partyLoadouts.value,
      extra: {
        mooPass: Boolean(params.value.mooPass),
        comExp: Math.min(20, Math.max(0, Math.floor(Number(params.value.comExp) || 0))),
        comDrop: Math.min(20, Math.max(0, Math.floor(Number(params.value.comDrop) || 0)))
      },
      pricing: {
        dropMode: params.value.dropMode === "ask" ? "ask" : "bid",
        consumableMode: params.value.consumableMode === "bid" ? "bid" : "ask",
        taxMode: params.value.taxMode === "none" ? "none" : "market",
        nonTradableValuation: params.value.nonTradableValuation !== false
      },
      combatScrollsEnabled: Boolean(params.value.combatScrollsEnabled),
      combatScrolls: params.value.combatScrollsEnabled ? { ...(params.value.scrollSelection || {}) } : {},
      guildBuffLevels: { ...(params.value.guildBuffLevels || {}) },
      houseRoomLevels: { ...(params.value.houseRoomLevels || {}) },
      achievementStates: { ...(params.value.achievementStates || {}) },
      triggerOverrides: { ...(params.value.triggerOverrides || {}) },
      loadoutId: params.value.loadoutId,
      combatLoadout: params.value.combatLoadout,
      equipmentOverrides: { ...(params.value.equipmentOverrides || {}) },
      levelOverrides: { ...(params.value.levelOverrides || {}) },
      simulationMinutes: Math.min(1440, Math.max(1, Math.floor(Number(params.value.simulationMinutes) || 60))),
      seed: Number.isFinite(seedValue) && seedValue > 0 ? Math.floor(seedValue) : undefined,
      onProgress: (done, total, newRows) => {
        batchDone.value = done
        batchTotal.value = total
        if (newRows.length > 0) {
          batchRows.value = [...batchRows.value, ...newRows]
        }
      }
    })
    batchRows.value = result.rows
    batchElapsed.value = result.elapsedMs
  } catch (error) {
    batchRows.value = []
    runError.value = error instanceof Error ? error.message : String(error)
  } finally {
    running.value = false
  }
}

async function start() {
  if (running.value) {
    return
  }
  if (params.value.mode === "zone" && !currentAction.value) {
    return
  }
  if (params.value.mode === "labyrinth" && !currentLabyrinth.value) {
    return
  }
  // 开始模拟时只重新读取快照文本，不再覆盖用户手动微调过的社区增益/迷宫升级
  reloadSnapshotOnly()
  if (!snapshot.value) {
    runError.value = "snapshot-required"
    return
  }
  if (params.value.runScope !== "single") {
    await startBatch()
    return
  }
  running.value = true
  runError.value = ""
  const seedValue = Number(params.value.seed)
  try {
    outcome.value = await runCombatSimulation({
      mode: params.value.mode,
      zoneHrid: currentAction.value?.hrid || "",
      difficultyTier: Math.min(
        Math.max(0, Number(currentAction.value?.maxDifficulty) || 0),
        Math.max(0, Math.floor(Number(params.value.difficultyTier) || 0))
      ),
      labyrinthHrid: currentLabyrinth.value?.hrid || "",
      roomLevel: Math.min(roomLevelMax.value, Math.max(roomLevelMin.value, Math.floor(Number(params.value.roomLevel) || 100))),
      labyrinthCrates: {
        coffee: String(params.value.labyrinthCrates?.coffee || ""),
        food: String(params.value.labyrinthCrates?.food || ""),
        tea: String(params.value.labyrinthCrates?.tea || "")
      },
      labyrinthUpgrades: { ...(params.value.labyrinthUpgrades || {}) },
      simulationMinutes: Math.min(1440, Math.max(1, Math.floor(Number(params.value.simulationMinutes) || 60))),
      rounds: Math.min(100, Math.max(1, Math.floor(Number(params.value.rounds) || 1))),
      seed: Number.isFinite(seedValue) && seedValue > 0 ? Math.floor(seedValue) : undefined,
      combatScrollsEnabled: Boolean(params.value.combatScrollsEnabled),
      combatScrolls: params.value.combatScrollsEnabled ? { ...(params.value.scrollSelection || {}) } : {},
      guildBuffLevels: { ...(params.value.guildBuffLevels || {}) },
      houseRoomLevels: { ...(params.value.houseRoomLevels || {}) },
      achievementStates: { ...(params.value.achievementStates || {}) },
      triggerOverrides: { ...(params.value.triggerOverrides || {}) },
      loadoutId: params.value.loadoutId,
      combatLoadout: params.value.combatLoadout,
      equipmentOverrides: { ...(params.value.equipmentOverrides || {}) },
      levelOverrides: { ...(params.value.levelOverrides || {}) },
      snapshot: snapshot.value,
      partySnapshots: partySnapshots.value,
      partyLoadouts: partyLoadouts.value,
      extra: {
        mooPass: Boolean(params.value.mooPass),
        comExp: Math.min(20, Math.max(0, Math.floor(Number(params.value.comExp) || 0))),
        comDrop: Math.min(20, Math.max(0, Math.floor(Number(params.value.comDrop) || 0)))
      },
      pricing: {
        dropMode: params.value.dropMode === "ask" ? "ask" : "bid",
        consumableMode: params.value.consumableMode === "bid" ? "bid" : "ask",
        taxMode: params.value.taxMode === "none" ? "none" : "market",
        nonTradableValuation: params.value.nonTradableValuation !== false
      }
    })
  } catch (error) {
    outcome.value = null
    runError.value = error instanceof Error ? error.message : String(error)
  } finally {
    running.value = false
  }
}

function cancel() {
  cancelCombatSimulation()
  running.value = false
}

function errorText(code: string) {
  if (code === "snapshot-required") {
    return t("请先在主站使用一键导入角色快照")
  }
  if (code === "batch-targets-empty") {
    return t("没有符合范围的目标")
  }
  return `${t("模拟失败")}：${code}`
}
</script>

<template>
  <div class="tool-page">
    <header class="tool-head">
      <div class="tool-head-main">
        <h1 class="tool-title">
          {{ t("战斗模拟") }}
        </h1>
      </div>
      <div class="tool-head-actions">
        <ClearCharacterData />
      </div>
    </header>

    <section class="tool-card">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("模拟配置") }}
          <HelpTip :text="t('#模拟配置说明')" />
        </h2>
        <span v-if="characterName" class="tool-tag is-brass">
          {{ characterName }}
        </span>
        <div class="tool-head-actions">
          <ResetParamsButton @reset="resetParams" />
        </div>
      </div>

      <form class="filter-bar" @submit.prevent>
        <label class="tool-field">
          <span class="tool-label">{{ t("模式") }}</span>
          <ToolSelect v-model="modeProxy" :options="modeOptions" />
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("范围") }}</span>
          <ToolSelect v-model="runScopeProxy" :options="runScopeOptions" />
        </label>

        <label v-if="params.mode === 'zone' && params.runScope === 'single'" class="tool-field">
          <span class="tool-label">{{ t("战斗类型") }}</span>
          <ToolSelect v-model="combatTypeProxy" :options="combatTypeOptions" />
        </label>

        <label v-if="params.mode === 'zone' && params.runScope === 'single'" class="tool-field field-zone">
          <span class="tool-label">{{ params.useDungeon ? t("地下城") : t("战斗区域") }}</span>
          <ToolSelect v-model="zoneProxy" :options="actionOptions" />
        </label>

        <label v-if="params.mode === 'zone' && params.runScope === 'single'" class="tool-field">
          <span class="tool-label">{{ t("难度") }}</span>
          <ToolSelect v-model="difficultyProxy" :options="difficultySelectOptions" />
        </label>

        <template v-if="params.mode === 'labyrinth' && params.runScope === 'single'">
          <label class="tool-field field-zone">
            <span class="tool-label">{{ t("迷宫") }}</span>
            <ToolSelect v-model="labyrinthProxy" :options="labyrinthOptions" />
          </label>

          <label class="tool-field">
            <span class="tool-label">{{ t("房间等级") }}</span>
            <input
              v-model.number="params.roomLevel"
              class="tool-input"
              type="number"
              :min="roomLevelMin"
              :max="roomLevelMax"
              step="1"
            >
          </label>
        </template>

        <label class="tool-field">
          <span class="tool-label">{{ t("模拟分钟") }}</span>
          <input v-model.number="params.simulationMinutes" class="tool-input" type="number" min="1" max="1440" step="1">
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("模拟轮数") }}</span>
          <input v-model.number="params.rounds" class="tool-input" type="number" min="1" max="100" step="1">
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("随机种子") }}</span>
          <input v-model.number="params.seed" class="tool-input" type="number" min="1" step="1" placeholder="随机">
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("卷轴效果") }}</span>
          <ToolSelect v-model="scrollsProxy" :options="onOffOptions" />
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("社区经验") }}</span>
          <input v-model.number="params.comExp" class="tool-input" type="number" min="0" max="20" step="1">
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("社区掉落") }}</span>
          <input v-model.number="params.comDrop" class="tool-input" type="number" min="0" max="20" step="1">
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("MooPass") }}</span>
          <ToolSelect v-model="mooPassProxy" :options="onOffOptions" />
        </label>

        <div class="tool-field field-actions">
          <span class="tool-label">&nbsp;</span>
          <div class="combat-actions">
            <button type="button" class="tool-btn is-primary" :disabled="running" @click="start">
              {{ running ? t("模拟中") : (params.runScope === "single" ? t("开始模拟") : t("开始批量模拟")) }}
            </button>
            <button v-if="running" type="button" class="tool-btn is-ghost" @click="cancel">
              {{ t("取消") }}
            </button>
          </div>
        </div>
      </form>

      <div v-if="params.combatScrollsEnabled && scrollOptions.length > 0" class="scroll-extra">
        <div class="scroll-extra-head">
          <span class="tool-label party-label">
            <span>{{ t("卷轴细项") }}</span>
            <HelpTip :text="t('未勾选时沿用角色快照中的卷轴配置；数量留空表示无限')" />
          </span>
          <button type="button" class="tool-btn is-ghost" @click="clearScrollSelection">
            {{ t("沿用快照") }}
          </button>
        </div>
        <div class="scroll-grid">
          <label v-for="scroll in scrollOptions" :key="scroll.hrid" class="scroll-item">
            <input
              type="checkbox"
              class="scroll-check"
              :checked="isScrollSelected(scroll.hrid)"
              @change="toggleScroll(scroll.hrid)"
            >
            <span class="scroll-name">{{ t(scroll.name) }}</span>
            <input
              v-if="isScrollSelected(scroll.hrid)"
              class="tool-input is-sm scroll-qty"
              type="number"
              min="1"
              step="1"
              :placeholder="t('无限')"
              :value="scrollQuantityOf(scroll.hrid) ?? ''"
              @input="setScrollQuantity(scroll.hrid, $event)"
            >
          </label>
        </div>
      </div>

      <div v-if="params.runScope !== 'single' && scopeZoneList.length > 0" class="batch-zones">
        <div class="scroll-extra-head">
          <span class="tool-label">{{ t("扫描区域") }}</span>
          <button type="button" class="tool-btn is-ghost" @click="selectAllBatchZones">
            {{ t("全选") }}
          </button>
        </div>
        <div class="zone-grid">
          <label v-for="zone in scopeZoneList" :key="zone.hrid" class="zone-item">
            <input
              type="checkbox"
              class="scroll-check"
              :checked="isBatchZoneSelected(zone.hrid)"
              @change="toggleBatchZone(zone.hrid)"
            >
            <ToolItemIcon :hrid="zone.icon" :size="16" />
            <span class="scroll-name">{{ t(zone.name) }}</span>
          </label>
        </div>
      </div>

      <div v-if="params.mode === 'labyrinth'" class="labyrinth-extra">
        <div class="labyrinth-block">
          <span class="tool-label">{{ t("补给箱") }}</span>
          <div class="labyrinth-grid is-three">
            <label v-for="kind in crateKinds" :key="kind.key" class="tool-field">
              <span class="tool-label">{{ t(kind.label) }}</span>
              <ToolSelect
                :model-value="params.labyrinthCrates[kind.key]"
                :options="crateOptionsOf(kind.key)"
                @update:model-value="setCrate(kind.key, $event)"
              />
            </label>
          </div>
        </div>

        <div class="labyrinth-block">
          <span class="tool-label">{{ t("商店升级") }}</span>
          <div class="labyrinth-grid is-five">
            <label v-for="upgrade in upgradeTypes" :key="upgrade.key" class="tool-field">
              <span class="tool-label">{{ t(UPGRADE_LABELS[upgrade.key] || upgrade.key) }}</span>
              <ToolSelect
                :model-value="String(params.labyrinthUpgrades[upgrade.key] ?? 0)"
                :options="upgradeLevelChoices"
                @update:model-value="setUpgrade(upgrade.key, $event)"
              />
            </label>
          </div>
        </div>
      </div>

      <div class="party-block">
        <div class="party-head">
          <span class="tool-label party-label">
            <span>{{ t("队友快照") }}</span>
            <HelpTip :text="t('主站点击导入时若检测到队伍，会自动填入队友；也可手动粘贴补充')" />
          </span>
          <span class="party-count">{{ partyMembers.length }}/{{ PARTY_LIMIT }}</span>
        </div>

        <div v-if="partyMembers.length > 0" class="party-list">
          <div v-for="member in partyMembers" :key="member.playerId" class="party-member">
            <div class="party-item">
              <span class="party-name">{{ member.name }}</span>
              <span v-if="partyOverrideOf(member.playerId)" class="party-badge">{{ t("已自定义") }}</span>
              <button type="button" class="tool-btn is-ghost" @click="togglePartyEditor(member.playerId)">
                {{ partyEditorId === String(member.playerId) ? t("收起") : t("编辑配装") }}
              </button>
              <button type="button" class="tool-btn is-ghost" @click="removePartyMember(member.playerId)">
                {{ t("移除") }}
              </button>
            </div>

            <div v-if="partyEditorId === String(member.playerId) && partyOverrideOf(member.playerId)" class="loadout-grid party-loadout-grid">
              <div class="loadout-block">
                <h3 class="stat-section-title">
                  {{ t("食物") }}
                </h3>
                <label v-for="index in 3" :key="`party-food-${member.playerId}-${index}`" class="tool-field">
                  <span class="tool-label">{{ t("食物 {0}", [index]) }}</span>
                  <ToolSelect
                    :model-value="partyOverrideOf(member.playerId)?.food?.[index - 1] || ''"
                    :options="loadoutFoodOptions"
                    @update:model-value="setPartyFood(member.playerId, index - 1, $event)"
                  />
                </label>
              </div>

              <div class="loadout-block">
                <h3 class="stat-section-title">
                  {{ t("饮品") }}
                </h3>
                <label v-for="index in 3" :key="`party-drink-${member.playerId}-${index}`" class="tool-field">
                  <span class="tool-label">{{ t("饮品 {0}", [index]) }}</span>
                  <ToolSelect
                    :model-value="partyOverrideOf(member.playerId)?.drinks?.[index - 1] || ''"
                    :options="loadoutDrinkOptions"
                    @update:model-value="setPartyDrink(member.playerId, index - 1, $event)"
                  />
                </label>
              </div>

              <div class="loadout-block is-wide">
                <h3 class="stat-section-title">
                  {{ t("技能") }}
                </h3>
                <div v-for="index in 5" :key="`party-ability-${member.playerId}-${index}`" class="loadout-ability-row">
                  <span class="loadout-slot-label">{{ t("技能槽 {0}", [index]) }}</span>
                  <ToolSelect
                    :model-value="partyOverrideOf(member.playerId)?.abilities?.[index - 1]?.abilityHrid || ''"
                    :options="loadoutAbilityOptionsForSlot(index - 1)"
                    @update:model-value="setPartyAbility(member.playerId, index - 1, $event)"
                  />
                  <label class="tool-field loadout-level">
                    <span class="tool-label">{{ t("Lv") }}</span>
                    <input
                      class="tool-input is-sm"
                      type="number"
                      min="1"
                      max="400"
                      :value="partyOverrideOf(member.playerId)?.abilities?.[index - 1]?.level || 1"
                      @change="setPartyAbilityLevel(member.playerId, index - 1, $event)"
                    >
                  </label>
                </div>
                <div class="party-loadout-actions">
                  <button type="button" class="tool-btn is-ghost" @click="resetPartyOverride(member.playerId)">
                    {{ t("恢复该队友快照") }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="party-add">
          <textarea
            v-model="partyDraft"
            class="tool-textarea"
            rows="2"
            :placeholder="t('粘贴队友的一键导入快照，最多 4 人')"
          />
          <button type="button" class="tool-btn" :disabled="partyMembers.length >= PARTY_LIMIT" @click="addPartyMember">
            {{ t("添加队友") }}
          </button>
        </div>
        <p v-if="partyError" class="load-error">
          {{ t(partyError) }}
        </p>
      </div>

      <p v-if="params.runScope !== 'single' && params.mode === 'zone' && batchTargets.length === 0" class="combat-note">
        {{ t("没有符合范围的目标") }}
      </p>
      <p v-else-if="params.runScope !== 'single'" class="combat-note">
        {{ t("批量目标数") }}: {{ batchTargets.length }}
      </p>
      <ScriptInstallHint class="combat-import-prompt" />
      <p v-if="loadError" class="load-error">
        {{ t("游戏数据加载失败，请检查网络连接后重试") }}
      </p>
      <p v-else-if="runError && runError !== 'snapshot-required'" class="load-error">
        {{ errorText(runError) }}
      </p>
      <ImportPrompt v-else-if="!snapshot && !importScriptMissing" class="combat-import-prompt" />
    </section>

    <div v-if="showResultRegion" class="result-region">
      <div class="result-region-head">
        <span class="result-region-label">{{ t("模拟结果") }}</span>
        <button
          type="button"
          class="card-toggle"
          :class="{'is-collapsed': collapsed.region}"
          :aria-expanded="!collapsed.region"
          :title="collapsed.region ? t('展开') : t('折叠')"
          @click="toggleCard('region')"
        />
      </div>
      <div v-show="!collapsed.region" class="result-region-body">
        <section v-if="params.runScope !== 'single' && (running || batchRows.length > 0)" class="tool-card" :class="{ 'is-collapsed': collapsed.batch }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("批量结果") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.batch }"
                :aria-expanded="!collapsed.batch"
                :title="collapsed.batch ? t('展开') : t('折叠')"
                @click="toggleCard('batch')"
              />
            </h2>
            <div class="batch-head-actions">
              <span class="tool-tag">
                {{ batchActionName }}
              </span>
              <button
                v-if="batchSortedRows.length > 0"
                type="button"
                class="tool-btn is-ghost"
                @click="exportBatchCsv"
              >
                {{ t("导出 CSV") }}
              </button>
            </div>
          </div>

          <p v-if="batchSortedRows.length > 0" class="batch-stats">
            <span>{{ t("目标数") }} <strong>{{ batchTargets.length }}</strong></span>
            <span>{{ t("行数") }} <strong>{{ batchSortedRows.length }}</strong></span>
            <span>
              {{ t("最佳收益/H") }}
              <strong :class="(batchBestRow?.profitPerHour || 0) >= 0 ? 'is-up' : 'is-down'">
                {{ Format.money(batchBestRow?.profitPerHour || 0) }}
              </strong>
            </span>
          </p>

          <p class="combat-note">
            {{ t("进度") }}: {{ batchDone }}/{{ batchTotal }}
            <template v-if="batchElapsed > 0"> · {{ (batchElapsed / 1000).toFixed(1) }}s</template>
          </p>

          <div v-if="batchSortedRows.length === 0" class="combat-note">
            {{ running ? t("模拟中") : t("无数据") }}
          </div>
          <div v-else class="summary-table-wrap">
            <table class="summary-table">
              <thead>
                <tr>
                  <th v-if="partyMembers.length > 0">
                    {{ t("玩家") }}
                  </th>
                  <th class="col-name">
                    {{ t("目标") }}
                  </th>
                  <th>{{ t("难度") }}</th>
                  <th>{{ t("战斗次数/H") }}</th>
                  <th>{{ t("死亡/H") }}</th>
                  <th>{{ t("XP/H") }}</th>
                  <th>{{ t("收益/H") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in batchSortedRows"
                  :key="`${row.playerHrid}-${row.mode}-${row.zoneHrid}-${row.difficultyTier}-${row.labyrinthHrid}-${row.roomLevel}`"
                >
                  <td v-if="partyMembers.length > 0">
                    {{ row.playerName }}
                  </td>
                  <td class="col-name">
                    {{ batchTargetLabel(row) }}
                  </td>
                  <td>{{ batchTargetDifficulty(row) }}</td>
                  <td>{{ Format.number(row.encountersPerHour) }}</td>
                  <td>{{ Format.number(row.deathsPerHour) }}</td>
                  <td>{{ Format.money(row.totalXpPerHour) }}</td>
                  <td :class="row.profitPerHour >= 0 ? 'is-up' : 'is-down'">
                    {{ Format.money(row.profitPerHour) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div v-if="outcome" class="result-tabs">
          <button
            v-for="tab in resultTabs"
            :key="tab.value"
            type="button"
            class="result-tab"
            :class="{ 'is-active': activeResultTab === tab.value }"
            @click="activeResultTab = tab.value"
          >
            {{ tab.label }}
          </button>
        </div>

        <template v-if="activeResultTab === 'overview'">
        <section v-if="outcome?.summary" class="tool-card" :class="{ 'is-collapsed': collapsed.summary }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("汇总") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.summary }"
                :aria-expanded="!collapsed.summary"
                :title="collapsed.summary ? t('展开') : t('折叠')"
                @click="toggleCard('summary')"
              />
            </h2>
            <div class="summary-head-actions">
              <span v-if="outcome.multiRound" class="tool-tag">
                {{ t("多轮平均") }} · {{ outcome.multiRound.rounds }}
              </span>
              <ToolSelect
                v-if="playerSelectOptions.length > 1"
                v-model="playerSelectProxy"
                :options="playerSelectOptions"
                class="player-select"
              />
            </div>
          </div>

          <div class="summary-table-wrap">
            <table class="summary-table">
              <thead>
                <tr>
                  <th class="col-name">
                    {{ t("玩家") }}
                  </th>
                  <th>{{ t("战斗次数/H") }}</th>
                  <th>{{ t("死亡/H") }}</th>
                  <th>{{ t("XP/H") }}</th>
                  <th>{{ t("收益/H") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in outcome.summaryRows"
                  :key="row.playerHrid"
                  class="summary-row"
                  :class="{ 'is-active': row.playerHrid === selectedPlayerHrid }"
                  @click="selectedPlayerHrid = row.playerHrid"
                >
                  <td class="col-name">
                    {{ row.playerName }}
                  </td>
                  <td>{{ Format.number(row.encountersPerHour) }}</td>
                  <td>{{ Format.number(row.deathsPerHour) }}</td>
                  <td>{{ Format.money(row.totalXpPerHour) }}</td>
                  <td :class="row.profitPerHour >= 0 ? 'is-up' : 'is-down'">
                    {{ Format.money(row.profitPerHour) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section v-if="outcome && perRoundRows.length > 1" class="tool-card" :class="{ 'is-collapsed': collapsed.rounds }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("多轮结果") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.rounds }"
                :aria-expanded="!collapsed.rounds"
                :title="collapsed.rounds ? t('展开') : t('折叠')"
                @click="toggleCard('rounds')"
              />
            </h2>
          </div>

          <div class="summary-table-wrap">
            <table class="summary-table">
              <thead>
                <tr>
                  <th>{{ t("轮次") }}</th>
                  <th>{{ t("战斗次数/H") }}</th>
                  <th>{{ t("死亡/H") }}</th>
                  <th>{{ t("XP/H") }}</th>
                  <th>{{ t("收益/H") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in perRoundRows" :key="index">
                  <td>{{ index + 1 }}</td>
                  <td>{{ Format.number(row.encountersPerHour) }}</td>
                  <td>{{ Format.number(row.deathsPerHour) }}</td>
                  <td>{{ Format.money(row.totalXpPerHour) }}</td>
                  <td :class="row.profitPerHour >= 0 ? 'is-up' : 'is-down'">
                    {{ Format.money(row.profitPerHour) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section v-if="outcome" class="tool-card" :class="{ 'is-collapsed': collapsed.detail }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("结果详情") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.detail }"
                :aria-expanded="!collapsed.detail"
                :title="collapsed.detail ? t('展开') : t('折叠')"
                @click="toggleCard('detail')"
              />
            </h2>
          </div>

          <div class="detail-cards">
            <div class="detail-card">
              <span class="detail-label">{{ t("玩家") }}</span>
              <strong class="detail-value">{{ selectedSummaryRow?.playerName || outcome.playerName || "-" }}</strong>
            </div>
            <div class="detail-card">
              <span class="detail-label">{{ t("模拟时长") }}</span>
              <strong class="detail-value">{{ simulatedHours.toFixed(2) }} h</strong>
            </div>
            <div class="detail-card">
              <span class="detail-label">{{ t("区域名称") }}</span>
              <strong class="detail-value">{{ resultZoneName }}</strong>
              <span class="detail-sub">{{ resultDifficultyText }}</span>
            </div>
            <div class="detail-card">
              <span class="detail-label">{{ t("运行时") }}</span>
              <strong class="detail-value">{{ t("已用时") }} {{ runtimeSeconds }}s</strong>
              <span class="detail-sub">{{ t("协议") }}: {{ t("开始模拟") }} / {{ t("模拟结果") }}</span>
            </div>
            <div class="detail-card">
              <span class="detail-label">{{ t("收入") }}</span>
              <strong class="detail-value is-up">{{ Format.money(selectedProfit.revenue) }}</strong>
            </div>
            <div class="detail-card">
              <span class="detail-label">{{ t("支出") }}</span>
              <strong class="detail-value is-down">{{ Format.money(selectedProfit.expenses) }}</strong>
            </div>
            <div class="detail-card">
              <span class="detail-label">{{ t("利润") }}</span>
              <strong class="detail-value" :class="selectedProfit.profit >= 0 ? 'is-up' : 'is-down'">
                {{ Format.money(selectedProfit.profit) }}
              </strong>
            </div>
            <div class="detail-card">
              <span class="detail-label">{{ t("期望利润") }}</span>
              <strong class="detail-value" :class="expectedProfit >= 0 ? 'is-up' : 'is-down'">
                {{ Format.money(expectedProfit) }}
              </strong>
            </div>
          </div>
        </section>

        <section v-if="outcome && (killMetricRows.length > 0 || monsterKillRows.length > 0)" class="tool-card" :class="{ 'is-collapsed': collapsed.kills }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("击杀效率") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.kills }"
                :aria-expanded="!collapsed.kills"
                :title="collapsed.kills ? t('展开') : t('折叠')"
                @click="toggleCard('kills')"
              />
            </h2>
          </div>

          <div class="metric-list">
            <div v-for="row in killMetricRows" :key="row.label" class="metric-row">
              <span class="metric-name">{{ row.label }}</span>
              <strong class="metric-value">{{ row.value }}</strong>
            </div>
            <div v-for="row in monsterKillRows" :key="`monster-${row.id}`" class="metric-row is-muted">
              <span class="metric-name">
                <ToolItemIcon :hrid="row.id" :size="16" />
                <span>{{ row.label }}</span>
              </span>
              <strong class="metric-value">{{ row.value }}</strong>
            </div>
          </div>
        </section>

        <section v-if="showScrollUsage" class="tool-card" :class="{ 'is-collapsed': collapsed.scrolls }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("卷轴使用") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.scrolls }"
                :aria-expanded="!collapsed.scrolls"
                :title="collapsed.scrolls ? t('展开') : t('折叠')"
                @click="toggleCard('scrolls')"
              />
            </h2>
          </div>

          <p v-if="scrollUsageDisabled" class="combat-note">
            {{ t("本次模拟已暂停卷轴效果，配置未被修改") }}
          </p>
          <p v-else-if="scrollUsageIgnored" class="combat-note">
            {{ t("当前战斗类型不接受卷轴增益，卷轴配置已忽略") }}
          </p>
          <div v-else class="summary-table-wrap">
            <table class="summary-table">
              <thead>
                <tr>
                  <th class="col-name">
                    {{ t("物品") }}
                  </th>
                  <th>{{ t("库存") }}</th>
                  <th>{{ t("开启次数") }}</th>
                  <th>{{ t("生效时长") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in scrollUsageRows" :key="row.itemHrid">
                  <td class="col-name">
                    <div class="item-cell">
                      <ToolItemIcon :hrid="row.itemHrid" :size="18" />
                      <span>{{ row.name }}</span>
                    </div>
                  </td>
                  <td>{{ row.stockText }}</td>
                  <td>{{ Format.number(row.opened) }}</td>
                  <td>{{ row.activeText }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="!scrollUsageDisabled" class="combat-note">
            {{ t("卷轴为不可交易物，不计入支出与收益") }}
          </p>
        </section>

        <section v-if="hpSeries.length > 0 || mpSeries.length > 0" class="tool-card" :class="{ 'is-collapsed': collapsed.series }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("过程曲线") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.series }"
                :aria-expanded="!collapsed.series"
                :title="collapsed.series ? t('展开') : t('折叠')"
                @click="toggleCard('series')"
              />
            </h2>
          </div>

          <div class="chart-grid">
            <div v-for="chart in [
              { key: 'hp', label: t('生命值曲线'), series: hpSeries },
              { key: 'mp', label: t('法力值曲线'), series: mpSeries }
            ]" :key="chart.key" class="chart-block">
              <h3 class="stat-section-title">
                {{ chart.label }}
              </h3>
              <div v-if="chart.series.length === 0" class="combat-note">
                {{ t("无数据") }}
              </div>
              <template v-else>
                <div class="chart-plot">
                  <div class="chart-axis">
                    <span>{{ Format.number(chart.series[0]?.scale || 0) }}</span>
                    <span>{{ Format.number(0) }}</span>
                  </div>
                  <svg class="chart-canvas" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <line
                      v-for="ratio in [25, 50, 75]"
                      :key="`grid-${chart.key}-${ratio}`"
                      x1="0"
                      :y1="CHART_PAD_TOP + (1 - ratio / 100) * (100 - CHART_PAD_TOP - CHART_PAD_BOTTOM)"
                      x2="100"
                      :y2="CHART_PAD_TOP + (1 - ratio / 100) * (100 - CHART_PAD_TOP - CHART_PAD_BOTTOM)"
                      class="chart-grid-line"
                    />
                    <polyline
                      v-for="segment in chart.series.flatMap(line => line.segments.map((points, index) => ({ key: `${line.hrid}-${index}`, points, color: line.color })))"
                      :key="segment.key"
                      :points="segment.points"
                      fill="none"
                      :stroke="segment.color"
                      stroke-width="1"
                      vector-effect="non-scaling-stroke"
                    />
                  </svg>
                </div>
                <div class="chart-legend">
                  <span v-for="line in chart.series" :key="`legend-${line.hrid}`" class="chart-legend-item">
                    <i :style="{ background: line.color }" />
                    {{ line.name }} · {{ Format.number(line.peak) }} / {{ Format.number(line.pool) }}
                  </span>
                </div>
              </template>
            </div>
          </div>
          <p class="combat-note">
            {{ t("采样 {0} 点 · 每 1000 个战斗事件采集一次，模拟时长越长曲线越细（仅单轮采集）", [seriesSampleCount]) }}
          </p>
        </section>
        </template>

        <template v-if="activeResultTab === 'income'">
        <section v-if="outcome" class="tool-card" :class="{ 'is-collapsed': collapsed.revenue }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("收益明细") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.revenue }"
                :aria-expanded="!collapsed.revenue"
                :title="collapsed.revenue ? t('展开') : t('折叠')"
                @click="toggleCard('revenue')"
              />
            </h2>
            <span class="tool-tag is-up">{{ Format.money(selectedProfit.revenue) }}</span>
          </div>

          <div v-if="revenueRows.length === 0" class="combat-note">
            {{ t("无数据") }}
          </div>
          <div v-else class="summary-table-wrap">
            <table class="summary-table">
              <thead>
                <tr>
                  <th class="col-name">
                    {{ t("物品") }}
                  </th>
                  <th>{{ t("数量") }}</th>
                  <th>{{ t("单价") }}</th>
                  <th>{{ t("小计") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in revenueRows" :key="row.itemHrid">
                  <td class="col-name">
                    <div class="item-cell">
                      <ToolItemIcon :hrid="row.itemHrid" :size="18" />
                      <span>{{ itemNameOf(row.itemHrid) }}</span>
                    </div>
                  </td>
                  <td>{{ Format.number(row.amount) }}</td>
                  <td>{{ Format.money(row.unitPrice) }}</td>
                  <td>{{ Format.money(row.totalValue) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section v-if="outcome" class="tool-card" :class="{ 'is-collapsed': collapsed.expense }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("支出明细") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.expense }"
                :aria-expanded="!collapsed.expense"
                :title="collapsed.expense ? t('展开') : t('折叠')"
                @click="toggleCard('expense')"
              />
            </h2>
            <span class="tool-tag is-down">{{ Format.money(selectedProfit.expenses) }}</span>
          </div>

          <div v-if="expenseRows.length === 0" class="combat-note">
            {{ t("无数据") }}
          </div>
          <div v-else class="summary-table-wrap">
            <table class="summary-table">
              <thead>
                <tr>
                  <th class="col-name">
                    {{ t("物品") }}
                  </th>
                  <th>{{ t("数量") }}</th>
                  <th>{{ t("单价") }}</th>
                  <th>{{ t("小计") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in expenseRows" :key="row.itemHrid">
                  <td class="col-name">
                    <div class="item-cell">
                      <ToolItemIcon :hrid="row.itemHrid" :size="18" />
                      <span>{{ itemNameOf(row.itemHrid) }}</span>
                    </div>
                  </td>
                  <td>{{ Format.number(row.amount) }}</td>
                  <td>{{ Format.money(row.unitPrice) }}</td>
                  <td>{{ Format.money(row.totalValue) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section v-if="outcome" class="tool-card" :class="{ 'is-collapsed': collapsed.drops }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("掉落总量") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.drops }"
                :aria-expanded="!collapsed.drops"
                :title="collapsed.drops ? t('展开') : t('折叠')"
                @click="toggleCard('drops')"
              />
            </h2>
          </div>

          <div v-if="dropTotalRows.length === 0" class="combat-note">
            {{ t("无数据") }}
          </div>
          <div v-else class="summary-table-wrap">
            <table class="summary-table">
              <thead>
                <tr>
                  <th class="col-name">
                    {{ t("物品") }}
                  </th>
                  <th>{{ t("数量") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in dropTotalRows" :key="`drop-${row.itemHrid}`">
                  <td class="col-name">
                    <div class="item-cell">
                      <ToolItemIcon :hrid="row.itemHrid" :size="18" />
                      <span>{{ itemNameOf(row.itemHrid) }}</span>
                    </div>
                  </td>
                  <td>{{ Format.number(row.amount) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="revenueRows.length > DETAIL_ROW_LIMIT" class="combat-note">
            {{ t("仅显示前 12 条") }}
          </p>
        </section>

        <section v-if="outcome" class="tool-card" :class="{ 'is-collapsed': collapsed.noRngDrops }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("去随机掉落") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.noRngDrops }"
                :aria-expanded="!collapsed.noRngDrops"
                :title="collapsed.noRngDrops ? t('展开') : t('折叠')"
                @click="toggleCard('noRngDrops')"
              />
            </h2>
            <span class="tool-tag">{{ Format.money(expectedProfit) }}</span>
          </div>

          <div v-if="noRngDropRows.length === 0" class="combat-note">
            {{ t("无数据") }}
          </div>
          <div v-else class="summary-table-wrap">
            <table class="summary-table">
              <thead>
                <tr>
                  <th class="col-name">
                    {{ t("物品") }}
                  </th>
                  <th>{{ t("数量") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in noRngDropRows" :key="`no-rng-${row.itemHrid}`">
                  <td class="col-name">
                    <div class="item-cell">
                      <ToolItemIcon :hrid="row.itemHrid" :size="18" />
                      <span>{{ itemNameOf(row.itemHrid) }}</span>
                    </div>
                  </td>
                  <td>{{ Format.number(row.amount) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="combat-note">
            {{ t("按期望值折算，不含随机波动") }}
          </p>
        </section>

        <section v-if="outcome && skillRows.length > 0" class="tool-card" :class="{ 'is-collapsed': collapsed.skill }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("技能经验") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.skill }"
                :aria-expanded="!collapsed.skill"
                :title="collapsed.skill ? t('展开') : t('折叠')"
                @click="toggleCard('skill')"
              />
            </h2>
          </div>

          <div class="summary-table-wrap">
            <table class="summary-table">
              <thead>
                <tr>
                  <th class="col-name">
                    {{ t("技能") }}
                  </th>
                  <th>{{ t("经验/H") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in skillRows" :key="row.label">
                  <td class="col-name">
                    {{ t(row.label) }}
                  </td>
                  <td>{{ Format.money(row.value) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        </template>

        <template v-if="activeResultTab === 'combat'">
        <section v-if="outcome && analytics" class="tool-card" :class="{ 'is-collapsed': collapsed.damageDone }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("伤害输出") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.damageDone }"
                :aria-expanded="!collapsed.damageDone"
                :title="collapsed.damageDone ? t('展开') : t('折叠')"
                @click="toggleCard('damageDone')"
              />
            </h2>
          </div>

          <div v-if="damageDoneTotal.length === 0" class="combat-note">
            {{ t("无数据") }}
          </div>
          <template v-else>
            <div class="summary-table-wrap">
              <table class="summary-table">
                <thead>
                  <tr>
                    <th class="col-name">
                      {{ t("来源") }}
                    </th>
                    <th>{{ t("命中率") }}</th>
                    <th>DPS</th>
                    <th>{{ t("占比") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, index) in damageDoneTotal" :key="`done-total-${index}`">
                    <td class="col-name" :class="{ 'is-total': row.isTotal }">
                      {{ row.isTotal ? t("总计") : abilityLabel(row.label) }}
                    </td>
                    <td>{{ row.hitChance.toFixed(1) }}%</td>
                    <td>{{ Format.number(row.dps) }}</td>
                    <td>{{ row.pct.toFixed(0) }}%</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div v-for="detail in damageDoneDetails" :key="`done-${detail.id}`" class="damage-detail">
              <p class="damage-detail-title">
                <span class="monster-title">
                  <ToolItemIcon :hrid="detail.id" :size="16" />
                  <span>{{ monsterLabel(detail.id) }}</span>
                </span>
              </p>
              <div class="summary-table-wrap">
                <table class="summary-table">
                  <thead>
                    <tr>
                      <th class="col-name">
                        {{ t("来源") }}
                      </th>
                      <th>{{ t("命中率") }}</th>
                      <th>DPS</th>
                      <th>{{ t("占比") }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, index) in detail.rows" :key="`done-${detail.id}-${index}`">
                      <td class="col-name" :class="{ 'is-total': row.isTotal }">
                        {{ row.isTotal ? t("总计") : abilityLabel(row.label) }}
                      </td>
                      <td>{{ row.hitChance.toFixed(1) }}%</td>
                      <td>{{ Format.number(row.dps) }}</td>
                      <td>{{ row.pct.toFixed(0) }}%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </template>
        </section>

        <section v-if="outcome && analytics" class="tool-card" :class="{ 'is-collapsed': collapsed.damageTaken }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("承受伤害") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.damageTaken }"
                :aria-expanded="!collapsed.damageTaken"
                :title="collapsed.damageTaken ? t('展开') : t('折叠')"
                @click="toggleCard('damageTaken')"
              />
            </h2>
          </div>

          <div v-if="damageTakenTotal.length === 0" class="combat-note">
            {{ t("无数据") }}
          </div>
          <template v-else>
            <div class="summary-table-wrap">
              <table class="summary-table">
                <thead>
                  <tr>
                    <th class="col-name">
                      {{ t("来源") }}
                    </th>
                    <th>{{ t("命中率") }}</th>
                    <th>DPS</th>
                    <th>{{ t("占比") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, index) in damageTakenTotal" :key="`taken-total-${index}`">
                    <td class="col-name" :class="{ 'is-total': row.isTotal }">
                      {{ row.isTotal ? t("总计") : abilityLabel(row.label) }}
                    </td>
                    <td>{{ row.hitChance.toFixed(1) }}%</td>
                    <td>{{ Format.number(row.dps) }}</td>
                    <td>{{ row.pct.toFixed(0) }}%</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div v-for="detail in damageTakenDetails" :key="`taken-${detail.id}`" class="damage-detail">
              <p class="damage-detail-title">
                <span class="monster-title">
                  <ToolItemIcon :hrid="detail.id" :size="16" />
                  <span>{{ monsterLabel(detail.id) }}</span>
                </span>
              </p>
              <div class="summary-table-wrap">
                <table class="summary-table">
                  <thead>
                    <tr>
                      <th class="col-name">
                        {{ t("来源") }}
                      </th>
                      <th>{{ t("命中率") }}</th>
                      <th>DPS</th>
                      <th>{{ t("占比") }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, index) in detail.rows" :key="`taken-${detail.id}-${index}`">
                      <td class="col-name" :class="{ 'is-total': row.isTotal }">
                        {{ row.isTotal ? t("总计") : abilityLabel(row.label) }}
                      </td>
                      <td>{{ row.hitChance.toFixed(1) }}%</td>
                      <td>{{ Format.number(row.dps) }}</td>
                      <td>{{ row.pct.toFixed(0) }}%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </template>
        </section>

        <section v-if="outcome && analytics" class="tool-card" :class="{ 'is-collapsed': collapsed.resource }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("消耗与恢复") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.resource }"
                :aria-expanded="!collapsed.resource"
                :title="collapsed.resource ? t('展开') : t('折叠')"
                @click="toggleCard('resource')"
              />
            </h2>
          </div>

          <div class="resource-grid">
            <div class="resource-block">
              <h3 class="stat-section-title">
                {{ t("HP 消耗/H") }}
              </h3>
              <p v-if="hpSpentRows.length === 0" class="combat-note">
                {{ t("无数据") }}
              </p>
              <table v-else class="summary-table">
                <thead>
                  <tr>
                    <th class="col-name">
                      {{ t("来源") }}
                    </th>
                    <th>{{ t("数值") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in hpSpentRows" :key="`hp-spent-${row.id}`">
                    <td class="col-name">
                      {{ abilityLabel(row.id) }}
                    </td>
                    <td>{{ Format.number(row.value) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="resource-block">
              <h3 class="stat-section-title">
                {{ t("MP 消耗/H") }}
              </h3>
              <p v-if="manaUsedRows.length === 0" class="combat-note">
                {{ t("无数据") }}
              </p>
              <table v-else class="summary-table">
                <thead>
                  <tr>
                    <th class="col-name">
                      {{ t("技能") }}
                    </th>
                    <th>{{ t("施放次数/H") }}</th>
                    <th>{{ t("数值") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in manaUsedRows" :key="`mana-${row.id}`">
                    <td class="col-name">
                      {{ abilityLabel(row.id) }}
                    </td>
                    <td>{{ Format.number(manaCostOf(row.id) > 0 ? row.value / manaCostOf(row.id) : 0) }}</td>
                    <td>{{ Format.number(row.value) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="resource-block">
              <h3 class="stat-section-title">
                {{ t("HP 恢复/S") }}
              </h3>
              <p v-if="hpRestoredRows.length === 0" class="combat-note">
                {{ t("无数据") }}
              </p>
              <table v-else class="summary-table">
                <thead>
                  <tr>
                    <th class="col-name">
                      {{ t("来源") }}
                    </th>
                    <th>{{ t("数值") }}</th>
                    <th>{{ t("占比") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in hpRestoredRows" :key="`hp-restore-${row.id}`">
                    <td class="col-name">
                      {{ sourceLabel(row.id, "hp") }}
                    </td>
                    <td>{{ Format.number(row.perSecond) }}</td>
                    <td>{{ row.pct.toFixed(0) }}%</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="resource-block">
              <h3 class="stat-section-title">
                {{ t("MP 恢复/S") }}
              </h3>
              <p v-if="mpRestoredRows.length === 0" class="combat-note">
                {{ t("无数据") }}
              </p>
              <table v-else class="summary-table">
                <thead>
                  <tr>
                    <th class="col-name">
                      {{ t("来源") }}
                    </th>
                    <th>{{ t("数值") }}</th>
                    <th>{{ t("占比") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in mpRestoredRows" :key="`mp-restore-${row.id}`">
                    <td class="col-name">
                      {{ sourceLabel(row.id, "mp") }}
                    </td>
                    <td>{{ Format.number(row.perSecond) }}</td>
                    <td>{{ row.pct.toFixed(0) }}%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div v-if="manaStatusRows.length > 0" class="mana-status">
            <div v-for="row in manaStatusRows" :key="row.label" class="stat-item">
              <span class="stat-name">{{ row.label }}</span>
              <strong class="stat-value">{{ row.value }}</strong>
            </div>
          </div>
        </section>

        <section v-if="outcome && bossRows.length > 0" class="tool-card" :class="{ 'is-collapsed': collapsed.boss }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("Boss 时间") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.boss }"
                :aria-expanded="!collapsed.boss"
                :title="collapsed.boss ? t('展开') : t('折叠')"
                @click="toggleCard('boss')"
              />
            </h2>
          </div>

          <div class="summary-table-wrap">
            <table class="summary-table">
              <thead>
                <tr>
                  <th class="col-name">
                    {{ t("Boss") }}
                  </th>
                  <th>{{ t("存活时间") }}</th>
                  <th v-if="bossRows.some(row => row.isDungeon)">
                    {{ t("次数") }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in bossRows" :key="`boss-${row.id}`">
                  <td class="col-name">
                    <span class="monster-title">
                      <ToolItemIcon :hrid="row.id" :size="18" />
                      <span>{{ monsterLabel(row.id) }}</span>
                    </span>
                  </td>
                  <td>{{ row.valueText }}</td>
                  <td v-if="row.isDungeon">
                    {{ row.extra }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section v-if="outcome && experienceRows.length > 0" class="tool-card" :class="{ 'is-collapsed': collapsed.expDetail }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("经验明细") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.expDetail }"
                :aria-expanded="!collapsed.expDetail"
                :title="collapsed.expDetail ? t('展开') : t('折叠')"
                @click="toggleCard('expDetail')"
              />
            </h2>
          </div>

          <div class="summary-table-wrap">
            <table class="summary-table">
              <thead>
                <tr>
                  <th class="col-name">
                    {{ t("技能") }}
                  </th>
                  <th>{{ t("总经验") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in experienceRows" :key="`exp-${row.label}`">
                  <td class="col-name">
                    {{ row.label }}
                  </td>
                  <td>{{ Format.number(row.value) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        </template>

        <template v-if="activeResultTab === 'events'">
        <section v-if="outcome" class="tool-card" :class="{ 'is-collapsed': collapsed.wipe }">
          <div class="tool-card-head">
            <h2 class="tool-card-title">
              {{ t("团灭事件") }}
              <button
                type="button"
                class="card-toggle"
                :class="{ 'is-collapsed': collapsed.wipe }"
                :aria-expanded="!collapsed.wipe"
                :title="collapsed.wipe ? t('展开') : t('折叠')"
                @click="toggleCard('wipe')"
              />
            </h2>
          </div>

          <p v-if="!outcome.wipeEventsCaptured" class="combat-note">
            {{ t("多轮模拟不记录战斗日志，请用单轮运行回放战斗事件") }}
          </p>
          <p v-else-if="wipeEvents.length === 0" class="combat-note">
            {{ t("未检测到团灭事件") }}
          </p>
          <template v-else>
            <div class="wipe-picker">
              <label class="tool-field">
                <span class="tool-label">{{ t("事件") }}</span>
                <ToolSelect v-model="selectedWipeIndex" :options="wipeEventOptions" />
              </label>
              <div class="wipe-meta">
                <span>{{ t("波次") }}: {{ activeWipeEvent?.wave ?? "?" }}</span>
                <span>{{ t("模拟时间") }}: {{ formatNsSeconds(activeWipeEvent?.simulationTime || 0) }}s</span>
                <span>{{ t("日志") }}: {{ wipeLogs.length }}</span>
              </div>
            </div>

            <div class="summary-table-wrap">
              <table class="summary-table is-logs">
                <thead>
                  <tr>
                    <th>{{ t("时间(s)") }}</th>
                    <th>{{ t("波次") }}</th>
                    <th>{{ t("来源") }}</th>
                    <th>{{ t("技能") }}</th>
                    <th>{{ t("目标") }}</th>
                    <th>{{ t("伤害") }}</th>
                    <th>HP</th>
                    <th>{{ t("暴击") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(log, index) in wipeLogs" :key="`wipe-log-${index}`">
                    <td>{{ formatNsSeconds(log.time) }}</td>
                    <td>{{ log.wave ?? "-" }}</td>
                    <td>{{ logSource(log) }}</td>
                    <td>{{ abilityLabel(log.ability || "") }}</td>
                    <td>{{ monsterLabel(log.target || "") }}</td>
                    <td :class="{ 'is-crit': log.isCrit }">
                      {{ Format.number(log.damage || 0) }}
                    </td>
                    <td>{{ Format.number(log.beforeHp || 0) }} → {{ Format.number(log.afterHp || 0) }}</td>
                    <td>{{ log.isCrit ? t("是") : t("否") }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </section>
        </template>
      </div>
    </div>

    <section class="tool-card" :class="{ 'is-collapsed': collapsed.pricing }">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("定价设置") }}
          <HelpTip :text="t('#定价设置说明')" />
          <button
            type="button"
            class="card-toggle"
            :class="{ 'is-collapsed': collapsed.pricing }"
            :aria-expanded="!collapsed.pricing"
            :title="collapsed.pricing ? t('展开') : t('折叠')"
            @click="toggleCard('pricing')"
          />
        </h2>
      </div>

      <div class="filter-bar">
        <label class="tool-field">
          <span class="tool-label">{{ t("卖出价格") }}</span>
          <ToolSelect v-model="dropModeProxy" :options="dropModeOptions" />
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("消耗品价格") }}</span>
          <ToolSelect v-model="consumableModeProxy" :options="consumableModeOptions" />
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("收益税") }}</span>
          <ToolSelect v-model="taxModeProxy" :options="taxModeOptions" />
        </label>

        <label class="tool-field">
          <span class="tool-label">{{ t("不可交易物估值") }}</span>
          <ToolSelect v-model="valuationProxy" :options="onOffOptions" />
        </label>
      </div>
    </section>

    <section class="tool-card" :class="{ 'is-collapsed': collapsed.boosters }">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("角色加成覆盖") }}
          <HelpTip :text="t('改动过的条目会覆盖快照等级，留空则沿用快照')" />
          <button
            type="button"
            class="card-toggle"
            :class="{ 'is-collapsed': collapsed.boosters }"
            :aria-expanded="!collapsed.boosters"
            :title="collapsed.boosters ? t('展开') : t('折叠')"
            @click="toggleCard('boosters')"
          />
        </h2>
        <button type="button" class="tool-btn is-ghost" @click="clearBoosterOverrides">
          {{ t("重置覆盖") }}
        </button>
      </div>

      <div class="booster-grid">
        <div class="booster-block">
          <h3 class="stat-section-title">
            {{ t("公会神殿") }}
          </h3>
          <div v-if="guildBuffOptions.length === 0" class="combat-note">
            {{ t("无数据") }}
          </div>
          <div v-else class="booster-list">
            <label
              v-for="buff in guildBuffOptions"
              :key="buff.hrid"
              class="booster-item"
              :class="{ 'is-overridden': isBoosterOverridden('guild', buff.hrid) }"
            >
              <span class="booster-name">
                <ToolItemIcon :hrid="buff.labelHrid" :size="16" />
                <span class="scroll-name">{{ boosterLabel(buff) }}</span>
              </span>
              <input
                class="tool-input is-sm booster-input"
                type="number"
                min="0"
                :max="buff.maxLevel"
                step="1"
                :value="boosterLevelOf('guild', buff.hrid)"
                @input="setBoosterLevel('guild', buff.hrid, $event, buff.maxLevel)"
              >
            </label>
          </div>
        </div>

        <div class="booster-block">
          <h3 class="stat-section-title">
            {{ t("房屋房间") }}
          </h3>
          <div v-if="houseRoomOptions.length === 0" class="combat-note">
            {{ t("无数据") }}
          </div>
          <div v-else class="booster-list">
            <label
              v-for="room in houseRoomOptions"
              :key="room.hrid"
              class="booster-item"
              :class="{ 'is-overridden': isBoosterOverridden('room', room.hrid) }"
            >
              <span class="booster-name">
                <ToolItemIcon :hrid="room.hrid" :size="16" />
                <span class="scroll-name">{{ boosterLabel(room) }}</span>
              </span>
              <input
                class="tool-input is-sm booster-input"
                type="number"
                min="0"
                :max="room.maxLevel"
                step="1"
                :value="boosterLevelOf('room', room.hrid)"
                @input="setBoosterLevel('room', room.hrid, $event, room.maxLevel)"
              >
            </label>
          </div>
        </div>
      </div>

      <div class="booster-block is-wide achievement-block">
        <h3 class="stat-section-title">
          {{ t("成就") }}
        </h3>
        <div v-if="achievementTiers.length === 0" class="combat-note">
          {{ t("无数据") }}
        </div>
        <template v-else>
          <div v-for="tier in achievementTiers" :key="tier.tierHrid" class="achievement-tier">
          <div class="achievement-tier-head">
            <span class="achievement-tier-name">{{ t(tier.tierHrid) === tier.tierHrid ? t(tier.tierName) : t(tier.tierHrid) }}</span>
            <span class="achievement-count">{{ achievementCheckedCount(tier) }}/{{ tier.details.length }}</span>
            <button type="button" class="tool-btn is-ghost" @click="setTierAchievements(tier, true)">
              {{ t("全选") }}
            </button>
            <button type="button" class="tool-btn is-ghost" @click="setTierAchievements(tier, false)">
              {{ t("清空") }}
            </button>
          </div>
          <div class="achievement-grid">
            <label v-for="detail in tier.details" :key="detail.hrid" class="achievement-item">
              <input
                type="checkbox"
                class="scroll-check"
                :checked="isAchievementOn(detail.hrid)"
                @change="toggleAchievement(detail.hrid)"
              >
              <ToolItemIcon :hrid="detail.hrid" :size="14" />
              <span class="scroll-name">{{ t(detail.name) }}</span>
            </label>
          </div>
        </div>
        </template>
      </div>
    </section>

    <section class="tool-card" :class="{ 'is-collapsed': collapsed.levels }">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("等级") }}
          <HelpTip :text="t('#等级说明')" />
          <button
            type="button"
            class="card-toggle"
            :class="{ 'is-collapsed': collapsed.levels }"
            :aria-expanded="!collapsed.levels"
            :title="collapsed.levels ? t('展开') : t('折叠')"
            @click="toggleCard('levels')"
          />
        </h2>
        <button type="button" class="tool-btn is-ghost" :disabled="!hasLevelOverrides" @click="resetLevelOverrides">
          {{ t("重置覆盖") }}
        </button>
      </div>

      <div class="level-grid">
        <label class="tool-field level-combat">
          <span class="tool-label">{{ t("战斗等级") }}</span>
          <input class="tool-input is-num" type="text" readonly :value="combatLevelLabel">
        </label>
        <label
          v-for="key in levelKeys"
          :key="key"
          class="tool-field"
          :class="{ 'is-overridden': isLevelOverridden(key) }"
        >
          <span class="tool-label">{{ levelLabel(key) }}</span>
          <input
            class="tool-input is-num"
            type="number"
            min="1"
            max="400"
            :value="effectiveLevels[key]"
            :aria-label="levelLabel(key)"
            @change="setLevel(key, $event)"
          >
        </label>
      </div>

      <div v-if="levelEtaCards.length > 0" class="level-eta-grid">
        <article
          v-for="card in levelEtaCards"
          :key="card.skillKey"
          class="level-eta-card"
          :class="`is-${card.tone}`"
        >
          <h3 class="level-eta-title">
            {{ card.title }}
          </h3>
          <div v-if="card.details" class="level-eta-details">
            <span>{{ t("总经验") }}</span>
            <strong>{{ card.details.totalExperience }}</strong>
            <span>{{ t("所需经验") }}</span>
            <strong>{{ card.details.requiredExperience }}</strong>
            <span>{{ t("所需时间") }}</span>
            <strong>{{ card.details.requiredTime }}</strong>
            <span>{{ t("完成时间") }}</span>
            <strong>{{ card.details.completionTime }}</strong>
          </div>
          <p v-else class="level-eta-message">
            {{ card.message }}
          </p>
        </article>
      </div>
    </section>

    <section class="tool-card" :class="{ 'is-collapsed': collapsed.equipment }">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("装备") }}
          <HelpTip :text="t('#装备说明')" />
          <button
            type="button"
            class="card-toggle"
            :class="{ 'is-collapsed': collapsed.equipment }"
            :aria-expanded="!collapsed.equipment"
            :title="collapsed.equipment ? t('展开') : t('折叠')"
            @click="toggleCard('equipment')"
          />
        </h2>
        <button type="button" class="tool-btn is-ghost" :disabled="!hasEquipmentOverrides" @click="resetEquipmentOverrides">
          {{ t("重置覆盖") }}
        </button>
      </div>

      <div class="equipment-grid">
        <div
          v-for="slot in equipmentSlots"
          :key="slot"
          class="equipment-slot"
          :class="{ 'is-overridden': isEquipmentOverridden(slot) }"
        >
          <span class="tool-label">{{ equipmentSlotLabel(slot) }}</span>
          <div class="equipment-row">
            <ToolCombobox
              :model-value="effectiveEquipment[slot]?.itemHrid || ''"
              :options="equipmentOptionsBySlot[slot] || []"
              :placeholder="t('搜索装备')"
              :empty-text="t('无匹配结果')"
              :more-text="t('继续输入以缩小范围')"
              :aria-label="equipmentSlotLabel(slot)"
              @update:model-value="setEquipmentItem(slot, $event)"
            />
            <input
              class="tool-input is-num equipment-enhance"
              type="number"
              min="0"
              max="20"
              :value="effectiveEquipment[slot]?.enhancementLevel ?? 0"
              :title="t('强化等级')"
              :aria-label="`${equipmentSlotLabel(slot)} ${t('强化等级')}`"
              @change="setEquipmentEnhancement(slot, $event)"
            >
          </div>
        </div>
      </div>
    </section>

    <section class="tool-card" :class="{ 'is-collapsed': collapsed.loadout }">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("配装与技能") }}
          <HelpTip :text="t('#配装说明')" />
          <button
            type="button"
            class="card-toggle"
            :class="{ 'is-collapsed': collapsed.loadout }"
            :aria-expanded="!collapsed.loadout"
            :title="collapsed.loadout ? t('展开') : t('折叠')"
            @click="toggleCard('loadout')"
          />
        </h2>
        <button type="button" class="tool-btn is-ghost" @click="resetLoadout">
          {{ t("恢复快照配置") }}
        </button>
      </div>

      <div class="loadout-bar">
        <label class="tool-field">
          <span class="tool-label">{{ t("游戏内配装") }}</span>
          <ToolSelect
            :model-value="params.loadoutId"
            :options="loadoutSelectOptions"
            @update:model-value="setLoadoutId"
          />
        </label>
      </div>

      <p class="combat-note">
        {{ t("应用配装会整体覆盖装备、食物、饮品、技能与触发器；下方可继续微调") }}
      </p>

      <div v-if="loadoutDraft" class="loadout-grid">
        <div class="loadout-block">
          <h3 class="stat-section-title">
            {{ t("食物") }}
          </h3>
          <label v-for="index in 3" :key="`food-${index}`" class="tool-field">
            <span class="tool-label">{{ t("食物 {0}", [index]) }}</span>
            <ToolSelect
              :model-value="loadoutDraft.food[index - 1]"
              :options="loadoutFoodOptions"
              @update:model-value="setLoadoutFood(index - 1, $event)"
            />
          </label>
        </div>

        <div class="loadout-block">
          <h3 class="stat-section-title">
            {{ t("饮品") }}
          </h3>
          <label v-for="index in 3" :key="`drink-${index}`" class="tool-field">
            <span class="tool-label">{{ t("饮品 {0}", [index]) }}</span>
            <ToolSelect
              :model-value="loadoutDraft.drinks[index - 1]"
              :options="loadoutDrinkOptions"
              @update:model-value="setLoadoutDrink(index - 1, $event)"
            />
          </label>
        </div>

        <div class="loadout-block is-wide">
          <h3 class="stat-section-title">
            {{ t("技能") }}
          </h3>
          <div v-for="index in 5" :key="`ability-${index}`" class="loadout-ability-row">
            <span class="loadout-slot-label">{{ t("技能槽 {0}", [index]) }}</span>
            <ToolSelect
              :model-value="loadoutDraft.abilities[index - 1]?.abilityHrid || ''"
              :options="loadoutAbilityOptionsForSlot(index - 1)"
              @update:model-value="setLoadoutAbility(index - 1, $event)"
            />
            <label class="tool-field loadout-level">
              <span class="tool-label">{{ t("Lv") }}</span>
              <input
                class="tool-input is-sm"
                type="number"
                min="1"
                max="400"
                :value="loadoutDraft.abilities[index - 1]?.level || 1"
                @change="setLoadoutAbilityLevel(index - 1, $event)"
              >
            </label>
          </div>
        </div>
      </div>
      <p v-else class="combat-note">
        {{ t("无数据") }}
      </p>
    </section>

    <section class="tool-card" :class="{ 'is-collapsed': collapsed.triggers }">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("触发器") }}
          <HelpTip :text="t('#触发器说明')" />
          <button
            type="button"
            class="card-toggle"
            :class="{ 'is-collapsed': collapsed.triggers }"
            :aria-expanded="!collapsed.triggers"
            :title="collapsed.triggers ? t('展开') : t('折叠')"
            @click="toggleCard('triggers')"
          />
        </h2>
        <button type="button" class="tool-btn is-ghost" @click="clearTriggerOverrides">
          {{ t("清除触发器覆盖") }}
        </button>
      </div>

      <p v-if="triggerTargets.length === 0" class="combat-note">
        {{ t("当前角色快照没有可编辑的触发目标") }}
      </p>
      <div v-else class="trigger-list">
        <div v-for="target in triggerTargets" :key="target.hrid" class="trigger-target">
          <div class="trigger-target-head">
            <span class="trigger-kind">{{ triggerKindLabel(target.kind) }}</span>
            <span class="trigger-name">{{ triggerTargetName(target) }}</span>
            <span class="trigger-state" :class="`is-${triggerTargetState(target.hrid)}`">
              {{ triggerStateLabel(target.hrid) }}
            </span>
            <span class="trigger-rule-count">{{ effectiveTriggerRules(target.hrid).length }}/{{ triggerMaxRules }}</span>
            <button type="button" class="tool-btn is-ghost" @click="toggleTriggerTarget(target.hrid)">
              {{ expandedTriggerTargets[target.hrid] ? t("收起") : t("编辑") }}
            </button>
          </div>

          <div v-if="expandedTriggerTargets[target.hrid]" class="trigger-editor">
            <p class="combat-note">
              {{ t("每行都需选好依赖、条件与比较符；未填完的规则不会生效") }}
            </p>
            <div v-for="(rule, index) in effectiveTriggerRules(target.hrid)" :key="index" class="trigger-rule">
              <span class="trigger-rule-index">{{ t("条件 {0}", [index + 1]) }}</span>
              <label class="tool-field">
                <span class="tool-label">{{ t("依赖") }}</span>
                <ToolSelect
                  :model-value="rule.dependencyHrid"
                  :options="triggerDependencySelectOptions"
                  @update:model-value="setTriggerDependency(target.hrid, index, $event)"
                />
              </label>
              <label class="tool-field">
                <span class="tool-label">{{ t("条件") }}</span>
                <ToolSelect
                  :model-value="rule.conditionHrid"
                  :options="triggerConditionOptions(rule.dependencyHrid)"
                  :disabled="!rule.dependencyHrid"
                  @update:model-value="setTriggerCondition(target.hrid, index, $event)"
                />
              </label>
              <label class="tool-field">
                <span class="tool-label">{{ t("比较符") }}</span>
                <ToolSelect
                  :model-value="rule.comparatorHrid"
                  :options="triggerComparatorOptions(rule.conditionHrid)"
                  :disabled="!rule.conditionHrid"
                  @update:model-value="setTriggerComparator(target.hrid, index, $event)"
                />
              </label>
              <label class="tool-field">
                <span class="tool-label">{{ t("数值") }}</span>
                <input
                  class="tool-input is-sm"
                  type="number"
                  step="any"
                  :disabled="!triggerValueRequired(rule.comparatorHrid)"
                  :value="rule.value"
                  @input="setTriggerValue(target.hrid, index, $event)"
                >
              </label>
              <button type="button" class="tool-btn is-ghost trigger-rule-remove" @click="removeTriggerRule(target.hrid, index)">
                {{ t("删除") }}
              </button>
            </div>

            <p v-if="effectiveTriggerRules(target.hrid).length === 0" class="combat-note">
              {{ t("无触发") }}
            </p>

            <div class="trigger-actions">
              <button
                type="button"
                class="tool-btn is-ghost"
                :disabled="effectiveTriggerRules(target.hrid).length >= triggerMaxRules"
                @click="addTriggerRule(target.hrid)"
              >
                {{ t("添加条件") }}
              </button>
              <button type="button" class="tool-btn is-ghost" @click="resetTriggerTarget(target.hrid)">
                {{ t("恢复默认") }}
              </button>
              <button type="button" class="tool-btn is-ghost" @click="disableTriggerTarget(target.hrid)">
                {{ t("无触发") }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="tool-card" :class="{ 'is-collapsed': collapsed.presets }">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("参数存档") }}
          <HelpTip :text="t('#参数存档说明')" />
          <button
            type="button"
            class="card-toggle"
            :class="{ 'is-collapsed': collapsed.presets }"
            :aria-expanded="!collapsed.presets"
            :title="collapsed.presets ? t('展开') : t('折叠')"
            @click="toggleCard('presets')"
          />
        </h2>
      </div>

      <div class="preset-bar">
        <input v-model="presetName" class="tool-input" type="text" :placeholder="t('存档名称')">
        <button type="button" class="tool-btn is-ghost" @click="savePreset">
          {{ t("保存当前参数") }}
        </button>
        <button type="button" class="tool-btn is-ghost" @click="exportPresetFile">
          {{ t("导出 JSON") }}
        </button>
        <button type="button" class="tool-btn is-ghost" @click="pickPresetFile">
          {{ t("导入 JSON") }}
        </button>
        <input
          ref="presetFileInput"
          class="preset-file"
          type="file"
          accept="application/json,.json"
          @change="onPresetFileChange"
        >
      </div>
      <p v-if="presetMessage" class="combat-note">
        {{ presetMessage }}
      </p>

      <p v-if="presets.length === 0" class="combat-note">
        {{ t("暂无存档") }}
      </p>
      <div v-else class="preset-list">
        <div v-for="preset in presets" :key="preset.id" class="preset-item">
          <span class="preset-name">{{ preset.name }}</span>
          <span class="preset-time">{{ presetTimeLabel(preset.savedAt) }}</span>
          <button type="button" class="tool-btn is-ghost" @click="applyPreset(preset)">
            {{ t("应用") }}
          </button>
          <button type="button" class="tool-btn is-ghost" @click="removePreset(preset.id)">
            {{ t("删除") }}
          </button>
        </div>
      </div>
    </section>

    <section class="tool-card" :class="{ 'is-collapsed': collapsed.attributes }">
      <div class="tool-card-head">
        <h2 class="tool-card-title">
          {{ t("战斗属性") }}
          <button
            type="button"
            class="card-toggle"
            :class="{ 'is-collapsed': collapsed.attributes }"
            :aria-expanded="!collapsed.attributes"
            :title="collapsed.attributes ? t('展开') : t('折叠')"
            @click="toggleCard('attributes')"
          />
        </h2>
        <span v-if="previewLoading" class="tool-tag">
          {{ t("刷新中") }}
        </span>
      </div>

      <p class="combat-note">
        {{ t("基于当前角色快照与配置实时计算") }}
      </p>
      <p v-if="previewError" class="load-error">
        {{ t("属性加载失败") }}：{{ previewError }}
      </p>
      <p v-else-if="previewSections.length === 0" class="combat-note">
        {{ previewLoading ? t("刷新中") : t("无数据") }}
      </p>
      <div v-else class="stat-sections">
        <div v-for="section in previewSections" :key="section.key" class="stat-section">
          <h3 class="stat-section-title">
            {{ t(section.title) }}
          </h3>
          <div class="stat-grid">
            <div v-for="row in section.rows" :key="row.key" class="stat-item">
              <span class="stat-name">{{ statLabel(row) }}</span>
              <strong class="stat-value">{{ statValue(row) }}</strong>
            </div>
          </div>
        </div>
      </div>
    </section>

  </div>
</template>

<style scoped>
.filter-bar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px 14px;
  align-items: end;
}

.filter-bar .tool-label {
  font-size: 12px;
  letter-spacing: 0.08em;
  white-space: nowrap;
}

.filter-bar .tool-field {
  min-width: 0;
}

.field-actions {
  align-self: end;
}

.field-actions .combat-actions {
  justify-content: flex-end;
}

/* 折叠：收起后只保留标题行；折叠按钮为纯 CSS 箭头，避免额外图标依赖 */
.tool-card.is-collapsed > :not(.tool-card-head) {
  display: none;
}

.tool-card.is-collapsed > .tool-card-head {
  margin-bottom: 0;
}

.card-toggle {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: color-mix(in srgb, var(--text) 3%, transparent);
  color: var(--text-3);
  cursor: pointer;
  transition: color 0.18s var(--ease), background 0.18s var(--ease), border-color 0.18s var(--ease);
}

.card-toggle::before {
  width: 6px;
  height: 6px;
  border-right: 1.6px solid currentColor;
  border-bottom: 1.6px solid currentColor;
  content: "";
  transform: translateY(1px) rotate(-135deg);
  transition: transform 0.18s var(--ease);
}

.card-toggle.is-collapsed::before {
  transform: translateY(-1px) rotate(45deg);
}

.card-toggle:hover {
  border-color: color-mix(in srgb, var(--brass) 42%, transparent);
  background: color-mix(in srgb, var(--brass) 12%, transparent);
  color: var(--brass);
}

/* 结果区整体：折叠后只留一行区头 */
.result-region {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.result-region-head {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}

.result-region-label {
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.result-region-body {
  display: flex;
  flex-direction: column;
  gap: clamp(16px, 2vw, 24px);
}

.batch-head-actions {
  display: flex;
  gap: 10px;
  align-items: center;
}

.batch-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 20px;
  margin-bottom: 10px;
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 11.5px;
  letter-spacing: 0.04em;
}

.batch-stats strong {
  margin-left: 4px;
  color: var(--text);
  font-weight: 600;
}

.metric-list {
  display: grid;
  gap: 6px;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
}

.metric-row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 7px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: color-mix(in srgb, var(--text) 2%, transparent);
}

.metric-name {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  min-width: 0;
  overflow: hidden;
  color: var(--text-2);
  font-size: 12.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.metric-name > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 怪物名称：图标与文字同一基线 */
.monster-title {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
}

.metric-value {
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}

.metric-row.is-muted .metric-name {
  color: var(--text-3);
}

.chart-grid {
  display: grid;
  gap: 14px;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
}

.chart-block {
  min-width: 0;
}

.chart-plot {
  display: flex;
  gap: 6px;
  align-items: stretch;
}

.chart-axis {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 2px 0 4px;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-3);
  text-align: right;
}

.chart-grid-line {
  stroke: color-mix(in srgb, var(--text) 12%, transparent);
  stroke-width: 1;
  stroke-dasharray: 2 3;
  vector-effect: non-scaling-stroke;
}

.chart-canvas {
  display: block;
  flex: 1;
  min-width: 0;
  width: 100%;
  height: 180px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: color-mix(in srgb, var(--text) 2%, transparent);
}

.chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 8px;
  color: var(--text-2);
  font-size: 11.5px;
}

.chart-legend-item {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

.chart-legend-item i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.result-tabs {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  align-self: flex-start;
  padding: 4px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: color-mix(in srgb, var(--text) 3%, transparent);
}

.result-tab {
  padding: 7px 18px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 999px;
  transition: background 0.18s ease, color 0.18s ease;
}

.result-tab:hover {
  color: var(--text);
  background: color-mix(in srgb, var(--text) 6%, transparent);
}

.result-tab.is-active {
  color: #1c1a16;
  background: linear-gradient(150deg, #e9c98f, var(--brass, #d7b46a));
  box-shadow: 0 4px 14px rgba(215, 180, 106, 0.18);
}

.field-zone {
  grid-column: span 2;
}

.combat-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.combat-note {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--tool-text-muted, #8a8f98);
}

.combat-import-prompt {
  margin-top: 14px;
}

.labyrinth-extra {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px dashed var(--tool-border, #2a2f3a);
}

/* 卷轴细项与区域勾选：与迷宫附加区同一条分隔线风格 */
.scroll-extra,
.batch-zones {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px dashed var(--tool-border, #2a2f3a);
}

.scroll-extra-head {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}

.scroll-grid,
.zone-grid {
  display: grid;
  gap: 8px;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
}

.scroll-item,
.zone-item {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  padding: 6px 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  cursor: pointer;
}

.scroll-check {
  flex: none;
  width: 14px;
  height: 14px;
  accent-color: var(--brass);
  cursor: pointer;
}

.scroll-name {
  overflow: hidden;
  color: var(--text-2);
  font-size: 12.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scroll-qty {
  width: 72px;
  margin-left: auto;
  text-align: right;
}

/* 公会神殿 / 房屋房间等级覆盖 */
.booster-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
}

.booster-block {
  min-width: 0;
}

.booster-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 320px;
  overflow-y: auto;
}

.booster-item {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding: 5px 10px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: color-mix(in srgb, var(--text) 2%, transparent);
}

.booster-name {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  min-width: 0;
}

.booster-item.is-overridden {
  border-color: color-mix(in srgb, var(--brass) 45%, transparent);
  background: color-mix(in srgb, var(--brass) 8%, transparent);
}

.booster-input {
  width: 64px;
  margin-left: auto;
  text-align: right;
}

/* 等级面板 */
.level-grid {
  display: grid;
  gap: 8px 12px;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.level-grid .tool-field {
  min-width: 0;
  padding: 6px 8px 8px;
  border: 1px solid transparent;
  border-radius: 9px;
}

.level-grid .tool-field.is-overridden {
  border-color: color-mix(in srgb, var(--brass) 45%, transparent);
  background: color-mix(in srgb, var(--brass) 8%, transparent);
}

.level-grid .tool-label {
  font-family: var(--font-ui);
  font-size: 12px;
  letter-spacing: 0.06em;
}

.level-eta-grid {
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  margin-top: 12px;
}

.level-eta-card {
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: color-mix(in srgb, var(--text) 2%, transparent);
}

.level-eta-card.is-success {
  border-color: color-mix(in srgb, #4ec07d 45%, transparent);
  background: color-mix(in srgb, #4ec07d 8%, transparent);
}

.level-eta-card.is-primary {
  border-color: color-mix(in srgb, var(--brass) 45%, transparent);
  background: color-mix(in srgb, var(--brass) 8%, transparent);
}

.level-eta-title {
  margin: 0 0 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text);
}

.level-eta-card.is-success .level-eta-title {
  color: #4ec07d;
}

.level-eta-card.is-primary .level-eta-title {
  color: var(--brass);
}

.level-eta-details {
  display: grid;
  gap: 4px 10px;
  grid-template-columns: auto minmax(0, 1fr);
  font-size: 12px;
}

.level-eta-details span {
  color: var(--text-3);
}

.level-eta-details strong {
  font-weight: 500;
  color: var(--text);
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.level-eta-message {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-2);
}

/* 装备面板 */
.equipment-grid {
  display: grid;
  gap: 10px 14px;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.equipment-slot {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 8px 10px 10px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: color-mix(in srgb, var(--text) 2%, transparent);
}

.equipment-slot.is-overridden {
  border-color: color-mix(in srgb, var(--brass) 45%, transparent);
  background: color-mix(in srgb, var(--brass) 8%, transparent);
}

.equipment-slot .tool-label {
  font-family: var(--font-ui);
  font-size: 12px;
  letter-spacing: 0.06em;
}

.equipment-row {
  display: grid;
  gap: 8px;
  grid-template-columns: minmax(0, 1fr) 68px;
  align-items: center;
}

.equipment-enhance {
  text-align: right;
}

@media (max-width: 960px) {
  .level-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .equipment-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .level-grid,
  .equipment-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.achievement-block {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px dashed var(--tool-border, #2a2f3a);
}

.achievement-tier + .achievement-tier {
  margin-top: 12px;
}

.achievement-tier-head {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 8px;
}

.achievement-tier-name {
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
}

.achievement-count {
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 11.5px;
}

.achievement-grid {
  display: grid;
  gap: 6px;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
}

.achievement-item {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  padding: 5px 10px;
  border: 1px solid var(--line);
  border-radius: 9px;
  cursor: pointer;
}

.trigger-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.loadout-bar {
  display: grid;
  grid-template-columns: minmax(0, 320px);
  gap: 12px;
  margin-bottom: 10px;
}

.loadout-grid {
  display: grid;
  gap: 14px 18px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-top: 10px;
}

.loadout-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.loadout-block.is-wide {
  grid-column: 1 / -1;
}

.loadout-ability-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr) 96px;
  gap: 10px;
  align-items: end;
}

.loadout-slot-label {
  align-self: center;
  color: var(--text-2);
  font-size: 12px;
  white-space: nowrap;
}

.loadout-level {
  min-width: 0;
}

.preset-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  margin-bottom: 10px;
}

.preset-bar .tool-input {
  flex: 1 1 200px;
  min-width: 0;
}

.preset-file {
  display: none;
}

.preset-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.preset-item {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  padding: 6px 12px;
  border: 1px solid var(--line);
  border-radius: 9px;
}

.preset-name {
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
}

.preset-time {
  flex: 1;
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 11.5px;
}

@media (max-width: 900px) {
  .loadout-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .loadout-ability-row {
    grid-template-columns: minmax(0, 1fr) 96px;
  }

  .loadout-slot-label {
    grid-column: 1 / -1;
  }
}

.trigger-target {
  border: 1px solid var(--line);
  border-radius: 10px;
  background: color-mix(in srgb, var(--text) 2%, transparent);
}

.trigger-target-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 8px 12px;
}

.trigger-kind {
  padding: 1px 7px;
  border: 1px solid color-mix(in srgb, var(--brass) 45%, transparent);
  border-radius: 999px;
  color: var(--brass);
  font-size: 11px;
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.trigger-name {
  min-width: 0;
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
}

.trigger-state {
  padding: 1px 8px;
  border: 1px solid var(--line);
  border-radius: 999px;
  color: var(--text-2);
  font-size: 11px;
  white-space: nowrap;
}

.trigger-state.is-custom {
  border-color: color-mix(in srgb, var(--brass) 45%, transparent);
  color: var(--brass);
}

.trigger-state.is-disabled {
  opacity: 0.75;
}

.trigger-rule-count {
  margin-left: auto;
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 11.5px;
}

.trigger-editor {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 0 12px 12px;
  border-top: 1px dashed var(--tool-border, #2a2f3a);
}

.trigger-rule {
  display: grid;
  gap: 8px 10px;
  grid-template-columns: 72px repeat(3, minmax(0, 1fr)) 88px 58px;
  align-items: end;
  padding-top: 10px;
}

.trigger-rule-index {
  align-self: center;
  color: var(--text-3);
  font-size: 12px;
  white-space: nowrap;
}

.trigger-rule-remove {
  align-self: end;
  justify-self: end;
}

.trigger-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

@media (max-width: 900px) {
  .trigger-rule {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .trigger-rule-index {
    grid-column: 1 / -1;
  }
}

.labyrinth-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.labyrinth-grid {
  display: grid;
  gap: 10px;
}

.labyrinth-grid.is-three {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.labyrinth-grid.is-five {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}

.labyrinth-grid .tool-field {
  min-width: 0;
}

.summary-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--tool-border, #2a2f3a);
  border-radius: 10px;
}

.summary-table {
  width: 100%;
  font-size: 13px;
  border-collapse: separate;
  border-spacing: 0;
}

.summary-table th {
  padding: 8px 12px;
  font-weight: 600;
  color: var(--tool-text-muted, #8a8f98);
  text-align: left;
  white-space: nowrap;
  background: color-mix(in srgb, var(--text) 4%, transparent);
  border-bottom: 1px solid var(--tool-border, #2a2f3a);
}

.summary-table td {
  padding: 9px 12px;
  border-bottom: 1px solid color-mix(in srgb, var(--tool-border, #2a2f3a) 65%, transparent);
  white-space: nowrap;
}

.summary-table tbody tr:nth-child(even) {
  background: color-mix(in srgb, var(--text) 1.6%, transparent);
}

.summary-table tbody tr:hover {
  background: color-mix(in srgb, var(--brass, #d7b46a) 7%, transparent);
}

.summary-table tbody tr:last-child td {
  border-bottom: none;
}

.summary-table:not(.is-logs) th:not(.col-name),
.summary-table:not(.is-logs) td:not(.col-name) {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.summary-table .col-name {
  width: 40%;
}

.item-cell {
  display: flex;
  gap: 8px;
  align-items: center;
  white-space: normal;
}

.party-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--tool-border, #2a2f3a);
}

.party-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.party-count {
  font-size: 12px;
  color: var(--tool-text-muted, #8a8f98);
}

/* .tool-label 默认 space-between，这里带问号需保持标题与问号紧贴 */
.party-label {
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: 6px;
}

.party-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.party-item {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 4px 8px;
  font-size: 13px;
  border: 1px solid var(--tool-border, #2a2f3a);
  border-radius: 8px;
}

.party-member {
  display: grid;
  gap: 8px;
}

.party-badge {
  padding: 1px 6px;
  font-size: 11px;
  line-height: 1.6;
  color: var(--brass, #c9a227);
  border: 1px solid currentColor;
  border-radius: 999px;
}

.party-item .party-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.party-loadout-grid {
  padding: 10px;
  border: 1px solid var(--tool-border, #2a2f3a);
  border-radius: 8px;
}

.party-loadout-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

.party-add {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.party-add .tool-textarea {
  flex: 1;
  min-width: 0;
}

.summary-head-actions {
  display: flex;
  gap: 10px;
  align-items: center;
}

.player-select {
  min-width: 150px;
}

.summary-row {
  cursor: pointer;
}

.summary-row.is-active td {
  background: rgba(215, 180, 106, 0.08);
}

.wipe-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: flex-end;
  margin-bottom: 10px;
}

.wipe-picker .tool-field {
  min-width: 260px;
}

.wipe-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  padding: 6px 0;
  font-size: 13px;
  color: var(--tool-text-muted, #8a8f98);
}

.summary-table td.is-crit {
  font-weight: 600;
  color: var(--tool-accent, #d7b46a);
}

.damage-detail {
  margin-top: 12px;
}

.damage-detail-title {
  margin: 0 0 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--tool-text-muted, #8a8f98);
}

.summary-table td.is-total {
  font-weight: 600;
  color: var(--tool-accent, #d7b46a);
}

.resource-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.resource-block {
  min-width: 0;
}

.mana-status {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px 18px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--tool-border, #2a2f3a);
}

.stat-sections {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.stat-section-title {
  margin: 0 0 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--tool-text-muted, #8a8f98);
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2px 18px;
}

.stat-item {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  padding: 5px 0;
  font-size: 13px;
  border-bottom: 1px dashed var(--tool-border, #2a2f3a);
}

.stat-name {
  color: var(--tool-text-muted, #8a8f98);
}

.stat-value {
  font-weight: 600;
  white-space: nowrap;
}

.detail-cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.detail-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  background: var(--tool-surface-2, rgba(255, 255, 255, 0.03));
  border: 1px solid var(--tool-border, #2a2f3a);
  border-radius: 8px;
}

.detail-label {
  font-size: 12px;
  color: var(--tool-text-muted, #8a8f98);
}

.detail-value {
  font-size: 17px;
  font-weight: 600;
  line-height: 1.3;
}

.detail-sub {
  font-size: 12px;
  color: var(--tool-text-muted, #8a8f98);
}

.is-up {
  color: #4ec07d;
}

.is-down {
  color: #e26a72;
}

@media (max-width: 960px) {
  .filter-bar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .detail-cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .resource-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .labyrinth-grid.is-five {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .filter-bar {
    grid-template-columns: minmax(0, 1fr);
  }

  .field-zone {
    grid-column: span 1;
  }

  .field-actions .combat-actions {
    justify-content: flex-start;
  }

  .result-tabs {
    width: 100%;
  }

  .result-tab {
    flex: 1;
    padding: 8px 10px;
  }

  .labyrinth-grid.is-three,
  .labyrinth-grid.is-five {
    grid-template-columns: minmax(0, 1fr);
  }

  .detail-cards {
    grid-template-columns: minmax(0, 1fr);
  }

  .stat-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
