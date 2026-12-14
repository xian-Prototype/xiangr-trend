<script setup lang="ts">
import { useTrans } from "@/locales"

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const t = useTrans()

const email = "ajeb91wgm@mozmail.com"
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
    <Transition name="about">
      <div v-if="open" class="about-backdrop" @click.self="emit('close')">
        <section class="about" role="dialog" aria-modal="true" :aria-label="t('关于')">
          <button ref="closeButton" type="button" class="about-close" :aria-label="t('关闭')" @click="emit('close')">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
            </svg>
          </button>

          <p class="about-eyebrow">
            Xiangr
          </p>
          <h2 class="about-title">
            {{ t("关于") }}
          </h2>

          <div class="about-body">
            <p class="about-line">
              {{ t("有更好的翻译？") }}
            </p>
            <p class="about-line">
              {{ t("有更好的建议？") }}
            </p>
          </div>

          <div class="about-contact">
            <p class="about-contact-label">
              {{ t("请联系我：") }}
            </p>
            <a class="about-mail" :href="`mailto:${email}`">{{ email }}</a>
          </div>

          <p class="about-license">
            AGPL-3.0 © 2026 Xiangr
          </p>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.about-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(4, 5, 9, 0.62);
  backdrop-filter: blur(8px) saturate(1.1);
}

.about {
  position: relative;
  width: min(430px, 100%);
  padding: 30px 30px 24px;
  border: 1px solid var(--line-strong);
  border-radius: 20px;
  background:
    radial-gradient(120% 90% at 15% -10%, color-mix(in srgb, var(--brass) 12%, transparent), transparent 60%),
    #0c0e14;
  box-shadow:
    0 40px 90px rgba(0, 0, 0, 0.66),
    inset 0 1px 0 rgba(255, 255, 255, 0.04);
}

.about-close {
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

.about-close:hover {
  border-color: var(--line);
  background: var(--panel-2);
  color: var(--text);
}

.about-eyebrow {
  margin: 0 0 10px;
  color: var(--brass);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}

.about-title {
  margin: 0 0 18px;
  font-family: var(--font-display);
  font-size: 27px;
  font-weight: 500;
  line-height: 1.15;
  color: var(--text);
}

.about-body {
  display: grid;
  gap: 6px;
  margin-bottom: 22px;
}

.about-line {
  margin: 0;
  color: var(--text-2);
  font-size: 13.5px;
  line-height: 1.6;
}

.about-contact {
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: 13px;
  background: color-mix(in srgb, var(--panel-2) 70%, transparent);
}

.about-contact-label {
  margin: 0 0 5px;
  color: var(--text-3);
  font-size: 11.5px;
  letter-spacing: 0.04em;
}

.about-mail {
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 14px;
  letter-spacing: 0.01em;
  word-break: break-all;
  transition: color 0.2s var(--ease);
}

.about-mail:hover {
  color: color-mix(in srgb, var(--brass) 78%, #fff);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.about-license {
  margin: 20px 0 0;
  color: var(--text-3);
  font-size: 11px;
  letter-spacing: 0.03em;
}

.about-enter-active {
  transition: opacity 0.2s var(--ease-out);
}

.about-leave-active {
  transition: opacity 0.14s var(--ease);
}

.about-enter-active .about {
  transition: transform 0.3s var(--ease-spring), opacity 0.24s var(--ease-out);
}

.about-leave-active .about {
  transition: transform 0.14s var(--ease), opacity 0.14s var(--ease);
}

.about-enter-from,
.about-leave-to {
  opacity: 0;
}

.about-enter-from .about,
.about-leave-to .about {
  transform: translateY(10px) scale(0.97);
  opacity: 0;
}

@media (max-width: 576px) {
  .about {
    padding: 26px 22px 20px;
  }

  .about-title {
    font-size: 23px;
  }
}
</style>
