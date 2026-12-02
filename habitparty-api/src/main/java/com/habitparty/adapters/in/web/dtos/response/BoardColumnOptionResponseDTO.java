package com.habitparty.adapters.in.web.dtos.response;

import java.util.UUID;

public record BoardColumnOptionResponseDTO(
    UUID id,
    UUID workspaceId,
    String workspaceName,
    String name,
    String icon,
    int orderIndex,
    boolean isVisible,
    boolean includeInFocus,
    UUID linkedFocusActivityId,
    boolean isReadOnly
) {}
