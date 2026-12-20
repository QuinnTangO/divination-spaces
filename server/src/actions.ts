import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { Actions as TarotActions } from "./domains/tarot/actions";
import { Actions as LiuyaoActions } from "./domains/liuyao/actions";
import { Actions as QizhengActions } from "./domains/qizheng/actions";
import { providerSchema, usableProvider } from "../../shared/provider";
import { testProvider } from "./shared/ai/provider";
import { backupActions } from "./shared/backup/actions";

// A single Muse Space has one action endpoint. Keep the domain action objects
// and their schemas intact, but give every operation a globally unique name.
// The individual client/api.ts files expose domain-local facades for the
// existing App components, so their RPC call sites remain unchanged.
export const Actions = {
  tarot_getDaily: TarotActions.getDaily,
  tarot_revealDaily: TarotActions.revealDaily,
  tarot_interpret: TarotActions.interpret,
  tarot_followUp: TarotActions.followUp,
  tarot_listHistory: TarotActions.listHistory,
  tarot_deleteReading: TarotActions.deleteReading,
  tarot_listCustomSpreads: TarotActions.listCustomSpreads,
  tarot_createCustomSpread: TarotActions.createCustomSpread,
  tarot_deleteCustomSpread: TarotActions.deleteCustomSpread,
  tarot_diaryStats: TarotActions.diaryStats,

  liuyao_listReadings: LiuyaoActions.listReadings,
  liuyao_createReading: LiuyaoActions.createReading,
  liuyao_interpret: LiuyaoActions.interpret,
  liuyao_followUp: LiuyaoActions.followUp,
  liuyao_todayInfo: LiuyaoActions.todayInfo,
  liuyao_setOutcome: LiuyaoActions.setOutcome,
  liuyao_deleteReading: LiuyaoActions.deleteReading,
  liuyao_restoreVersion: LiuyaoActions.restoreVersion,

  qizheng_listProfiles: QizhengActions.listProfiles,
  qizheng_createProfile: QizhengActions.createProfile,
  qizheng_updateFrame: QizhengActions.updateFrame,
  qizheng_updateProfile: QizhengActions.updateProfile,
  qizheng_deleteProfile: QizhengActions.deleteProfile,
  qizheng_flowYear: QizhengActions.flowYear,
  qizheng_interpret: QizhengActions.interpret,
  qizheng_followUp: QizhengActions.followUp,
  qizheng_restoreVersion: QizhengActions.restoreVersion,

  app_testProvider: defineAction({
    description: "Tests an OpenAI-compatible provider configuration with a tiny structured completion. The key is used only for this request and never stored.",
    request: z.object({ provider: providerSchema }),
    response: z.object({ ok: z.boolean(), latencyMs: z.number(), message: z.string() }),
    async handler(_ctx, args) {
      if (args.provider.mode === "muse") return { ok: true, latencyMs: 0, message: "Muse 原生推理由平台提供，无需测试连接。" };
      const provider = usableProvider(args.provider);
      if (!provider) throw new Error("请完整填写 Base URL、API Key 与模型名称");
      const result = await testProvider(provider);
      return { ok: result.ok, latencyMs: result.latencyMs, message: `连接成功，模型返回正常（${result.latencyMs} ms）。` };
    },
  }),

  ...backupActions,
} satisfies ActionsModule;

export type UnifiedActions = typeof Actions;
