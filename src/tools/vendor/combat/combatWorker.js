/**
 * 战斗模拟 Worker：参考实现（MWICombatSimulator）的 Rust/WASM 引擎在 Worker 中运行，
 * 避免 3.6MB 游戏数据投影与模拟主循环卡住页面。
 *
 * 协议：主线程 postMessage({ type: 'simulate', data, payload })，data 为已绑定的游戏数据快照
 * （Worker 是独立模块实例，必须自己绑一次）。payload 与参考实现 worker 的 start_simulation
 * 载荷同构：
 *   { mode, snapshot, zoneHrid, difficultyTier, labyrinthHrid, roomLevel, labyrinthCrates,
 *     labyrinthUpgrades, simulationMinutes, rounds, seed, combatScrollsEnabled, extra, pricing,
 *     priceTable }
 * 返回 { type: 'result', ... } 或 { type: 'error', message }。
 */
import { bindGameData } from '../dataBinding.js'

const NANOSECONDS_PER_SECOND = 1_000_000_000
const MAX_ROUNDS = 100

function post(type, payload) {
  self.postMessage({ type, ...payload })
}

function normalizeRounds(value) {
  const numeric = Math.floor(Number(value))
  if (!Number.isFinite(numeric)) {
    return 1
  }
  return Math.min(MAX_ROUNDS, Math.max(1, numeric))
}

/** 与参考实现 worker.js 的 pickWasmSeed 同口径：有限数直接用，否则随机采一个 */
function pickWasmSeed(seed) {
  if (Number.isFinite(Number(seed))) {
    return Number(seed) >>> 0
  }
  return (Math.random() * 0x100000000) >>> 0
}

/**
 * 页面勾选的卷轴细项覆盖快照里的配置（键存在即启用，数量 null 表示无限）；
 * 空对象表示沿用快照，不做覆盖。
 */
function applyCombatScrollOverride(playerConfigs, override) {
  if (!override || typeof override !== 'object' || Array.isArray(override)) {
    return
  }
  const entries = Object.entries(override).filter(([hrid]) => String(hrid || '').trim())
  if (entries.length === 0) {
    return
  }
  const scrolls = {}
  for (const [hrid, quantity] of entries) {
    const parsed = Number(quantity)
    scrolls[String(hrid)] = { quantity: Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null }
  }
  for (const player of playerConfigs) {
    player.combatScrolls = { ...scrolls }
  }
}

/** 每轮平均明细：缺失轮按 0 计入，单位价由平均值反算 */
function averageBreakdowns(list) {
  const count = list.length || 1
  const mergeRows = (key) => {
    const map = new Map()
    for (const breakdown of list) {
      for (const row of breakdown?.[key] || []) {
        const entry = map.get(row.itemHrid) || { amount: 0, totalValue: 0 }
        entry.amount += Number(row.amount) || 0
        entry.totalValue += Number(row.totalValue) || 0
        map.set(row.itemHrid, entry)
      }
    }
    return Array.from(map.entries())
      .map(([itemHrid, entry]) => {
        const amount = entry.amount / count
        const totalValue = entry.totalValue / count
        return {
          itemHrid,
          amount,
          unitPrice: amount > 0 ? totalValue / amount : 0,
          totalValue
        }
      })
      .filter((row) => row.amount > 0)
      .sort((left, right) => right.totalValue - left.totalValue || left.itemHrid.localeCompare(right.itemHrid))
  }

  const revenueItems = mergeRows('revenueItems')
  const expenseItems = mergeRows('expenseItems')
  const revenue = list.reduce((sum, item) => sum + (Number(item?.revenue) || 0), 0) / count
  const expenses = list.reduce((sum, item) => sum + (Number(item?.expenses) || 0), 0) / count

  return {
    revenueItems,
    expenseItems,
    revenue,
    expenses,
    profit: revenue - expenses
  }
}

/**
 * 战斗属性预览：与参考实现 useHomeCombatPreview 同一条链路（playerMapper.buildCombatPreviewData），
 * 只构造玩家与预览上下文、不跑模拟，因此可以在修改配置时快速刷新战斗属性面板。
 */
async function handlePreview(message) {
  const startedAt = Date.now()
  try {
    bindGameData(message.data)
    const [importExport, playerMapper, loadoutApplier] = await Promise.all([
      import('./services/importExportMapper.js'),
      import('./services/playerMapper.js'),
      import('./shared/loadoutApplier.js')
    ])

    const payload = message.payload || {}
    const imported = importExport.importSoloConfig(JSON.stringify(payload.snapshot || {}), null, null)
    const playerConfig = { ...(imported?.player || {}), selected: true }
    if (payload.loadoutId) {
      loadoutApplier.applyLoadoutToPlayer(playerConfig, payload.loadoutId)
    }
    if (payload.combatLoadout) {
      loadoutApplier.applyCustomLoadoutToPlayer(playerConfig, payload.combatLoadout)
    }
    applyBuildOverrides([playerConfig], payload.equipmentOverrides, payload.levelOverrides)
    const extra = {
      mooPass: Boolean(payload.extra?.mooPass),
      comExp: Number(payload.extra?.comExp) || 0,
      comDrop: Number(payload.extra?.comDrop) || 0,
      combatScrollsEnabled: Boolean(payload.combatScrollsEnabled)
    }

    let context = null
    if (payload.mode === 'labyrinth') {
      const labyrinthHrid = String(payload.labyrinthHrid || '')
      if (!labyrinthHrid) {
        throw new Error('labyrinth-missing')
      }
      const crates = payload.labyrinthCrates || {}
      context = {
        mode: 'labyrinth',
        labyrinthHrid,
        roomLevel: Math.max(20, Math.floor(Number(payload.roomLevel) || 100)),
        crates: [crates.coffee, crates.food, crates.tea].filter(Boolean),
        shopUpgrades: payload.labyrinthUpgrades || {}
      }
    } else {
      const zoneHrid = String(payload.zoneHrid || '')
      if (!zoneHrid) {
        throw new Error('zone-missing')
      }
      context = {
        mode: 'zone',
        zoneHrid,
        difficultyTier: Math.max(0, Math.floor(Number(payload.difficultyTier) || 0)),
        useDungeon: Boolean(payload.useDungeon)
      }
    }

    const preview = playerMapper.buildCombatPreviewData(playerConfig, extra, context)
    const player = preview.finalPlayer || preview.player
    const aliases = playerMapper.COMBAT_PREVIEW_OFFICIAL_STAT_KEY_ALIASES || {}
    const rows = playerMapper.COMBAT_PREVIEW_STAT_SPECS.map((spec) => ({
      key: spec.key,
      labelKey: aliases[spec.statNameKey] || spec.statNameKey,
      fallbackLabel: spec.fallbackLabel,
      format: spec.format,
      value: Number(spec.getValue(player) || 0)
    }))

    post('preview-result', { rows, elapsedMs: Date.now() - startedAt })
  } catch (error) {
    post('preview-error', { message: String(error?.message || error) })
  }
}

