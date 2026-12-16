export type ToastTone = "info" | "success" | "error"

export interface ToastItem {
  id: number
  message: string
  tone: ToastTone
}

export const toasts = ref<ToastItem[]>([])

let seq = 0

/** 轻量消息提示，替代原先的 ElMessage */
export function showToast(message: string, tone: ToastTone = "info", duration = 3200) {
  const id = ++seq
  toasts.value.push({ id, message, tone })
  window.setTimeout(() => {
    toasts.value = toasts.value.filter(item => item.id !== id)
  }, duration)
}

/* 确认弹窗：替代 ElMessageBox.confirm */
export interface ConfirmState {
  title: string
  message: string
  confirmText: string
  cancelText: string
  resolve: (value: boolean) => void
}

export const confirmState = ref<{ current: ConfirmState | null }>({ current: null })

export function showConfirm(options: Partial<Omit<ConfirmState, "resolve">> = {}) {
  return new Promise<boolean>((resolve) => {
    confirmState.value.current = {
      title: options.title ?? "",
      message: options.message ?? "",
      confirmText: options.confirmText ?? "确定",
      cancelText: options.cancelText ?? "取消",
      resolve
    }
  })
}

export function settleConfirm(value: boolean) {
  const current = confirmState.value.current
  confirmState.value.current = null
  current?.resolve(value)
}
