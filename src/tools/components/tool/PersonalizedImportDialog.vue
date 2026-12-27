<script lang="ts" setup>
import { IMPORT_SCRIPT_URL } from "@/lib/characterBridge"
import { openUserScriptWithManagerDetection } from "@/lib/scriptManager"
import { useMainSiteImport } from "@/tools/composables/useMainSiteImport"
import ToolModal from "@/tools/components/ToolModal.vue"
import ScriptManagerGuideDialog from "@/tools/components/tool/ScriptManagerGuideDialog.vue"
import { useTrans } from "@/locales"

const props = defineProps<{
  open: boolean
  mode: "install" | "update" | "import"
  version?: string
  latest?: string
}>()

const emit = defineEmits<{
  (e: "update:open", value: boolean): void
  (e: "imported"): void
  (e: "install-clicked"): void
}>()

const t = useTrans()
const { importing, requestImport } = useMainSiteImport()
const importError = ref("")
const scriptInstallUrl = IMPORT_SCRIPT_URL
const managerGuideOpen = ref(false)
const checkingManager = ref(false)
let detectionSeq = 0

const title = computed(() => {
  if (props.mode === "install") {
    return t("安装导入脚本")
  }
  if (props.mode === "update") {
    return t("更新导入脚本")
  }
  return t("导入角色数据")
})

const description = computed(() => {
  if (props.mode === "install") {
    return t("#个性化安装脚本说明")
  }
  if (props.mode === "update") {
    return t("导入脚本有新版本（{0} → {1}），请更新", [props.version || "?", props.latest || "?"])
  }
  return t("#个性化导入数据说明")
})

const note = computed(() => {
  if (props.mode === "import") {
    return t("#个性化导入保持主站登录")
  }
  if (props.mode === "install") {
    return t("#个性化脚本安装后提示")
  }
  return ""
})

const actionLabel = computed(() => (props.mode === "update" ? t("更新导入脚本") : t("安装导入脚本")))

watch(() => props.open, (open) => {
  if (open) {
    importError.value = ""
    managerGuideOpen.value = false
    return
  }
  detectionSeq += 1
  checkingManager.value = false
})

function close() {
  emit("update:open", false)
}

function onInstallClick(event: MouseEvent) {
  // 更新脚本时已确定浏览器装有脚本管理器，直接走默认链接行为
  if (props.mode !== "install") {
    emit("install-clicked")
    close()
    return
  }
  // 组合键 / 中键保留默认新标签页行为，不做检测
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return
  }
  if (checkingManager.value) {
    event.preventDefault()
    return
  }

  const { popup, detection } = openUserScriptWithManagerDetection(scriptInstallUrl)
  if (!popup) {
    // 新标签页被拦截时退回默认链接导航
    emit("install-clicked")
    close()
    return
  }
  event.preventDefault()
  checkingManager.value = true
  const seq = ++detectionSeq
  void detection.then((result) => {
    if (seq !== detectionSeq) {
      return
    }
    checkingManager.value = false
    if (result === "no-manager") {
      close()
      managerGuideOpen.value = true
      return
    }
    emit("install-clicked")
    close()
  })
}

function onGuideInstallClick() {
  emit("install-clicked")
}

async function onImport() {
  importError.value = ""
  const result = await requestImport()
  if (result.ok) {
    emit("update:open", false)
    emit("imported")
    return
  }
  if (result.message) {
    importError.value = result.message
    return
  }
  if (!result.cancelled) {
    importError.value = t("从主站导入失败，请确认已登录游戏主站标签页")
  }
}
</script>

<template>
  <ToolModal :open="open" :title="title" width="min(460px, 92vw)" @close="close">
    <div class="personalize-dialog">
      <div class="personalize-dialog-lead">
        <span class="personalize-dialog-icon" aria-hidden="true">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3v11M7.5 9.5 12 14l4.5-4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
          </svg>
        </span>
        <div class="personalize-dialog-copy">
          <p class="personalize-dialog-text">
            {{ description }}
          </p>
          <p v-if="note" class="personalize-dialog-note">
            {{ note }}
          </p>
        </div>
      </div>
      <p v-if="importError" class="personalize-dialog-error" role="alert">
        {{ importError }}
      </p>
    </div>

    <template #footer>
      <button type="button" class="tool-btn is-ghost" @click="close">
        {{ t("取消") }}
      </button>
      <a
        v-if="mode !== 'import'"
        :href="scriptInstallUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="tool-btn is-primary personalize-dialog-action"
        :class="{ 'is-loading': checkingManager }"
        :aria-disabled="checkingManager || undefined"
        @click="onInstallClick"
      >
        <span v-if="checkingManager" class="personalize-dialog-spinner" aria-hidden="true" />
        {{ checkingManager ? t("正在检测脚本管理器…") : actionLabel }}
      </a>
      <button
        v-else
        type="button"
        class="tool-btn is-primary personalize-dialog-action"
        :disabled="importing"
        @click="onImport"
      >
        <span v-if="importing" class="personalize-dialog-spinner" aria-hidden="true" />
        {{ importing ? t("导入中…") : t("从主站导入") }}
      </button>
    </template>
  </ToolModal>
  <ScriptManagerGuideDialog v-model:open="managerGuideOpen" @install-clicked="onGuideInstallClick" />
</template>

<style scoped>
.personalize-dialog {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.personalize-dialog-lead {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.personalize-dialog-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 1px solid color-mix(in srgb, var(--brass) 42%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--brass) 13%, transparent);
  color: var(--brass);
}

.personalize-dialog-copy {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.personalize-dialog-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: var(--text-2);
}

.personalize-dialog-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-3);
}

.personalize-dialog-error {
  margin: 0;
  padding: 8px 10px;
  border: 1px solid color-mix(in srgb, var(--down) 38%, var(--line));
  border-radius: 8px;
  background: color-mix(in srgb, var(--down) 10%, transparent);
  font-size: 12px;
  line-height: 1.6;
  color: var(--down);
}

.personalize-dialog-action.tool-btn {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
  text-decoration: none;
}

.personalize-dialog-action.is-loading {
  cursor: progress;
  opacity: 0.88;
  pointer-events: none;
}

.personalize-dialog-spinner {
  width: 12px;
  height: 12px;
  border: 2px solid color-mix(in srgb, currentColor 30%, transparent);
  border-top-color: currentColor;
  border-radius: 50%;
  animation: personalize-spin 0.7s linear infinite;
}

@keyframes personalize-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .personalize-dialog-spinner {
    animation: none;
  }
}
</style>