/**
 * 批量模拟：按参考实现 runScope=all_* 的目标列表逐个跑模拟（同一 Worker 内顺序执行，
 * 通过 batch-progress 推进度），每完成一个目标立即回报一行汇总，页面可边跑边填表。
 */
async function handleBatch(message) {
  const startedAt = Date.now()
  try {
    bindGameData(message.data)
    const [importExport, playerMapper, zoneModule, labyrinthModule, simulation, summaryModule, seededRandom, multiRoundModule] =
      await Promise.all([
        import('./services/importExportMapper.js'),
        import('./services/playerMapper.js'),
        import('./combatsimulator/zone.js'),
        import('./combatsimulator/labyrinth.js'),
        import('./services/wasmProductionSimulation.js'),
        import('./services/summary.js'),
        import('./services/seededRandom.js'),
        import('./services/homeMultiRoundSimulation.js')
      ])

    const payload = message.payload || {}
    const imported = importExport.importSoloConfig(JSON.stringify(payload.snapshot || {}), null, null)
    const playerConfigs = [{ ...(imported?.player || {}), id: 1, selected: true }]
    const partySnapshots = Array.isArray(payload.partySnapshots) ? payload.partySnapshots : []
    const partyPlayers = []
    for (const snapshot of partySnapshots.slice(0, 4)) {
      try {
        const partyImported = importExport.importSoloConfig(JSON.stringify(snapshot || {}), null, null)
        if (partyImported?.player) {
          const config = { ...partyImported.player, id: playerConfigs.length + 1, selected: true }
          playerConfigs.push(config)
          partyPlayers.push(config)
        } else {
          partyPlayers.push(null)
        }
      } catch (error) {
        // 单个队友快照无法解析时跳过
        partyPlayers.push(null)
      }
    }
    const playerRefs = playerConfigs.map((config) => ({ id: config.id, name: config.name }))
    await applyLoadoutOverrides(playerConfigs, payload.loadoutId, payload.combatLoadout)
    await applyPartyLoadoutOverrides(partyPlayers, payload.partyLoadouts)
    applyBuildOverrides(playerConfigs, payload.equipmentOverrides, payload.levelOverrides)
    applyCombatScrollOverride(playerConfigs, payload.combatScrolls)
    applyBoosterOverrides(playerConfigs, payload.guildBuffLevels, payload.houseRoomLevels, payload.achievementStates)
    applyTriggerOverrides(playerConfigs, payload.triggerOverrides)
    const { buildSimulationExtraBuffs } = await import('./shared/simulationExtraBuffs.js')
    const extraBuffs = buildSimulationExtraBuffs(payload.extra || {})

    const pricing = payload.pricing || {}
    const pricingOptions = {
      dropMode: pricing.dropMode === 'ask' ? 'ask' : 'bid',
      consumableMode: pricing.consumableMode === 'bid' ? 'bid' : 'ask',
      taxMode: pricing.taxMode === 'none' ? 'none' : 'market',
      priceTable: payload.priceTable || null
    }

    const targets = Array.isArray(payload.targets) ? payload.targets : []
    if (targets.length === 0) {
      throw new Error('batch-targets-empty')
    }

    const minutes = Math.max(1, Number(payload.simulationMinutes) || 60)
    const simulationTimeLimit = minutes * 60 * NANOSECONDS_PER_SECOND
    const options = {
      minimalResult: false,
      logCombatEvents: false,
      enableHpMpVisualization: false,
      combatScrollsEnabled: Boolean(payload.combatScrollsEnabled)
    }
    const roundSeeds = seededRandom.deriveSeedSet(
      Number.isFinite(Number(payload.seed)) ? Number(payload.seed) : multiRoundModule.HOME_MULTI_ROUND_SEED_BASE,
      targets.length
    )

    const rows = []
    for (let index = 0; index < targets.length; index += 1) {
      const target = targets[index] || {}
      const targetRows = []
      try {
        const isLabyrinth = target.mode === 'labyrinth'
        const labyrinth = isLabyrinth
          ? new labyrinthModule.default(
              String(target.labyrinthHrid || ''),
              Math.max(1, Math.floor(Number(target.roomLevel) || 100)),
              Array.isArray(target.crates) ? target.crates.filter(Boolean) : [],
              target.shopUpgrades || {}
            )
          : null
        const zone = isLabyrinth
          ? null
          : new (zoneModule.default)(String(target.zoneHrid || ''), Math.max(0, Math.floor(Number(target.difficultyTier) || 0)))
        if (!isLabyrinth && !target.zoneHrid) {
          throw new Error('zone-missing')
        }
        if (isLabyrinth && !target.labyrinthHrid) {
          throw new Error('labyrinth-missing')
        }

        const zoneBuffs = isLabyrinth ? labyrinth.buffs : zone.buffs || []
        const players = playerMapper.buildPlayersForSimulation(playerConfigs.map((config) => ({ ...config, selected: true })))
        for (const player of players) {
          player.zoneBuffs = zoneBuffs
          player.extraBuffs = extraBuffs
        }

        const output = await simulation.tryRunWasmProductionRound({
          useWasmEngine: true,
          players,
          zone,
          labyrinth,
          seed: roundSeeds[index],
          simulationTimeLimit,
          options
        })
        if (!output) {
          throw new Error('engine-unavailable')
        }

        const summaryRows = summaryModule.summarizeResult(output.simResult, playerRefs, pricingOptions)
        for (const summaryRow of summaryRows) {
          const batchRow = {
            playerHrid: summaryRow.playerHrid,
            playerName: String(summaryRow.playerName || ''),
            mode: isLabyrinth ? 'labyrinth' : 'zone',
            zoneHrid: String(target.zoneHrid || ''),
            difficultyTier: Number(target.difficultyTier) || 0,
            labyrinthHrid: String(target.labyrinthHrid || ''),
            roomLevel: Number(target.roomLevel) || 0,
            zoneName: String(output.simResult?.zoneName || ''),
            labyrinthName: String(output.simResult?.labyrinthName || ''),
            encountersPerHour: Number(summaryRow.encountersPerHour) || 0,
            deathsPerHour: Number(summaryRow.deathsPerHour) || 0,
            totalXpPerHour: Number(summaryRow.totalXpPerHour) || 0,
            profitPerHour: Number(summaryRow.profitPerHour) || 0,
            revenuePerHour: Number(summaryRow.revenuePerHour) || 0,
            expensesPerHour: Number(summaryRow.expensesPerHour) || 0,
            simulatedTime: Number(summaryRow.simulatedTime) || 0
          }
          rows.push(batchRow)
          targetRows.push(batchRow)
        }
      } catch (error) {
        // 单个目标失败（无怪物表等）不终止整批
      }
      post('batch-progress', { done: index + 1, total: targets.length, rows: targetRows })
    }

    post('batch-done', { rows, elapsedMs: Date.now() - startedAt })
  } catch (error) {
    post('batch-error', { message: String(error?.message || error) })
  }
}

