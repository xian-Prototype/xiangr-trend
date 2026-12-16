<script setup lang="ts">
import { useTrans } from "@/locales"
import { toasts, confirmState, settleConfirm } from "@/lib/toast"

const t = useTrans()
</script>

<template>
  <Teleport to="body">
    <div class="tool-toast-host" aria-live="polite">
      <TransitionGroup name="tool-toast">
        <div v-for="item in toasts" :key="item.id" class="tool-toast" :class="`is-${item.tone}`">
          <span class="tool-toast-dot" aria-hidden="true" />
          <span class="tool-toast-text">{{ item.message }}</span>
        </div>
      </TransitionGroup>
    </div>
    <Transition name="tool-fade">
      <div v-if="confirmState.current" class="tool-modal-backdrop is-top" @click.self="settleConfirm(false)">
        <div class="tool-modal is-sm" role="alertdialog" aria-modal="true">
          <header v-if="confirmState.current.title" class="tool-modal-head">
            <h3 class="tool-modal-title">{{ confirmState.current.title }}</h3>
          </header>
          <div class="tool-modal-body">
            <p class="tool-confirm-message">{{ confirmState.current.message }}</p>
          </div>
          <footer class="tool-modal-foot">
            <button type="button" class="tool-btn" @click="settleConfirm(false)">
              {{ confirmState.current.cancelText || t("取消") }}
            </button>
            <button type="button" class="tool-btn is-primary" @click="settleConfirm(true)">
              {{ confirmState.current.confirmText || t("确定") }}
            </button>
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
