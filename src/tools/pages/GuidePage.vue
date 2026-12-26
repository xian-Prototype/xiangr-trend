<script lang="ts" setup>
import HelpTip from "@/tools/components/tool/HelpTip.vue"
import { useTrans } from "@/locales"

const t = useTrans()

const activeSection = ref("quick-start")
const layoutRef = ref<HTMLElement | null>(null)

interface GuideTocItem {
  id: string
  label: string
}

interface GuideTocGroup {
  label?: string
  items: GuideTocItem[]
}

const tocGroups = computed<GuideTocGroup[]>(() => [
  {
    items: [{ id: "quick-start", label: t("快速开始") }]
  },
  {
    label: t("生活向功能"),
    items: [
      { id: "market", label: t("市场行情") },
      { id: "jungle", label: t("打野与分解") },
      { id: "enhance", label: t("强化计算与分解") },
      { id: "assets", label: t("资产估值") }
    ]
  },
  {
    label: t("战斗向功能"),
    items: [
      { id: "combat", label: t("战斗模拟") },
      { id: "advisor", label: t("刷图推荐") },
      { id: "dungeon", label: t("地牢收益") },
      { id: "skilling", label: t("生活技能路线") },
      { id: "optimizers", label: t("优化器") },
      { id: "queue", label: t("队列与多轮结果") },
      { id: "settings", label: t("设置") }
    ]
  },
  {
    label: t("通用"),
    items: [
      { id: "troubleshooting", label: t("常见问题") }
    ]
  }
])

