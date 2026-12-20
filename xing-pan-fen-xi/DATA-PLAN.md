# Data Plan

## Context provenance
- `选第一种，最好是能够用中国的星盘，让国外的星座只是作为部分参考。`（用户原话；核心排中国传统七政四余果老星宗，西洋星座只作明确标注的参考小节）
- `分析内容：比如太阳星座、月亮星座等。需包含信息：出生地区、年月日、性别、方位等。`（用户原话；输入含出生年月日时、出生地区经纬度时区、性别、方位，太阳太阴等十一曜逐项分析）
- `用户选方案1浅紫粉梦幻风，设计图 workspace/imagine_media/media-generation-app-ui-figma-0-0ee05339-c4db-4975-8370-9b12c105dd0e.webp 像素级还原（含底栏五等分中间凸起）`（交接说明；已用 muse.read 查看设计图：浅紫粉渐变底、大圆形星盘轮盘、三张要点卡、出生信息卡、紫粉渐变大按钮、底栏五等分中间凸起圆钮）
- `核心用中国传统星盘七政四余（果老星宗）…开源参考：Brhiza/mingyu（MIT，48项含七政四余+西洋星盘，astronomy-engine天文引擎）、solplum/high-confidence-mingli-skill（七政四余calibrated恒星制+真太阳时，引《张果星宗》）、ailuo.li玄机排盘（VSOP87真黄经、罗计平交点月孛平远点紫炁、二十八宿角宿一定界岁差、安命安身命度双法、庙旺、十干化曜、23格局、洞微大限）、mingge.org口径（中气过宫、太阳起卯安命、命度、身宫太阴、恩用仇难、行限）`（交接说明；排盘口径与功能清单据此，流派差异页面明示）
- 塔罗/六爻既定权重与长图规格（父对话）：解读以盘面为主约七成、背景次要约三成，先结论后逐项，可追问；1080px 问题答案长图落款「青棠」、标注「仅供娱乐」。

## Tested sources
### 果老安命口径（web search）
**Used by**: 确定性排盘引擎（server/src/qizheng.ts）
**Test command**: browser.search「七政四余 果老星宗 安命宫 太阳起卯 命度 身宫 排盘方法」
**Sample output**: 「时加太阳，数至卯，即为命宫所在」「太阳在酉宫15度，对应命宫午宫15度（同络），命宫十五度约为星宿五度」「由命宫起逆排十二宫：命、财帛、兄弟、田宅、男女、奴仆、夫妻、疾厄、迁移、官禄、福德、相貌」「果老星宗以命度为命主，以太阴月为身」
**Processing**: 命宫支 = 太阳宫支 + (卯 − 生时支)；命度 = 命宫内与太阳宫内相同度数（同络）；十二宫自命宫逆布；身宫 = 太阴所在宫。来源：https://www.aixingzuo.cc/bazi/120383.html 、https://www.scribd.com/document/702832550/220126-%E6%9E%9C%E8%80%9F%E6%98%9F%E5%AE%97%E5%85%A5%E9%97%A8%E5%9B%BE%E7%A4%BA

### 庙旺喜乐歌（web search）
**Used by**: 十一曜庙旺乐陷判定
**Test command**: browser.search「七政四余 十一曜 庙旺表…」
**Sample output**: 《星学大成》庙歌「土丑、罗寅、火卯中，金在辰宫、计在巳…孛星惟向未中取，紫炁申宫总一同，日月戌方云入庙，计都木亥尽亨通」；乐歌「土星子丑金辰酉，未属太阴午太阳，火星卯戌水巳申，木星躔到亥兼寅，罗睺午上计都子，紫来戌上孛逢辰」
**Processing**: 乐宫 = 西占庙宫对应地支（戌白羊/酉金牛/申双子/未巨蟹/午狮子/巳处女/辰天秤/卯天蝎/寅射手/丑摩羯/子宝瓶/亥双鱼），庙宫按歌诀，陷宫取庙乐对宫；歌诀个别字有异文，页面明示所据版本。来源：https://www.douban.com/note/773496070/ 、http://a.youqizaixian.com/article.aspx?id=108632

### 四余天文对应（web search）
**Used by**: 罗睺计都月孛紫炁计算
**Test command**: browser.search「七政四余 罗睺计都月孛紫炁 计算 平交点 远地点 紫炁周期」
**Sample output**: 罗计为黄白交点 18.61 年逆行、月孛为月球远地点 8.85 年顺行、紫气为约 28 年匀速虚点；mingge.org「罗睺取月亮升交点，计都为降交点，月孛取月亮近地点对点，紫炁按古法均速」
**Processing**: 罗睺=平升交点、计都=平降交点（对宫）、月孛=平远地点、紫炁=古法均速（见下）。计都另有「真远地点」一说，页面明示本盘取降交点口径。来源：https://mingge.org/natal/qizheng 、https://www.sanrui.hk/classics-guolaoxingzong-01.html

