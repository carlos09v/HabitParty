import { NextResponse } from "next/server";
import { routeServerApi } from "@/api/server";
import { parseUiStyleValue } from "@/constants/uiStyle";
import { writeUiStylePreferenceCookie } from "@/utils/themeCookies";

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

  const parsedUiStyle = parseUiStyleValue(
    (payload as { uiStyle?: unknown }).uiStyle,
  );
  if (!parsedUiStyle) {
    return NextResponse.json(
      { error: "Invalid uiStyle" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { data, error, response } = await routeServerApi.PATCH(
      "/users/ui-style",
      {
        body: { uiStyle: parsedUiStyle },
      },
    );

    if (error || !response.ok) {
      const status = response?.status || 500;
      const message =
        typeof error === "object" && error !== null && "message" in error
          ? String((error as { message: unknown }).message)
          : "Failed to persist UI style preference";
      return NextResponse.json(
        { error: message },
        { status, headers: NO_STORE_HEADERS },
      );
    }

    const persistedUiStyle = parseUiStyleValue(data?.uiStyle) ?? parsedUiStyle;
    const nextRes = NextResponse.json(
      { ok: true, uiStyle: persistedUiStyle },
      { headers: NO_STORE_HEADERS },
    );

    writeUiStylePreferenceCookie(nextRes.cookies, persistedUiStyle);

    return nextRes;
  } catch (err) {
    console.error("[ApiRoute:UsersUiStyle]", err);
    return NextResponse.json(
      { error: "Failed to communicate with server" },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
}
