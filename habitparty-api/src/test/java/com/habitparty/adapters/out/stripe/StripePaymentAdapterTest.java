package com.habitparty.adapters.out.stripe;

import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HexFormat;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.habitparty.application.ports.PaymentWebhookEvent;
import com.habitparty.core.exceptions.InvalidWebhookSignatureException;
import com.habitparty.core.exceptions.PaymentProcessingException;

@DisplayName("StripePaymentAdapter — Validação HMAC e classificação de eventos sem rede")
class StripePaymentAdapterTest {

  private static final String SECRET = "whsec_test_secret_123456";

  @Test
  @DisplayName("Ausência de Stripe-Signature lança InvalidWebhookSignatureException (HTTP 400)")
  void missingSignatureHeaderThrowsInvalidSignature() {
    StripePaymentAdapter adapter = new StripePaymentAdapter(null);
    ReflectionTestUtils.setField(adapter, "webhookSecret", SECRET);

    assertThrows(
        InvalidWebhookSignatureException.class,
        () -> adapter.parseWebhookEvent("{}", "  "));
  }

  @Test
  @DisplayName("Ausência de STRIPE_WEBHOOK_SECRET lança PaymentProcessingException (erro interno, não 400)")
  void missingWebhookSecretThrowsPaymentProcessingException() {
    StripePaymentAdapter adapter = new StripePaymentAdapter(null);
    ReflectionTestUtils.setField(adapter, "webhookSecret", "");

    assertThrows(
        PaymentProcessingException.class,
        () -> adapter.parseWebhookEvent("{}", "t=123,v1=abc"));
  }

  @Test
  @DisplayName("Assinatura HMAC inválida lança InvalidWebhookSignatureException")
  void invalidHmacSignatureThrowsInvalidSignature() {
    StripePaymentAdapter adapter = new StripePaymentAdapter(null);
    ReflectionTestUtils.setField(adapter, "webhookSecret", SECRET);

    assertThrows(
        InvalidWebhookSignatureException.class,
        () -> adapter.parseWebhookEvent("{\"id\":\"evt_1\"}", "t=1700000000,v1=deadbeef"));
  }

  @Test
  @DisplayName("Evento Stripe assinado com tipo não tratado retorna IgnoredEvent")
  void validSignedUnhandledEventReturnsIgnoredEvent() throws Exception {
    StripePaymentAdapter adapter = new StripePaymentAdapter(null);
    ReflectionTestUtils.setField(adapter, "webhookSecret", SECRET);

    String payload = """
        {"id":"evt_ignored_1","object":"event","type":"payment_intent.created","created":1700000000,"data":{"object":{}}}
        """.trim();
    long timestamp = Instant.now().getEpochSecond();
    String signedPayload = timestamp + "." + payload;
    Mac mac = Mac.getInstance("HmacSHA256");
    mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
    String sig = HexFormat.of().formatHex(mac.doFinal(signedPayload.getBytes(StandardCharsets.UTF_8)));

    PaymentWebhookEvent event = adapter.parseWebhookEvent(payload, "t=" + timestamp + ",v1=" + sig);
    assertInstanceOf(PaymentWebhookEvent.IgnoredEvent.class, event);
  }
}
