// Domain facade over the unified Muse action endpoint. Existing Liuyao screens
// keep their concise names while the transport uses globally unique actions.
import { unifiedApi } from "../../../../shared/action-client";
import { providerForRequest } from "../../shell/provider-store";

export const api = {
  listReadings: unifiedApi.liuyao_listReadings,
  createReading: unifiedApi.liuyao_createReading,
  interpret: (args: Parameters<typeof unifiedApi.liuyao_interpret>[0]) =>
    unifiedApi.liuyao_interpret({ ...args, provider: providerForRequest() }),
  followUp: (args: Parameters<typeof unifiedApi.liuyao_followUp>[0]) =>
    unifiedApi.liuyao_followUp({ ...args, provider: providerForRequest() }),
  todayInfo: unifiedApi.liuyao_todayInfo,
  setOutcome: unifiedApi.liuyao_setOutcome,
  deleteReading: unifiedApi.liuyao_deleteReading,
  restoreVersion: unifiedApi.liuyao_restoreVersion,
};

export type { ApiRequest, ApiResponse } from "@hatch/space-sdk/client";
