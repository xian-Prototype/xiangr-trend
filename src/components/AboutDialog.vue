<script setup lang="ts">
import BrandWordmark from "@/components/BrandWordmark.vue"
import { useTrans } from "@/locales"

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const t = useTrans()

const email = "ajeb91wgm@mozmail.com"
const closeButton = ref<HTMLButtonElement>()

/** GitHub 官方 octocat 标记，用 currentColor 跟随主题 */
const GITHUB_MAIN_PATH = "M127.505 0C57.095 0 0 57.085 0 127.505c0 56.336 36.534 104.13 87.196 120.99 6.372 1.18 8.712-2.766 8.712-6.134 0-3.04-.119-13.085-.173-23.739-35.473 7.713-42.958-15.044-42.958-15.044-5.8-14.738-14.157-18.656-14.157-18.656-11.568-7.914.872-7.752.872-7.752 12.804.9 19.546 13.14 19.546 13.14 11.372 19.493 29.828 13.857 37.104 10.6 1.144-8.242 4.449-13.866 8.095-17.05-28.32-3.225-58.092-14.158-58.092-63.014 0-13.92 4.981-25.295 13.138-34.224-1.324-3.212-5.688-16.18 1.235-33.743 0 0 10.707-3.427 35.073 13.07 10.17-2.826 21.078-4.242 31.914-4.29 10.836.048 21.752 1.464 31.942 4.29 24.337-16.497 35.029-13.07 35.029-13.07 6.94 17.563 2.574 30.531 1.25 33.743 8.175 8.929 13.122 20.303 13.122 34.224 0 48.972-29.828 59.756-58.22 62.912 4.573 3.957 8.648 11.717 8.648 23.612 0 17.06-.148 30.791-.148 34.991 0 3.393 2.295 7.369 8.759 6.117 50.634-16.879 87.122-64.656 87.122-120.973C255.009 57.085 197.922 0 127.505 0"
const GITHUB_DETAIL_PATH = "M47.755 181.634c-.28.633-1.278.823-2.185.389-.925-.416-1.445-1.28-1.145-1.916.275-.652 1.273-.834 2.196-.396.927.415 1.455 1.287 1.134 1.923M54.027 187.23c-.608.564-1.797.302-2.604-.589-.834-.889-.99-2.077-.373-2.65.627-.563 1.78-.3 2.616.59.834.899.996 2.08.36 2.65M58.33 194.39c-.782.543-2.06.034-2.849-1.1-.781-1.133-.781-2.493.017-3.038.792-.545 2.05-.055 2.85 1.07.78 1.153.78 2.513-.019 3.069M65.606 202.683c-.699.77-2.187.564-3.277-.488-1.114-1.028-1.425-2.487-.724-3.258.707-.772 2.204-.555 3.302.488 1.107 1.026 1.445 2.496.7 3.258M75.01 205.483c-.307.998-1.741 1.452-3.185 1.028-1.442-.437-2.386-1.607-2.095-2.616.3-1.005 1.74-1.478 3.195-1.024 1.44.435 2.386 1.596 2.086 2.612M85.714 206.67c.036 1.052-1.189 1.924-2.705 1.943-1.525.033-2.758-.818-2.774-1.852 0-1.062 1.197-1.926 2.721-1.951 1.516-.03 2.758.815 2.758 1.86M96.228 206.267c.182 1.026-.872 2.08-2.377 2.36-1.48.27-2.85-.363-3.039-1.38-.184-1.052.89-2.105 2.367-2.378 1.508-.262 2.857.355 3.049 1.398"
/** 抖音标记 */
const TIKTOK_PATH = "M16.708 0.027c1.745-0.027 3.48-0.011 5.213-0.027 0.105 2.041 0.839 4.12 2.333 5.563 1.491 1.479 3.6 2.156 5.652 2.385v5.369c-1.923-0.063-3.855-0.463-5.6-1.291-0.76-0.344-1.468-0.787-2.161-1.24-0.009 3.896 0.016 7.787-0.025 11.667-0.104 1.864-0.719 3.719-1.803 5.255-1.744 2.557-4.771 4.224-7.88 4.276-1.907 0.109-3.812-0.411-5.437-1.369-2.693-1.588-4.588-4.495-4.864-7.615-0.032-0.667-0.043-1.333-0.016-1.984 0.24-2.537 1.495-4.964 3.443-6.615 2.208-1.923 5.301-2.839 8.197-2.297 0.027 1.975-0.052 3.948-0.052 5.923-1.323-0.428-2.869-0.308-4.025 0.495-0.844 0.547-1.485 1.385-1.819 2.333-0.276 0.676-0.197 1.427-0.181 2.145 0.317 2.188 2.421 4.027 4.667 3.828 1.489-0.016 2.916-0.88 3.692-2.145 0.251-0.443 0.532-0.896 0.547-1.417 0.131-2.385 0.079-4.76 0.095-7.145 0.011-5.375-0.016-10.735 0.025-16.093z"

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

          <BrandWordmark class="about-wordmark" :height="11" />
          <h2 class="about-title">
            {{ t("关于") }}
          </h2>

          <div class="about-body">
            <p class="about-line">
              {{ t("计算结果不准？") }}
            </p>
            <p class="about-line">
              {{ t("语言/图标显示错误？") }}
            </p>
          </div>

          <div class="about-contact">
            <p class="about-contact-label">
              {{ t("请联系我：") }}
            </p>
            <a class="about-mail" :href="`mailto:${email}`">{{ email }}</a>
          </div>

          <div class="about-thanks">
            <p class="about-contact-label">
              {{ t("致谢") }}
            </p>
            <ul class="about-thanks-list">
              <li>
                <a class="about-repo" href="https://github.com/luyh7/milkonomy" target="_blank" rel="noopener noreferrer">
                  <svg class="about-repo-icon" viewBox="0 0 256 249" aria-hidden="true">
                    <g fill="currentColor">
                      <path :d="GITHUB_MAIN_PATH" />
                      <path :d="GITHUB_DETAIL_PATH" />
                    </g>
                  </svg>
                  <span class="about-repo-name">milkonomy</span>
                  <span class="about-repo-author">luyh7</span>
                </a>
              </li>
              <li>
                <a class="about-repo" href="https://github.com/azhu949/MWICombatSimulator" target="_blank" rel="noopener noreferrer">
                  <svg class="about-repo-icon" viewBox="0 0 256 249" aria-hidden="true">
                    <g fill="currentColor">
                      <path :d="GITHUB_MAIN_PATH" />
                      <path :d="GITHUB_DETAIL_PATH" />
                    </g>
                  </svg>
                  <span class="about-repo-name">MWICombatSimulator</span>
                  <span class="about-repo-author">azhu949</span>
                </a>
              </li>
              <li>
                <div class="about-repo is-static">
                  <svg class="about-repo-icon" viewBox="0 0 32 32" aria-hidden="true">
                    <path :d="TIKTOK_PATH" fill="currentColor" />
                  </svg>
                  <span class="about-repo-name">深海协议</span>
                </div>
              </li>
            </ul>
          </div>

          <p class="about-license">
            <a class="about-license-link" href="https://rcl-license.pages.dev/" target="_blank" rel="noopener noreferrer">RCL-1.0</a> © 2026 Xiangr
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
  background: var(--scrim);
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
    var(--surface);
  box-shadow:
    var(--shadow-3),
    inset 0 1px 0 color-mix(in srgb, var(--text) 4%, transparent);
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

