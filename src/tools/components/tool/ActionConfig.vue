<script setup lang="ts">
import type { ActionConfig, ActionConfigItem, CommunityBuffItem, PlayerEquipmentItem } from "@/tools/stores/player"
import type { Action, CommunityBuff, Equipment } from "@/tools/types/game"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolModal from "@/tools/components/ToolModal.vue"
import { showConfirm, showToast } from "@/lib/toast"
import { getCommunityBuffDetailOf } from "@/tools/apis/game"
import { getEquipmentListOf, getSpecialEquipmentListOf, getTeaListOf, getToolListOf, setActionConfigApi } from "@/tools/apis/player"
import { DEFAULT_COMMUNITY_BUFF_LIST, DEFAULT_SEPCIAL_EQUIPMENT_LIST } from "@/tools/config"
import { ACTION_LIST } from "@/tools/stores/game"
import { defaultActionConfig, usePlayerStore } from "@/tools/stores/player"

defineProps<{
  actions?: Action[]
  equipments?: Equipment[]
  communityBuffs?: CommunityBuff[]
}>()
const playerStore = usePlayerStore()
/** 顶部预设切换栏显示开关，暂时隐藏，需要时改回 true */
const SHOW_PRESET_BAR = false
const visible = ref(false)
const actionList = ref<ActionConfigItem[]>([])
const specialList = ref<PlayerEquipmentItem[]>([])
const communityBuffList = ref<CommunityBuffItem[]>([])
const name = ref("")
const color = ref("")
const currentIndex = ref(0)

function onDialog(config: ActionConfig, index: number) {
  const defaultConfig = defaultActionConfig("", "")
  actionList.value = structuredClone(ACTION_LIST.map((action) => {
    const map = config.actionConfigMap.get(action) ?? defaultConfig.actionConfigMap.get(action)!
    // 如果当前配置没有某些字段，则使用默认配置的字段值
    const defaultMap = defaultConfig.actionConfigMap.get(action)!
    for (const key in defaultMap) {
      const defaultValue = defaultMap[key as keyof ActionConfigItem]
      if (defaultValue !== undefined && map[key as keyof ActionConfigItem] === undefined) {
        map[key as keyof ActionConfigItem] = defaultValue as never
      }
    }
    return {
      ...toRaw(map)
    }
  }))

  specialList.value = structuredClone(DEFAULT_SEPCIAL_EQUIPMENT_LIST.map((item) => {
    return {
      ...toRaw(config.specialEquimentMap.get(item.type) ?? defaultConfig.specialEquimentMap.get(item.type)!)
    }
  }))

  communityBuffList.value = structuredClone(DEFAULT_COMMUNITY_BUFF_LIST.map((buff) => {
    return {
      ...toRaw(config.communityBuffMap.get(buff.type) ?? defaultConfig.communityBuffMap.get(buff.type)!)
    }
  }))

  name.value = config.name!
  color.value = config.color!
  visible.value = true
  currentIndex.value = index
}

function onSelect(config: ActionConfig, index: number) {
  // 如果选择的是用户当前config，则弹窗修改，否则切换到所选config
  if (index === playerStore.presetIndex) {
    onDialog(config, index)
  } else {
    playerStore.switchTo(index)
  }
}

function onAdd() {
  const index = playerStore.presets.length
  onDialog(defaultActionConfig(t("{0}新预设", [index]), "#90ee90"), index)
}

function constructActionConfig() {
  const config = {
    actionConfigMap: new Map<Action, ActionConfigItem>(),
    specialEquimentMap: new Map<Equipment, PlayerEquipmentItem>(),
    communityBuffMap: new Map<CommunityBuff, CommunityBuffItem>(),
    name: name.value,
    color: color.value
  }

  for (const item of actionList.value) {
    config.actionConfigMap.set(item.action, toRaw(item))
  }

  for (const item of specialList.value) {
    config.specialEquimentMap.set(item.type, toRaw(item))
  }

  for (const item of communityBuffList.value) {
    config.communityBuffMap.set(item.type, toRaw(item))
  }

  return config
}

function onConfirm() {
  try {
    const config = constructActionConfig()
    setActionConfigApi(config, currentIndex.value)

    visible.value = false
  } catch (e: any) {
    showToast(e.message, "error")
  }
}

