<script setup lang="ts">
import { useTrans } from "@/locales"

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; snooze: [] }>()

const t = useTrans()

const closeButton = ref<HTMLButtonElement>()
const bgmAudio = ref<HTMLAudioElement>()
const bgmSrc = `${import.meta.env.BASE_URL}audio/happy-birthday.mp3`
let waitingGesture = false

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    emit("close")
  }
}

function onUserGesture() {
  stopWaitingGesture()
  bgmAudio.value?.play().catch(() => {})
}

function stopWaitingGesture() {
  window.removeEventListener("pointerdown", onUserGesture, true)
  window.removeEventListener("keydown", onUserGesture, true)
  waitingGesture = false
}

/** 公告打开时播放一次生日音乐；关闭弹窗不暂停，自动播放被拦截时等待首次交互 */
function playBgm() {
  const audio = bgmAudio.value
  if (!audio || !audio.paused) {
    return
  }
  audio.currentTime = 0
  audio.volume = 0.65
  audio.play().catch(() => {
    if (waitingGesture) {
      return
    }
    waitingGesture = true
    window.addEventListener("pointerdown", onUserGesture, true)
    window.addEventListener("keydown", onUserGesture, true)
  })
}

watch(() => props.open, (open) => {
  if (open) {
    document.addEventListener("keydown", onKeydown)
    document.body.style.overflow = "hidden"
    nextTick(() => {
      closeButton.value?.focus()
      playBgm()
    })
  }
  else {
    document.removeEventListener("keydown", onKeydown)
    document.body.style.overflow = ""
  }
})

onBeforeUnmount(() => {
  document.removeEventListener("keydown", onKeydown)
  document.body.style.overflow = ""
  stopWaitingGesture()
})

/* 生日动效：固定种子生成稳定的轻量粒子布局，避免每次打开都乱跳 */
function makeRng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

const rng = makeRng(20261216)

const CONFETTI_COLORS = ["#ffd166", "#ff8fa3", "#7bdff2", "#b8f2a0", "#c3a6ff", "#ffb37a", "#fff3c4"]
const BALLOON_COLORS = ["#ff8fa3", "#ffd166", "#c3a6ff", "#7bdff2", "#b8f2a0", "#ffb37a"]

const balloons = Array.from({ length: 6 }, (_, index) => {
  const duration = 11 + rng() * 7
  const delay = -(rng() * 12)
  const scale = 0.72 + rng() * 0.5
  const x = 4 + rng() * 92
  const size = 28 + rng() * 14
  return {
    id: index,
    style: `left:${x.toFixed(2)}%;--dur:${duration.toFixed(2)}s;--delay:${delay.toFixed(2)}s;--scale:${scale.toFixed(2)};--size:${size.toFixed(1)}px;--color:${BALLOON_COLORS[index % BALLOON_COLORS.length]};`
  }
})

const confetti = Array.from({ length: 44 }, (_, index) => {
  const duration = 3.8 + rng() * 3.4
  const delay = -(rng() * duration)
  const drift = (rng() * 2 - 1) * 120
  const width = 6 + rng() * 5
  const height = width * (1.6 + rng() * 1)
  const spin = rng() > 0.5 ? 1 : -1
  const rounded = rng() > 0.68 ? "999px" : "2px"
  const x = rng() * 100
  return {
    id: index,
    style: `left:${x.toFixed(2)}%;width:${width.toFixed(1)}px;height:${height.toFixed(1)}px;background:${CONFETTI_COLORS[index % CONFETTI_COLORS.length]};border-radius:${rounded};--dur:${duration.toFixed(2)}s;--delay:${delay.toFixed(2)}s;--drift:${drift.toFixed(0)}px;--spin:${spin};`
  }
})

const FIREWORK_RINGS = [
  { count: 8, ratio: 0.42, delay: 0, size: 2.2, glow: 7 },
  { count: 12, ratio: 0.7, delay: 0.07, size: 2.6, glow: 9 },
  { count: 16, ratio: 1, delay: 0.14, size: 3, glow: 11 }
]