const DETAIL_ROW_LIMIT = 12

function isPlayerHrid(hrid) {
  return /^player\d+$/.test(String(hrid || ''))
}

function findAliveEntry(simResult, name) {
  const target = String(name || '')
  return (simResult?.timeSpentAlive || []).find((entry) => String(entry?.name || '') === target) || null
}

function findAliveNs(simResult, name) {
  return Number(findAliveEntry(simResult, name)?.timeSpentAlive || 0)
}

/** 把 attacks 的 [ability][hitValue]=count 结构汇总成 { ability: {casts,misses,damage} } */
function mergeAbilityMap(target, abilityMap) {
  for (const [ability, hitMap] of Object.entries(abilityMap || {})) {
    const entry = target[ability] || { casts: 0, misses: 0, damage: 0 }
    for (const [hitValue, countValue] of Object.entries(hitMap || {})) {
      const count = Number(countValue || 0)
      if (!Number.isFinite(count) || count <= 0) {
        continue
      }
      entry.casts += count
      if (hitValue === 'miss') {
        entry.misses += count
        continue
      }
      entry.damage += Number(hitValue || 0) * count
    }
    target[ability] = entry
  }
}

function addResourceMap(target, sourceMap) {
  for (const [source, amount] of Object.entries(sourceMap || {})) {
    const value = Number(amount || 0)
    if (value > 0) {
      target.set(source, (target.get(source) || 0) + value)
    }
  }
}

function createAnalyticsAccumulator() {
  return {
    damageDone: new Map(),
    damageTaken: new Map(),
    hitpointsSpent: new Map(),
    manaUsed: new Map(),
    hitpointsGained: new Map(),
    manapointsGained: new Map(),
    bossSpawns: new Set(),
    bossAliveNs: new Map(),
    bossCounts: new Map(),
    experience: {},
    totalNs: 0,
    isDungeon: false,
    manaStatus: null
  }
}

/** 与参考实现 SimulationResultsView 的单轮统计同口径：把本轮结果并入累计器 */
function accumulateAnalytics(accumulator, simResult, playerHrid) {
  const roundNs = Number(simResult?.simulatedTime || 0)
  accumulator.totalNs += roundNs
  accumulator.isDungeon = Boolean(simResult?.isDungeon)

  for (const [targetHrid, abilityMap] of Object.entries(simResult?.attacks?.[playerHrid] || {})) {
    const group = accumulator.damageDone.get(targetHrid) || { abilities: {}, aliveNs: 0 }
    mergeAbilityMap(group.abilities, abilityMap)
    group.aliveNs += findAliveNs(simResult, targetHrid)
    accumulator.damageDone.set(targetHrid, group)
  }

  for (const [sourceHrid, targetMap] of Object.entries(simResult?.attacks || {})) {
    if (isPlayerHrid(sourceHrid)) {
      continue
    }
    const abilityMap = targetMap?.[playerHrid]
    if (!abilityMap) {
      continue
    }
    const group = accumulator.damageTaken.get(sourceHrid) || { abilities: {}, aliveNs: 0 }
    mergeAbilityMap(group.abilities, abilityMap)
    group.aliveNs += findAliveNs(simResult, sourceHrid)
    accumulator.damageTaken.set(sourceHrid, group)
  }

  addResourceMap(accumulator.hitpointsSpent, simResult?.hitpointsSpent?.[playerHrid])
  addResourceMap(accumulator.manaUsed, simResult?.manaUsed?.[playerHrid])
  addResourceMap(accumulator.hitpointsGained, simResult?.hitpointsGained?.[playerHrid])
  addResourceMap(accumulator.manapointsGained, simResult?.manapointsGained?.[playerHrid])

  const exp = simResult?.experienceGained?.[playerHrid] || {}
  for (const key of ['stamina', 'intelligence', 'attack', 'melee', 'defense', 'ranged', 'magic']) {
    accumulator.experience[key] = (accumulator.experience[key] || 0) + (Number(exp[key]) || 0)
  }

  for (const rawName of Array.isArray(simResult?.bossSpawns) ? simResult.bossSpawns : []) {
    const name = String(rawName || '')
    if (!name) {
      continue
    }
    accumulator.bossSpawns.add(name)
    accumulator.bossAliveNs.set(name, (accumulator.bossAliveNs.get(name) || 0) + findAliveNs(simResult, name))
    const count = Math.max(0, Number(findAliveEntry(simResult, name)?.count || 0))
    accumulator.bossCounts.set(name, (accumulator.bossCounts.get(name) || 0) + count)
  }

  if (!accumulator.manaStatus) {
    const ranOut = Boolean(simResult?.playerRanOutOfMana?.[playerHrid])
    const stat = simResult?.playerRanOutOfManaTime?.[playerHrid]
    let ratio = 0
    if (ranOut && stat) {
      const outTime =
        Number(stat.totalTimeForOutOfMana || 0) +
        (stat.isOutOfMana ? roundNs - Number(stat.startTimeForOutOfMana || 0) : 0)
      ratio = roundNs > 0 ? (outTime / roundNs) * 100 : 0
    }
    accumulator.manaStatus = { ranOut, ratio }
  }
}

