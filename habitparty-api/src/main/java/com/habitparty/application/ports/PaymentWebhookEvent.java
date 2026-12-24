package com.habitparty.application.ports;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

public sealed interface PaymentWebhookEvent {
  String eventId();

  record CheckoutCompleted(
      String eventId,
      String sessionId,
      String mode,
      String customerId,
      String subscriptionId,
      UUID userId,
      String customerEmail,
      int days,
      Map<String, String> metadata,
      Instant eventCreatedAt
  ) implements PaymentWebhookEvent {
    public CheckoutCompleted(
        String eventId,
        String sessionId,
        String mode,
        String customerId,
        String subscriptionId,
        UUID userId,
        String customerEmail,
        int days,
        Map<String, String> metadata) {
      this(eventId, sessionId, mode, customerId, subscriptionId, userId, customerEmail, days, metadata, null);
    }
  }

  record SubscriptionUpdated(
      String eventId,
      String subscriptionId,
      String customerId,
      UUID userId,
      LocalDateTime periodEnd,
      String status,
      Map<String, String> metadata,
      boolean cancelAtPeriodEnd,
      Instant eventCreatedAt
  ) implements PaymentWebhookEvent {
    public SubscriptionUpdated(
        String eventId,
        String subscriptionId,
        String customerId,
        UUID userId,
        LocalDateTime periodEnd,
        String status,
        Map<String, String> metadata,
        boolean cancelAtPeriodEnd) {
      this(eventId, subscriptionId, customerId, userId, periodEnd, status, metadata, cancelAtPeriodEnd, null);
    }

    public SubscriptionUpdated(
        String eventId,
        String subscriptionId,
        String customerId,
        UUID userId,
        LocalDateTime periodEnd,
        String status,
        Map<String, String> metadata) {
      this(eventId, subscriptionId, customerId, userId, periodEnd, status, metadata, false, null);
    }
  }

  record SubscriptionDeleted(
      String eventId,
      String subscriptionId,
      String customerId,
      UUID userId,
      Map<String, String> metadata,
      Instant eventCreatedAt
  ) implements PaymentWebhookEvent {
    public SubscriptionDeleted(
        String eventId,
        String subscriptionId,
        String customerId,
        UUID userId,
        Map<String, String> metadata) {
      this(eventId, subscriptionId, customerId, userId, metadata, null);
    }
  }

  record ChargeRefundedOrDisputed(
      String eventId,
      String eventType,
      String customerId,
      String paymentIntentId,
      Instant eventCreatedAt,
      Map<String, String> metadata
  ) implements PaymentWebhookEvent {}

  record IgnoredEvent(String eventId, String eventType) implements PaymentWebhookEvent {}
}
