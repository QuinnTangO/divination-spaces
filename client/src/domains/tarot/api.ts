// Domain facade over the unified Muse action endpoint. Existing Tarot screens
// keep their concise action names; the wire names are globally namespaced.
import { unifiedApi } from "../../../../shared/action-client";
import { providerForRequest } from "../../shell/provider-store";

export const api = {
  getDaily: unifiedApi.tarot_getDaily,
  revealDaily: unifiedApi.tarot_revealDaily,
  interpret: (args: Parameters<typeof unifiedApi.tarot_interpret>[0]) =>
    unifiedApi.tarot_interpret({ ...args, provider: providerForRequest() }),
  followUp: (args: Parameters<typeof unifiedApi.tarot_followUp>[0]) =>
    unifiedApi.tarot_followUp({ ...args, provider: providerForRequest() }),
  listHistory: unifiedApi.tarot_listHistory,
  deleteReading: unifiedApi.tarot_deleteReading,
  listCustomSpreads: unifiedApi.tarot_listCustomSpreads,
  createCustomSpread: unifiedApi.tarot_createCustomSpread,
  deleteCustomSpread: unifiedApi.tarot_deleteCustomSpread,
  diaryStats: unifiedApi.tarot_diaryStats,
};

export type { ApiRequest, ApiResponse } from "@hatch/space-sdk/client";