function buildDamageRows(aggregate, seconds) {
  const rows = Object.entries(aggregate || {})
    .map(([ability, entry]) => ({
      id: ability,
      casts: Number(entry.casts || 0),
      misses: Number(entry.misses || 0),
      damage: Number(entry.damage || 0)
    }))
    .filter((entry) => entry.casts > 0 || entry.damage > 0)
    .sort((left, right) => right.damage - left.damage)

  if (rows.length === 0) {
    return []
  }

  const safeSeconds = Math.max(1e-9, Number(seconds || 0))
  const totalCasts = rows.reduce((sum, row) => sum + row.casts, 0)
  const totalMisses = rows.reduce((sum, row) => sum + row.misses, 0)
  const totalDamage = rows.reduce((sum, row) => sum + row.damage, 0)

  const formatRow = (label, casts, misses, damage, isTotal) => ({
    label,
    isTotal,
    hitChance: casts > 0 ? ((casts - misses) / casts) * 100 : 0,
    dps: damage / safeSeconds,
    pct: totalDamage > 0 ? (damage / totalDamage) * 100 : 0,
    rawDamage: damage
  })

  const result = [formatRow('__total__', totalCasts, totalMisses, totalDamage, true)]
  for (const row of rows) {
    result.push(formatRow(row.id, row.casts, row.misses, row.damage, false))
  }
  return result.slice(0, DETAIL_ROW_LIMIT)
}

function buildDamageSummary(map, totalSeconds) {
  const totalAggregate = {}
  const details = []
  for (const [id, group] of map) {
    if (Object.keys(group.abilities).length === 0) {
      continue
    }
    for (const [ability, entry] of Object.entries(group.abilities)) {
      const target = totalAggregate[ability] || { casts: 0, misses: 0, damage: 0 }
      target.casts += entry.casts
      target.misses += entry.misses
      target.damage += entry.damage
      totalAggregate[ability] = target
    }
    const aliveSeconds = group.aliveNs / 1e9
    details.push({
      id,
      rows: buildDamageRows(group.abilities, aliveSeconds > 0 ? aliveSeconds : totalSeconds)
    })
  }
  return {
    total: buildDamageRows(totalAggregate, totalSeconds),
    details: details.filter((detail) => detail.rows.length > 0)
  }
}

function buildAnalytics(accumulator) {
  const totalSeconds = accumulator.totalNs / 1e9
  const totalHours = totalSeconds / 3600
  const toHourRows = (map) =>
    Array.from(map.entries())
      .map(([id, amount]) => ({ id, value: totalHours > 0 ? amount / totalHours : 0 }))
      .filter((row) => row.value > 0)
      .sort((left, right) => right.value - left.value)
  const toRestoreRows = (map) => {
    const entries = Array.from(map.entries())
      .map(([id, amount]) => ({ id, amount: Number(amount) || 0 }))
      .filter((entry) => entry.amount > 0)
      .sort((left, right) => right.amount - left.amount)
    if (entries.length === 0) {
      return []
    }
    const total = entries.reduce((sum, entry) => sum + entry.amount, 0)
    const safeSeconds = Math.max(1e-9, totalSeconds)
    return [
      { id: '__total__', perSecond: total / safeSeconds, pct: 100 },
      ...entries.map((entry) => ({
        id: entry.id,
        perSecond: entry.amount / safeSeconds,
        pct: total > 0 ? (entry.amount / total) * 100 : 0
      }))
    ].slice(0, DETAIL_ROW_LIMIT)
  }

  return {
    simulatedSeconds: totalSeconds,
    damageDone: buildDamageSummary(accumulator.damageDone, totalSeconds),
    damageTaken: buildDamageSummary(accumulator.damageTaken, totalSeconds),
    hpSpent: toHourRows(accumulator.hitpointsSpent),
    manaUsed: toHourRows(accumulator.manaUsed),
    hpRestored: toRestoreRows(accumulator.hitpointsGained),
    mpRestored: toRestoreRows(accumulator.manapointsGained),
    manaStatus: accumulator.manaStatus || { ranOut: false, ratio: 0 },
    bossTime: Array.from(accumulator.bossSpawns).map((id) => ({
      id,
      count: accumulator.bossCounts.get(id) || 0,
      timeAliveNs: accumulator.bossAliveNs.get(id) || 0,
      isDungeon: accumulator.isDungeon
    })),
    experience: { ...accumulator.experience }
  }
}

/**
 * 页面手动覆盖的公会神殿 / 房屋房间等级：空对象沿用快照配置，
 * 有值时在快照等级上逐键合并（未提及的条目保持快照值）。
 */
function applyBoosterOverrides(playerConfigs, guildBuffLevels, houseRoomLevels, achievementStates) {
  const hasGuild = guildBuffLevels && typeof guildBuffLevels === 'object' && Object.keys(guildBuffLevels).length > 0
  const hasRooms = houseRoomLevels && typeof houseRoomLevels === 'object' && Object.keys(houseRoomLevels).length > 0
  const hasAchievements = achievementStates && typeof achievementStates === 'object' && Object.keys(achievementStates).length > 0
  if (!hasGuild && !hasRooms && !hasAchievements) {
    return
  }
  for (const player of playerConfigs) {
    if (hasGuild) {
      player.guildBuffs = { ...(player.guildBuffs || {}), ...guildBuffLevels }
    }
    if (hasRooms) {
      player.houseRooms = { ...(player.houseRooms || {}), ...houseRoomLevels }
    }
    if (hasAchievements) {
      player.achievements = { ...(player.achievements || {}), ...achievementStates }
    }
  }
}

