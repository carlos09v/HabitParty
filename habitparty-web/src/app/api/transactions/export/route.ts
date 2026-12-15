import { connection, NextResponse } from "next/server";
import { API_BASE_URL, fetchWithMutableAuthRetry } from "@/api/server";
import { getDateFormat, getTimeFormat } from "@/utils/cookies";
import {
  buildHistoryBackendParams,
  normalizeHistoryQuery,
} from "@/utils/historyUtils";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET(request: Request) {
  await connection();
  try {
    const incomingUrl = new URL(request.url);
    const normalizedQuery = normalizeHistoryQuery({
      tab: incomingUrl.searchParams.get("tab") ?? undefined,
      period: incomingUrl.searchParams.get("period") ?? undefined,
      from: incomingUrl.searchParams.get("from") ?? undefined,
      to: incomingUrl.searchParams.get("to") ?? undefined,
      search: incomingUrl.searchParams.get("search") ?? undefined,
      direction: incomingUrl.searchParams.get("direction") ?? undefined,
      sort: incomingUrl.searchParams.get("sort") ?? undefined,
      rewardType: incomingUrl.searchParams.get("rewardType") ?? undefined,
      rewardCategory:
        incomingUrl.searchParams.get("rewardCategory") ?? undefined,
      includeOperational:
        incomingUrl.searchParams.get("includeOperational") ?? undefined,
      tag: incomingUrl.searchParams.get("tag") ?? undefined,
      eventType: incomingUrl.searchParams.get("eventType") ?? undefined,
      status: incomingUrl.searchParams.get("status") ?? undefined,
    });

    const upstreamParams = buildHistoryBackendParams(normalizedQuery);

    const [dateFormat, timeFormat] = await Promise.all([
      getDateFormat(),
      getTimeFormat(),
    ]);
    upstreamParams.set("dateFormat", dateFormat);
    upstreamParams.set("timeFormat", timeFormat);

    const qs = upstreamParams.toString();
    const upstreamUrl = `${API_BASE_URL}/transactions/export${qs ? `?${qs}` : ""}`;

    const fetchResult = await fetchWithMutableAuthRetry(
      upstreamUrl,
      {
        method: "GET",
        cache: "no-store",
      },
      { redirectOnInvalid: false },
    );

    if (fetchResult.status === "invalid") {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }
    if (fetchResult.status === "transient") {
      return NextResponse.json(
        { error: "Service temporarily unavailable" },
        { status: 503, headers: NO_STORE_HEADERS },
      );
    }

    const upstreamResponse = fetchResult.response;

    if (!upstreamResponse.ok || !upstreamResponse.body) {
      let errorMessage = "Failed to export CSV";
      try {
        const errBody = await upstreamResponse.json();
        if (errBody?.message) {
          errorMessage = String(errBody.message);
        }
      } catch {
        // Ignora caso o upstream não retorne JSON
      }
      return NextResponse.json(
        { error: errorMessage },
        {
          status: upstreamResponse.ok ? 502 : upstreamResponse.status || 500,
          headers: NO_STORE_HEADERS,
        },
      );
    }

    const contentDisposition =
      upstreamResponse.headers.get("content-disposition") ||
      'attachment; filename="statement.csv"';
    const maxRowsHeader = upstreamResponse.headers.get("x-export-max-rows");

    const responseHeaders: Record<string, string> = {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": contentDisposition,
      "Cache-Control": "no-store",
    };
    if (maxRowsHeader) {
      responseHeaders["X-Export-Max-Rows"] = maxRowsHeader;
    }

    return new Response(upstreamResponse.body, {
      status: 200,
      headers: responseHeaders,
    });
  } catch (err) {
    console.error("[ApiRoute:TransactionsExport]", err);
    return NextResponse.json(
      { error: "Unexpected error exporting CSV" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