const FIREWORK_COLORS = ["#ffd166", "#ff8fa3", "#8ecbff", "#b388ff", "#7cf5c4", "#ff9f6b", "#ff6bd6", "#fff0a8"]

const fireworkBands = [0, 1, 2, 3, 4]
for (let i = fireworkBands.length - 1; i > 0; i--) {
  const j = Math.floor(rng() * (i + 1))
  const temp = fireworkBands[i]!
  fireworkBands[i] = fireworkBands[j]!
  fireworkBands[j] = temp
}

const FIREWORK_SPECS = fireworkBands.map((band, index) => ({
  x: 5 + band * 18 + rng() * 13,
  y: 8 + rng() * 29,
  color: FIREWORK_COLORS[Math.floor(rng() * FIREWORK_COLORS.length)]!,
  dist: 78 + rng() * 34,
  duration: 2.9 + rng() * 1.7,
  delay: index * 0.9 + rng() * 0.5
}))

const fireworks = FIREWORK_SPECS.map((spec, index) => {
  let particleId = 0
  const particles = FIREWORK_RINGS.flatMap((ring, ringIndex) =>
    Array.from({ length: ring.count }, (_, particle) => {
      const angle = (360 / ring.count) * particle + ringIndex * (360 / ring.count / 2)
      const dist = spec.dist * ring.ratio * (0.9 + rng() * 0.2)
      const fall = 40 + ring.ratio * 26 + rng() * 28
      return {
        id: particleId++,
        style: `--angle:${angle.toFixed(1)}deg;--dist:${dist.toFixed(1)}px;--fall:${fall.toFixed(1)}px;--delay:${(spec.delay + ring.delay + (particle % 3) * 0.04).toFixed(2)}s;--size:${ring.size}px;--glow:${ring.glow}px;`
      }
    })
  )
  return {
    id: index,
    style: `left:${spec.x.toFixed(2)}%;top:${spec.y.toFixed(2)}%;--color:${spec.color};--delay:${spec.delay.toFixed(2)}s;--dur:${spec.duration.toFixed(2)}s;`,
    particles
  }
})

const sparkles = Array.from({ length: 18 }, (_, index) => {
  const duration = 1.8 + rng() * 2.6
  const delay = -(rng() * 4)
  const size = 2 + rng() * 2.4
  return {
    id: index,
    style: `left:${(rng() * 100).toFixed(2)}%;top:${(rng() * 100).toFixed(2)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;--dur:${duration.toFixed(2)}s;--delay:${delay.toFixed(2)}s;`
  }
})
</script>

<template>
  <Teleport to="body">
    <Transition name="notice">
      <div v-if="open" class="notice-backdrop" @click.self="emit('close')">
        <div class="notice-fx" aria-hidden="true">
          <span v-for="balloon in balloons" :key="`balloon-${balloon.id}`" class="notice-balloon" :style="balloon.style" />
          <span v-for="firework in fireworks" :key="`firework-${firework.id}`" class="notice-firework" :style="firework.style">
            <i v-for="particle in firework.particles" :key="`particle-${firework.id}-${particle.id}`" :style="particle.style" />
          </span>
          <span v-for="sparkle in sparkles" :key="`sparkle-${sparkle.id}`" class="notice-sparkle" :style="sparkle.style" />
        </div>

        <section class="notice notice--birthday" role="dialog" aria-modal="true" :aria-label="t('公告')">
          <button ref="closeButton" type="button" class="notice-close" :aria-label="t('关闭')" @click="emit('close')">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
            </svg>
          </button>

          <p class="notice-eyebrow">
            <span class="notice-pulse" />
            {{ t("公告") }}
          </p>

          <p class="notice-text notice-greeting">
            <span class="notice-greeting-emoji" aria-hidden="true">🎂</span>
            <span class="notice-greeting-text">{{ t("公告正文") }}</span>
          </p>

          <div class="notice-foot">
            <button type="button" class="notice-snooze" @click="emit('snooze')">
              {{ t("7天内不再显示") }}
            </button>
            <button type="button" class="notice-action" @click="emit('close')">
              {{ t("知道了") }}
            </button>
          </div>
        </section>

        <div class="notice-confetti-layer" aria-hidden="true">
          <span v-for="piece in confetti" :key="`confetti-${piece.id}`" class="notice-confetti" :style="piece.style" />
        </div>
      </div>
    </Transition>
  </Teleport>
  <audio ref="bgmAudio" :src="bgmSrc" preload="none" />
