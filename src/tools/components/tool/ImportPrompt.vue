<script lang="ts" setup>
import { useTrans } from "@/locales"
import { useMainSiteImport } from "@/tools/composables/useMainSiteImport"

withDefaults(defineProps<{
  /** 主提示文案；默认使用站内统一的未导入提示 */
  text?: string
}>(), {
  text: ""
})

const t = useTrans()
const { importing, requestImport } = useMainSiteImport()
const importError = ref("")

async function onImport() {
  importError.value = ""
  const result = await requestImport()
  if (!result.ok && !result.cancelled) {
    importError.value = result.message || t("从主站导入失败，请确认已登录游戏主站标签页")
  }
}
</script>

<template>
  <div class="import-prompt" role="status">
    <span class="import-prompt-icon" aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 3v11M7.5 9.5 12 14l4.5-4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
      </svg>
    </span>
    <div class="import-prompt-body">
      <p class="import-prompt-title">
        {{ t("尚未导入角色快照") }}
      </p>
      <p class="import-prompt-text">
        {{ text || t("请先在主站使用一键导入角色快照") }}
      </p>
      <p class="import-prompt-hint">
        {{ t("安装油猴脚本并打开已登录的游戏页后，点击「从主站导入」即可读取当前角色快照。") }}
      </p>
      <div class="import-prompt-actions">
        <button type="button" class="tool-btn is-primary import-prompt-import" :disabled="importing" @click="onImport">
          {{ importing ? t("导入中…") : t("从主站导入") }}
        </button>
        <a class="tool-btn is-ghost import-prompt-action" href="#/assets">
          {{ t("前往资产估值并导入") }}
        </a>
      </div>
      <p v-if="importError" class="import-prompt-error">
        {{ importError }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.import-prompt {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 14px 16px;
  border: 1px dashed color-mix(in srgb, var(--brass) 45%, var(--line));
  border-radius: 12px;
  background: color-mix(in srgb, var(--brass) 7%, transparent);
  font-family: var(--font-ui);
}

.import-prompt-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid color-mix(in srgb, var(--brass) 42%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--brass) 14%, transparent);
  color: var(--brass);
}

.import-prompt-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.import-prompt-title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text);
}

.import-prompt-text {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-2);
}

.import-prompt-hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-3);
}

.import-prompt-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-top: 6px;
}

.import-prompt-import.tool-btn {
  text-decoration: none;
}

.import-prompt-action.tool-btn {
  border-color: color-mix(in srgb, var(--text-3) 45%, var(--line-strong));
  background: var(--panel);
  color: var(--text);
  text-decoration: none;
}

.import-prompt-action.tool-btn:hover {
  border-color: var(--brass);
  background: color-mix(in srgb, var(--brass) 10%, transparent);
  color: var(--brass);
}

.import-prompt-error {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--down);
}
</style>
