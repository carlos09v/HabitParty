import type { components } from "@/api/schema";

export type WorkspaceResponseDTO =
  components["schemas"]["WorkspaceResponseDTO"] & {
    hardcoreBonusQuotaUsedToday?: number;
    hardcoreBonusQuotaLimit?: number;
  };
export type UpdateWorkspaceDTO = components["schemas"]["UpdateWorkspaceDTO"];