const menuVisible = ref(false)
const top = ref(0)
const left = ref(0)
const menuPreset = ref<ActionConfig>()
const menuIndex = ref(0)

function openMenu(preset: ActionConfig, index: number, e: MouseEvent) {
  const menuMinWidth = 100
  // 当前页面宽度
  const offsetWidth = document.body.offsetWidth
  // 面板的最大左边距
  const maxLeft = offsetWidth - menuMinWidth
  // 面板距离鼠标指针的距离
  const left15 = e.clientX + 10
  left.value = left15 > maxLeft ? maxLeft : left15
  top.value = e.clientY
  // 显示面板
  menuVisible.value = true
  menuIndex.value = index
  // 更新当前正在右键操作的标签页
  menuPreset.value = preset
}

/** 关闭右键菜单面板 */
function closeMenu() {
  menuVisible.value = false
}

watch(menuVisible, (value) => {
  value ? document.body.addEventListener("click", closeMenu) : document.body.removeEventListener("click", closeMenu)
})

function onCopy() {
  onDialog(menuPreset.value!, playerStore.presets.length)
}

function onRemove() {
  showConfirm({
    message: t("确定删除该预设吗？"),
    confirmText: t("确定"),
    cancelText: t("取消")
  }).then((ok) => {
    if (ok) {
      playerStore.removePreset(menuIndex.value)
    }
  })
}

const { t } = useI18n()

// 弹窗手动复制导入
const importOpen = ref(false)
const importText = ref("")
const importError = ref("")

function onImport() {
  importText.value = ""
  importError.value = ""
  importOpen.value = true
}

function onImportConfirm() {
  if (!/^\s*\{.*\}\s*$/.test(importText.value)) {
    importError.value = t("请输入正确的JSON格式")
    return
  }
  try {
    const obj = JSON.parse(importText.value)
    if (!obj.name || !obj.color || !obj.actionConfigMap || !obj.specialEquimentMap) {
      throw new Error(t("无效的预设配置"))
    }
    const config: ActionConfig = {
      name: obj.name,
      color: obj.color,
      actionConfigMap: new Map<Action, ActionConfigItem>(Object.entries(obj.actionConfigMap) as [Action, ActionConfigItem][]),
      specialEquimentMap: new Map<Equipment, PlayerEquipmentItem>(Object.entries(obj.specialEquimentMap) as [Equipment, PlayerEquipmentItem][]),
      communityBuffMap: new Map<CommunityBuff, CommunityBuffItem>(Object.entries(obj.communityBuffMap) as [CommunityBuff, CommunityBuffItem][])
    }
    importOpen.value = false
    onDialog(config, playerStore.presets.length)
  } catch (e) {
    console.error(e)
    importError.value = t("无效的预设配置")
  }
}

// 复制到剪贴板
function onExport() {
  const config = constructActionConfig()
  const json = JSON.stringify({
    name: config.name,
    color: config.color,
    actionConfigMap: Object.fromEntries(config.actionConfigMap.entries()),
    specialEquimentMap: Object.fromEntries(config.specialEquimentMap.entries()),
    communityBuffMap: Object.fromEntries(config.communityBuffMap.entries())
  })
  navigator.clipboard.writeText(json).then(() => {
    showToast(t("已复制到剪贴板"), "success")
  }).catch(() => {
    showToast(t("复制失败，请检查浏览器权限设置"), "error")
  })
}

// #region UI 交互辅助
function onHridChange(target: PlayerEquipmentItem, value: string) {
  target.hrid = value || undefined
}

function toggleTea(row: ActionConfigItem, hrid: string) {
  const index = row.tea.indexOf(hrid)
  if (index >= 0) {
    row.tea.splice(index, 1)
  } else if (row.tea.length < 3) {
    row.tea.push(hrid)
  }
}

function formatEquipmentType(type: string) {
  return t(type.replace(/_/g, " ").replace(/\b\w+\b/g, (word: string) => word.substring(0, 1).toUpperCase() + word.substring(1)))
}
// #endregion
</script>

