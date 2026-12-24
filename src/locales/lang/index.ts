import uiEs from "../ui/es"
import uiFr from "../ui/fr"
import uiJa from "../ui/ja"
import uiKo from "../ui/ko"
import uiPt from "../ui/pt"
import uiRu from "../ui/ru"
import dungeon from "../ui/dungeon"
import skilling from "../ui/skilling"
import assets from "../ui/assets"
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
  en: { ...en, ...dungeon.en, ...skilling.en, ...assets.en },
  zhCn: { ...zhCn, ...dungeon.zhCn, ...skilling.zhCn, ...assets.zhCn },
  zhTw: { ...zhTw, ...dungeon.zhTw, ...skilling.zhTw, ...assets.zhTw },
  ja: { ...en, ...ja, ...uiJa, ...dungeon.ja, ...skilling.ja, ...assets.ja },
  ko: { ...en, ...ko, ...uiKo, ...dungeon.ko, ...skilling.ko, ...assets.ko },
  fr: { ...en, ...fr, ...uiFr, ...dungeon.fr, ...skilling.fr, ...assets.fr },
  es: { ...en, ...es, ...uiEs, ...dungeon.es, ...skilling.es, ...assets.es },
  pt: { ...en, ...pt, ...uiPt, ...dungeon.pt, ...skilling.pt, ...assets.pt },
  ru: { ...en, ...ru, ...uiRu, ...dungeon.ru, ...skilling.ru, ...assets.ru }
}
