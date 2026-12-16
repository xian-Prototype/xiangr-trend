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
    nextTick(() => closeButton.value?.focus())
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

          <p class="notice-text">
            {{ t("公告正文") }}
          </p>

          <p class="notice-text notice-text-tail">
            {{ t("点击图例中的") }}
            <span class="notice-chip">
              <i class="notice-chip-dot" />{{ t("参考值") }}
            </span>
            {{ t("可切换该曲线是否显示。") }}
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
  background: rgba(4, 5, 9, 0.62);
  backdrop-filter: blur(8px) saturate(1.1);
}

.notice {
  position: relative;
  width: min(470px, 100%);
  padding: 28px 30px 22px;
  border: 1px solid var(--line-strong);
  border-radius: 20px;
  background:
    radial-gradient(120% 90% at 12% -10%, color-mix(in srgb, var(--brass) 14%, transparent), transparent 58%),
    #0c0e14;
  box-shadow:
    0 40px 90px rgba(0, 0, 0, 0.66),
    inset 0 1px 0 rgba(255, 255, 255, 0.04);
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

.notice-text-tail {
  margin-bottom: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

.notice-chip {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  padding: 2px 9px;
  border: 1px solid color-mix(in srgb, var(--brass) 32%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--brass) 9%, transparent);
  color: var(--brass);
  font-size: 12.5px;
  line-height: 1.5;
  white-space: nowrap;
}

.notice-chip-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--brass);
  box-shadow: 0 0 8px color-mix(in srgb, var(--brass) 70%, transparent);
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
  color: #fff8e6;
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
}
</style>