/**
 * 页面编辑的触发器覆盖：键存在即覆盖（空数组表示不触发），未出现的目标沿用快照 triggerMap。
 * 技能/食物/饮品都属于角色自身配置，因此只作用于主玩家。
 * 两条规则可能还没填完（缺依赖/条件/比较符），这里原样透传，由 playerMapper 的 sanitize 丢弃。
 */
function applyTriggerOverrides(playerConfigs, triggerOverrides) {
  if (!triggerOverrides || typeof triggerOverrides !== 'object' || Array.isArray(triggerOverrides)) {
    return
  }
  const entries = Object.entries(triggerOverrides).filter(([hrid]) => String(hrid || '').trim())
  const player = playerConfigs[0]
  if (entries.length === 0 || !player) {
    return
  }
  const triggerMap = { ...(player.triggerMap || {}) }
  for (const [hrid, rules] of entries) {
    triggerMap[String(hrid)] = Array.isArray(rules)
      ? rules.map((rule) => ({
          dependencyHrid: String(rule?.dependencyHrid || ''),
          conditionHrid: String(rule?.conditionHrid || ''),
          comparatorHrid: String(rule?.comparatorHrid || ''),
          value: Number(rule?.value) || 0
        }))
      : []
  }
  player.triggerMap = triggerMap
}

/**
 * 页面选择的游戏内配装与手动槽位微调：只作用于主玩家，且必须先于触发器覆盖执行
 * （套用配装会整体替换 triggerMap，页面随后的触发条件编辑再叠加）。
 */
async function applyLoadoutOverrides(playerConfigs, loadoutId, combatLoadout) {
  const player = playerConfigs[0]
  if (!player || (!loadoutId && !combatLoadout)) {
    return
  }
  const loadoutApplier = await import('./shared/loadoutApplier.js')
  if (loadoutId) {
    loadoutApplier.applyLoadoutToPlayer(player, loadoutId)
  }
  if (combatLoadout) {
    loadoutApplier.applyCustomLoadoutToPlayer(player, combatLoadout)
  }
}

/**
 * 页面编辑的装备槽与等级覆盖：只作用于主玩家，只改写显式覆盖过的槽位/技能。
 * 必须在 applyLoadoutOverrides 之后执行（套用配装会整体替换装备与触发目标）。
 * enhancementLevel 钳到 0..20、level 钳到 1..400，与参考实现 equipment/player 映射同口径。
 */
function applyBuildOverrides(playerConfigs, equipmentOverrides, levelOverrides) {
  const player = playerConfigs[0]
  if (!player) {
    return
  }
  if (equipmentOverrides && typeof equipmentOverrides === 'object' && !Array.isArray(equipmentOverrides)) {
    const entries = Object.entries(equipmentOverrides).filter(([slot, entry]) => String(slot || '').trim() && entry && typeof entry === 'object')
    if (entries.length > 0) {
      const equipment = { ...(player.equipment || {}) }
      for (const [slot, entry] of entries) {
        const enhancement = Math.floor(Number(entry?.enhancementLevel) || 0)
        equipment[String(slot)] = {
          ...(equipment[String(slot)] || {}),
          itemHrid: String(entry?.itemHrid || ''),
          enhancementLevel: Number.isFinite(enhancement) ? Math.min(20, Math.max(0, enhancement)) : 0
        }
      }
      player.equipment = equipment
    }
  }
  if (levelOverrides && typeof levelOverrides === 'object' && !Array.isArray(levelOverrides)) {
    const entries = Object.entries(levelOverrides).filter(([key]) => String(key || '').trim())
    if (entries.length > 0) {
      const levels = { ...(player.levels || {}) }
      for (const [key, value] of entries) {
        const level = Math.floor(Number(value))
        if (!Number.isFinite(level)) {
          continue
        }
        levels[String(key)] = Math.min(400, Math.max(1, level))
      }
      player.levels = levels
    }
  }
}

/**
 * 队友手动配装覆盖：partyPlayers 与 partySnapshots 按下标对齐（解析失败的位置为 null），
 * partyLoadouts[i] 对应第 i 位队友的 { food, drinks, abilities } 覆盖；留空即沿用快照。
 */
async function applyPartyLoadoutOverrides(partyPlayers, partyLoadouts) {
  if (!Array.isArray(partyPlayers) || !Array.isArray(partyLoadouts)) {
    return
  }
  const targets = partyPlayers
    .map((player, index) => ({ player, override: partyLoadouts[index] }))
    .filter((entry) => entry.player && entry.override)
  if (targets.length === 0) {
    return
  }
  const loadoutApplier = await import('./shared/loadoutApplier.js')
  for (const { player, override } of targets) {
    loadoutApplier.applyCustomLoadoutToPlayer(player, override)
  }
}

/**
 * 刷图推荐扫描：一次消息跑完整批候选（每个候选 quick/refine 指定的轮数），
 * 逐候选回传「参考实现 advisorDomain.summarizeAdvisorTargetResult 的逐轮指标」，
 * 排名与展示口径完全交给参考实现的 advisorScoring（主线程）。
 */
