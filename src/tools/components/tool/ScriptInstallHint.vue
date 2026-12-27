<script lang="ts" setup>
import { IMPORT_SCRIPT_URL, probeImportScriptInstall } from "@/lib/characterBridge"
import { openUserScriptWithManagerDetection } from "@/lib/scriptManager"
import { useImportScriptState } from "@/tools/composables/useImportScriptState"
import ScriptManagerGuideDialog from "@/tools/components/tool/ScriptManagerGuideDialog.vue"
import { useTrans } from "@/locales"

const props = withDefaults(defineProps<{
  /** 是否在脚本版本过旧时也显示更新提示 */
  showOutdated?: boolean
}>(), {
  showOutdated: true
})

const t = useTrans()
const { state } = useImportScriptState()
const scriptInstallUrl = IMPORT_SCRIPT_URL
const managerGuideOpen = ref(false)
const checkingInstall = ref(false)
let detectionSeq = 0
let awaitingInstall = false
let awaitTimer: number | undefined

function stopAwaitInstall() {
  awaitingInstall = false
  if (awaitTimer) {
    window.clearTimeout(awaitTimer)
    awaitTimer = undefined
  }
}

function startAwaitInstall() {
  stopAwaitInstall()
  awaitingInstall = true
  awaitTimer = window.setTimeout(() => {
    awaitingInstall = false
    awaitTimer = undefined
  }, 120000)
}

async function checkInstalledAfterReturn() {
  if (!awaitingInstall || document.visibilityState !== "visible") {
    return
  }
  const probed = await probeImportScriptInstall()
  if (!probed?.installed || !awaitingInstall) {
    return
  }
  stopAwaitInstall()
  state.value = probed
}

onMounted(() => {
  document.addEventListener("visibilitychange", checkInstalledAfterReturn)
  window.addEventListener("focus", checkInstalledAfterReturn)
})

onBeforeUnmount(() => {
  document.removeEventListener("visibilitychange", checkInstalledAfterReturn)
  window.removeEventListener("focus", checkInstalledAfterReturn)
  stopAwaitInstall()
  detectionSeq += 1
  checkingInstall.value = false
})

function onInstallClick(event: MouseEvent) {
  if (mode.value !== "install") {
    startAwaitInstall()
    return
  }
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return
  }
  if (checkingInstall.value) {
    event.preventDefault()
    return
  }
  const { popup, detection } = openUserScriptWithManagerDetection(scriptInstallUrl)
  if (!popup) {
    startAwaitInstall()
    return
  }
  event.preventDefault()
  checkingInstall.value = true
  const seq = ++detectionSeq
  void detection.then((result) => {
    if (seq !== detectionSeq) {
      return
    }
    checkingInstall.value = false
    if (result === "no-manager") {
      managerGuideOpen.value = true
      return
    }
    startAwaitInstall()
  })
}

function onGuideInstallClick() {
  startAwaitInstall()
}

const mode = computed<"" | "install" | "update">(() => {
  if (!state.value) {
    return ""
  }
  if (!state.value.installed) {
    return "install"
  }
  if (props.showOutdated && state.value.outdated) {
    return "update"
  }
  return ""
})

const message = computed(() => {
  if (mode.value === "update") {
    return t("导入脚本有新版本（{0} → {1}），请更新", [state.value?.version || "?", state.value?.latest || "?"])
  }
  return t("未检测到导入脚本，请先安装")
})

const actionLabel = computed(() => (mode.value === "update" ? t("更新导入脚本") : t("安装导入脚本")))
</script>

<template>
  <div v-if="mode" class="script-hint" role="status">
    <a
      :href="scriptInstallUrl"
      target="_blank"
      rel="noopener noreferrer"
      class="script-hint-icon"
      :aria-label="actionLabel"
      :title="actionLabel"
      @click="onInstallClick"
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 3v11M7.5 9.5 12 14l4.5-4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
      </svg>
    </a>
    <p class="script-hint-text">
      {{ message }}
    </p>
    <a
      :href="scriptInstallUrl"
      target="_blank"
      rel="noopener noreferrer"
      class="tool-btn is-ghost script-hint-action"
      :class="{ 'is-loading': checkingInstall }"
      :aria-disabled="checkingInstall || undefined"
      @click="onInstallClick"
    >
      <span v-if="checkingInstall" class="script-hint-spinner" aria-hidden="true" />
      {{ checkingInstall ? t("正在检测脚本管理器…") : actionLabel }}
    </a>
    <ScriptManagerGuideDialog v-model:open="managerGuideOpen" @install-clicked="onGuideInstallClick" />
  </div>
</template>

<style scoped>
/* 导入脚本提示：沿用站内提示卡风格（虚线黄铜边框 + 淡黄底 + 常驻边框按钮） */
.script-hint {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 12px;
  align-items: center;
  margin: 10px 0 0;
  padding: 10px 12px;
  border: 1px dashed color-mix(in srgb, var(--brass) 45%, var(--line));
  border-radius: 10px;
  background: color-mix(in srgb, var(--brass) 7%, transparent);
}

.script-hint-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 1px solid color-mix(in srgb, var(--brass) 42%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--brass) 14%, transparent);
  color: var(--brass);
  text-decoration: none;
  cursor: pointer;
  transition: border-color 0.16s var(--ease), background 0.16s var(--ease), color 0.16s var(--ease);
}

.script-hint-icon:hover,
.script-hint-icon:focus-visible {
  border-color: var(--brass);
  background: color-mix(in srgb, var(--brass) 24%, transparent);
  color: color-mix(in srgb, var(--brass) 82%, white);
  outline: none;
}

.script-hint-text {
  flex: 1 1 200px;
  min-width: 0;
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-2);
}

.script-hint-action.tool-btn {
  flex: none;
  border-color: color-mix(in srgb, var(--text-3) 45%, var(--line-strong));
  background: var(--panel);
  color: var(--text);
  text-decoration: none;
}

.script-hint-action.tool-btn:hover {
  border-color: var(--brass);
  background: color-mix(in srgb, var(--brass) 10%, transparent);
  color: var(--brass);
}

.script-hint-action.is-loading {
  cursor: progress;
  opacity: 0.85;
  pointer-events: none;
}

.script-hint-spinner {
  display: inline-block;
  width: 12px;
  height: 12px;
  margin-right: 6px;
  border: 2px solid color-mix(in srgb, currentColor 30%, transparent);
  border-top-color: currentColor;
  border-radius: 50%;
  vertical-align: -2px;
  animation: script-hint-spin 0.7s linear infinite;
}

@keyframes script-hint-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .script-hint-spinner {
    animation: none;
  }
}
</style>
