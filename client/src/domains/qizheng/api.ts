// Domain facade over the unified Muse action endpoint. Existing Qizheng screens
// keep their concise action names while the transport adds a domain prefix.
import { unifiedApi } from "../../../../shared/action-client";
import { providerForRequest } from "../../shell/provider-store";

export const api = {
  listProfiles: unifiedApi.qizheng_listProfiles,
  createProfile: unifiedApi.qizheng_createProfile,
  updateFrame: unifiedApi.qizheng_updateFrame,
  updateProfile: unifiedApi.qizheng_updateProfile,
  deleteProfile: unifiedApi.qizheng_deleteProfile,
  flowYear: unifiedApi.qizheng_flowYear,
  interpret: (args: Parameters<typeof unifiedApi.qizheng_interpret>[0]) =>
    unifiedApi.qizheng_interpret({ ...args, provider: providerForRequest() }),
  followUp: (args: Parameters<typeof unifiedApi.qizheng_followUp>[0]) =>
    unifiedApi.qizheng_followUp({ ...args, provider: providerForRequest() }),
  restoreVersion: unifiedApi.qizheng_restoreVersion,
};

export type { ApiRequest, ApiResponse } from "@hatch/space-sdk/client";
