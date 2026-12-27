<script lang="ts" setup>
import { useTrans } from "@/locales"
import {
  CHARACTER_IMPORTED_EVENT,
  PARTY_IMPORTED_EVENT,
  clearAllCharacterSnapshots,
  clearCharacterSnapshot,
  clearPartySnapshots,
  hasCharacterSnapshot,
  readPartySnapshots
} from "@/lib/characterBridge"
import ToolModal from "@/tools/components/ToolModal.vue"

const t = useTrans()

const dialogOpen = ref(false)
const hasSelf = ref(false)
const partyCount = ref(0)

function refreshState() {
  hasSelf.value = hasCharacterSnapshot()
  partyCount.value = readPartySnapshots().length
}

refreshState()

const canClear = computed(() => hasSelf.value || partyCount.value > 0)

/** 只有个人数据时直接清除；同时存在队友数据时先询问清除范围 */
function onClearClick() {
  refreshState()
  if (!canClear.value) {
    return
  }
  if (partyCount.value > 0) {
    dialogOpen.value = true
    return
  }
  clearCharacterSnapshot()
}

function clearPartyOnly() {
  clearPartySnapshots()
  dialogOpen.value = false
}

function clearSelfOnly() {
  clearCharacterSnapshot()
  dialogOpen.value = false
}

function clearEverything() {
  clearAllCharacterSnapshots()
  dialogOpen.value = false
}

onMounted(() => {
  refreshState()
  window.addEventListener(CHARACTER_IMPORTED_EVENT, refreshState)
  window.addEventListener(PARTY_IMPORTED_EVENT, refreshState)
})

onBeforeUnmount(() => {
  window.removeEventListener(CHARACTER_IMPORTED_EVENT, refreshState)
  window.removeEventListener(PARTY_IMPORTED_EVENT, refreshState)
})
</script>

<template>
  <button type="button" class="tool-btn is-ghost is-sm clear-character-btn" :disabled="!canClear" @click="onClearClick">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M10 11v6M14 11v6" />
    </svg>
    <span>{{ t("清除当前角色数据") }}</span>
  </button>

  <ToolModal :open="dialogOpen" :title="t('清除角色数据')" width="min(460px, 92vw)" @close="dialogOpen = false">
    <p class="tool-confirm-message">
      {{ t("当前存在多角色数据，是否要清除？") }}
    </p>
    <p class="clear-character-note">
      {{ t("清除后各工具页需要重新导入角色快照，该操作不可撤销。") }}
    </p>
    <template #footer>
      <button type="button" class="tool-btn is-ghost" @click="dialogOpen = false">
        {{ t("取消") }}
      </button>
      <button type="button" class="tool-btn is-ghost" @click="clearPartyOnly">
        {{ t("清除队友数据") }}
      </button>
      <button type="button" class="tool-btn is-ghost" @click="clearSelfOnly">
        {{ t("清除个人数据") }}
      </button>
      <button type="button" class="tool-btn is-danger" @click="clearEverything">
        {{ t("全部清除") }}
      </button>
    </template>
  </ToolModal>
</template>

<style scoped>
.clear-character-btn {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

.clear-character-note {
  margin: 8px 0 0;
  color: var(--text-3);
  font-size: 12.5px;
  line-height: 1.6;
}
</style>
