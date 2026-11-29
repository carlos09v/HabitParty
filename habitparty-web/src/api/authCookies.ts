import { cookies } from "next/headers";
import { applyAuthCookiesToStore, clearAuthCookiesFromStore } from "./jwtUtils";

/**
 * Salva os tokens JWT seguros nos cookies HTTP-only (compartilhado entre login, OAuth e rotação após troca de senha).
 */
export async function setAuthCookies(
  accessToken: string,
  refreshToken: string | null,
) {
  const cookieStore = await cookies();
  applyAuthCookiesToStore(cookieStore, { accessToken, refreshToken });
}

/**
 * Remove os cookies HTTP-only de autenticação.
 */
export async function clearAuthCookies() {
  const cookieStore = await cookies();
  clearAuthCookiesFromStore(cookieStore);
}