/** 切换章节（一次只显示一个条目）；若当前滚动位置已越过内容顶部则回到该章开头 */
async function selectSection(id: string) {
  if (activeSection.value === id) {
    return
  }
  activeSection.value = id
  await nextTick()
  const el = layoutRef.value
  if (!el) {
    return
  }
  const rect = el.getBoundingClientRect()
  if (rect.top < 78) {
    window.scrollTo({ top: Math.max(0, rect.top + window.scrollY - 78), behavior: "smooth" })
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
      <p class="guide-lead">
        {{ t("指南按站内工具分组整理：战斗向功能帮助评估配装与刷图收益，生活向功能覆盖市场、制作、打野、强化与资产估值；点击左侧目录即可切换到对应章节。") }}
      </p>
      <p class="guide-order">
        <strong>{{ t("推荐阅读顺序") }}</strong>
        <span>{{ t("首次使用 → 快速开始 → 战斗模拟 → 优化器 → 队列与多轮结果；其余章节可按需查阅。") }}</span>
      </p>
    </section>

    <div ref="layoutRef" class="guide-layout">
      <aside class="guide-toc">
        <nav aria-label="guide-contents">
          <span class="section-label">{{ t("目录") }}</span>
          <template v-for="(group, groupIndex) in tocGroups" :key="groupIndex">
            <span v-if="group.label" class="toc-group-label">{{ group.label }}</span>
            <button
              v-for="item in group.items"
              :key="item.id"
              type="button"
              class="toc-item"
              :class="{ 'is-active': activeSection === item.id }"
              :aria-current="activeSection === item.id ? 'page' : undefined"
              @click="selectSection(item.id)"
            >
              {{ item.label }}
            </button>
          </template>
        </nav>
      </aside>

      <article class="guide-content">
        <!-- 快速开始 -->
        <section v-if="activeSection === 'quick-start'" class="guide-section">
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

        <!-- 市场行情 -->
        <section v-if="activeSection === 'market'" class="guide-section">
          <span class="section-label">{{ t("市场行情") }}</span>
          <h2 class="guide-title">{{ t("价格走势与利润排行") }}</h2>
          <p class="guide-lead">
            {{ t("价格走势页查看物品的买卖价与历史走势；利润排行与制作炼金基于当前市场价格计算各动作的利润，帮助挑选值得做的生意。") }}
          </p>
          <div class="guide-topics">
            <div class="guide-topic">
              <h3>{{ t("价格走势") }}</h3>
              <p>{{ t("搜索物品后查看当前买卖价、历史价格曲线与涨跌统计，可切换时间范围、时区与货币。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("利润排行") }}</h3>
              <p>{{ t("按动作列出利润、利润率、经验与要求等级，可排除装备、收藏常用条目并查看利润明细。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("制作炼金") }}</h3>
              <p>{{ t("与利润排行同口径，但专注于制作与炼金类动作，并按当前价格即时计算单条利润明细。") }}</p>
            </div>
          </div>
          <div class="guide-actions">
            <a class="tool-btn is-ghost" href="#/">{{ t("打开价格走势") }}</a>
            <a class="tool-btn is-ghost" href="#/dashboard">{{ t("打开利润排行") }}</a>
            <a class="tool-btn is-ghost" href="#/manualchemy">{{ t("打开制作炼金") }}</a>
          </div>
        </section>

        <!-- 打野与分解 -->
        <section v-if="activeSection === 'jungle'" class="guide-section">
          <span class="section-label">{{ t("装备处理") }}</span>
          <h2 class="guide-title">{{ t("打野与分解") }}</h2>
          <p class="guide-lead">
            {{ t("打野类工具按目标等级区间估算强化冲装的期望收益与风险；继承与分解则分别计算利用继承机制和直接分解装备的收益。") }}
          </p>
          <div class="guide-topics">
            <div class="guide-topic">
              <h3>{{ t("打野工具") }}</h3>
              <p>{{ t("按目标等级区间列出强化后的售价、材料损耗、风险系数与每小时利润，可指定保护等级并查看最佳制作方案。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("捡漏工具") }}</h3>
              <p>{{ t("在打野基础上筛选市场低估的装备或材料，可排除首饰，挑出适合入手冲装的标的。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("超级打野工具") }}</h3>
              <p>{{ t("细化逃逸与保护策略，给出单件装备成功率、材料损耗与逃逸损耗，更贴近高等级强化的真实风险。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("继承打野工具") }}</h3>
              <p>{{ t("在打野计算中加入继承机制：指定逃逸等级或继承来源，比较不同策略的利润与损耗。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("继承") }}</h3>
              <p>{{ t("按目标装备、初始等级区间与来源计算继承的买价、售价与每小时利润。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("分解") }}</h3>
              <p>{{ t("统计把装备分解成材料的收益：每次利润、利润率、买价与经验/h。") }}</p>
            </div>
          </div>
          <div class="guide-actions">
            <a class="tool-btn is-ghost" href="#/jungle">{{ t("打开打野工具") }}</a>
            <a class="tool-btn is-ghost" href="#/pickout">{{ t("打开捡漏工具") }}</a>
            <a class="tool-btn is-ghost" href="#/junglest">{{ t("打开超级打野工具") }}</a>
            <a class="tool-btn is-ghost" href="#/junglerit">{{ t("打开继承打野工具") }}</a>
            <a class="tool-btn is-ghost" href="#/inherit">{{ t("打开继承") }}</a>
            <a class="tool-btn is-ghost" href="#/decompose">{{ t("打开分解") }}</a>
          </div>
        </section>

        <!-- 强化计算与分解 -->
        <section v-if="activeSection === 'enhance'" class="guide-section">
          <span class="section-label">{{ t("强化收益") }}</span>
          <h2 class="guide-title">{{ t("强化计算与分解") }}</h2>
          <p class="guide-lead">
            {{ t("强化相关的四个工具同时覆盖单件计算与全量排行，把保护、逃逸与成功率计入成本，比较强化后出售或分解的收益。") }}
          </p>
          <div class="guide-topics">
            <div class="guide-topic">
              <h3>{{ t("强化计算") }}</h3>
              <p>{{ t("单件装备强化计算器：输入装备成本、工时费、成品售价与税率，按目标等级和保护策略估算强化消耗、耗时、经验/h 与利润。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("超级强化计算") }}</h3>
              <p>{{ t("在强化计算基础上加入逃逸等级、逃逸价格与白板价格，并对比强化后分解的税后收益。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("强化分解") }}</h3>
              <p>{{ t("以排行形式列出「强化后再分解」的收益：动作、目标等级区间、保护等级、利润率与经验/h。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("超级强化分解") }}</h3>
              <p>{{ t("超级版强化分解排行，额外计入逃逸、成功率与损耗，用于筛选高风险高收益的分解方案。") }}</p>
            </div>
          </div>
          <div class="guide-actions">
            <a class="tool-btn is-ghost" href="#/enhancer">{{ t("打开强化计算") }}</a>
            <a class="tool-btn is-ghost" href="#/enhancest">{{ t("打开超级强化计算") }}</a>
            <a class="tool-btn is-ghost" href="#/enhanposer">{{ t("打开强化分解") }}</a>
            <a class="tool-btn is-ghost" href="#/enhanposest">{{ t("打开超级强化分解") }}</a>
          </div>
        </section>

        <!-- 资产估值 -->
        <section v-if="activeSection === 'assets'" class="guide-section">
          <span class="section-label">{{ t("资产盘点") }}</span>
          <h2 class="guide-title">{{ t("资产估值") }}</h2>
          <p class="guide-lead">
            {{ t("一键导入或粘贴角色数据，按当前买入价对背包、装备栏、工具与房屋估值，快速了解账号总资产。") }}
          </p>
          <div class="guide-topics">
            <div class="guide-topic">
              <h3>{{ t("角色数据") }}</h3>
              <p>{{ t("使用油猴脚本在游戏页点「一键导入」，或手动粘贴、选择角色文件导入数据。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("估值口径") }}</h3>
              <p>{{ t("物品与装备按当前买单价估值，强化等级只做统计不额外计价；房屋按升到当前等级所消耗材料的买入价累加。") }}</p>
            </div>
          </div>
          <a class="tool-btn is-ghost" href="#/assets">{{ t("打开资产估值") }}</a>
        </section>

        <!-- 战斗模拟 -->
        <section v-if="activeSection === 'combat'" class="guide-section">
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
              <h3>{{ t("等级与升级耗时") }}</h3>
              <p>{{ t("在「等级」卡片覆盖 7 项技能等级并查看战斗等级；目标等级高于快照时，按最近一次单目标结果显示所需经验、耗时与完成时间。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("装备与加成覆盖") }}</h3>
              <p>{{ t("在「装备」卡片逐槽搜索更换装备并设置强化等级（0–20）；还可覆盖公会神殿、房屋房间、成就与战斗卷轴，未改动的条目沿用快照。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("调整配装与触发器") }}</h3>
              <p>{{ t("可套用配装或逐项调整食物、饮品、技能，并编辑技能触发器覆盖。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("参数存档与定价") }}</h3>
              <p>{{ t("「参数存档」可保存、导出或导入整套模拟参数；「定价设置」决定掉落按买价或卖价折算、消耗品成本口径、收益税与不可交易物估值。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("查看结果") }}</h3>
              <p>{{ t("运行后查看关键指标与完整结果明细；结果可作为后续优化的依据。") }}</p>
            </div>
          </div>
          <a class="tool-btn is-ghost" href="#/combat">{{ t("打开战斗模拟") }}</a>
        </section>

        <!-- 刷图推荐 -->
        <section v-if="activeSection === 'advisor'" class="guide-section">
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

        <!-- 地牢收益 -->
        <section v-if="activeSection === 'dungeon'" class="guide-section">
          <span class="section-label">{{ t("团队副本") }}</span>
          <h2 class="guide-title">{{ t("地牢收益") }}</h2>
          <p class="guide-lead">
            {{ t("地牢收益按队伍配置估算每天刷地牢的净收益：门票与钥匙按宝箱数消耗，掉落增益来自社区增益等级，收益同时计入消耗品与钥匙成本。") }}
          </p>
          <div class="guide-topics">
            <div class="guide-topic">
              <h3>{{ t("参数设置") }}</h3>
              <p>{{ t("选择地牢、难度、队伍人数、掉落增益等级、每轮分钟与出售税率，并选择钥匙来源（市场购买或自制）与每日消耗品成本。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("结果解读") }}</h3>
              <p>{{ t("查看每轮净利、每小时净利、每人/全队每日净利，以及主箱、精炼箱与毛收入明细。") }}</p>
            </div>
          </div>
          <p class="guide-note">
            {{ t("#地牢口径说明") }}
          </p>
          <a class="tool-btn is-ghost" href="#/dungeon">{{ t("打开地牢收益") }}</a>
        </section>

        <!-- 生活技能路线 -->
        <section v-if="activeSection === 'skilling'" class="guide-section">
          <span class="section-label">{{ t("生活技能规划") }}</span>
          <h2 class="guide-title">{{ t("生活技能路线") }}</h2>
          <p class="guide-lead">
            {{ t("选择技能、起始与目标等级及目标模式，工具会逐级挑选最优动作，生成从当前等级升到目标等级的路线与花费。") }}
          </p>
          <div class="guide-topics">
            <div class="guide-topic">
              <h3>{{ t("路线参数") }}</h3>
              <p>{{ t("设定起始等级、同步技能等级、目标等级与目标模式（最省钱、最快或均衡），并填写速度、效率、产出与经验加成；已导入角色快照时可直接沿用快照加成。") }}</p>
            </div>
            <div class="guide-topic">
              <h3>{{ t("路线结果") }}</h3>
              <p>{{ t("查看总经验、总时长、总花费与每点经验花费，以及逐级推荐动作与等级区间。") }}</p>
            </div>
          </div>
          <p class="guide-note">
            {{ t("#技能路线说明") }}
          </p>
          <a class="tool-btn is-ghost" href="#/skilling">{{ t("打开技能路线") }}</a>
        </section>

        <!-- 优化器 -->
        <section v-if="activeSection === 'optimizers'" class="guide-section">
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
        <section v-if="activeSection === 'queue'" class="guide-section">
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
              <strong>{{ t("加入变体") }}：</strong>{{ t("到优化器页面点「应用方案」（或在战斗模拟里修改配置），再回到队列页点「加入队列」。") }}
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

        <!-- 设置 -->
        <section v-if="activeSection === 'settings'" class="guide-section">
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
        <section v-if="activeSection === 'troubleshooting'" class="guide-section">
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
                {{ t("当前角色配置与基准完全一致。请先在某个优化器里点「应用方案」，或在战斗模拟里修改配置后再回来加入队列。") }}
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
  grid-template-columns: 224px minmax(0, 1fr);
  gap: clamp(16px, 2vw, 28px);
  align-items: start;
  scroll-margin-top: 78px;
}

/* 目录常驻左侧：随页面滚动保持在视口内，到顶部停住 */
.guide-toc {
  position: sticky;
  top: 78px;
  align-self: start;
  min-width: 0;
}

/* 目录面板沿用站内卡片风格（与 .tool-card / .guide-section 同一套渐变底色） */
.guide-toc nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 14px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: linear-gradient(158deg, color-mix(in srgb, var(--text) 4.4%, transparent), color-mix(in srgb, var(--text) 1.2%, transparent));
}

.section-label {
  display: block;
  margin-bottom: 8px;
  padding: 0 8px;
  font-size: 11.5px;
  letter-spacing: 0.06em;
  color: var(--text-3);
}

/* 目录分组小标题：加粗字重 + 字距 + 右侧细线，与可点击的章节条目明显区分 */
.toc-group-label {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 12px 0 2px;
  padding: 0 8px;
  font-family: var(--font-ui);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.1em;
  color: color-mix(in srgb, var(--text) 62%, transparent);
}

.toc-group-label::after {
  flex: 1;
  height: 1px;
  content: "";
  background: var(--line);
}

.toc-item {
  padding: 6px 10px;
  border: 0;
  border-left: 2px solid transparent;
  border-radius: 0 8px 8px 0;
  background: transparent;
  color: var(--text-2);
  font-family: var(--font-ui);
  font-size: 13px;
  line-height: 1.5;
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
    position: static;
  }

  .guide-toc nav {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 6px;
    padding: 10px;
  }

  .guide-toc nav .section-label {
    width: 100%;
    margin-bottom: 2px;
  }

  .toc-group-label {
    display: none;
  }

  .toc-item {
    padding: 5px 10px;
    border: 1px solid var(--line);
    border-left-width: 1px;
    border-radius: 999px;
    font-size: 12.5px;
  }

  .toc-item.is-active {
    border-color: var(--brass);
  }

  .guide-topics {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
