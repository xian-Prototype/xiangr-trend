<script lang="ts" setup>
import { IMPORT_SCRIPT_URL } from "@/lib/characterBridge"
import ToolModal from "@/tools/components/ToolModal.vue"
import { useTrans } from "@/locales"

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  (e: "update:open", value: boolean): void
  (e: "install-clicked"): void
}>()

const t = useTrans()
const scriptInstallUrl = IMPORT_SCRIPT_URL

const managers = [
  {
    name: "Tampermonkey",
    url: "https://www.tampermonkey.net/",
    descKey: "#脚本管理器Tampermonkey说明"
  },
  {
    name: "Violentmonkey",
    url: "https://violentmonkey.github.io/get-it/",
    descKey: "#脚本管理器Violentmonkey说明"
  }
]

function close() {
  emit("update:open", false)
}

function onContinue() {
  emit("install-clicked")
  close()
}
</script>

<template>
  <ToolModal :open="props.open" :title="t('安装脚本管理器')" width="min(520px, 94vw)" @close="close">
    <div class="manager-guide">
      <p class="manager-guide-intro">
        {{ t("#脚本管理器说明") }}
      </p>

      <div class="manager-cards">
        <a
          v-for="manager in managers"
          :key="manager.name"
          :href="manager.url"
          target="_blank"
          rel="noopener noreferrer"
          class="manager-card"
        >
          <span class="manager-card-badge" aria-hidden="true">{{ manager.name.slice(0, 1) }}</span>
          <span class="manager-card-body">
            <strong class="manager-card-name">{{ manager.name }}</strong>
            <span class="manager-card-desc">{{ t(manager.descKey) }}</span>
          </span>
          <span class="manager-card-action">
            {{ t("前往安装") }}
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
        </a>
      </div>

      <ol class="manager-steps">
        <li>{{ t("#脚本管理器步骤1") }}</li>
        <li>{{ t("#脚本管理器步骤2") }}</li>
        <li>{{ t("#脚本管理器步骤3") }}</li>
      </ol>

      <p class="manager-guide-hint">
        {{ t("#脚本管理器检测提示") }}
      </p>
    </div>

    <template #footer>
      <button type="button" class="tool-btn is-ghost" @click="close">
        {{ t("关闭") }}
      </button>
      <a
        :href="scriptInstallUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="tool-btn is-primary manager-guide-action"
        @click="onContinue"
      >
        {{ t("继续安装导入脚本") }}
      </a>
    </template>
  </ToolModal>
</template>

<style scoped>
.manager-guide {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.manager-guide-intro {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: var(--text-2);
}

.manager-cards {
  display: grid;
  gap: 8px;
}

.manager-card {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: color-mix(in srgb, var(--panel-2) 72%, transparent);
  text-decoration: none;
  transition: border-color 0.18s var(--ease), background 0.18s var(--ease);
}

.manager-card:hover,
.manager-card:focus-visible {
  border-color: color-mix(in srgb, var(--brass) 55%, var(--line));
  background: color-mix(in srgb, var(--brass) 8%, var(--panel));
  outline: none;
}

.manager-card-badge {
  display: grid;
  flex: none;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid color-mix(in srgb, var(--brass) 42%, transparent);
  border-radius: 9px;
  background: color-mix(in srgb, var(--brass) 12%, transparent);
  color: var(--brass);
  font-size: 13px;
  font-weight: 700;
}

.manager-card-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.manager-card-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.manager-card-desc {
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-3);
}

.manager-card-action {
  display: inline-flex;
  flex: none;
  gap: 3px;
  align-items: center;
  font-size: 12px;
  color: var(--brass);
  white-space: nowrap;
}

.manager-steps {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
  counter-reset: manager-step;
}

.manager-steps li {
  position: relative;
  padding-left: 24px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-2);
  counter-increment: manager-step;
}

.manager-steps li::before {
  content: counter(manager-step);
  position: absolute;
  top: 1px;
  left: 0;
  display: grid;
  place-items: center;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--brass) 16%, transparent);
  color: var(--brass);
  font-size: 10.5px;
  font-weight: 700;
}

.manager-guide-hint {
  margin: 0;
  padding: 8px 10px;
  border: 1px dashed color-mix(in srgb, var(--brass) 38%, var(--line));
  border-radius: 8px;
  background: color-mix(in srgb, var(--brass) 6%, transparent);
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--text-3);
}

.manager-guide-action.tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
}
</style>