.about-wordmark {
  margin-bottom: 12px;
  color: var(--brass);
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
  color: color-mix(in srgb, var(--brass) 78%, var(--text));
  text-decoration: underline;
  text-underline-offset: 3px;
}

.about-license {
  margin: 20px 0 0;
  color: var(--text-3);
  font-size: 11px;
  letter-spacing: 0.03em;
}

.about-license-link {
  color: var(--text-2);
  transition: color 0.2s var(--ease);
}

.about-license-link:hover {
  color: var(--brass);
}

.about-thanks {
  margin-top: 12px;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: 13px;
  background: color-mix(in srgb, var(--panel-2) 70%, transparent);
}

.about-thanks-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 6px;
}

.about-repo {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  border: 1px solid var(--line);
  border-radius: 9px;
  color: var(--text-2);
  transition: border-color 0.2s var(--ease), color 0.2s var(--ease);
}

.about-repo:hover {
  border-color: color-mix(in srgb, var(--brass) 45%, var(--line));
  color: var(--text);
}

.about-repo.is-static {
  cursor: default;
}

.about-repo.is-static:hover {
  border-color: var(--line);
  color: var(--text-2);
}

.about-repo-icon {
  flex: 0 0 auto;
  width: 15px;
  height: 15px;
  color: var(--text-3);
  transition: color 0.2s var(--ease);
}

.about-repo:hover .about-repo-icon {
  color: var(--brass);
}

.about-repo-name {
  font-family: var(--font-mono);
  font-size: 12.5px;
}

.about-repo-author {
  margin-left: auto;
  color: var(--text-3);
  font-size: 11.5px;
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
