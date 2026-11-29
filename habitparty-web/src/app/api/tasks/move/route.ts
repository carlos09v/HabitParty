import { NextResponse } from "next/server";
import type { components } from "@/api/schema";
import { routeServerApi } from "@/api/server";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

type UpdateTaskOrderDTO = components["schemas"]["UpdateTaskOrderDTO"];

function isValidMoveItem(value: unknown): value is UpdateTaskOrderDTO {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const item = value as Record<string, unknown>;
  if (typeof item.taskId !== "string" || item.taskId.trim().length === 0) {
    return false;
  }
  if (
    item.boardColumnId !== undefined &&
    (typeof item.boardColumnId !== "string" ||
      item.boardColumnId.trim().length === 0)
  ) {
    return false;
  }
  if (
    typeof item.newOrderIndex !== "number" ||
    !Number.isInteger(item.newOrderIndex) ||
    item.newOrderIndex < 0
  ) {
    return false;
  }
  return true;
}

function extractApiErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === "string" && error.trim().length > 0) {
    return error;
  }
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    if (
      typeof record.message === "string" &&
      record.message.trim().length > 0
    ) {
      return record.message;
    }
    if (typeof record.error === "string" && record.error.trim().length > 0) {
      return record.error;
    }
  }
  return fallback;
}

/**
 * Route Handler leve para reordenação e movimentação de cards via Drag-and-Drop.
 * Diferente de uma Server Action com `updateTag`, persiste `PUT /tasks/move` sem
 * disparar re-renderização síncrona completa de `AppLayout` + `TasksPage` a cada arrasto.
 * Como as consultas autenticadas usam `"use cache: private"` (Client Router Cache), a
 * sincronização pós-arrasto entre rotas é coordenada no cliente via `workspaceStore` + `router.refresh()`.
 */
export async function PUT(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (
    !Array.isArray(payload) ||
    payload.length === 0 ||
    payload.length > 500 ||
    !payload.every(isValidMoveItem)
  ) {
    return NextResponse.json(
      { error: "Invalid task move payload" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const result = await routeServerApi.PUT("/tasks/move", {
      body: payload,
    });

    if (result.error || !result.response.ok) {
      const status = result.response.status || 500;
      const message = extractApiErrorMessage(
        result.error,
        "Failed to persist task order",
      );
      if (status >= 500) {
        console.error(`[ApiRoute:TasksMove] PUT /tasks/move -> HTTP ${status}`);
      }
      return NextResponse.json(
        { error: message },
        { status, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    console.error("[ApiRoute:TasksMove]", err);
    return NextResponse.json(
      { error: "Failed to communicate with server" },
      { status: 502, headers: NO_STORE_HEADERS },
    );
  }
}
