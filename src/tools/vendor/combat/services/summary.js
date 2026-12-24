// 结果汇总：原样取自参考实现（MWICombatSimulator）services/simulationDomain.js 的
// summarizeResult 与其 ONE_HOUR 常量。参考实现的该模块还含队列/批量排序等逻辑，
// 依赖 queueScoring（50KB）与 queueUpgradeCost（78KB）；本站只需要单次模拟的汇总行，
// 因此只保留这一条链路，计算口径与参考实现逐字一致。
import { estimateNoRngProfit } from './profitEstimator.js'

const ONE_HOUR = 3_600_000_000_000;

const COMBAT_SKILLS = ['stamina', 'intelligence', 'attack', 'magic', 'ranged', 'melee', 'defense'];

export function summarizeResult(simResult, selectedPlayers, pricingOptions = {}) {
  const simulatedTime = Number(simResult?.simulatedTime ?? 0);
  const hours = Math.max(1e-9, simulatedTime / ONE_HOUR);

  return (selectedPlayers || []).map((player) => {
    const playerHrid = `player${player.id}`;
    const experienceMap = simResult?.experienceGained?.[playerHrid] ?? {};
    const totalExperience = Object.values(experienceMap).reduce((sum, value) => sum + Number(value || 0), 0);
    const deathsPerHour = Number(simResult?.deaths?.[playerHrid] ?? 0) / hours;
    const encountersPerHour = Number(simResult?.encounters ?? 0) / hours;
    const profit = estimateNoRngProfit(simResult, playerHrid, pricingOptions);
    const skillXpPerHour = {};

    for (const skill of COMBAT_SKILLS) {
      skillXpPerHour[`${skill}XpPerHour`] = Number(experienceMap?.[skill] || 0) / hours;
    }

    return {
      playerHrid,
      playerName: player.name,
      simulatedTime,
      encountersPerHour,
      deathsPerHour,
      totalXpPerHour: totalExperience / hours,
      profitPerHour: profit.profit / hours,
      revenuePerHour: profit.revenue / hours,
      expensesPerHour: profit.expenses / hours,
      totalExperience,
      noRngRevenue: profit.revenue,
      expenses: profit.expenses,
      noRngProfit: profit.profit,
      ...skillXpPerHour,
    };
  });
}
