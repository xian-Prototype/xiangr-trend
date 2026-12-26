/**
 * 战斗模拟（参考实现 MWICombatSimulator 的 Rust/WASM 引擎）的运行时数据桥。
 *
 * 参考实现的 combatsimulator / shared / services 三层都以「构建期生成的数据投影」为输入；
 * 本站的游戏数据是运行时从 public/data/data.json 拉取的，因此在这里就地投影出同名结构，
 * 让参考实现可以原样运行。投影口径与参考仓库 scripts/build-game-data-index.mjs 一致。
 *
 * 注意：本模块在导入时即捕获数据快照，调用方必须先 bindGameData 再动态导入战斗模块
 * （见 src/tools/vendor/load.ts 与 combatWorker.js）。
 * 官方 data.json 不含 achievementTierDetailMap / personalBuffTypeDetailMap，这两份随参考
 * 实现的数据快照静态引入。
 */
import { getBoundGameData } from '../dataBinding.js'
import achievementTierDetailMap from './combatsimulator/data/achievementTierDetailMap.json'
import personalBuffTypeDetailMap from './combatsimulator/data/personalBuffTypeDetailMap.json'
import { buildGameDataIndex } from './combatDataIndex.js'

const gameData = getBoundGameData() || {}

function mapOf(key) {
  const value = gameData?.[key]
  return value && typeof value === 'object' ? value : {}
}

export const actionDetailMap = mapOf('actionDetailMap')
export const itemDetailMap = mapOf('itemDetailMap')
export const combatMonsterDetailMap = mapOf('combatMonsterDetailMap')
export const abilityDetailMap = mapOf('abilityDetailMap')
export const buffTypeDetailMap = mapOf('buffTypeDetailMap')
export const itemCategoryDetailMap = mapOf('itemCategoryDetailMap')
export const skillDetailMap = mapOf('skillDetailMap')
export const houseRoomDetailMap = mapOf('houseRoomDetailMap')
export const combatStyleDetailMap = mapOf('combatStyleDetailMap')
export const combatTriggerComparatorDetailMap = mapOf('combatTriggerComparatorDetailMap')
export const combatTriggerConditionDetailMap = mapOf('combatTriggerConditionDetailMap')
export const combatTriggerDependencyDetailMap = mapOf('combatTriggerDependencyDetailMap')
export const communityBuffTypeDetailMap = mapOf('communityBuffTypeDetailMap')
export const equipmentTypeDetailMap = mapOf('equipmentTypeDetailMap')
export const openableLootDropMap = mapOf('openableLootDropMap')
export const itemLocationDetailMap = mapOf('itemLocationDetailMap')
export const shopItemDetailMap = mapOf('shopItemDetailMap')
export const enhancementLevelSuccessRateTable = gameData?.enhancementLevelSuccessRateTable || []
export const enhancementLevelTotalBonusMultiplierTable = gameData?.enhancementLevelTotalBonusMultiplierTable || []
export const levelExperienceTable = gameData?.levelExperienceTable || []

// equipment.js 的既有写法用这个名字取强化倍率表，保持参考实现的导出名不变。
export const enhancementLevelTotalMultiplierTable = enhancementLevelTotalBonusMultiplierTable
export const abilitySlotsLevelRequirementList = gameData?.abilitySlotsLevelRequirementList || []

/** 与参考实现 src/shared/gameDataIndex.generated.json 同构的运行时索引 */
export const gameDataIndex = buildGameDataIndex({
  abilityDetailMap,
  achievementTierDetailMap,
  levelExperienceTable,
  actionDetailMap,
  combatMonsterDetailMap,
  communityBuffTypeDetailMap,
  enhancementLevelSuccessRateTable,
  enhancementLevelTotalBonusMultiplierTable,
  equipmentTypeDetailMap,
  houseRoomDetailMap,
  itemDetailMap,
  openableLootDropMap,
  personalBuffTypeDetailMap,
  skillDetailMap,
})