<template>
  <ul v-show="menuVisible" class="contextmenu" :style="{ left: `${left}px`, top: `${top}px` }">
    <li v-if="!playerStore.isOverflow()" @click="onCopy">
      复制
    </li>
    <li v-if="playerStore.presets.length > 1" @click="onRemove">
      删除
    </li>
  </ul>
  <div class="preset-bar">
    <div v-if="SHOW_PRESET_BAR" class="preset-rail">
      <div class="preset-rail-label">{{ t("预设") }}:</div>
      <!-- 长按打开右键菜单 -->
      <button
        v-for="(preset, index) in playerStore.presets"
        :key="index"
        type="button"
        class="tool-btn is-sm preset-btn"
        :class="{ 'is-active': playerStore.presetIndex === index }"
        @click="onSelect(preset, index)"
        @contextmenu.prevent="openMenu(preset, index, $event)"
      >
        {{ preset.name?.substring(0, 1) }}
      </button>
      <button
        v-if="!playerStore.isOverflow()"
        type="button"
        class="tool-icon-btn"
        aria-label="add preset"
        @click="onAdd"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M12 5v14M5 12h14" stroke-linecap="round" />
        </svg>
      </button>
    </div>

    <template v-for="[key, communityBuff] in playerStore.config.communityBuffMap.entries()" :key="key">
      <div v-if="communityBuff.level" class="community-buff">
        <ToolItemIcon :hrid="getCommunityBuffDetailOf(communityBuff.hrid!).buff.typeHrid" :width="22" :height="22" />
        <div v-if="communityBuff.level" class="community-level">
          Lv.{{ communityBuff.level }}
        </div>
      </div>
    </template>
  </div>

  <ToolModal
    :open="visible"
    :title="t('预设')"
    width="min(1320px, 96vw)"
    @close="visible = false"
  >
    <div class="config-layout">
      <section class="tool-card config-main">
        <div class="tool-card-head config-head">
          <div class="config-name">
            <span class="tool-label">{{ t("预设名称") }}</span>
            <input v-model="name" class="tool-input config-name-input" :maxlength="20">
          </div>
          <div class="tool-actions">
            <button type="button" class="tool-btn is-mint is-sm" @click="onImport">
              {{ t("导入") }}
            </button>
            <button type="button" class="tool-btn is-mint is-sm" @click="onExport">
              {{ t("导出") }}
            </button>
          </div>
        </div>

        <div class="tool-table-wrap">
          <table class="tool-table is-compact config-table">
            <thead>
              <tr>
                <th class="is-center" />
                <th class="is-center">{{ t("Action") }}</th>
                <th class="is-center">{{ t("技能等级") }}</th>
                <th class="is-center">{{ t("房子等级") }}</th>
                <th class="is-center">{{ t("工具") }}</th>
                <th class="is-center">{{ t("身体") }}</th>
                <th class="is-center">{{ t("腿部") }}</th>
                <th class="is-center">{{ t("护符") }}</th>
                <th class="is-center">{{ t("茶") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in actionList.filter(item => actions ? actions.includes(item.action) : true)" :key="row.action">
                <td class="is-center">
                  <ToolItemIcon :hrid="`/actions/${row.action}`" :size="28" />
                </td>
                <td class="is-center action-name">
                  {{ t(row.action) }}
                </td>
                <td class="is-center">
                  <input v-model.number="row.playerLevel" type="number" class="tool-input is-sm is-num num-cell" :min="1">
                </td>
                <td class="is-center">
                  <input v-model.number="row.houseLevel" type="number" class="tool-input is-sm is-num num-cell" :min="0" :max="10">
                </td>
                <td class="is-center">
                  <div class="equip-cell">
                    <ToolItemIcon :hrid="row.tool.hrid" :size="26" />
                    <select
                      class="tool-select is-sm equip-select"
                      :value="row.tool.hrid ?? ''"
                      @change="onHridChange(row.tool, ($event.target as HTMLSelectElement).value)"
                    >
                      <option value="">{{ t("无") }}</option>
                      <option v-for="item in getToolListOf(row.action)" :key="item.hrid" :value="item.hrid">
                        {{ item.name }}
                      </option>
                    </select>
                    <span class="equip-plus">+</span>
                    <input v-model.number="row.tool.enhanceLevel" type="number" class="tool-input is-sm is-num num-cell" :min="0" :max="20">
                  </div>
                </td>
                <td class="is-center">
                  <div class="equip-cell">
                    <ToolItemIcon :hrid="row.body.hrid" :size="26" />
                    <select
                      class="tool-select is-sm equip-select"
                      :value="row.body.hrid ?? ''"
                      @change="onHridChange(row.body, ($event.target as HTMLSelectElement).value)"
                    >
                      <option value="">{{ t("无") }}</option>
                      <option v-for="item in getEquipmentListOf(row.action, 'body')" :key="item.hrid" :value="item.hrid">
                        {{ item.name }}
                      </option>
                    </select>
                    <span class="equip-plus">+</span>
                    <input v-model.number="row.body.enhanceLevel" type="number" class="tool-input is-sm is-num num-cell" :min="0" :max="20">
                  </div>
                </td>
                <td class="is-center">
                  <div class="equip-cell">
                    <ToolItemIcon :hrid="row.legs.hrid" :size="26" />
                    <select
                      class="tool-select is-sm equip-select"
                      :value="row.legs.hrid ?? ''"
                      @change="onHridChange(row.legs, ($event.target as HTMLSelectElement).value)"
                    >
                      <option value="">{{ t("无") }}</option>
                      <option v-for="item in getEquipmentListOf(row.action, 'legs')" :key="item.hrid" :value="item.hrid">
                        {{ item.name }}
                      </option>
                    </select>
                    <span class="equip-plus">+</span>
                    <input v-model.number="row.legs.enhanceLevel" type="number" class="tool-input is-sm is-num num-cell" :min="0" :max="20">
                  </div>
                </td>
                <td class="is-center">
                  <div class="equip-cell">
                    <ToolItemIcon :hrid="row.charm.hrid" :size="26" />
                    <select
                      class="tool-select is-sm equip-select"
                      :value="row.charm.hrid ?? ''"
                      @change="onHridChange(row.charm, ($event.target as HTMLSelectElement).value)"
                    >
                      <option value="">{{ t("无") }}</option>
                      <option v-for="item in getEquipmentListOf(row.action, 'charm').sort((a, b) => a.itemLevel - b.itemLevel)" :key="item.hrid" :value="item.hrid">
                        {{ item.name }}
                      </option>
                    </select>
                    <span class="equip-plus">+</span>
                    <input v-model.number="row.charm.enhanceLevel" type="number" class="tool-input is-sm is-num num-cell" :min="0" :max="20">
                  </div>
                </td>
                <td class="is-center">
                  <div class="tea-group">
                    <button
                      v-for="tea in getTeaListOf(row.action)"
                      :key="tea.hrid"
                      type="button"
                      class="tea-chip"
                      :class="{ 'is-on': row.tea.includes(tea.hrid) }"
                      :title="tea.name"
                      @click="toggleTea(row, tea.hrid)"
                    >
                      <ToolItemIcon :hrid="tea.hrid" :size="26" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <aside class="config-side">
        <section class="tool-card">
          <div class="tool-card-head">
            <h4 class="tool-card-title">{{ t("其他") }}</h4>
          </div>
          <div class="tool-table-wrap">
            <table class="tool-table is-compact">
              <thead>
                <tr>
                  <th>{{ t("部位") }}</th>
                  <th>{{ t("装备") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in specialList.filter(item => equipments ? equipments.includes(item.type) : true)" :key="row.type">
                  <td class="part-name">
                    {{ formatEquipmentType(row.type) }}
                  </td>
                  <td>
                    <div class="equip-cell">
                      <ToolItemIcon :hrid="row.hrid" :size="26" />
                      <select
                        class="tool-select is-sm equip-select"
                        :value="row.hrid ?? ''"
                        @change="onHridChange(row, ($event.target as HTMLSelectElement).value)"
                      >
                        <option value="">{{ t("无") }}</option>
                        <option v-for="item in getSpecialEquipmentListOf(row.type)" :key="item.hrid" :value="item.hrid">
                          {{ item.name }}
                        </option>
                      </select>
                      <span class="equip-plus">+</span>
                      <input v-model.number="row.enhanceLevel" type="number" class="tool-input is-sm is-num num-cell" :min="0" :max="20">
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section class="tool-card">
          <div class="tool-card-head">
            <h4 class="tool-card-title">{{ t("社区Buff") }}</h4>
          </div>
          <div class="tool-table-wrap">
            <table class="tool-table is-compact">
              <thead>
                <tr>
                  <th>{{ t("Buff") }}</th>
                  <th>{{ t("等级") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in communityBuffList.filter(item => communityBuffs ? communityBuffs.includes(item.type) : true)" :key="row.type">
                  <td>
                    <div class="community-buff">
                      <ToolItemIcon
                        :hrid="row.hrid ? getCommunityBuffDetailOf(row.hrid).buff.typeHrid : undefined"
                        :width="22"
                        :height="22"
                      />
                    </div>
                  </td>
                  <td>
                    <input v-model.number="row.level" type="number" class="tool-input is-sm is-num num-cell" :min="0" :max="20">
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </aside>
    </div>

    <template #footer>
      <button type="button" class="tool-btn" @click="visible = false">
        {{ t("取消") }}
      </button>
      <button type="button" class="tool-btn is-primary" @click="onConfirm">
        {{ t("保存") }}
      </button>
    </template>
  </ToolModal>

  <ToolModal
    :open="importOpen"
    :title="t('导入')"
    width="min(560px, 94vw)"
    @close="importOpen = false"
  >
    <div class="tool-stack">
      <p class="tool-muted">{{ t("请粘贴导出的预设配置") }}</p>
      <textarea v-model="importText" class="tool-textarea import-textarea" spellcheck="false" />
      <p v-if="importError" class="import-error">{{ importError }}</p>
    </div>
    <template #footer>
      <button type="button" class="tool-btn" @click="importOpen = false">
        {{ t("取消") }}
      </button>
      <button type="button" class="tool-btn is-primary" @click="onImportConfirm">
        {{ t("确定") }}
      </button>
    </template>
  </ToolModal>
</template>

<style scoped>
.preset-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.preset-rail {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: var(--panel);
}

.preset-rail-label {
  color: var(--text-2);
  font-size: 12px;
}

.preset-btn {
  min-width: 30px;
  padding: 0 8px;
  font-family: var(--font-mono);
}

.contextmenu {
  position: fixed;
  z-index: 3000;
  margin: 0;
  padding: 5px 0;
  border: 1px solid var(--line-strong);
  border-radius: 9px;
  background: var(--surface-3);
  box-shadow: var(--shadow-2);
  list-style: none;
  font-size: 12px;
  color: var(--text-2);
}

.contextmenu li {
  padding: 7px 16px;
  cursor: pointer;
}

.contextmenu li:hover {
  background: var(--panel-2);
  color: var(--text);
}

.community-buff {
  position: relative;
  display: inline-grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 6px;
  border: 2px solid #2fc4a7;
  border-radius: 6px;
  font-size: 11px;
  line-height: 11px;
}

.community-level {
  position: absolute;
  top: 1px;
  left: 1px;
  text-align: right;
  text-shadow:
    -1px 0 var(--surface-3),
    0 1px var(--surface-3),
    1px 0 var(--surface-3),
    0 -1px var(--surface-3);
}

.config-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 16px;
  align-items: start;
}

.config-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.config-main {
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
}

.config-head {
  margin-bottom: 12px;
}

.config-name {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.config-name-input {
  width: 240px;
  max-width: 100%;
}

.config-table {
  min-width: 900px;
}

.action-name {
  font-weight: 500;
  color: var(--text);
}

.num-cell {
  width: 58px;
  padding: 0 6px;
  text-align: center;
}

.num-cell::-webkit-inner-spin-button,
.num-cell::-webkit-outer-spin-button {
  margin: 0;
  appearance: none;
}

.equip-cell {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  justify-content: center;
}

.equip-select {
  width: 88px;
  padding-left: 7px;
}

.equip-plus {
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 11px;
}

.tea-group {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  justify-content: center;
  max-width: 160px;
}

.tea-chip {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: var(--sunken);
  opacity: 0.62;
  transition: border-color 0.18s ease, background 0.18s ease, opacity 0.18s ease;
}

.tea-chip:hover {
  border-color: var(--line-strong);
  opacity: 1;
}

.tea-chip.is-on {
  border-color: color-mix(in srgb, var(--brass) 62%, transparent);
  background: color-mix(in srgb, var(--brass) 16%, transparent);
  opacity: 1;
}

.part-name {
  color: var(--text-2);
  font-size: 12px;
}

.import-textarea {
  width: 100%;
  min-height: 180px;
  font-family: var(--font-mono);
  font-size: 11.5px;
}

.import-error {
  margin: 0;
  color: var(--down);
  font-size: 12px;
}

@media (max-width: 1080px) {
  .config-layout {
    grid-template-columns: 1fr;
  }
}
</style>
