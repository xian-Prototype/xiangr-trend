<script setup lang="ts">
import { useTrans } from "@/locales"

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; snooze: [] }>()

const t = useTrans()

/** 公告正文里的占位符，渲染为顶栏同款「关于」图标（仅作示意，不可点击） */
const ABOUT_TOKEN = "%about%"
const bodyParts = computed(() => t("公告正文").split(ABOUT_TOKEN))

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

          <p class="notice-body">
            <template v-for="(part, index) in bodyParts" :key="index">
              <span v-if="index > 0" class="notice-about" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 11v5.5" stroke-linecap="round" />
                  <circle cx="12" cy="7.7" r="1.05" fill="currentColor" stroke="none" />
                </svg>
              </span>
              {{ part }}
            </template>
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
  margin: 0 0 14px;
  color: var(--brass);
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.14em;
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

.notice-body {
  margin: 2px 0 0;
  color: color-mix(in srgb, var(--text) 78%, var(--text-2));
  font-family: var(--font-display);
  font-size: 14px;
  line-height: 1.95;
  letter-spacing: 0.01em;
  white-space: pre-line;
}

/* 顶栏「关于」按钮同款圆形 i 图标，内嵌正文仅作位置示意，不可点击 */
.notice-about {
  display: inline-grid;
  place-items: center;
  width: 26px;
  height: 26px;
  margin: 0 5px;
  border: 1px solid var(--line-strong);
  border-radius: 8px;
  background: var(--panel-2);
  color: var(--text-2);
  vertical-align: middle;
  user-select: none;
  cursor: default;
}

.notice-foot {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 20px;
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

  .notice-body {
    font-size: 13.5px;
  }
}
</style>
