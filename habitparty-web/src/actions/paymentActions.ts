"use server";

import { updateTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { invalidateShowcaseDomainTags } from "@/actions/cacheInvalidation";
import { type ActionState, getErrorMessage } from "@/actions/types";
import { actionApi } from "@/api/server";
import { getFoundersQuota } from "@/services/paymentService";
import type {
  CheckoutRequestDTO,
  CheckoutResponseDTO,
  FoundersQuotaDTO,
} from "@/types/payment";

/**
 * Cria uma sessão no Stripe Checkout para assinatura ou pagamento Pix avulso.
 */
export async function createCheckoutSessionAction(
  payload: CheckoutRequestDTO,
): Promise<ActionState<CheckoutResponseDTO>> {
  const t = await getTranslations("settings.paymentActions");

  try {
    const { data, error } = await actionApi.POST("/api/v1/payments/checkout", {
      body: payload,
      cache: "no-store",
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("checkoutError")),
      };
    }

    if (!data.checkoutUrl) {
      return {
        success: false,
        error: t("invalidCheckoutUrl"),
      };
    }

    return {
      success: true,
      data,
    };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[PaymentAction:CreateCheckout]", err);
    return {
      success: false,
      error: t("networkError"),
    };
  }
}

/**
 * Cria uma sessão no Stripe Customer Portal para gerenciar assinatura, cartão e cancelamento.
 */
export async function createCustomerPortalSessionAction(): Promise<
  ActionState<{ portalUrl: string }>
> {
  const t = await getTranslations("settings.paymentActions");

  try {
    const { data, error } = await actionApi.POST("/api/v1/payments/portal", {
      cache: "no-store",
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("portalError")),
      };
    }

    return {
      success: true,
      data,
    };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[PaymentAction:CreateCustomerPortal]", err);
    return {
      success: false,
      error: t("networkError"),
    };
  }
}

/**
 * Consulta a disponibilidade e contagem de vagas do plano Membro Fundador (para Client Components).
 */
export async function getFoundersQuotaAction(): Promise<
  ActionState<FoundersQuotaDTO>
> {
  const data = await getFoundersQuota();
  return {
    success: true,
    data,
  };
}

export interface PaymentConfirmResponse {
  isPaid?: boolean;
  message: string;
  user?: import("@/api/schema").components["schemas"]["UserResponseDTO"];
}

/**
 * Confirma o status de uma sessão de checkout diretamente com o backend e ativa o plano.
 */
export async function confirmPaymentAction(
  sessionId: string,
): Promise<ActionState<PaymentConfirmResponse>> {
  const t = await getTranslations("settings.paymentActions");

  try {
    const { data, error } = await actionApi.POST("/api/v1/payments/confirm", {
      body: { sessionId },
      cache: "no-store",
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("checkoutError")),
      };
    }

    if (data.isPaid) {
      updateTag("user");
      invalidateShowcaseDomainTags(false);
      // Tag compartilhada de servidor (`"use cache"` em `getFoundersQuota` e `LandingPage`).
      // Obs.: `admin-overview`/`admin-users` usam `"use cache: private"` (Client Router Cache de cada sessão),
      // portanto invalidá-las aqui não afetaria sessões de administradores.
      updateTag("founders-quota");
    }
    return {
      success: true,
      data,
    };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[PaymentAction:ConfirmPayment]", err);
    return {
      success: false,
      error: t("networkError"),
    };
  }
}
