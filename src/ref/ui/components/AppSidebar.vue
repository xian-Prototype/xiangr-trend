<template>
  <Sidebar v-slot="{ collapsed, mobile }">
    <div
      class="flex h-14 shrink-0 items-center border-b border-sidebar-border px-3"
      :class="collapsed ? 'justify-center' : 'gap-2.5'"
    >
      <img :src="logoUrl" alt="" aria-hidden="true" class="size-9 shrink-0 select-none rounded-md object-contain" />
      <div v-if="!collapsed" class="min-w-0 leading-tight">
        <p class="truncate font-heading text-sm font-semibold text-sidebar-foreground">
          {{ t('common:title', 'MWI Combat Simulator') }}
        </p>
        <p class="mt-0.5 text-[10px] font-semibold uppercase text-muted-foreground">v{{ version }}</p>
      </div>
      <Button
        v-if="mobile"
        type="button"
        variant="ghost"
        size="icon-sm"
        class="ml-auto"
        :aria-label="t('common:vue.app.closeNavigation', 'Close navigation')"
        @click="setMobileOpen(false)"
      >
        <X />
      </Button>
    </div>

    <nav class="min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="Primary navigation">
      <!-- 铁牛模式：只保留「首页」（玩家数据导入入口）与「刷图推荐」。 -->
      <!-- 折叠态（桌面图标模式）：保持原平面图标列表，不渲染手风琴。 -->
      <template v-if="collapsed">
        <div v-for="group in navigationGroups" :key="group.id" class="mb-4 last:mb-0">
          <div class="space-y-1">
            <RouterLink
              v-for="item in group.items"
              :key="item.name"
              :to="item.path"
              class="group flex h-10 items-center justify-center px-0 text-[15px] font-medium text-sidebar-foreground/72 outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
              :class="route.name === item.name ? 'bg-sidebar-accent text-sidebar-accent-foreground' : ''"
              :title="item.label"
              @click="mobile && setMobileOpen(false)"
            >
              <component :is="item.icon" class="size-[1.125rem] shrink-0" />
            </RouterLink>
          </div>
        </div>
      </template>
      <!-- 展开态（桌面展开 + 移动端抽屉，两者 collapsed 恒为 false）：手风琴分组导航。 -->
      <Accordion v-if="!collapsed" type="multiple" v-model:model-value="expandedGroups">
        <AccordionItem v-for="group in navigationGroups" :key="group.id" :value="group.id" class="border-b-0">
          <!-- 当前分组：收起时组内高亮链接随 content 卸载（reka Presence），trigger 上的
               aria-current 让「我在哪个分组」在收起状态下仍可被识别。 -->
          <AccordionTrigger
            class="min-h-8 rounded-md px-2 py-1.5 text-[11px] uppercase text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-sidebar-ring"
            :aria-current="route.meta?.navGroup === group.id ? 'true' : undefined"
          >
            {{ group.label }}
          </AccordionTrigger>
          <AccordionContent class="pb-1.5">
            <div class="space-y-1">
              <RouterLink
                v-for="item in group.items"
                :key="item.name"
                :to="item.path"
                class="group flex h-10 items-center gap-3 rounded-md px-3 text-[15px] font-medium text-sidebar-foreground/72 outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
                :class="route.name === item.name ? 'bg-sidebar-accent text-sidebar-accent-foreground' : ''"
                @click="mobile && setMobileOpen(false)"
              >
                <component :is="item.icon" class="size-[1.125rem] shrink-0" />
                <span class="truncate">{{ item.label }}</span>
              </RouterLink>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </nav>

  </Sidebar>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import {
  BookOpen,
  Castle,
  ChartNoAxesColumnIncreasing,
  House,
  ListChecks,
  Settings,
  ShieldPlus,
  SlidersHorizontal,
  Sparkles,
  Sword,
  Utensils,
  Wallet,
  X,
} from '@lucide/vue';
import { Button } from '@/ref/ui/components/ui/button/index.js';
import { Sidebar, useSidebar } from '@/ref/ui/components/ui/sidebar/index.js';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../components/ui/accordion/index.js';
import { useI18nText } from '../composables/useI18nText.js';
import logoUrl from '../assets/logo-256.png';

const props = defineProps({
  version: { type: String, required: true },
  ironcowMode: { type: Boolean, default: false },
});

const router = useRouter();
const route = useRoute();
const { setMobileOpen } = useSidebar();
const { t } = useI18nText();

const iconByRoute = {
  home: House,
  advisor: Sparkles,
  'food-optimizer': Utensils,
  enhancement: ShieldPlus,
  'dungeon-calculator': Castle,
  skilling: Sword,
  'trigger-optimizer': SlidersHorizontal,
  'budget-optimizer': Wallet,
  queue: ListChecks,
  'multi-results': ChartNoAxesColumnIncreasing,
  settings: Settings,
  guide: BookOpen,
};

const groupLabels = computed(() => ({
  simulation: t('common:vue.app.navSimulation', 'Simulation'),
  tools: t('common:vue.app.navTools', 'Tools'),
  support: t('common:vue.app.navSupport', 'Support'),
}));

const navigationGroups = computed(() => {
  const items = router
    .getRoutes()
    .filter((entry) => entry.meta?.navOrder && !entry.meta?.navHidden)
    .sort((left, right) => left.meta.navOrder - right.meta.navOrder)
    .map((entry) => ({
      name: entry.name,
      path: entry.path,
      group: entry.meta.navGroup,
      label: t(entry.meta.navLabelKey, entry.meta.navLabel),
      icon: iconByRoute[entry.name],
    }));

  // 铁牛模式：第一期只开放「首页」（数据导入入口）与「刷图推荐」——导航只保留
  // 这两个入口，避免把尚未按铁牛口径接入的页面暴露出来（点击后会落到筹备中空态）。
  if (props.ironcowMode) {
    return [
      {
        id: 'simulation',
        label: groupLabels.value.simulation,
        items: items.filter((item) => item.name === 'home' || item.name === 'advisor'),
      },
    ];
  }

  return ['simulation', 'tools', 'support'].map((id) => ({
    id,
    label: groupLabels.value[id],
    items: items.filter((item) => item.group === id),
  }));
});

// 展开分组与当前路由分组同步：导航到某分组路由（首次导航完成与运行期切换均触发）
// 时把该分组并集补入展开列表——收起的 AccordionContent 不渲染（reka Presence），否则
// 当前页高亮链接会从 DOM 消失。只增不删：用户手动展开/收起的状态不被重置；watch 源是
// 路由分组，停留原地手动收起不会被弹开，跨组切回才重新展开。
// immediate：main.js 同步挂载、路由全部懒加载，mount 时首次导航尚未完成、首跑分组为
// 空不动作，导航完成后自动并入；同时兼容先完成导航再挂载的测试时序。
const expandedGroups = ref(['simulation']);

watch(
  () => route.meta?.navGroup,
  (group) => {
    if (group && !expandedGroups.value.includes(group)) {
      expandedGroups.value = [...expandedGroups.value, group];
    }
  },
  { immediate: true },
);

</script>