### 恩用仇难与十干化曜（web search）
**Used by**: 三主恩用仇难、化曜表
**Test command**: browser.search「七政四余 恩星 用星 仇星 难星 十干化曜…」
**Sample output**: 「甲火，乙孛，丙木，丁金，戊土，己月，庚水，辛气，壬计，癸罗」；「水星喜金，金星喜土，土星喜火，火星喜木，木星喜水。日喜金水辅从，月喜火罗侍卫，以所喜者为恩…金星怕火，火星怕水，水星怕土，土星怕木，木星怕金，日怕木，月怕土计，以所怕者为难」；化曜十神禄暗福耗荫贵刑印囚权轮转表
**Processing**: 恩=生我、用=我生、仇=我克、难=克我（五行），日月按喜忌特例；化曜按生年干与流年干各出一组。来源：https://www.zhycw.com/art/n993c16.aspx 、https://m.8s8s.com/xingzuo/minsu/33680.html

### 洞微大限与小限（web search）
**Used by**: 行限页（大限/小限/流年）
**Test command**: browser.search「果老星宗 洞微大限 各宫年数…」
**Sample output**: 「命宫十五貌宫十，福德妻宫十一详。官禄十五星高位，迁移止有八年粮。疾厄七兮共六六，财帛兄弟五年强。田宅子孙并奴仆，四年之半定毫芒」；命宫年数浮动：太阳宫内每三度增一年，出限 10–20 岁；限序自命宫地支顺行（命→相→福→官→迁→疾→妻→奴→男女→田→兄→财）；小限一岁始于命宫逆转
**Processing**: 大限按歌诀定数 + 命宫浮动年，逐段标起止岁数与年份、限内本命曜；小限逐岁一宫逆布；童限之争页面明示。来源：https://www.asklingshu.com/wendian/topic/qizheng-dongwei-daxian-and-limit-degrees

### Brhiza/mingyu 开源实现（GitHub API 实测）
**Used by**: 口径交叉核对（不复制代码，自己实现；MIT）
**Test command**: `curl -s https://api.github.com/repos/Brhiza/mingyu/git/trees/HEAD?recursive=1` 后拉取 `src/systems/qizheng/{positions,ming-gong,ziqi,mansions}.ts` 原文核对
**Sample output**: 安命公式 sign−3+时支、命度取太阳宫内度（与上条古籍口径一致）；紫炁依《七政算内篇》至元辛巳冬至为元、周积 10227.1792 日均速模型；二十八宿以距星 J2000 坐标定界；罗计支持平/真交点、月孛平远点
**Processing**: 紫炁采用同一古典历元参数（历数事实，注明出处）；宿界采用传统宿度表（角12亢9氐15房5心5尾18箕11斗26牛8女12虚10危17室16壁9奎16娄12胃14昴11毕16觜2参9井33鬼4柳15星7张18翼18轸17，周天365.25度）以角宿一（Spica）黄经定界并随岁差移动；恒星制/回归制可切换并明示差异。仓库：https://github.com/Brhiza/mingyu

### ctx.tool.web_search（AI 解读查古籍）
**Used by**: interpret / followUp 动作联网查《张果星宗》《果老星宗》《星学大成》规则与问题背景
**Test command**: `bun /opt/muse/assets/spaces/ts-runtime/dist/probe-ctx.js < /tmp/probe-ctx.ts`（查询「张果星宗 命宫 命度 恩星 用星 仇星 难星」）
**Sample output**: 返回 2 条结果，含维基文库《钦定古今图书集成·艺术典》第575卷（张果星宗九）原文片段与 URL，结构为 content.results[].{title,url,snippet}
**Processing**: 解读前多轮检索古籍规则 + 问题涉及人物/事件时查背景（次要，约三成），来源附链接展示；查不到明说，不编造。

## 天文计算
- 日月五星地心视黄经：引入 npm 包 astronomy-engine（MIT，mingyu 同款引擎）经 web_artifacts.add_dependencies 安装；若安装被拒，退回自写 Meeus/JPL 开普勒根数低精度算法并在页面明示精度。
- 罗睺/计都：Meeus 平交点多项式；月孛：平远地点（月球平近地点经 +180°）；紫炁：《七政算内篇》均速模型。
- 真太阳时：经度差（出生地经度−120°）×4 分钟 + 均时差定生时支；星位取实际出生瞬间（钟表时−时区），页面明示双口径，可切换钟表时定支。
- 出生地区：内置全国主要城市（省/市，含山东各市）经纬度表 + 手动经纬度覆盖；时区默认 Asia/Shanghai（UTC+8），可选其他常用时区。
- 西洋参考：太阳/月亮/上升星座与主要相位（合冲刑拱六合），明确标注「仅供参考，非本盘主体」。

## Long-term data behavior
- **Refresh policy**: 无外部数据刷新；星盘为确定性计算，同输入同盘。流年按所选年份即时计算。
- **Growth**: profiles 表存多人生辰档案（姓名/生辰/地区/性别/口径/盘面JSON/解读/追问），用户手动增删。
- **Ordering**: 档案按创建时间倒序。
- **Time semantics**: 出生时间为出生地钟表时 + 时区偏移换算 UTC 瞬间算星位；生时支默认按真太阳时；大限岁数用虚岁口径并明示。

## Rejected approaches
- **Tried**: 直接套西洋星盘（太阳/月亮/上升为主）
  **Why rejected**: 用户明确要求中国星盘为主、国外星座只作部分参考。
- **Tried**: 复制 mingyu 源码
  **Why rejected**: 只核对口径与古典历元参数，引擎自己实现，避免整仓依赖与体积问题。
- **Tried**: 只给恒星制或只给回归制且不说明
  **Why rejected**: 两派命宫可差一宫，须双口径可切换并明示差异，不冒充唯一正统。