</template>

<style scoped>
.notice-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 24px;
  overflow: hidden;
  background: var(--scrim);
  backdrop-filter: blur(8px) saturate(1.1);
}

.notice-fx,
.notice-confetti-layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.notice-fx {
  z-index: 0;
}

.notice-confetti-layer {
  z-index: 2;
}

.notice {
  position: relative;
  z-index: 1;
  width: min(470px, 100%);
  padding: 28px 30px 22px;
  border: 1px solid var(--line-strong);
  border-radius: 20px;
  background:
    radial-gradient(120% 90% at 12% -10%, color-mix(in srgb, var(--brass) 14%, transparent), transparent 58%),
    var(--surface);
  box-shadow:
    var(--shadow-3),
    inset 0 1px 0 color-mix(in srgb, var(--text) 4%, transparent);
}

.notice--birthday {
  border-color: color-mix(in srgb, var(--brass) 44%, transparent);
  background:
    radial-gradient(120% 90% at 12% -10%, color-mix(in srgb, #ffb35c 20%, transparent), transparent 58%),
    radial-gradient(90% 80% at 105% 115%, color-mix(in srgb, #ff7aa8 14%, transparent), transparent 62%),
    var(--surface);
  box-shadow:
    var(--shadow-3),
    0 0 72px color-mix(in srgb, #ffb35c 14%, transparent),
    inset 0 1px 0 color-mix(in srgb, var(--text) 6%, transparent);
}

.notice-close {
  position: absolute;
  top: 14px;
  right: 14px;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid transparent;
  border-radius: 10px;
  color: var(--text-3);
  transition: color 0.2s var(--ease), background 0.2s var(--ease), border-color 0.2s var(--ease);
}

.notice-close:hover {
  border-color: var(--line);
  background: var(--panel-2);
  color: var(--text);
}

.notice-eyebrow {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 0 0 18px;
  color: var(--brass);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

.notice-pulse {
  position: relative;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--brass);
  box-shadow: 0 0 10px color-mix(in srgb, var(--brass) 80%, transparent);
}

.notice-text {
  margin: 0 0 12px;
  color: var(--text-2);
  font-size: 13.5px;
  line-height: 1.78;
}

.notice-greeting {
  display: flex;
  gap: 12px;
  align-items: center;
  margin: 2px 0 0;
  font-size: 17px;
  font-weight: 600;
  line-height: 1.65;
}

.notice-greeting-emoji {
  flex: none;
  font-size: 26px;
  line-height: 1;
  filter: drop-shadow(0 0 10px color-mix(in srgb, #ffc46b 55%, transparent));
  animation: notice-cake-bounce 1.8s ease-in-out infinite;
}

.notice-greeting-text {
  background: linear-gradient(100deg, var(--party-1), var(--party-2) 32%, var(--party-3) 58%, var(--party-1) 82%);
  background-size: 220% auto;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: notice-greeting-shine 4.5s linear infinite;
}

.notice-foot {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 22px;
}

.notice-snooze {
  padding: 9px 16px;
  border: 1px solid transparent;
  border-radius: 10px;
  color: var(--text-3);
  font-size: 12.5px;
  transition: color 0.2s var(--ease), background 0.2s var(--ease), border-color 0.2s var(--ease);
}

.notice-snooze:hover {
  border-color: var(--line);
  background: var(--panel-2);
  color: var(--text-2);
}

.notice-action {
  padding: 9px 20px;
  border: 1px solid color-mix(in srgb, var(--brass) 40%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--brass) 12%, transparent);
  color: var(--brass);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.02em;
  transition: background 0.2s var(--ease), border-color 0.2s var(--ease), color 0.2s var(--ease);
}

.notice-action:hover {
  border-color: color-mix(in srgb, var(--brass) 62%, transparent);
  background: color-mix(in srgb, var(--brass) 20%, transparent);
  color: var(--text);
}

/* ------------------------------ 生日动效层 ------------------------------ */

.notice-balloon {
  position: absolute;
  bottom: -150px;
  left: var(--x, 50%);
  width: var(--size, 34px);
  height: calc(var(--size, 34px) * 1.22);
  border-radius: 50% 50% 46% 46% / 58% 58% 42% 42%;
  background:
    radial-gradient(circle at 32% 26%, rgba(255, 255, 255, 0.62), transparent 38%),
    var(--color, #ff8fa3);
  opacity: 0;
  filter: drop-shadow(var(--shadow-1));
  animation: notice-balloon-rise var(--dur, 12s) linear var(--delay, 0s) infinite;
  will-change: transform, opacity;
}

.notice-balloon::before {
  content: "";
  position: absolute;
  bottom: -4px;
  left: 50%;
  width: 6px;
  height: 7px;
  border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
  background: var(--color, #ff8fa3);
  transform: translateX(-50%);
}

.notice-balloon::after {
  content: "";
  position: absolute;
  top: 100%;
  left: 50%;
  width: 1px;
  height: 46px;
  background: linear-gradient(to bottom, color-mix(in srgb, var(--text) 45%, transparent), transparent);
}

.notice-confetti {
  position: absolute;
  top: -16vh;
  opacity: 0;
  animation: notice-confetti-fall var(--dur, 4.5s) linear var(--delay, 0s) infinite;
  will-change: transform, opacity;
}

.notice-firework {
  position: absolute;
  width: 0;
  height: 0;
  color: var(--color, #ffd166);
}

.notice-firework::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  width: 78px;
  height: 78px;
  margin: -39px;
  border-radius: 50%;
  background: radial-gradient(circle, #fff 0%, currentColor 34%, transparent 70%);
  opacity: 0;
  transform: scale(0.15);
  mix-blend-mode: screen;
  animation: notice-firework-flash var(--dur, 3.2s) ease-out var(--delay, 0s) infinite;
  will-change: transform, opacity;
}

.notice-firework i {
  position: absolute;
  top: 0;
  left: 0;
  width: var(--size, 3px);
  height: var(--size, 3px);
  margin: calc(var(--size, 3px) / -2);
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 calc(var(--glow, 10px) * 1.4) var(--glow, 10px) currentColor;
  opacity: 0;
  transform: rotate(var(--angle, 0deg)) translateY(0) scale(0.3);
  animation: notice-firework-burst var(--dur, 3.2s) linear var(--delay, 0s) infinite;
  will-change: transform, opacity;
}

.notice-firework i::after {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: 1.5px;
  height: 14px;
  border-radius: 999px;
  background: linear-gradient(to bottom, currentColor, transparent);
  transform: translate(-50%, 0);
  opacity: 0.65;
}

.notice-sparkle {
  position: absolute;
  border-radius: 50%;
  background: #fff3c4;
  box-shadow: 0 0 8px 1px color-mix(in srgb, #ffd166 70%, transparent);
  opacity: 0;
  animation: notice-sparkle-twinkle var(--dur, 2.6s) ease-in-out var(--delay, 0s) infinite;
  will-change: transform, opacity;
}

@keyframes notice-balloon-rise {
  0% {
    opacity: 0;
    transform: translate3d(0, 0, 0) scale(var(--scale, 1));
  }

  10% {
    opacity: 0.82;
  }

  50% {
    opacity: 0.78;
    transform: translate3d(18px, -64vh, 0) scale(var(--scale, 1));
  }

  85% {
    opacity: 0.7;
  }

  100% {
    opacity: 0;
    transform: translate3d(-12px, -126vh, 0) scale(var(--scale, 1));
  }
}

@keyframes notice-confetti-fall {
  0% {
    opacity: 0;
    transform: translate3d(0, -16vh, 0) rotate(0deg);
  }

  6% {
    opacity: 1;
  }

  35% {
    transform: translate3d(calc(var(--drift, 60px) * 0.55), 34vh, 0) rotate(calc(var(--spin, 1) * 200deg));
  }

  70% {
    transform: translate3d(calc(var(--drift, 60px) * -0.35), 78vh, 0) rotate(calc(var(--spin, 1) * 420deg));
  }

  90% {
    opacity: 1;
  }

  100% {
    opacity: 0;
    transform: translate3d(calc(var(--drift, 60px) * 0.25), 114vh, 0) rotate(calc(var(--spin, 1) * 620deg));
  }
}

@keyframes notice-firework-burst {
  0% {
    opacity: 0;
    transform: translateY(0) rotate(var(--angle, 0deg)) translateY(calc(var(--dist, 84px) * -0.05)) scale(0.3);
  }

  6% {
    opacity: 1;
    transform: translateY(0) rotate(var(--angle, 0deg)) translateY(calc(var(--dist, 84px) * -0.27)) scale(1.1);
  }

  12% {
    opacity: 1;
    transform: translateY(calc(var(--fall, 56px) * 0.014)) rotate(var(--angle, 0deg)) translateY(calc(var(--dist, 84px) * -0.49)) scale(1.06);
  }

  20% {
    opacity: 1;
    transform: translateY(calc(var(--fall, 56px) * 0.04)) rotate(var(--angle, 0deg)) translateY(calc(var(--dist, 84px) * -0.7)) scale(1.02);
  }

  30% {
    opacity: 0.95;
    transform: translateY(calc(var(--fall, 56px) * 0.09)) rotate(var(--angle, 0deg)) translateY(calc(var(--dist, 84px) * -0.88)) scale(0.98);
  }

  42% {
    opacity: 0.88;
    transform: translateY(calc(var(--fall, 56px) * 0.176)) rotate(var(--angle, 0deg)) translateY(calc(var(--dist, 84px) * -0.97)) scale(0.94);
  }

  60% {
    opacity: 0.7;
    transform: translateY(calc(var(--fall, 56px) * 0.36)) rotate(var(--angle, 0deg)) translateY(calc(var(--dist, 84px) * -1)) scale(0.87);
  }

  80% {
    opacity: 0.35;
    transform: translateY(calc(var(--fall, 56px) * 0.64)) rotate(var(--angle, 0deg)) translateY(calc(var(--dist, 84px) * -0.99)) scale(0.78);
  }

  100% {
    opacity: 0;
    transform: translateY(var(--fall, 56px)) rotate(var(--angle, 0deg)) translateY(calc(var(--dist, 84px) * -0.96)) scale(0.7);
  }
}

@keyframes notice-firework-flash {
  0% {
    opacity: 0;
    transform: scale(0.15);
  }

  5% {
    opacity: 0.95;
    transform: scale(0.52);
  }

  20% {
    opacity: 0;
    transform: scale(1);
  }

  100% {
    opacity: 0;
    transform: scale(1);
  }
}

@keyframes notice-sparkle-twinkle {
  0%,
  100% {
    opacity: 0;
    transform: scale(0.5);
  }

  50% {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes notice-cake-bounce {
  0%,
  100% {
    transform: translateY(0) rotate(-4deg);
  }

  50% {
    transform: translateY(-4px) rotate(4deg);
  }
}

@keyframes notice-greeting-shine {
  to {
    background-position: -220% center;
  }
}

.notice-enter-active {
  transition: opacity 0.2s var(--ease-out);
}

.notice-leave-active {
  transition: opacity 0.14s var(--ease);
}

.notice-enter-active .notice {
  transition: transform 0.32s var(--ease-spring), opacity 0.24s var(--ease-out);
}

.notice-leave-active .notice {
  transition: transform 0.14s var(--ease), opacity 0.14s var(--ease);
}

.notice-enter-from,
.notice-leave-to {
  opacity: 0;
}

.notice-enter-from .notice,
.notice-leave-to .notice {
  transform: translateY(12px) scale(0.97);
  opacity: 0;
}

@media (max-width: 640px) {
  .notice {
    padding: 24px 20px 18px;
  }

  .notice-text {
    font-size: 13px;
  }

  .notice-greeting {
    font-size: 15.5px;
  }

  .notice-greeting-emoji {
    font-size: 23px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .notice-fx,
  .notice-confetti-layer {
    display: none;
  }

  .notice-greeting-emoji,
  .notice-greeting-text {
    animation: none;
  }
}
</style>