async function handleAdvisor(message) {
  const startedAt = Date.now()
  try {
    bindGameData(message.data)
    const [importExport, playerMapper, zoneModule, simulation, advisorDomain, seededRandom] = await Promise.all([
      import('./services/importExportMapper.js'),
      import('./services/playerMapper.js'),
      import('./combatsimulator/zone.js'),
      import('./services/wasmProductionSimulation.js'),
      import('./services/advisorDomain.js'),
      import('./services/seededRandom.js')
    ])
    const { buildSimulationExtraBuffs } = await import('./shared/simulationExtraBuffs.js')

    const payload = message.payload || {}
    const imported = importExport.importSoloConfig(JSON.stringify(payload.snapshot || {}), null, null)
    const playerConfigs = [{ ...(imported?.player || {}), id: 1, selected: true }]
    const partySnapshots = Array.isArray(payload.partySnapshots) ? payload.partySnapshots : []
    const partyPlayers = []
    for (const snapshot of partySnapshots.slice(0, 4)) {
      try {
        const partyImported = importExport.importSoloConfig(JSON.stringify(snapshot || {}), null, null)
        if (partyImported?.player) {
          const config = { ...partyImported.player, id: playerConfigs.length + 1, selected: true }
          playerConfigs.push(config)
          partyPlayers.push(config)
        } else {
          partyPlayers.push(null)
        }
      } catch (error) {
        // 单个队友快照无法解析时跳过
        partyPlayers.push(null)
      }
    }
    const playerRefs = playerConfigs.map((config) => ({ id: config.id, name: config.name }))
    await applyLoadoutOverrides(playerConfigs, payload.loadoutId, payload.combatLoadout)
    await applyPartyLoadoutOverrides(partyPlayers, payload.partyLoadouts)
    applyCombatScrollOverride(playerConfigs, payload.combatScrolls)
    applyBoosterOverrides(playerConfigs, payload.guildBuffLevels, payload.houseRoomLevels, payload.achievementStates)
    applyTriggerOverrides(playerConfigs, payload.triggerOverrides)
    const extraBuffs = buildSimulationExtraBuffs(payload.extra || {})

    const pricing = payload.pricing || {}
    const pricingOptions = {
      dropMode: pricing.dropMode === 'ask' ? 'ask' : 'bid',
      consumableMode: pricing.consumableMode === 'bid' ? 'bid' : 'ask',
      taxMode: pricing.taxMode === 'none' ? 'none' : 'market',
      priceTable: payload.priceTable || null
    }

    const targets = Array.isArray(payload.targets) ? payload.targets : []
    if (targets.length === 0) {
      throw new Error('advisor-targets-empty')
    }
    const rounds = Math.min(30, Math.max(1, Math.floor(Number(payload.rounds) || 1)))
    const minutes = Math.max(1, Number(payload.simulationMinutes) || 60)
    const simulationTimeLimit = minutes * 60 * NANOSECONDS_PER_SECOND
    const options = {
      minimalResult: false,
      logCombatEvents: false,
      enableHpMpVisualization: false,
      combatScrollsEnabled: Boolean(payload.combatScrollsEnabled)
    }
    const metricPlayerId = String(payload.metricPlayerId || '1')
    const dropItemHrids = Array.isArray(payload.dropItemHrids) ? payload.dropItemHrids : []
    const dropItemWeights = payload.dropItemWeights && typeof payload.dropItemWeights === 'object'
      ? payload.dropItemWeights
      : {}
    const seedBase = Number.isFinite(Number(payload.seed))
      ? Number(payload.seed)
      : Math.floor(Math.random() * 1e9)
    const seeds = seededRandom.deriveSeedSet(seedBase, targets.length * rounds)

    for (let index = 0; index < targets.length; index += 1) {
      const target = targets[index] || {}
      const roundMetrics = []
      const errors = []
      try {
        const zoneHrid = String(target.zoneHrid || '')
        if (!zoneHrid) {
          throw new Error('zone-missing')
        }
        const difficultyTier = Math.max(0, Math.floor(Number(target.difficultyTier) || 0))
        const zone = new (zoneModule.default)(zoneHrid, difficultyTier)
        const zoneBuffs = zone.buffs || []
        for (let roundIndex = 0; roundIndex < rounds; roundIndex += 1) {
          // 每轮重建玩家：参考实现每轮都是独立 worker 运行，玩家状态不跨轮复用。
          const players = playerMapper.buildPlayersForSimulation(playerConfigs.map((config) => ({ ...config, selected: true })))
          for (const player of players) {
            player.zoneBuffs = zoneBuffs
            player.extraBuffs = extraBuffs
          }
          const output = await simulation.tryRunWasmProductionRound({
            useWasmEngine: true,
            players,
            zone,
            labyrinth: null,
            seed: seeds[index * rounds + roundIndex],
            simulationTimeLimit,
            options
          })
          if (!output) {
            throw new Error('engine-unavailable')
          }
          roundMetrics.push(
            advisorDomain.summarizeAdvisorTargetResult(
              output.simResult,
              playerRefs,
              metricPlayerId,
              pricingOptions,
              dropItemHrids,
              dropItemWeights
            )
          )
        }
      } catch (error) {
        errors.push(String(error?.message || error))
      }
      post('advisor-progress', {
        done: index + 1,
        total: targets.length,
        results: [{ id: String(target.id || ''), roundMetrics, errors }]
      })
    }

    post('advisor-done', { elapsedMs: Date.now() - startedAt })
  } catch (error) {
    post('advisor-error', { message: String(error?.message || error) })
  }
}

