# Data Plan

## Context provenance
- `做一个六爻预测的空间，你找一下github上面完整的项目，加上ai解读`（用户原话；确定性排盘+AI解读分离）
- `方案一浅紫粉，像素级还原做空间`（用户选定设计图 workspace/imagine_media/media-generation-mobile-app-ui-design-mockup-ve-0-d58525a2-fe37-4497-8ba7-af7283d9ca6f.webp，已打开查看：LIUYAO小字、六爻预测大标题、一事一卦·纳甲断卦、问题框0/120、事业/财运/感情/健康/出行药丸、三枚乾隆通宝、开始摇卦渐变按钮、心诚则灵、示例卦象表六神/六亲/卦形/世应/动爻、底栏起卦/卦例/中间铜钱/卦象/我的五等分）
- 父级交接的完整规格：三钱摇六次/一键/手动录入6-9、干支四柱月建日辰旬空、本卦变卦八宫世应纳甲六亲六神伏神动变、AI先结论后逐爻可追问、卦例存档、六十四卦速查、我的页来源与免责。

## Tested sources
### GitHub 参考项目（仅参考逻辑与注明来源，不整站照搬）
**Used by**: 排盘规则设计、我的页来源标注
**Test command**: `curl -s https://api.github.com/repos/yaomancy/liuyao-engine | head -c 2000` 与 woniu336/liuyao 同法
**Sample output**: yaomancy/liuyao-engine description="Deterministic I Ching (Liu Yao / 六爻) hexagram engine — cross-validated, Apache-2.0"；woniu336/liuyao description="野鹤六爻 · 六爻纳甲确定性排盘（三钱摇卦 / 纳甲装卦 / 世应六亲 / 神煞 / 四段解卦）+ 《增删卜易》卦例研读"
**Processing**: 排盘按传统纳甲筮法自实现并自测（乾为天世上爻、纳甲甲子寅辰午申戌等）；另注明 Seanding1998/liuyao-frv、1eakkkk/liuyao-tool。

## Web-search / AI sources
### 古籍规则交叉核对 + AI 解读
**Delivered by**: interpret / followUp actions：ctx.tool.web_search 查《增删卜易》《卜筮正宗》《黄金策》相关规则（附来源链接），再 ctx.inference.complete 基于完整卦盘 JSON 生成结构化解读（结论/用神/旺衰/动变/世应/逐爻/应期/建议）；搜索失败时仍基于卦盘解读并如实标注未联网核对。AI 不得改盘。
**Checked with**: GitHub API 探针如上；inference 为平台标准通道，构建后用真实卦例在 audit 中验证。

## Long-term data behavior
- **Refresh policy**: 无外部实时数据，不设刷新；卦例由用户起卦产生。
- **Growth**: readings 表逐卦追加（问题/类别/爻值/卦盘JSON/解读JSON/追问），可删除。
- **Ordering**: 卦例按创建时间倒序。
- **Time semantics**: 起卦时刻按北京时间（Asia/Shanghai）算干支四柱（年以立春、月以十二节实际交节时刻分界，23 时晚子时换日）、月建日辰旬空，存 ISO 时间。

## Rejected approaches
- **Tried**: 整站照搬 GitHub 项目代码
  **Why rejected**: 交接明确要求参考逻辑自实现并注明来源；且需适配本空间设计与 AI 解读。
- **Tried**: 用生成图做铜钱
  **Why rejected**: 摇卦需正反面翻转动画，CSS/SVG 铜钱（方孔+乾隆通宝字）更清晰可动。

