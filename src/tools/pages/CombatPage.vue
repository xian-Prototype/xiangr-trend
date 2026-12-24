<script lang="ts" setup>
import type {
  CombatBatchRow,
  CombatBatchTarget,
  CombatMode,
  CombatPreviewRow,
  CombatPriceMode,
  CombatSimulationResult,
  CombatTaxMode
} from "@/tools/vendor/combatClient"
import { parseSnapshot } from "@/tools/calculator/assets"
import { useMemory } from "@/tools/composables/useMemory"
import { useGameStore } from "@/tools/stores/game"
import { getCombatRuntime } from "@/tools/vendor/load"
import {
  cancelCombatPreview,
  cancelCombatSimulation,
  previewCombatAttributes,
  runCombatBatchSimulation,
  runCombatSimulation
} from "@/tools/vendor/combatClient"
import combatStatNames from "@/tools/vendor/combat/shared/combatStatNames.json"
import { readJSON } from "@/lib/storage"
import {
  appendPartySnapshot,
  CHARACTER_IMPORTED_EVENT,
  PARTY_IMPORTED_EVENT,
  readPartySnapshots,
  removePartySnapshot
} from "@/lib/characterBridge"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolSelect from "@/tools/components/tool/ToolSelect.vue"
import HelpTip from "@/tools/components/tool/HelpTip.vue"
import * as Format from "@/tools/utils/format"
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
  simulationMinutes: 60,
  rounds: 1,
  seed: null,
  mooPass: false,
  comExp: 0,
  comDrop: 0,
  combatScrollsEnabled: false,
  dropMode: "bid",
  consumableMode: "ask",
  taxMode: "market",
  nonTradableValuation: true
}

const t = useTrans()
const gameStore = useGameStore()

const params = useMemory("combat-params", DEFAULT_PARAMS) as Ref<CombatParams>

// 旧存档缺新键时补默认值（定价/迷宫/多轮都是后加字段）
for (const [key, value] of Object.entries(DEFAULT_PARAMS)) {
  if (params.value[key as keyof CombatParams] === undefined) {
    (params.value as unknown as Record<string, unknown>)[key] = value
  }
}
params.value.labyrinthCrates = { ...DEFAULT_PARAMS.labyrinthCrates, ...(params.value.labyrinthCrates || {}) }
params.value.labyrinthUpgrades = { ...(params.value.labyrinthUpgrades || {}) }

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

function reloadSnapshotOnly() {
  snapshot.value = loadSnapshot()
}

function refreshSnapshot() {
  reloadSnapshotOnly()
  applyAutoExtra()
}

refreshSnapshot()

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
    const parsed = parseSnapshot(String(entry.text || ""))
    if (!parsed.ok) {
      continue
    }
    const payload = parsed.payload as Record<string, any>
    list.push({
      playerId: entry.playerId,
      name: String(payload?.character?.name || `Player ${entry.playerId}`),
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
  const parsed = parseSnapshot(text)
  if (!parsed.ok) {
    partyError.value = "无法解析该快照"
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
  partyError.value = ""
  rebuildPartyMembers()
}

const partySnapshots = computed(() => partyMembers.value.map(member => member.payload))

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

const actionOptions = computed(() => actionList.value.map(action => ({
  value: action.hrid,
  label: t(action.name)
})))

const labyrinthOptions = computed(() => labyrinths.value.map(entry => ({
  value: entry.hrid,
  label: t(entry.name)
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
    ...list.map(crate => ({ value: crate.hrid, label: t(crate.name) }))
  ]
}

function setCrate(kind: CrateKind, value: string) {
  params.value.labyrinthCrates[kind] = value
}

function setUpgrade(key: string, value: string) {
  params.value.labyrinthUpgrades[key] = Math.max(0, Math.floor(Number(value) || 0))
}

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
    () => params.value.combatScrollsEnabled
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
    const runtime = await getCombatRuntime()
    combatIndex.value = runtime.gameDataIndex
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
    return labyrinths.value.flatMap(entry =>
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
  return list.flatMap(zone =>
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
      snapshot: snapshot.value,
      partySnapshots: partySnapshots.value,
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
          <div v-for="member in partyMembers" :key="member.playerId" class="party-item">
            <span class="party-name">{{ member.name }}</span>
            <button type="button" class="tool-btn is-ghost" @click="removePartyMember(member.playerId)">
              {{ t("移除") }}
            </button>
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
      <p v-if="loadError" class="load-error">
        {{ t("游戏数据加载失败，请检查网络连接后重试") }}
      </p>
      <p v-else-if="runError" class="load-error">
        {{ errorText(runError) }}
      </p>
      <p v-else-if="!snapshot" class="combat-note">
        {{ t("请先在主站使用一键导入角色快照") }}
      </p>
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
            <span class="tool-tag">
              {{ batchActionName }}
            </span>
          </div>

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
                {{ monsterLabel(detail.id) }}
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
                {{ monsterLabel(detail.id) }}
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
                    {{ monsterLabel(row.id) }}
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

.labyrinth-extra {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px dashed var(--tool-border, #2a2f3a);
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
