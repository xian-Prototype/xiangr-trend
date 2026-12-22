<script setup lang="ts">
import { useTrans } from "@/locales"

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ done: [] }>()

const t = useTrans()

const frameSrc = `${import.meta.env.BASE_URL}xmas/xmas-tree.html`

let fallbackTimer: number | undefined

function close() {
  emit("done")
}

/** 动画页播放结束时由 iframe 内部 postMessage 通知，父页立即收起 */
function onMessage(event: MessageEvent) {
  const data = event.data as { type?: string } | null
  if (data && data.type === "xmas-done") {
    close()
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    close()
  }
}

function cleanup() {
  window.removeEventListener("message", onMessage)
  document.removeEventListener("keydown", onKeydown)
  window.clearTimeout(fallbackTimer)
  document.body.style.overflow = ""
}

watch(() => props.open, (open) => {
  if (open) {
    window.addEventListener("message", onMessage)
    document.addEventListener("keydown", onKeydown)
    // 公告关闭时也会重置 overflow，放到下一拍再锁滚动，保证遮罩期间页面不动
    nextTick(() => {
      document.body.style.overflow = "hidden"
    })
    // 兜底：iframe 异常（例如不支持 WebGL2）时，到点自动收起
    fallbackTimer = window.setTimeout(close, 20000)
  }
  else {
    cleanup()
  }
})

onBeforeUnmount(cleanup)
</script>

<template>
  <Teleport to="body">
    <Transition name="xmas">
      <div v-if="open" class="xmas-scene" role="dialog" aria-modal="true" :aria-label="t('公告正文')">
        <iframe class="xmas-frame" :src="frameSrc" title="Merry Christmas" allow="autoplay" />
        <button type="button" class="xmas-skip" :aria-label="t('关闭')" @click="close">
          <span>{{ t("关闭") }}</span>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
          </svg>
        </button>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.xmas-scene {
  position: fixed;
  inset: 0;
  z-index: 70;
  overflow: hidden;
  background: #010205;
}

.xmas-frame {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  background: #010205;
}

.xmas-skip {
  position: absolute;
  right: 22px;
  bottom: 20px;
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 7px 15px;
  border: 1px solid color-mix(in srgb, #ffe08c 34%, transparent);
  border-radius: 999px;
  background: rgba(10, 12, 18, 0.55);
  backdrop-filter: blur(8px);
  color: color-mix(in srgb, #ffe08c 92%, transparent);
  font-size: 12px;
  letter-spacing: 0.14em;
  opacity: 0.85;
  transition: opacity 0.25s var(--ease), border-color 0.25s var(--ease), background 0.25s var(--ease);
}

.xmas-skip:hover {
  border-color: color-mix(in srgb, #ffe08c 62%, transparent);
  background: rgba(10, 12, 18, 0.78);
  opacity: 1;
}

.xmas-enter-active,
.xmas-leave-active {
  transition: opacity 0.45s var(--ease);
}

.xmas-enter-from,
.xmas-leave-to {
  opacity: 0;
}
</style>
