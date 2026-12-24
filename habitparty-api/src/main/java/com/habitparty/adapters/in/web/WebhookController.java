package com.habitparty.adapters.in.web;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

import com.habitparty.adapters.in.web.api.WebhookApi;
import com.habitparty.application.usecases.payment.ProcessStripeWebhookUseCase;
import com.habitparty.core.exceptions.InvalidWebhookSignatureException;
import com.habitparty.core.exceptions.PaymentProcessingException;

import jakarta.servlet.http.HttpServletRequest;

@RestController
public class WebhookController implements WebhookApi {
  public static final int MAX_WEBHOOK_PAYLOAD_BYTES = 1_048_576; // 1 MB
  private static final Logger log = LoggerFactory.getLogger(WebhookController.class);

  private final ProcessStripeWebhookUseCase processStripeWebhookUseCase;

  public WebhookController(ProcessStripeWebhookUseCase processStripeWebhookUseCase) {
    this.processStripeWebhookUseCase = processStripeWebhookUseCase;
  }

  @Override
  public ResponseEntity<Void> handleStripeWebhook(HttpServletRequest request, String sigHeader) {
    if (request.getContentLengthLong() > MAX_WEBHOOK_PAYLOAD_BYTES) {
      log.warn("Webhook Stripe rejeitado: Content-Length {} excede o limite de {} bytes.",
          request.getContentLengthLong(), MAX_WEBHOOK_PAYLOAD_BYTES);
      return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE).build();
    }

    String payload;
    try {
      payload = readBodyWithLimit(request.getInputStream(), MAX_WEBHOOK_PAYLOAD_BYTES);
    } catch (PayloadTooLargeException e) {
      log.warn("Webhook Stripe rejeitado: payload excedeu o limite de {} bytes.", MAX_WEBHOOK_PAYLOAD_BYTES);
      return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE).build();
    } catch (IOException e) {
      log.warn("Erro ao ler corpo do webhook Stripe: {}", e.getMessage());
      return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
    }

    try {
      processStripeWebhookUseCase.execute(payload, sigHeader);
      return ResponseEntity.ok().build();
    } catch (InvalidWebhookSignatureException e) {
      log.warn("Assinatura ou payload de webhook Stripe inválido: {}", e.getMessage());
      return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
    } catch (PaymentProcessingException e) {
      log.error("Erro interno de configuração ou integração ao processar webhook Stripe: {}", e.getMessage(), e);
      return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
    } catch (Exception e) {
      log.error("Erro inesperado ao processar webhook de pagamento: {}", e.getMessage(), e);
      return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
    }
  }

  private static String readBodyWithLimit(InputStream inputStream, int maxBytes) throws IOException {
    ByteArrayOutputStream buffer = new ByteArrayOutputStream(Math.min(maxBytes, 8192));
    byte[] chunk = new byte[4096];
    int total = 0;
    int read;
    while ((read = inputStream.read(chunk)) != -1) {
      total += read;
      if (total > maxBytes) {
        throw new PayloadTooLargeException();
      }
      buffer.write(chunk, 0, read);
    }
    return buffer.toString(StandardCharsets.UTF_8);
  }

  private static final class PayloadTooLargeException extends RuntimeException {}
}
