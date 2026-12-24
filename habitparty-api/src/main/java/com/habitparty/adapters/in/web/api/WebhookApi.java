package com.habitparty.adapters.in.web.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;

@RequestMapping("/api/v1/webhooks")
@Tag(name = "Webhooks", description = "Endpoints de recebimento de webhooks externos")
public interface WebhookApi {

  @Operation(
      summary = "Webhook do Stripe",
      description = "Recebe eventos do Stripe assinados (limite máximo de 1 MB UTF-8) e processa ativação de assinaturas e pagamentos Pix.",
      requestBody = @io.swagger.v3.oas.annotations.parameters.RequestBody(
          description = "Raw Stripe webhook JSON payload",
          required = true,
          content = @Content(mediaType = "application/json", schema = @Schema(type = "string")))
  )
  @SecurityRequirements
  @PostMapping("/stripe")
  ResponseEntity<Void> handleStripeWebhook(
      HttpServletRequest request,
      @RequestHeader(value = "Stripe-Signature", required = false) String sigHeader);
}
