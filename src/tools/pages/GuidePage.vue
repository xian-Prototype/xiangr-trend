<script lang="ts" setup>
import HelpTip from "@/tools/components/tool/HelpTip.vue"
import { useTrans } from "@/locales"

const t = useTrans()

const activeSection = ref("quick-start")

const tocItems = computed(() => [
  { id: "quick-start", label: t("快速开始") },
  { id: "combat", label: t("战斗模拟") },
  { id: "optimizers", label: t("优化器") },
  { id: "queue", label: t("队列与多轮结果") },
  { id: "advisor", label: t("刷图推荐") },
  { id: "settings", label: t("设置") },
  { id: "troubleshooting", label: t("常见问题") }
])

function scrollToSection(id: string) {
  activeSection.value = id
  const el = document.getElementById(id)
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" })
  }
}
</script>

<template>
  <div class="tool-page guide-page">
    <header class="tool-head">
      <div class="tool-head-main">
        <div class="title-row">
          <h1 class="tool-title">
            {{ t("指南") }}
          </h1>
          <HelpTip class="title-help" :text="t('#指南说明')" />
        </div>
      </div>
    </header>

    <section class="tool-card guide-intro">
      <p class="guide-intro-title">{{ t("站内工具使用指南") }}</p>
      <p class="guide-lead">{{ t("从导入角色快照开始，按推荐顺序了解战斗模拟、优化器、队列与多轮结果，其余章节可按需查阅。") }}</p>
      <p class="guide-order">
        <strong>{{ t("推荐阅读顺序") }}</strong>
        <span>{{ t("首次使用 → 战斗模拟 → 优化器 → 队列与多轮结果；其余章节可按需查阅。") }}</span>
      </p>
    </section>

    <div class="guide-layout">
      <aside class="guide-toc">
        <nav aria-label="guide-contents">
          <span class="section-label">{{ t("目录") }}</span>
          <button
            v-for="item in tocItems"
            :key="item.id"
            type="button"
            class="toc-item"
            :class="{ 'is-active': activeSection === item.id }"
            @click="scrollToSection(item.id)"
          >
            {{ item.label }}
          </button>
        </nav>
      </aside>

      <article class="guide-content">
        <!-- 快速开始 -->
        <section id="quick-start" class="guide-section">
          <span class="section-label">{{ t("开始之前") }}</span>
          <h2 class="guide-title">{{ t("导入角色快照") }}</h2>
          <p class="guide-lead">
            {{ t("站内所有工具共用同一份角色快照：装备、技能、食物饮料、房间与等级都来自它。先在战斗模拟页导入角色，或使用油猴脚本从游戏页一键读取。") }}
          </p>
          <ol class="guide-steps">
            <li>{{ t("在「战斗模拟」页的导入入口导入当前角色；组队模拟时一并导入队友快照。") }}</li>
            <li>{{ t("导入成功后，各工具页会显示已导入状态，可直接开始计算。") }}</li>
            <li>{{ t("强化模拟、生活技能页按其页面提示单独导入；刷新后如提示未导入，重新导入一次即可。") }}</li>
          </ol>
          <a class="tool-btn is-ghost" href="#/combat">{{ t("打开战斗模拟") }}</a>
        </section>

        <!-- 战斗模拟 -->
        <section id="combat" class="guide-section">
          <span class="section-label">{{ t("核心流程") }}</span>
          <h2 class="guide-title">{{ t("战斗模拟") }}</h2>
          <p class="guide-lead">
            {{ t("在战斗模拟页选择区域或地下城与难度，按需调整配装、技能与触发器，然后运行模拟查看 DPS、收益、经验与死亡等指标。") }}
          </p>
          <div class="guide-topics">
            <div class="guide-topic">
              <h3>{{ t("设置目标") }}</h3>
              <p>{{ t("选择单个区域或批量范围、难度与模拟时长；批量范围适合横向比较多个区域。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("调整配装与触发器") }}</h3>
              <p>{{ t("可套用配装或逐项调整食物、饮品、技能，并编辑技能触发器覆盖。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("查看结果") }}</h3>
              <p>{{ t("运行后查看关键指标与完整结果明细；结果可作为后续优化的依据。") }}</p>
            </div>
          </div>
          <a class="tool-btn is-ghost" href="#/combat">{{ t("打开战斗模拟") }}</a>
        </section>

        <!-- 优化器 -->
        <section id="optimizers" class="guide-section">
          <span class="section-label">{{ t("提升建议") }}</span>
          <h2 class="guide-title">{{ t("优化器") }}</h2>
          <p class="guide-lead">
            {{ t("食物、预算、触发器三个优化器都基于当前角色快照与同一套战斗模拟引擎，给出可直接应用的建议。") }}
          </p>
          <div class="guide-topics">
            <div class="guide-topic">
              <h3>{{ t("食物优化器") }}</h3>
              <p>{{ t("在角色存活的前提下，寻找最省钱的食物组合。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("预算优化器") }}</h3>
              <p>{{ t("在给定预算内，按性价比逐步挑选装备强化、技能书与房屋升级，并自动写回主角配置，可一键撤销。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("触发器优化器") }}</h3>
              <p>{{ t("为每个已佩戴技能搜索触发条件组合，配对模拟并用独立随机种子复验，只改主角触发器。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("应用与对比") }}</h3>
              <p>{{ t("应用方案会修改当前角色配置；之后可到队列页点「加入队列」，用多轮结果验证改动是否真的有收益。") }}</p>
            </div>
          </div>
          <div class="guide-actions">
            <a class="tool-btn is-ghost" href="#/foodoptimizer">{{ t("打开食物优化器") }}</a>
            <a class="tool-btn is-ghost" href="#/budgetoptimizer">{{ t("打开预算优化器") }}</a>
            <a class="tool-btn is-ghost" href="#/triggeroptimizer">{{ t("打开触发器优化器") }}</a>
          </div>
        </section>

        <!-- 队列与多轮结果 -->
        <section id="queue" class="guide-section">
          <span class="section-label">{{ t("方案比较") }}</span>
          <h2 class="guide-title">{{ t("队列与多轮结果") }}</h2>
          <p class="guide-lead">
            {{ t("队列用于比较同一目标下的配装或技能变体：先记录基准，再让每个变体跑与基准相同轮数的配对模拟。") }}
          </p>
          <ol class="guide-steps">
            <li>
              <strong>{{ t("设为基准") }}：</strong>{{ t("在队列页导入角色并选择目标场景，点击「设为基准」保存当前配置为基准。") }}
            </li>
            <li>
              <strong>{{ t("加入变体") }}：</strong>{{ t("到优化器页面点「应用方案」（或在完整模拟器里修改配置），再回到队列页点「加入队列」。") }}
            </li>
            <li>
              <strong>{{ t("运行队列") }}：</strong>{{ t("点击「运行队列」，页面会显示进度与上次运行状态。") }}
            </li>
            <li>
              <strong>{{ t("阅读多轮结果") }}：</strong>{{ t("比较综合分、利润与经验变化、稳定性与成本，需要留档时可导出 Excel。") }}
            </li>
          </ol>
          <p class="guide-note">
            {{ t("比较装备收益时尽量一次只改一个因素；修改轮数后建议重新「设为基准」。") }}
          </p>
          <div class="guide-actions">
            <a class="tool-btn is-ghost" href="#/queue">{{ t("打开队列") }}</a>
            <a class="tool-btn is-ghost" href="#/multiresults">{{ t("打开多轮结果") }}</a>
          </div>
        </section>

        <!-- 刷图推荐 -->
        <section id="advisor" class="guide-section">
          <span class="section-label">{{ t("目标筛选") }}</span>
          <h2 class="guide-title">{{ t("刷图推荐") }}</h2>
          <p class="guide-lead">
            {{ t("使用当前配装、加成与市场价格扫描范围内的区域与难度：先少量轮次粗排，再对排名靠前的目标追加多轮精算。") }}
          </p>
          <div class="guide-topics">
            <div class="guide-topic">
              <h3>{{ t("选择偏好与范围") }}</h3>
              <p>{{ t("按需选择推荐偏好与扫描范围（单刷区域、星球区域等），并设置复核数量与轮次。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("查看推荐结果") }}</h3>
              <p>{{ t("查看综合分、收益、经验、安全性与置信度，再把合适的目标带回战斗模拟验证。") }}</p>
            </div>
          </div>
          <a class="tool-btn is-ghost" href="#/advisor">{{ t("打开刷图推荐") }}</a>
        </section>

        <!-- 设置 -->
        <section id="settings" class="guide-section">
          <span class="section-label">{{ t("全局口径") }}</span>
          <h2 class="guide-title">{{ t("设置") }}</h2>
          <p class="guide-lead">
            {{ t("设置页决定队列如何评分、用多少线程与轮次，以及收益计算使用哪类市场价格。") }}
          </p>
          <div class="guide-topics">
            <div class="guide-topic">
              <h3>{{ t("评分模型") }}</h3>
              <p>{{ t("性能、稳定、成本权重合计 100%，性能内部还可细分收益、经验、DPS 与击杀。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("执行与线程") }}</h3>
              <p>{{ t("并行更快、串行更省资源；并行线程上限也会影响批量模拟。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("采样与统计") }}</h3>
              <p>{{ t("轮次由基准与队列项共用；中位数融合越高，越不易被极端轮次带偏。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("价格与装备预设") }}</h3>
              <p>{{ t("可切换消耗品与掉落的取价口径、手动覆盖价格，并保存或恢复装备预设。") }}</p>
            </div>
          </div>
          <a class="tool-btn is-ghost" href="#/settings">{{ t("打开设置") }}</a>
        </section>

        <!-- 常见问题 -->
        <section id="troubleshooting" class="guide-section">
          <span class="section-label">{{ t("排障") }}</span>
          <h2 class="guide-title">{{ t("常见问题") }}</h2>
          <p class="guide-lead">
            {{ t("多数空状态或按钮不可用，是因为没有导入角色快照、尚未设置基准，或已有其他任务在运行。") }}
          </p>
          <div class="faq-list">
            <details class="faq-item" open>
              <summary>{{ t("为什么「设为基准」或其他计算按钮不可用？") }}</summary>
              <p>
                {{ t("先确认已在战斗模拟页导入当前角色；再检查队列页是否已选择目标场景、运行范围是否为「单一目标」，以及是否有其他模拟或行情任务正在运行。") }}
              </p>
            </details>
            <details class="faq-item">
              <summary>{{ t("为什么多轮结果没有排名？") }}</summary>
              <p>
                {{ t("需要先在队列页设置基准、至少加入一个变体，并完成一次运行；多轮结果不会读取战斗模拟页的单次结果。") }}
              </p>
            </details>
            <details class="faq-item">
              <summary>{{ t("为什么「加入队列」提示没有差异？") }}</summary>
              <p>
                {{ t("当前角色配置与基准完全一致。请先在某个优化器里点「应用方案」，或在完整模拟器里修改配置后再回来加入队列。") }}
              </p>
            </details>
            <details class="faq-item">
              <summary>{{ t("刷新页面后设置或角色数据会丢失吗？") }}</summary>
              <p>
                {{ t("全局设置、价格与配装预设保存在本地浏览器存储中，刷新后保留；角色快照需要在战斗模拟页重新导入。") }}
              </p>
            </details>
          </div>
          <div class="guide-actions">
            <a class="tool-btn is-primary" href="#/combat">{{ t("开始一次模拟") }}</a>
            <a class="tool-btn is-ghost" href="#/settings">{{ t("检查运行设置") }}</a>
          </div>
        </section>
      </article>
    </div>
  </div>
</template>

<style scoped>
/* 全页统一正文与标题字体（与站内其它页面一致） */
.tool-page {
  font-family: var(--font-ui);
}

.tool-title,
.guide-title {
  font-family: var(--font-display);
}

.title-row {
  display: inline-flex;
  align-items: flex-start;
  gap: 4px;
}

.title-help {
  margin-top: 4px;
  margin-left: 6px;
}

.guide-intro {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.guide-intro-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--brass);
}

.guide-lead {
  margin: 0;
  font-size: 13px;
  line-height: 1.75;
  color: var(--text-2);
}

.guide-order {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin: 0;
  padding-top: 10px;
  border-top: 1px dashed var(--line);
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-3);
}

.guide-order strong {
  color: var(--text);
  font-weight: 600;
}

.guide-layout {
  display: grid;
  grid-template-columns: 210px minmax(0, 1fr);
  gap: clamp(16px, 2vw, 28px);
  align-items: start;
}

.guide-toc nav {
  position: sticky;
  top: 92px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 14px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--surface);
}

.section-label {
  display: block;
  margin-bottom: 8px;
  padding: 0 8px;
  font-size: 11.5px;
  letter-spacing: 0.06em;
  color: var(--text-3);
}

.toc-item {
  padding: 7px 10px;
  border: 0;
  border-left: 2px solid transparent;
  border-radius: 0 8px 8px 0;
  background: transparent;
  color: var(--text-2);
  font-family: var(--font-ui);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: color 0.16s var(--ease), border-color 0.16s var(--ease), background 0.16s var(--ease);
}

.toc-item:hover {
  color: var(--text);
}

.toc-item.is-active {
  border-left-color: var(--brass);
  background: color-mix(in srgb, var(--brass) 10%, transparent);
  color: var(--brass);
}

.guide-content {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.guide-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: clamp(16px, 2vw, 24px);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: linear-gradient(158deg, color-mix(in srgb, var(--text) 4.4%, transparent), color-mix(in srgb, var(--text) 1.2%, transparent));
  scroll-margin-top: 92px;
}

.guide-section .section-label {
  margin-bottom: 0;
  padding: 0;
  color: var(--brass);
}

.guide-title {
  margin: 0;
  font-size: clamp(19px, 2vw, 23px);
  font-weight: 600;
  line-height: 1.25;
  color: var(--text);
}

.guide-steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding-left: 20px;
  font-size: 13px;
  line-height: 1.75;
  color: var(--text-2);
}

.guide-steps li::marker {
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 12px;
}

.guide-steps strong {
  color: var(--text);
  font-weight: 600;
}

.guide-topics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
}

.guide-topic {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface-1);
  min-width: 0;
}

.guide-topic h3 {
  margin: 0;
  font-family: var(--font-ui);
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.guide-topic p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--text-2);
}

.guide-note {
  margin: 0;
  padding: 8px 12px;
  border-left: 2px solid color-mix(in srgb, var(--brass) 55%, transparent);
  border-radius: 0 8px 8px 0;
  background: color-mix(in srgb, var(--brass) 8%, transparent);
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--text-2);
}

.guide-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 2px;
}

.guide-actions .tool-btn {
  text-decoration: none;
}

/* 指南里的按钮都是跳转链接，常驻可见边框与底色，避免未悬停时被误认为普通文字 */
.guide-page a.tool-btn.is-ghost {
  border-color: color-mix(in srgb, var(--text-3) 45%, var(--line-strong));
  background: var(--panel);
  color: var(--text);
}

.guide-page a.tool-btn.is-ghost:hover {
  border-color: var(--brass);
  background: color-mix(in srgb, var(--brass) 10%, transparent);
  color: var(--brass);
}

.faq-list {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--line);
}

.faq-item {
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}

.faq-item summary {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.6;
  color: var(--text);
  cursor: pointer;
  list-style: none;
}

.faq-item summary::-webkit-details-marker {
  display: none;
}

.faq-item summary::before {
  content: "+";
  display: inline-block;
  width: 16px;
  font-family: var(--font-mono);
  color: var(--brass);
}

.faq-item[open] summary::before {
  content: "−";
}

.faq-item p {
  margin: 8px 0 0 16px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--text-2);
}

@media (max-width: 900px) {
  .guide-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .guide-toc {
    display: none;
  }

  .guide-topics {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
