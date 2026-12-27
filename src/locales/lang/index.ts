import uiEs from "../ui/es"
import uiFr from "../ui/fr"
import uiJa from "../ui/ja"
import uiKo from "../ui/ko"
import uiPt from "../ui/pt"
import uiRu from "../ui/ru"
import dungeon from "../ui/dungeon"
import combat from "../ui/combat"
import advisor from "../ui/advisor"
import foodOptimizer from "../ui/foodOptimizer"
import budgetOptimizer from "../ui/budgetOptimizer"
import triggerOptimizer from "../ui/triggerOptimizer"
import queue from "../ui/queue"
import multiResults from "../ui/multiResults"
import settings from "../ui/settings"
import guide from "../ui/guide"
import guideExtra from "../ui/guideExtra"
import skilling from "../ui/skilling"
import assets from "../ui/assets"
import wip from "../ui/wip"
import drawer from "../ui/drawer"
import importPrompt from "../ui/importPrompt"
import characterClear from "../ui/characterClear"
import resetParams from "../ui/resetParams"
import assetValue from "../ui/assetValue"
import assetLabels from "../ui/assetLabels"
import leaderboard from "../ui/leaderboard"
import scriptManager from "../ui/scriptManager"
import en from "./en"
import es from "./es"
import fr from "./fr"
import ja from "./ja"
import ko from "./ko"
import pt from "./pt"
import ru from "./ru"
import zhCn from "./zh-cn"
import zhTw from "./zh-tw"

// 官方语言包只含物品/动作名，栏目名等界面文案由 ../ui 补充，其余缺失文案用英文兜底
export default {
  en: { ...en, ...dungeon.en, ...combat.en, ...advisor.en, ...foodOptimizer.en, ...budgetOptimizer.en, ...triggerOptimizer.en, ...queue.en, ...multiResults.en, ...settings.en, ...guide.en, ...guideExtra.en, ...skilling.en, ...assets.en, ...wip.en, ...drawer.en, ...importPrompt.en, ...characterClear.en, ...resetParams.en, ...assetValue.en, ...assetLabels.en, ...leaderboard.en, ...scriptManager.en },
  zhCn: { ...zhCn, ...dungeon.zhCn, ...combat.zhCn, ...advisor.zhCn, ...foodOptimizer.zhCn, ...budgetOptimizer.zhCn, ...triggerOptimizer.zhCn, ...queue.zhCn, ...multiResults.zhCn, ...settings.zhCn, ...guide.zhCn, ...guideExtra.zhCn, ...skilling.zhCn, ...assets.zhCn, ...wip.zhCn, ...drawer.zhCn, ...importPrompt.zhCn, ...characterClear.zhCn, ...resetParams.zhCn, ...assetValue.zhCn, ...assetLabels.zhCn, ...leaderboard.zhCn, ...scriptManager.zhCn },
  zhTw: { ...zhTw, ...dungeon.zhTw, ...combat.zhTw, ...advisor.zhTw, ...foodOptimizer.zhTw, ...budgetOptimizer.zhTw, ...triggerOptimizer.zhTw, ...queue.zhTw, ...multiResults.zhTw, ...settings.zhTw, ...guide.zhTw, ...guideExtra.zhTw, ...skilling.zhTw, ...assets.zhTw, ...wip.zhTw, ...drawer.zhTw, ...importPrompt.zhTw, ...characterClear.zhTw, ...resetParams.zhTw, ...assetValue.zhTw, ...assetLabels.zhTw, ...leaderboard.zhTw, ...scriptManager.zhTw },
  ja: { ...en, ...ja, ...uiJa, ...dungeon.ja, ...combat.ja, ...advisor.ja, ...foodOptimizer.ja, ...budgetOptimizer.ja, ...triggerOptimizer.ja, ...queue.ja, ...multiResults.ja, ...settings.ja, ...guide.ja, ...guideExtra.ja, ...skilling.ja, ...assets.ja, ...wip.ja, ...drawer.ja, ...importPrompt.ja, ...characterClear.ja, ...resetParams.ja, ...assetValue.ja, ...assetLabels.ja, ...leaderboard.ja, ...scriptManager.ja },
  ko: { ...en, ...ko, ...uiKo, ...dungeon.ko, ...combat.ko, ...advisor.ko, ...foodOptimizer.ko, ...budgetOptimizer.ko, ...triggerOptimizer.ko, ...queue.ko, ...multiResults.ko, ...settings.ko, ...guide.ko, ...guideExtra.ko, ...skilling.ko, ...assets.ko, ...wip.ko, ...drawer.ko, ...importPrompt.ko, ...characterClear.ko, ...resetParams.ko, ...assetValue.ko, ...assetLabels.ko, ...leaderboard.ko, ...scriptManager.ko },
  fr: { ...en, ...fr, ...uiFr, ...dungeon.fr, ...combat.fr, ...advisor.fr, ...foodOptimizer.fr, ...budgetOptimizer.fr, ...triggerOptimizer.fr, ...queue.fr, ...multiResults.fr, ...settings.fr, ...guide.fr, ...guideExtra.fr, ...skilling.fr, ...assets.fr, ...wip.fr, ...drawer.fr, ...importPrompt.fr, ...characterClear.fr, ...resetParams.fr, ...assetValue.fr, ...assetLabels.fr, ...leaderboard.fr, ...scriptManager.fr },
  es: { ...en, ...es, ...uiEs, ...dungeon.es, ...combat.es, ...advisor.es, ...foodOptimizer.es, ...budgetOptimizer.es, ...triggerOptimizer.es, ...queue.es, ...multiResults.es, ...settings.es, ...guide.es, ...guideExtra.es, ...skilling.es, ...assets.es, ...wip.es, ...drawer.es, ...importPrompt.es, ...characterClear.es, ...resetParams.es, ...assetValue.es, ...assetLabels.es, ...leaderboard.es, ...scriptManager.es },
  pt: { ...en, ...pt, ...uiPt, ...dungeon.pt, ...combat.pt, ...advisor.pt, ...foodOptimizer.pt, ...budgetOptimizer.pt, ...triggerOptimizer.pt, ...queue.pt, ...multiResults.pt, ...settings.pt, ...guide.pt, ...guideExtra.pt, ...skilling.pt, ...assets.pt, ...wip.pt, ...drawer.pt, ...importPrompt.pt, ...characterClear.pt, ...resetParams.pt, ...assetValue.pt, ...assetLabels.pt, ...leaderboard.pt, ...scriptManager.pt },
  ru: { ...en, ...ru, ...uiRu, ...dungeon.ru, ...combat.ru, ...advisor.ru, ...foodOptimizer.ru, ...budgetOptimizer.ru, ...triggerOptimizer.ru, ...queue.ru, ...multiResults.ru, ...settings.ru, ...guide.ru, ...guideExtra.ru, ...skilling.ru, ...assets.ru, ...wip.ru, ...drawer.ru, ...importPrompt.ru, ...characterClear.ru, ...resetParams.ru, ...assetValue.ru, ...assetLabels.ru, ...leaderboard.ru, ...scriptManager.ru }
}
