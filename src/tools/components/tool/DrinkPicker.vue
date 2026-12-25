<script lang="ts" setup>
import type { Action } from "@/tools/types/game"
import type { ActionConfig, ActionConfigItem } from "@/tools/stores/player"
import { getActionConfigOf, getTeaListOf, setActionConfigApi } from "@/tools/apis/player"
import { ACTION_LIST } from "@/tools/stores/game"
import { usePlayerStore } from "@/tools/stores/player"
import { showToast } from "@/lib/toast"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import ToolModal from "@/tools/components/ToolModal.vue"

const { t } = useI18n()
const playerStore = usePlayerStore()

/** 每个技能最多同时饮用 3 种饮料（游戏限制） */
const MAX_DRINK = 3

const visible = ref(false)
/** 弹窗内的临时选择，点保存后才写回配置 */
const selected = ref<Record<string, string[]>>({})

function currentTeaOf(action: Action) {
  // 用户配置里可能没有该技能条目，此时按默认饮料显示（与实际计算口径一致）
  return getActionConfigOf(action).tea ?? []
}

function open() {
  const map: Record<string, string[]> = {}
  for (const action of ACTION_LIST) {
    map[action] = [...currentTeaOf(action)]
  }
  selected.value = map
  visible.value = true
}

function isOn(action: string, hrid: string) {
  return selected.value[action]?.includes(hrid) ?? false
}

function toggle(action: string, hrid: string) {
  const list = selected.value[action] ?? (selected.value[action] = [])
  const index = list.indexOf(hrid)
  if (index >= 0) {
    list.splice(index, 1)
    return
  }
  if (list.length >= MAX_DRINK) {
    showToast(t("每个技能最多选择 3 种饮料"), "error")
    return
  }
  list.push(hrid)
}

function onConfirm() {
  const config = playerStore.config
  const next: ActionConfig = {
    name: config.name,
    color: config.color,
    actionConfigMap: new Map(config.actionConfigMap),
    specialEquimentMap: new Map(config.specialEquimentMap),
    communityBuffMap: new Map(config.communityBuffMap)
  }
  for (const action of ACTION_LIST) {
    const item = next.actionConfigMap.get(action) ?? getActionConfigOf(action)
    const cloned: ActionConfigItem = { ...item, tea: [...(selected.value[action] ?? [])] }
    next.actionConfigMap.set(action, cloned)
  }
  setActionConfigApi(next, playerStore.presetIndex)
  visible.value = false
}

/** 已选饮料总数，用于按钮上的角标 */
const selectedCount = computed(() => ACTION_LIST.reduce((acc, action) => acc + currentTeaOf(action).length, 0))
</script>

<template>
  <button type="button" class="tool-btn is-sm drink-trigger" :title="t('饮料')" @click="open">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
      <path d="M4 8h12v5.5A5.5 5.5 0 0 1 10.5 19h-1A5.5 5.5 0 0 1 4 13.5V8Z" stroke-linejoin="round" />
      <path d="M16 9.5h1.8a2.7 2.7 0 1 1 0 5.4H16" stroke-linecap="round" />
      <path d="M7 5c0-.8.8-1.2.8-2M11 5c0-.8.8-1.2.8-2" stroke-linecap="round" />
    </svg>
    <span>{{ t("饮料") }}</span>
    <span v-if="selectedCount" class="drink-badge">{{ selectedCount }}</span>
  </button>

  <ToolModal
    :open="visible"
    :title="t('饮料')"
    width="min(1040px, 96vw)"
    @close="visible = false"
  >
    <p class="drink-hint">
      {{ t("每个技能最多选择 3 种饮料，只有勾选的饮料会计入利润与成本的核算") }}
    </p>
    <div class="drink-grid">
      <section v-for="action in ACTION_LIST" :key="action" class="drink-group">
        <header class="drink-head">
          <ToolItemIcon :hrid="`/actions/${action}`" :size="22" />
          <span class="drink-title">{{ t(action) }}</span>
          <span class="drink-count" :class="{ 'is-full': (selected[action]?.length ?? 0) >= MAX_DRINK }">
            {{ selected[action]?.length ?? 0 }}/{{ MAX_DRINK }}
          </span>
        </header>
        <div class="drink-chips">
          <button
            v-for="tea in getTeaListOf(action)"
            :key="tea.hrid"
            type="button"
            class="drink-chip"
            :class="{ 'is-on': isOn(action, tea.hrid) }"
            :title="`${t(tea.name)} · Lv.${tea.itemLevel}`"
            @click="toggle(action, tea.hrid)"
          >
            <ToolItemIcon :hrid="tea.hrid" :size="22" />
            <span>{{ t(tea.name) }}</span>
          </button>
        </div>
      </section>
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
</template>

<style scoped>
.drink-trigger {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

.drink-badge {
  min-width: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--brass) 20%, transparent);
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 10px;
  line-height: 16px;
  text-align: center;
}

.drink-hint {
  margin: 0 0 12px;
  color: var(--text-3);
  font-size: 12px;
}

.drink-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}

.drink-group {
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--text) 3%, transparent);
}

.drink-head {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}

.drink-title {
  color: var(--text);
  font-size: 12.5px;
  font-weight: 500;
}

.drink-count {
  margin-left: auto;
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 11px;
}

.drink-count.is-full {
  color: var(--brass);
}

.drink-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.drink-chip {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  padding: 3px 8px 3px 4px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: transparent;
  color: var(--text-2);
  font-size: 11.5px;
  cursor: pointer;
  transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;
}

.drink-chip:hover {
  border-color: color-mix(in srgb, var(--brass) 45%, var(--line));
  color: var(--text);
}

.drink-chip.is-on {
  border-color: var(--brass);
  background: color-mix(in srgb, var(--brass) 12%, transparent);
  color: var(--text);
}

@media (max-width: 860px) {
  .drink-grid {
    grid-template-columns: 1fr;
  }
}
</style>
