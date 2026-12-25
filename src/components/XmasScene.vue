<script setup lang="ts">
import { currentLang, useTrans } from "@/locales"

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ done: [] }>()

const t = useTrans()

/** 三段界面：提示页 → 佩戴耳机页 → 正片 */
type Phase = "intro" | "wear" | "play"

const phase = ref<Phase>("intro")
const muted = ref(false)
const frameRef = ref<HTMLIFrameElement>()

/** 佩戴耳机页的可见性：单独控制淡出，等它彻底消失才衔接正片 */
const wearVisible = ref(false)
/** 佩戴耳机页停留时长与淡出时长 */
const WEAR_DWELL = 1900
const VEIL_OUT = 1200
let wearTimer: number | undefined

/** 固定住语言：挂载后语言初始化若改变 lang 参数会让 iframe 重新导航、画面退回第一帧 */
const frameLang = ref(currentLang.value)

/** 带 preload 参数：公告一关就开始下载场景与音乐，真正开始时直接接管画面 */
const frameSrc = computed(() =>
  `${import.meta.env.BASE_URL}xmas/xmas-tree.html?preload=1&lang=${frameLang.value}`
)

function close() {
  stopHandshake()
  emit("done")
}

/**
 * 开始信号采用「重复发送 + 回执」：
 * iframe 尚未完成解析时注册的监听还不存在，单次 postMessage 会丢失，画面就会永远停在前置帧
 */
const RETRY_INTERVAL = 300
const RETRY_LIMIT = 60
let retryTimer: number | undefined
let retryCount = 0

function stopHandshake() {
  window.clearInterval(retryTimer)
  retryTimer = undefined
  retryCount = 0
}

function notifyFrame() {
  frameRef.value?.contentWindow?.postMessage({ type: "xmas-start", muted: muted.value }, window.location.origin)
}

function startHandshake() {
  stopHandshake()
  notifyFrame()
  retryTimer = window.setInterval(() => {
    retryCount += 1
    if (retryCount > RETRY_LIMIT) {
      stopHandshake()
      return
    }
    notifyFrame()
  }, RETRY_INTERVAL)
}

function onFrameMessage(event: MessageEvent) {
  if (event.origin !== window.location.origin) return
  if ((event.data as { type?: string })?.type === "xmas-started") {
    stopHandshake()
  }
}

/** 开始播正片；withSound=false 时静音播放 */
function play(withSound: boolean) {
  window.clearTimeout(wearTimer)
  muted.value = !withSound
  phase.value = "play"
  nextTick(startHandshake)
}

/** 先给对方戴上耳机的提示，页面完整淡出后再开播 */
function onboard() {
  window.clearTimeout(wearTimer)
  phase.value = "wear"
  wearVisible.value = true
  wearTimer = window.setTimeout(() => {
    wearVisible.value = false
    wearTimer = window.setTimeout(() => play(true), VEIL_OUT)
  }, WEAR_DWELL)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    close()
  }
}

watch(() => props.open, (open) => {
  window.clearTimeout(wearTimer)
  stopHandshake()
  phase.value = "intro"
  wearVisible.value = false
  muted.value = false
  if (open) {
    frameLang.value = currentLang.value
    window.addEventListener("message", onFrameMessage)
    document.addEventListener("keydown", onKeydown)
    // 公告关闭时也会重置 overflow，放到下一拍再锁滚动，保证遮罩期间页面不动
    nextTick(() => {
      document.body.style.overflow = "hidden"
    })
    return
  }
  window.removeEventListener("message", onFrameMessage)
  document.removeEventListener("keydown", onKeydown)
  document.body.style.overflow = ""
})

onBeforeUnmount(() => {
  window.clearTimeout(wearTimer)
  stopHandshake()
  window.removeEventListener("message", onFrameMessage)
  document.removeEventListener("keydown", onKeydown)
  document.body.style.overflow = ""
})
</script>