## 2026-12-19 精致化补充
- 参考 woniu336/liuyao（神煞/月卦身/派生状态/经文卡/字数档/卦录搜索/存图）与 1eakkkk/liuyao-tool MIT（一念六爻：规则标签/盘解读联动/复制排盘/高清长图/复盘/入门资料）思路自实现，未整站照搬；保留浅紫粉与底栏五等分。
- 卦辞爻辞数据：manpoai/ask-yi-i-ching data/iching.json（CC BY 4.0），经文为《周易》原文，生成 client/src/classics.ts 并在页面署名。来源 https://github.com/manpoai/ask-yi-i-ching
- 引擎新增：日冲四态、入墓、进退神、回头生克、化泄化耗、三合、伏吟反吟、六冲六合、月卦身、神煞（驿马桃花将星华盖贵人禄神羊刃）、盘面格局标签；时间起卦（梅花年月日时数）；卦例复盘字段 outcome/outcome_note（迁移0003）；解读简/中/详字数档；今日干支卡。

## 2026-12-20 深查背景与补漏
- 解读/追问先识别问题中人物/事件/公司/作品/地点，多轮多关键词联网深查公开资讯（百科/新闻/公众号/微博/抖音快手B站公开标题简介/官方公告/社区整理）拼时间线，区分事实与传闻，背景来源与古籍来源分开列；无具体对象时查事项公开常识，查不到明说。
- 新增：应期候选卡（用神/原忌仇/静旺逢冲·静衰逢值·动而逢合·出空填实·破而逢合·入墓逢冲等确定性规则，服务端 analyzeChart 与客户端同规则）、文辞义理断法、增删卜易卦例研读（6例要点转述，原文 https://luckclub.cn/liuyao/002/005/ ）、拈签起卦（七十二签简化：签号mod8定四象）、复制AI提示词、解读自动核对卦名世应。
- 参考：https://github.com/derek-zhang888/liuyao-workbench/blob/HEAD/README.md 、https://mingge.org/compendium/liuyao/duanfa 、http://soleapi.com/zh/plugins/dsh-metaphysics （用神落位/应期线索思路）。
- 样式：底栏中间铜钱向上凸出、栏高收紧、底部留白减小；移动端整体字号间距调小提高一屏信息量。

## 2026-12-20 问题答案长图（按塔罗长图补齐）
- 长图改为与塔罗同款：1080px Canvas 先量高再绘制，含问题卡、完整卦盘（四柱/月建日辰旬空/月卦身/神煞/六神六亲纳甲世应动爻/每爻旺衰状态伏神变爻/格局标签）、结论全文+趋势、背景核实、用神/旺衰/动变/世应（文辞模式换标题）、逐爻解释全文、应期、建议、追问全文、来源条数摘要，落款「青棠」+「仅供娱乐」药丸；预览弹窗可保存/分享/长按存相册，历史卦例同样可生成；超长解读等比缩小防 canvas 高度上限。

## 2026-12-20 权重调整：卦象为主、背景为次
- 用户指出解读太依赖现实背景。改权重约七三分：结论先只看卦盘（用神旺衰动变世应）独立得出并写清哪爻哪象支持；背景深查保留但展示精简为「背景参照」小节（简/中/详约120/200/320字，只挑2-4个已证实要点），排在逐爻/应期/建议之后并默认折叠，长图同样靠后；不因背景已知结局倒推卦义，卦象与背景不一致时以卦象为准并指出。追问与复制AI提示词同步。

## 2026-12-20 P0 修复（提交 GitHub 前）
- chartToText 世应标记恢复（【世】/【应】），states 与 marks 无条件拼接（此前 marks-only 的爻标记丢失）；客户端复制排盘/AI 提示词同步。
- 手动录入可选原起卦时间（castAt，北京时间），干支按当时装卦；服务端校验格式/未来/1900–2100。
- 节气精确化：年以立春、月建以十二节实际交节时刻分界，太阳视黄经天文公式求解（Meeus 低精度，误差约一刻钟内，2024–2026 立春与已知时刻差 ≤7 分钟）；23 时晚子时换日（日柱进次日、时支子、时干随次日）。
- 引擎最小测试集 server/src/liuyao.test.ts（13 项，bun run test）。
- 补 README.md（结构/排盘口径/外部运行说明/来源许可）与 .gitignore（排除 app.db、audits、构建产物、Muse 本地文件）；删未用依赖 recharts（package.json + bun.lock 同步）。
- 保留原有 3 条卦例与浅紫粉样式，未改数据库结构。
