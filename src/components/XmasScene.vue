<script setup lang="ts">
import { currentLang, useTrans } from "@/locales"

const props = defineProps<{ open: boolean, preload?: boolean }>()
const emit = defineEmits<{ done: [] }>()

const t = useTrans()

/** 动画里的标题/落款跟随站点语言，由 iframe 页面读取 ?lang= 自行切换文案 */
const frameSrc = computed(() => `${import.meta.env.BASE_URL}xmas/xmas-tree.html?lang=${currentLang.value}`)

const mounted = ref(false)
const frameReady = ref(false)
const frameEl = ref<HTMLIFrameElement>()
let unmountTimer: number | undefined

function close() {
  emit("done")
}

/** iframe 只在收到 xmas-start 后才真正开播，预热期间不跑渲染循环 */
function tryStart() {
  if (!props.open || !frameReady.value) {
    return
  }
  frameEl.value?.contentWindow?.postMessage({ type: "xmas-start" }, "*")
}

function onMessage(event: MessageEvent) {
  const data = event.data as { type?: string } | null
  if (data?.type === "xmas-ready") {
    frameReady.value = true
    tryStart()
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    close()
  }
}

/* preload：公告展示期间就把动画页（含音乐）加载并初始化好，关闭公告后可以立即同步开播 */
watch(() => props.preload, (preload) => {
  if (preload) {
    window.clearTimeout(unmountTimer)
    mounted.value = true
  }
})

watch(() => props.open, (open) => {
  window.clearTimeout(unmountTimer)
  if (open) {
    mounted.value = true
    document.addEventListener("keydown", onKeydown)
    nextTick(() => {
      // 公告关闭时也会重置 overflow，放到下一拍再锁滚动，保证遮罩期间页面不动
      document.body.style.overflow = "hidden"
      tryStart()
    })
    return
  }
  document.removeEventListener("keydown", onKeydown)
  document.body.style.overflow = ""
  frameReady.value = false
  unmountTimer = window.setTimeout(() => {
    if (!props.preload) {
      mounted.value = false
    }
  }, 460)
})

onMounted(() => {
  window.addEventListener("message", onMessage)
  if (props.open || props.preload) {
    mounted.value = true
  }
})

onBeforeUnmount(() => {
  window.removeEventListener("message", onMessage)
  document.removeEventListener("keydown", onKeydown)
  window.clearTimeout(unmountTimer)
  document.body.style.overflow = ""
})
</script>

<template>
  <Teleport to="body">
    <div v-if="mounted" class="xmas-stage" :class="{ 'is-idle': !open }">
      <iframe
        ref="frameEl"
        class="xmas-frame"
        :src="frameSrc"
        title="Merry Christmas"
        allow="autoplay"
      />
      <button v-if="open" type="button" class="xmas-skip" :aria-label="t('关闭')" @click="close">
        <span>{{ t("关闭") }}</span>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
        </svg>
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
.xmas-stage {
  position: fixed;
  inset: 0;
  z-index: 70;
  overflow: hidden;
  background: #010205;
  opacity: 1;
  transition: opacity 0.45s var(--ease);
}

/* 预热状态：iframe 已加载但不播放、不可见、不拦截点击 */
.xmas-stage.is-idle {
  z-index: -1;
  opacity: 0;
  pointer-events: none;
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
  top: 20px;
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

@media (max-width: 640px) {
  .xmas-skip {
    right: 14px;
    top: 14px;
  }
}
</style>
