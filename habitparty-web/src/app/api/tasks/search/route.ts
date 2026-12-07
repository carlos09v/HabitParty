import { NextResponse } from "next/server";
import { routeServerApi } from "@/api/server";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;
const MIN_QUERY_LENGTH = 2;
const MAX_QUERY_LENGTH = 100;

/**
 * Route Handler leve para busca textual cross-workspace (`GET /api/tasks/search?q=...`).
 * Evita enfileiramento na fila única de Server Actions (não bloqueia `completeTask`/`createTask`)
 * e suporta cancelamento nativo via `AbortController` no cliente durante digitação.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawQuery = searchParams.get("q") ?? "";
  const trimmed = rawQuery.trim();

  if (trimmed.length < MIN_QUERY_LENGTH) {
    return NextResponse.json([], { headers: NO_STORE_HEADERS });
  }

  if (trimmed.length > MAX_QUERY_LENGTH) {
    return NextResponse.json(
      { error: "Query exceeds maximum length" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const result = await routeServerApi.GET("/tasks/search", {
      params: { query: { q: trimmed } },
      signal: request.signal,
    });

    if (result.error || !result.response.ok || !result.data) {
      const status = result.response.status || 500;
      if (status >= 500) {
        console.error(
          `[ApiRoute:TasksSearch] GET /tasks/search -> HTTP ${status}`,
        );
      }
      return NextResponse.json(
        { error: "Failed to search tasks" },
        { status, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(result.data, { headers: NO_STORE_HEADERS });
  } catch (err) {
    if (
      request.signal.aborted ||
      (err instanceof Error && err.name === "AbortError")
    ) {
      return new NextResponse(null, { status: 499, headers: NO_STORE_HEADERS });
    }
    console.error("[ApiRoute:TasksSearch]", err);
    return NextResponse.json(
      { error: "Failed to communicate with server" },
      { status: 502, headers: NO_STORE_HEADERS },
    );
  }
}
