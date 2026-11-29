import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

function buildApiImageRemotePatterns(): NonNullable<
  NonNullable<NextConfig["images"]>["remotePatterns"]
> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) return [];
  try {
    const parsed = new URL(apiUrl);
    if (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      (parsed.protocol !== "http:" && parsed.protocol !== "https:")
    ) {
      return [];
    }
    return [
      {
        protocol: parsed.protocol.replace(":", "") as "http" | "https",
        hostname: parsed.hostname,
        ...(parsed.port ? { port: parsed.port } : {}),
      },
    ];
  } catch {
    return [];
  }
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  cacheLife: {
    static: {
      stale: 300,
      revalidate: 60 * 60 * 24 * 30, // 30 dias
      expire: 60 * 60 * 24 * 365, // 1 ano
    },
    catalog: {
      // Usado por `"use cache: private"` (efetivamente controla apenas `stale` no Client Router Cache)
      stale: 300, // 5 min no Router Cache do cliente
      revalidate: 300,
      expire: 3600,
    },
    privateShort: {
      // Usado por `"use cache: private"` (efetivamente controla apenas `stale` no Client Router Cache;
      // mutações via Server Actions limpam o Router Cache imediatamente com `updateTag`)
      stale: 180, // 3 min no Router Cache do cliente
      revalidate: 180,
      expire: 600,
    },
  },
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  reactCompiler: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "*.googleusercontent.com",
      },
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
      },
      ...buildApiImageRemotePatterns(),
    ],
  },
  async headers() {
    return [
      {
        // Arquivos em public/assets/ não possuem content-hash no nome;
        // evita `immutable` de 1 ano para permitir atualizações in-place sem cache preso.
        source: "/assets/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
