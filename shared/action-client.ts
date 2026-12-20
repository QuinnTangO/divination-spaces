// Only the RPC proxy enters the browser bundle; the complete server registry
// is a type import, not a runtime dependency.
import { createActionClient } from "@hatch/space-sdk/client";
import type { Actions } from "../server/src/actions";

export const unifiedApi = createActionClient<typeof Actions>();
