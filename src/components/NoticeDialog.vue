<script setup lang="ts">
import { useTrans } from "@/locales"

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; snooze: [] }>()

const t = useTrans()

const closeButton = ref<HTMLButtonElement>()

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    emit("close")
  }
}

watch(() => props.open, (open) => {
  if (open) {
    document.addEventListener("keydown", onKeydown)
    document.body.style.overflow = "hidden"
    nextTick(() => {
      closeButton.value?.focus()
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
})
</script>

<template>
  <Teleport to="body">
    <Transition name="notice">
      <div v-if="open" class="notice-backdrop" @click.self="emit('close')">
        <section class="notice" role="dialog" aria-modal="true" :aria-label="t('公告')">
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
            <span class="notice-greeting-emoji" aria-hidden="true">🎄</span>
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
      </div>
    </Transition>
  </Teleport>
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

.notice {
  position: relative;
  z-index: 1;
  width: min(470px, 100%);
  padding: 28px 30px 22px;
  border: 1px solid color-mix(in srgb, var(--brass) 44%, transparent);
  border-radius: 20px;
  background:
    radial-gradient(120% 90% at 12% -10%, color-mix(in srgb, #ffb35c 20%, transparent), transparent 58%),
    radial-gradient(90% 80% at 105% 115%, color-mix(in srgb, #4f9d69 16%, transparent), transparent 62%),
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
  filter: drop-shadow(0 0 10px color-mix(in srgb, #7bd6a0 55%, transparent));
  animation: notice-emoji-float 3.2s ease-in-out infinite;
}

.notice-greeting-text {
  white-space: pre-line;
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

@keyframes notice-emoji-float {
  0%,
  100% {
    transform: translateY(0) rotate(-3deg);
  }

  50% {
    transform: translateY(-4px) rotate(3deg);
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
  .notice-greeting-emoji,
  .notice-greeting-text {
    animation: none;
  }
}
</style>
