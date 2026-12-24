package com.habitparty.core.exceptions;

/**
 * Exceção específica para assinatura ou payload inválido em webhooks externos (HTTP 400).
 * Falhas de configuração ou infraestrutura do servidor permanecem em {@link PaymentProcessingException} (HTTP 500/502).
 */
public class InvalidWebhookSignatureException extends RuntimeException {
  public InvalidWebhookSignatureException(String message) {
    super(message);
  }

  public InvalidWebhookSignatureException(String message, Throwable cause) {
    super(message, cause);
  }
}