<template>
  <Teleport to="body">
    <Transition name="xmas">
      <div v-if="open" class="xmas-stage" role="dialog" aria-modal="true" :aria-label="t('圣诞祝福')">
        <div class="xmas-frame-shell" :class="{ 'is-live': phase === 'play' }">
          <iframe ref="frameRef" class="xmas-frame" :src="frameSrc" title="Merry Christmas" allow="autoplay" />
        </div>

        <Transition name="xmas-veil">
          <section v-if="phase === 'intro'" class="xmas-veil">
            <div class="xmas-inner">
              <p class="xmas-kicker">Merry Christmas</p>
              <h2 class="xmas-title">{{ t("圣诞祝福") }}</h2>
              <p class="xmas-note">
                {{ t("我们为您准备了圣诞祝福，播放时会有音乐。\n若您不便观看，可以选择不观看，或关闭声音。") }}
              </p>
              <div class="xmas-actions">
                <button type="button" class="xmas-btn" @click="close">
                  {{ t("不观看") }}
                </button>
                <button type="button" class="xmas-btn" @click="play(false)">
                  {{ t("关闭声音") }}
                </button>
                <button type="button" class="xmas-btn is-primary" @click="onboard">
                  {{ t("让我们开始吧！") }}
                </button>
              </div>
            </div>
          </section>
        </Transition>

        <Transition name="xmas-veil">
          <section v-if="phase === 'wear' && wearVisible" class="xmas-veil">
            <div class="xmas-inner is-center">
              <svg class="xmas-headphone" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M2 12.124C2 6.533 6.477 2 12 2s10 4.533 10 10.124v5.243c0 .817 0 1.378-.143 1.87a3.52 3.52 0 0 1-1.847 2.188c-.458.22-1.004.307-1.801.434l-.13.02a13 13 0 0 1-.727.105c-.209.02-.422.027-.64-.016a2.1 2.1 0 0 1-1.561-1.35a2.2 2.2 0 0 1-.116-.639c-.012-.204-.012-.452-.012-.742v-4.173c0-.425 0-.791.097-1.105a2.1 2.1 0 0 1 1.528-1.43c.316-.073.677-.044 1.096-.01l.093.007l.11.01c.783.062 1.32.104 1.775.275q.481.181.883.487v-1.174c0-4.811-3.853-8.711-8.605-8.711s-8.605 3.9-8.605 8.711v1.174c.267-.203.563-.368.883-.487c.455-.17.992-.213 1.775-.276l.11-.009l.093-.007c.42-.034.78-.063 1.096.01a2.1 2.1 0 0 1 1.528 1.43c.098.314.097.68.097 1.105v4.172c0 .291 0 .54-.012.743c-.012.213-.04.427-.116.638a2.1 2.1 0 0 1-1.56 1.35a2.2 2.2 0 0 1-.641.017c-.201-.02-.444-.059-.727-.104l-.13-.02c-.797-.128-1.344-.215-1.801-.436a3.52 3.52 0 0 1-1.847-2.188c-.118-.405-.139-.857-.142-1.461L2 17.58z" />
                <path fill-rule="evenodd" d="M12 5.75a.75.75 0 0 1 .75.75v5a.75.75 0 0 1-1.5 0v-5a.75.75 0 0 1 .75-.75m3 1.5a.75.75 0 0 1 .75.75v2a.75.75 0 0 1-1.5 0V8a.75.75 0 0 1 .75-.75m-6 0a.75.75 0 0 1 .75.75v2a.75.75 0 0 1-1.5 0V8A.75.75 0 0 1 9 7.25" clip-rule="evenodd" opacity=".5" />
              </svg>
              <p class="xmas-wear">{{ t("佩戴耳机，体验更佳") }}</p>
            </div>
          </section>
        </Transition>

        <button v-if="phase === 'play'" type="button" class="xmas-skip" :aria-label="t('关闭')" @click="close">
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
.xmas-stage {
  position: fixed;
  inset: 0;
  z-index: 70;
  overflow: hidden;
  background: #05070c;
}

/* 预加载期间保持布局与渲染，只是不可见、不接收点击，避免真开播时从头初始化 */
.xmas-frame-shell {
  position: absolute;
  inset: 0;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.7s var(--ease);
}

.xmas-frame-shell.is-live {
  opacity: 1;
  pointer-events: auto;
}

.xmas-frame {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  background: #010205;
}

.xmas-veil {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 32px 24px;
  background: #05070c;
  color: #fff;
  text-align: center;
}

.xmas-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 640px;
}

.xmas-kicker {
  margin: 0 0 18px;
  color: color-mix(in srgb, #fff 42%, transparent);
  font-size: 11px;
  letter-spacing: 0.42em;
  text-transform: uppercase;
}

.xmas-title {
  margin: 0;
  font-size: clamp(24px, 4.4vw, 34px);
  font-weight: 500;
  letter-spacing: 0.16em;
}

.xmas-note {
  margin: 22px 0 0;
  max-width: 26em;
  color: color-mix(in srgb, #fff 68%, transparent);
  font-size: clamp(13px, 1.7vw, 15px);
  line-height: 2;
  letter-spacing: 0.04em;
  white-space: pre-line;
}

.xmas-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  margin-top: 34px;
}

.xmas-btn {
  padding: 11px 24px;
  border: 1px solid color-mix(in srgb, #fff 22%, transparent);
  border-radius: 999px;
  background: transparent;
  color: color-mix(in srgb, #fff 80%, transparent);
  font-size: 13px;
  letter-spacing: 0.08em;
  transition: border-color 0.24s var(--ease), color 0.24s var(--ease), background 0.24s var(--ease), transform 0.24s var(--ease);
}

.xmas-btn:hover {
  border-color: color-mix(in srgb, #fff 52%, transparent);
  color: #fff;
  transform: translateY(-1px);
}

.xmas-btn.is-primary {
  border-color: #fff;
  background: #fff;
  color: #05070c;
  font-weight: 600;
}

.xmas-btn.is-primary:hover {
  background: color-mix(in srgb, #fff 88%, transparent);
  color: #05070c;
}

.xmas-inner.is-center {
  gap: 26px;
}

.xmas-headphone {
  width: clamp(64px, 10vw, 82px);
  height: auto;
  color: color-mix(in srgb, #fff 92%, transparent);
}

.xmas-wear {
  margin: 0;
  font-size: clamp(14px, 2vw, 17px);
  letter-spacing: 0.2em;
  color: color-mix(in srgb, #fff 88%, transparent);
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

.xmas-enter-active,
.xmas-leave-active {
  transition: opacity 0.45s var(--ease);
}

.xmas-enter-from,
.xmas-leave-to {
  opacity: 0;
}

/* 提示页与佩戴耳机页的淡入淡出 */
.xmas-veil-enter-active,
.xmas-veil-leave-active {
  transition: opacity 0.5s var(--ease);
}

.xmas-veil-leave-active {
  transition-duration: 1.2s;
}

.xmas-veil-enter-from,
.xmas-veil-leave-to {
  opacity: 0;
}

@media (max-width: 640px) {
  .xmas-skip {
    right: 14px;
    top: 14px;
  }

  .xmas-actions {
    flex-direction: column;
    align-items: stretch;
    width: 100%;
    max-width: 280px;
  }

  .xmas-btn {
    justify-content: center;
  }
}
</style>