self.onmessage = async (event) => {
  const message = event.data || {}
  if (message.type === 'preview') {
    await handlePreview(message)
    return
  }
  if (message.type === 'batch') {
    await handleBatch(message)
    return
  }
  if (message.type === 'advisor') {
    await handleAdvisor(message)
    return
  }
  if (message.type !== 'simulate') {
    return
  }

  const startedAt = Date.now()
  try {
    bindGameData(message.data)

    const [
      importExport,
      playerMapper,
      zoneModule,
      labyrinthModule,
      simulation,
      summaryModule,
      profitModule,
      multiRoundModule,
      seededRandom
    ] = await Promise.all([
      import('./services/importExportMapper.js'),
      import('./services/playerMapper.js'),
      import('./combatsimulator/zone.js'),
      import('./combatsimulator/labyrinth.js'),
      import('./services/wasmProductionSimulation.js'),
      import('./services/summary.js'),
      import('./services/profitEstimator.js'),
      import('./services/homeMultiRoundSimulation.js'),
      import('./services/seededRandom.js')
    ])

    // 主站快照直接走参考实现的导入入口（与参考站一键导入同一条链路）；
    // partySnapshots 为额外队友快照（同为单人快照格式），按顺序分配 player2..player5。
    const imported = importExport.importSoloConfig(JSON.stringify(message.payload?.snapshot || {}), null, null)
    const playerConfigs = [{ ...(imported?.player || {}), id: 1, selected: true }]
    const partySnapshots = Array.isArray(message.payload?.partySnapshots) ? message.payload.partySnapshots : []
    const partyPlayers = []
    for (const snapshot of partySnapshots.slice(0, 4)) {
      try {
        const partyImported = importExport.importSoloConfig(JSON.stringify(snapshot || {}), null, null)
        if (partyImported?.player) {
          const config = { ...partyImported.player, id: playerConfigs.length + 1, selected: true }
          playerConfigs.push(config)
          partyPlayers.push(config)
        } else {
          partyPlayers.push(null)
        }
      } catch (error) {
        // 单个队友快照无法解析时跳过，不阻断整场模拟
        partyPlayers.push(null)
      }
    }
    const playerRefs = playerConfigs.map((config) => ({ id: config.id, name: config.name }))
    await applyLoadoutOverrides(playerConfigs, message.payload?.loadoutId, message.payload?.combatLoadout)
    await applyPartyLoadoutOverrides(partyPlayers, message.payload?.partyLoadouts)
    applyBuildOverrides(playerConfigs, message.payload?.equipmentOverrides, message.payload?.levelOverrides)
    applyCombatScrollOverride(playerConfigs, message.payload?.combatScrolls)
    applyBoosterOverrides(playerConfigs, message.payload?.guildBuffLevels, message.payload?.houseRoomLevels, message.payload?.achievementStates)
    applyTriggerOverrides(playerConfigs, message.payload?.triggerOverrides)
    const mode = message.payload?.mode === 'labyrinth' ? 'labyrinth' : 'zone'

    // 与参考实现 worker 一致：区域/迷宫 / 额外 buff（社区经验/掉落、MooPass）必须挂到玩家上，
    // 否则掉落与经验会按无增益口径计算。buff 对象按引用共享给全队伍（引擎首次写入会克隆）。
    const { buildSimulationExtraBuffs } = await import('./shared/simulationExtraBuffs.js')
    const extraBuffs = buildSimulationExtraBuffs(message.payload?.extra || {})

    let zoneHrid = ''
    let difficultyTier = 0
    let labyrinthHrid = ''
    let roomLevel = 0
    let activeCrates = []
    let shopUpgrades = {}

    if (mode === 'labyrinth') {
      labyrinthHrid = String(message.payload?.labyrinthHrid || '')
      if (!labyrinthHrid) {
        throw new Error('labyrinth-missing')
      }
      roomLevel = Math.max(1, Math.floor(Number(message.payload?.roomLevel) || 100))
      const crates = message.payload?.labyrinthCrates || {}
      activeCrates = [crates.coffee, crates.food, crates.tea].filter(Boolean)
      // 商店升级等级：页面显式传入即权威覆盖；未传时沿用快照导入的等级
      const upgradeSource = message.payload?.labyrinthUpgrades
      shopUpgrades =
        upgradeSource && typeof upgradeSource === 'object' && !Array.isArray(upgradeSource)
          ? upgradeSource
          : imported?.simulationSettings?.labyrinthUpgrades || {}
    } else {
      zoneHrid = String(message.payload?.zoneHrid || '')
      if (!zoneHrid) {
        throw new Error('zone-missing')
      }
      difficultyTier = Math.max(0, Math.floor(Number(message.payload?.difficultyTier) || 0))
    }

    // 每轮都重建 Zone/Labyrinth 实例：区域对象在模拟中会推进内部计数（encountersKilled /
    // dungeonsCompleted），跨轮复用会把上一轮状态带进下一轮（参考实现每轮都是新 payload）。
    function createTarget() {
      if (mode === 'labyrinth') {
        const labyrinth = new labyrinthModule.default(labyrinthHrid, roomLevel, activeCrates, shopUpgrades)
        return { zone: null, labyrinth, zoneBuffs: labyrinth.buffs }
      }
      const zone = new (zoneModule.default)(zoneHrid, difficultyTier)
      return { zone, labyrinth: null, zoneBuffs: zone.buffs || [] }
    }

    // 定价口径与参考实现 createProfitPricingOptions 一致（缺键默认 bid/ask/market）
    const pricing = message.payload?.pricing || {}
    const pricingOptions = {
      dropMode: pricing.dropMode === 'ask' ? 'ask' : 'bid',
      consumableMode: pricing.consumableMode === 'bid' ? 'bid' : 'ask',
      taxMode: pricing.taxMode === 'none' ? 'none' : 'market',
      priceTable: message.payload?.priceTable || null
    }

    const minutes = Math.max(1, Number(message.payload?.simulationMinutes) || 60)
    const simulationTimeLimit = minutes * 60 * NANOSECONDS_PER_SECOND
    const rounds = normalizeRounds(message.payload?.rounds)
    const options = {
      minimalResult: false,
      // 与参考实现一致：单轮采集战斗事件（团灭回放需要），多轮关闭以控制内存
      logCombatEvents: rounds === 1,
      // HP/MP 时序只在单轮采集：多轮会成倍放大结果体积，且曲线只对单轮有参考意义
      enableHpMpVisualization: rounds === 1,
      combatScrollsEnabled: Boolean(message.payload?.combatScrollsEnabled)
    }

    // 多轮：固定基种子派生一组确定性种子（参考实现 HOME_MULTI_ROUND_SEED_BASE）；
    // 单轮：显式 seed 优先，否则随机采种（每场独立随机流）。
    const roundSeeds =
      rounds > 1
        ? seededRandom.deriveSeedSet(
            Number.isFinite(Number(message.payload?.seed))
              ? Number(message.payload?.seed)
              : multiRoundModule.HOME_MULTI_ROUND_SEED_BASE,
            rounds
          )
        : [pickWasmSeed(message.payload?.seed)]

    const perRoundRows = []
    const perRoundBreakdownsByPlayer = new Map(playerRefs.map((ref) => [`player${ref.id}`, []]))
    const perRoundNoRngByPlayer = new Map(playerRefs.map((ref) => [`player${ref.id}`, []]))
    const analyticsAccumulators = new Map(playerRefs.map((ref) => [`player${ref.id}`, createAnalyticsAccumulator()]))
    let firstSimResult = null
    let lastError = null

    for (let index = 0; index < rounds; index += 1) {
      try {
        const { zone, labyrinth, zoneBuffs } = createTarget()
        const players = playerMapper.buildPlayersForSimulation(playerConfigs.map((config) => ({ ...config, selected: true })))
        if (players.length === 0) {
          throw new Error('player-config-empty')
        }
        for (const player of players) {
          player.zoneBuffs = zoneBuffs
          player.extraBuffs = extraBuffs
        }

        const output = await simulation.tryRunWasmProductionRound({
          useWasmEngine: true,
          players,
          zone,
          labyrinth,
          seed: roundSeeds[index],
          simulationTimeLimit,
          options
        })

        if (!output) {
          const reason = simulation.getWasmProductionDiagnostics().lastFallbackReason || 'unknown'
          throw new Error(`engine-unavailable: ${reason}`)
        }

        const simResult = output.simResult
        if (!firstSimResult) {
          firstSimResult = simResult
        }
        for (const ref of playerRefs) {
          const hrid = `player${ref.id}`
          accumulateAnalytics(analyticsAccumulators.get(hrid), simResult, hrid)
        }
        const rows = summaryModule.summarizeResult(simResult, playerRefs, pricingOptions)
        if (rows.length > 0) {
          perRoundRows.push(rows)
          for (const ref of playerRefs) {
            const hrid = `player${ref.id}`
            perRoundBreakdownsByPlayer.get(hrid).push(profitModule.buildRandomProfitBreakdown(simResult, hrid, pricingOptions))
            perRoundNoRngByPlayer.get(hrid).push(profitModule.buildNoRngProfitBreakdown(simResult, hrid, pricingOptions))
          }
        }
      } catch (error) {
        // 与参考实现多轮执行一致：单轮失败不终止整组，失败轮从统计中剔除
        lastError = error
      }
    }

    if (perRoundRows.length === 0) {
      throw lastError || new Error('summary-empty')
    }

    // 多轮聚合与参考实现同源：winsorize + 中位数融合的稳健均值（summarizeSeries）；
    // 每轮的行数组可以包含多名玩家，这里直接传入，聚合结果仍按 playerHrid 保持顺序。
    let summaryRows = perRoundRows[0] || []
    if (perRoundRows.length > 1) {
      const { aggregatedRows } = multiRoundModule.aggregateMultiRoundRows(perRoundRows)
      if (aggregatedRows.length > 0) {
        summaryRows = aggregatedRows
      }
    }

    // 团灭事件单独回传，避免在 result 里再序列化一份大日志
    const wipeEvents = Array.isArray(firstSimResult?.wipeEvents) ? firstSimResult.wipeEvents : []
    if (firstSimResult) {
      delete firstSimResult.wipeEvents
    }

    const breakdownByPlayer = {}
    const noRngBreakdownByPlayer = {}
    const profitByPlayer = {}
    const analyticsByPlayer = {}
    for (const ref of playerRefs) {
      const hrid = `player${ref.id}`
      const breakdown = averageBreakdowns(perRoundBreakdownsByPlayer.get(hrid))
      const noRngBreakdown = averageBreakdowns(perRoundNoRngByPlayer.get(hrid))
      breakdownByPlayer[hrid] = breakdown
      noRngBreakdownByPlayer[hrid] = noRngBreakdown
      profitByPlayer[hrid] = {
        revenue: breakdown.revenue,
        expenses: breakdown.expenses,
        profit: breakdown.profit,
        expectedProfit: noRngBreakdown.profit
      }
      analyticsByPlayer[hrid] = buildAnalytics(analyticsAccumulators.get(hrid))
    }

    const primaryHrid = `player${playerRefs[0].id}`
    const primaryRow = summaryRows.find((row) => row.playerHrid === primaryHrid) || summaryRows[0] || null

    const multiRound =
      perRoundRows.length > 1
        ? {
            rounds: perRoundRows.length,
            perRoundByPlayer: Object.fromEntries(
              playerRefs.map((ref) => {
                const hrid = `player${ref.id}`
                return [
                  hrid,
                  perRoundRows
                    .map((rows) => {
                      const row = rows.find((item) => item.playerHrid === hrid)
                      return row
                        ? {
                            encountersPerHour: Number(row.encountersPerHour) || 0,
                            deathsPerHour: Number(row.deathsPerHour) || 0,
                            totalXpPerHour: Number(row.totalXpPerHour) || 0,
                            profitPerHour: Number(row.profitPerHour) || 0
                          }
                        : null
                    })
                    .filter(Boolean)
                ]
              })
            )
          }
        : null

    post('result', {
      result: firstSimResult,
      summary: primaryRow,
      summaryRows,
      profit: profitByPlayer[primaryHrid],
      profitByPlayer,
      breakdown: breakdownByPlayer[primaryHrid],
      breakdownByPlayer,
      noRngBreakdown: noRngBreakdownByPlayer[primaryHrid],
      noRngBreakdownByPlayer,
      multiRound,
      analytics: analyticsByPlayer[primaryHrid],
      analyticsByPlayer,
      wipeEvents,
      wipeEventsCaptured: rounds === 1,
      elapsedMs: Date.now() - startedAt,
      playerName: String(playerConfigs[0].name || ''),
      mode,
      zoneHrid,
      zoneName: mode === 'labyrinth' ? labyrinthHrid : String(firstSimResult?.zoneName || ''),
      difficultyTier,
      labyrinthHrid,
      roomLevel,
      simulationMinutes: minutes
    })
  } catch (error) {
    post('error', { message: String(error?.message || error) })
  }
}
