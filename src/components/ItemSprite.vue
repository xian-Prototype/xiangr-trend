<script setup lang="ts">
const props = defineProps<{
  hrid: string
  size?: number
}>()

const symbol = computed(() => props.hrid.split("/").filter(Boolean).pop() ?? "")
const href = computed(() => `${import.meta.env.BASE_URL}sprites/items.svg#${symbol.value}`)

/**
 * 物品雪碧图有数 MB，首屏不急着拉取：
 * 等首屏渲染完成后的空闲时间再挂载 use，避免阻塞首屏
 */
const ready = ref(false)
let timer: number | undefined

onMounted(() => {
  const idle = window.requestIdleCallback
  if (typeof idle === "function") {
    idle(() => {
      ready.value = true
    }, { timeout: 1200 })
  } else {
    timer = window.setTimeout(() => {
      ready.value = true
    }, 500)
  }
})

onBeforeUnmount(() => {
  if (timer) {
    clearTimeout(timer)
  }
})
</script>

<template>
  <svg class="item-sprite" :width="size ?? 24" :height="size ?? 24" aria-hidden="true">
    <use v-if="ready" :href="href" :xlink:href="href" />
  </svg>
</template>

<style scoped>
.item-sprite {
  flex: none;
  overflow: visible;
}
</style>
