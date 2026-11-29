import { NextResponse } from "next/server";
import { routeServerApi } from "@/api/server";
import { isValidThemeId } from "@/constants/themes";
import { writeThemePreferenceCookies } from "@/utils/themeCookies";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function PATCH(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const theme = (payload as { theme?: unknown }).theme;
  if (!isValidThemeId(theme)) {
    return NextResponse.json(
      { error: "Invalid theme" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { data, error, response } = await routeServerApi.PATCH(
      "/users/theme",
      {
        body: { theme },
      },
    );

    if (error || !response.ok) {
      const status = response?.status || 500;
      const message =
        typeof error === "object" && error !== null && "message" in error
          ? String((error as { message: unknown }).message)
          : "Failed to persist theme preference";
      return NextResponse.json(
        { error: message },
        { status, headers: NO_STORE_HEADERS },
      );
    }

    const persistedTheme =
      data?.theme && isValidThemeId(data.theme) ? data.theme : theme;
    const nextRes = NextResponse.json(
      { ok: true, theme: persistedTheme },
      { headers: NO_STORE_HEADERS },
    );

    // O tema ativo no cliente é mantido em cookie + `useUIStore`/`StoreInitializer`
    // (as consultas privadas `"use cache: private"` vivem apenas no Client Router Cache).
    writeThemePreferenceCookies(nextRes.cookies, persistedTheme, {
      isPremium: Boolean(data?.isPremium ?? true),
      resetOppositePolarity: false,
    });

    return nextRes;
  } catch (err) {
    console.error("[ApiRoute:UsersTheme]", err);
    return NextResponse.json(
      { error: "Failed to communicate with server" },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
}
