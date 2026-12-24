package com.habitparty.adapters.out.stripe;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;

import com.habitparty.application.ports.PaymentGatewayPort;
import com.habitparty.application.ports.PaymentWebhookEvent;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.PaymentMethodType;
import com.habitparty.core.domain.enums.PlanType;
import com.habitparty.core.exceptions.InvalidWebhookSignatureException;
import com.habitparty.core.exceptions.PaymentProcessingException;
import com.stripe.exception.InvalidRequestException;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.exception.StripeException;
import com.stripe.model.Charge;
import com.stripe.model.Customer;
import com.stripe.model.CustomerSearchResult;
import com.stripe.model.Dispute;
import com.stripe.model.Event;
import com.stripe.model.EventDataObjectDeserializer;
import com.stripe.model.PaymentIntent;
import com.stripe.model.Product;
import com.stripe.model.ProductSearchResult;
import com.stripe.model.StripeObject;
import com.stripe.model.Subscription;
import com.stripe.model.checkout.Session;
import com.stripe.net.RequestOptions;
import com.stripe.net.Webhook;
import com.stripe.param.CustomerCreateParams;
import com.stripe.param.CustomerSearchParams;
import com.stripe.param.ProductCreateParams;
import com.stripe.param.ProductSearchParams;
import com.stripe.param.checkout.SessionCreateParams;

@Component
public class StripePaymentAdapter implements PaymentGatewayPort {
  private static final Logger log = LoggerFactory.getLogger(StripePaymentAdapter.class);
  private record ProductCacheKey(PlanType plan, boolean isEnglish, boolean isPix) {
    String variant() {
      return isPix ? "PIX" : (isEnglish ? "EN" : "PT");
    }
  }

  // Cache Caffeine com TTL (6h) e computação atômica por (PlanType, idioma, Pix):
  // evita que produto PT-BR Pix contamine checkout EN Card e permite recuperação se arquivado.
  private final Cache<ProductCacheKey, String> cachedProductIds = Caffeine.newBuilder()
      .expireAfterWrite(6, TimeUnit.HOURS)
      .maximumSize(32)
      .build();
  private final UserRepository userRepository;
  private TransactionOperations transactionOperations = TransactionOperations.withoutTransaction();

  public StripePaymentAdapter() {
    this(null);
  }

  @Autowired
  public StripePaymentAdapter(@Nullable UserRepository userRepository) {
    this.userRepository = userRepository;
  }

  @Autowired(required = false)
  public void setTransactionManager(@Nullable PlatformTransactionManager transactionManager) {
    if (transactionManager != null) {
      this.transactionOperations = new TransactionTemplate(transactionManager);
    }
  }

  @Value("${stripe.prices.monthly:}")
  private String monthlyPriceId;

  @Value("${stripe.prices.annual:}")
  private String annualPriceId;

  @Value("${stripe.prices.founder-annual:}")
  private String founderAnnualPriceId;

  @Value("${stripe.prices.usd.monthly:}")
  private String usdMonthlyPriceId;

  @Value("${stripe.prices.usd.annual:}")
  private String usdAnnualPriceId;

  @Value("${stripe.prices.usd.founder-annual:}")
  private String usdFounderAnnualPriceId;

  @Value("${stripe.products.monthly:}")
  private String monthlyProductId;

  @Value("${stripe.products.annual:}")
  private String annualProductId;

  @Value("${stripe.products.founder-annual:}")
  private String founderAnnualProductId;

  @Value("${stripe.success.url:${APP_FRONTEND_URL:http://localhost:3000}/dashboard?payment=success&session_id={CHECKOUT_SESSION_ID}}")
  private String defaultSuccessUrl;

  @Value("${stripe.cancel.url:${APP_FRONTEND_URL:http://localhost:3000}/dashboard?payment=cancel}")
  private String defaultCancelUrl;

  @Value("${app.frontend-url:${APP_FRONTEND_URL:http://localhost:3000}}")
  private String frontendUrl;

  @Value("${stripe.webhook.secret:}")
  private String webhookSecret;

  @Override
  public String createOrGetCustomer(User user) {
    try {
      boolean recoveredMissingCustomer = false;
      if (user.getStripeCustomerId() != null && !user.getStripeCustomerId().isBlank()) {
        try {
          Customer existing = Customer.retrieve(user.getStripeCustomerId());
          if (existing != null && (existing.getDeleted() == null || !existing.getDeleted())) {
            return existing.getId();
          }
          recoveredMissingCustomer = true;
        } catch (StripeException e) {
          if (!isMissingCustomerError(e)) {
            throw e;
          }
          recoveredMissingCustomer = true;
          log.warn("Cliente Stripe {} ausente no gateway; recriando para o usuário {}.",
              user.getStripeCustomerId(), user.getId());
        }
      }

      String attemptSuffix = recoveredMissingCustomer
          ? "-recreate-" + (Instant.now().getEpochSecond() / 60)
          : "";
      return searchOrCreateStripeCustomer(user, attemptSuffix);
    } catch (StripeException e) {
      throw new PaymentProcessingException(
          "Falha ao comunicar com o Stripe ao criar/buscar cliente: " + e.getMessage(), e);
    }
  }

  private String searchOrCreateStripeCustomer(User user, String attemptSuffix) throws StripeException {
    if (user.getEmail() != null && !user.getEmail().isBlank()) {
      CustomerSearchResult searchResult = Customer.search(
          CustomerSearchParams.builder()
              .setQuery("email:'" + escapeStripeSearchValue(user.getEmail().trim()) + "'")
              .build());
      if (searchResult.getData() != null && !searchResult.getData().isEmpty()) {
        return searchResult.getData().get(0).getId();
      }
    }

    CustomerCreateParams params = CustomerCreateParams.builder()
        .setEmail(user.getEmail())
        .setName(user.getFullName())
        .putMetadata("userId", user.getId().toString())
        .putMetadata("username", user.getUsername())
        .build();

    String suffix = attemptSuffix != null ? attemptSuffix : "";
    RequestOptions customerCreateOptions = RequestOptions.builder()
        .setIdempotencyKey("hp-cust-" + user.getId() + suffix)
        .build();
    Customer customer = Customer.create(params, customerCreateOptions);
    return customer.getId();
  }

  private void persistRecoveredCustomerId(User user, String freshCustomerId) {
    if (user == null || freshCustomerId == null || freshCustomerId.isBlank()) {
      return;
    }
    user.setStripeCustomerId(freshCustomerId);
    if (userRepository != null && user.getId() != null) {
      try {
        transactionOperations.executeWithoutResult(status -> {
          User latest = userRepository.findByIdForUpdate(user.getId())
              .or(() -> userRepository.findById(user.getId()))
              .orElse(null);
          if (latest != null) {
            latest.setStripeCustomerId(freshCustomerId);
            userRepository.save(latest);
          }
        });
      } catch (Exception ex) {
        log.warn("Não foi possível persistir novo stripeCustomerId {} para usuário {}: {}",
            freshCustomerId, user.getId(), ex.getMessage());
      }
    }
  }

  private static String escapeStripeSearchValue(String value) {
    if (value == null) {
      return "";
    }
    return value.replace("\\", "\\\\").replace("'", "\\'");
  }

  private static boolean isMissingOrInactiveProductError(StripeException e) {
    String msg = e.getMessage() != null ? e.getMessage().toLowerCase() : "";
    if (e instanceof InvalidRequestException ire && "resource_missing".equals(ire.getCode())) {
      return msg.contains("product");
    }
    return msg.contains("no such product")
        || (msg.contains("product") && (msg.contains("inactive") || msg.contains("archived")));
  }

  private static boolean isMissingCustomerError(StripeException e) {
    if (isMissingOrInactiveProductError(e)) {
      return false;
    }
    if (e instanceof InvalidRequestException ire) {
      if ("resource_missing".equals(ire.getCode())) {
        String msg = ire.getMessage() != null ? ire.getMessage().toLowerCase() : "";
        return !msg.contains("price");
      }
    }
    String msg = e.getMessage();
    return msg != null && msg.toLowerCase().contains("no such customer");
  }

  @Override
  public String createCheckoutSession(
      User user,
      PlanType plan,
      PaymentMethodType paymentMethod,
      String customerId) {
    return createCheckoutSession(user, plan, paymentMethod, customerId, defaultSuccessUrl, defaultCancelUrl, "pt-BR");
  }

  @Override
  public String createCheckoutSession(
      User user,
      PlanType plan,
      PaymentMethodType paymentMethod,
      String customerId,
      String locale) {
    return createCheckoutSession(user, plan, paymentMethod, customerId, defaultSuccessUrl, defaultCancelUrl, locale);
  }

  @Override
  public String createCheckoutSession(
      User user,
      PlanType plan,
      PaymentMethodType paymentMethod,
      String customerId,
      String successUrl,
      String cancelUrl) {
    return createCheckoutSession(user, plan, paymentMethod, customerId, successUrl, cancelUrl, "pt-BR");
  }

  @Override
  public String createCheckoutSession(
      User user,
      PlanType plan,
      PaymentMethodType paymentMethod,
      String customerId,
      String successUrl,
      String cancelUrl,
      String locale) {
    try {
      boolean isEnglish = locale != null && locale.trim().toLowerCase().startsWith("en");
      String currency = (paymentMethod == PaymentMethodType.PIX) ? "brl" : (isEnglish ? "usd" : "brl");

      String effectiveSuccessUrl = (successUrl != null && !successUrl.isBlank()) ? successUrl : defaultSuccessUrl;
      if (!effectiveSuccessUrl.contains("session_id=")) {
        effectiveSuccessUrl += (effectiveSuccessUrl.contains("?") ? "&" : "?") + "session_id={CHECKOUT_SESSION_ID}";
      }

      String effectiveCancelUrl = (cancelUrl != null && !cancelUrl.isBlank()) ? cancelUrl : defaultCancelUrl;

      SessionCreateParams.Builder sessionBuilder = SessionCreateParams.builder()
          .setCustomer(customerId)
          .setClientReferenceId(user.getId().toString())
          .putMetadata("userId", user.getId().toString())
          .putMetadata("plan", plan.name())
          .putMetadata("paymentType", paymentMethod.name())
          .putMetadata("locale", isEnglish ? "en" : "pt-BR")
          .putMetadata("currency", currency)
          .setSuccessUrl(effectiveSuccessUrl)
          .setCancelUrl(effectiveCancelUrl);

      if (plan == PlanType.FOUNDER_ANNUAL) {
        sessionBuilder.putMetadata("isFounder", "true");
      }

      ProductCacheKey productCacheKey = null;

      if (paymentMethod == PaymentMethodType.PIX) {
        int days = (plan == PlanType.ANNUAL || plan == PlanType.FOUNDER_ANNUAL) ? 365 : 30;
        long amountInCents = switch (plan) {
          case FOUNDER_ANNUAL -> 5990L;
          case ANNUAL -> 9900L;
          case MONTHLY -> 990L;
        };
        String planTitle = switch (plan) {
          case FOUNDER_ANNUAL -> "Membro Fundador Anual (365 Dias)";
          case ANNUAL -> "Anual (365 Dias)";
          case MONTHLY -> "Mensal (30 Dias)";
        };

        com.stripe.param.checkout.SessionCreateParams.PaymentIntentData.Builder piBuilder =
            SessionCreateParams.PaymentIntentData.builder()
                .putMetadata("userId", user.getId().toString())
                .putMetadata("plan", plan.name())
                .putMetadata("paymentType", "PIX")
                .putMetadata("days", String.valueOf(days));

        if (plan == PlanType.FOUNDER_ANNUAL) {
          piBuilder.putMetadata("isFounder", "true");
        }

        SessionCreateParams.LineItem.PriceData.Builder pixPriceDataBuilder =
            SessionCreateParams.LineItem.PriceData.builder()
                .setCurrency("brl")
                .setUnitAmount(amountInCents);
        String pixDescription = plan == PlanType.FOUNDER_ANNUAL
            ? "Acesso Premium Anual com Insígnia Vitalícia de Membro Fundador via Pix"
            : "Acesso Premium avulso via Pix por " + days + " dias";
        productCacheKey = new ProductCacheKey(plan, false, true);
        String pixProductId = resolveOrCreateProductId(
            productCacheKey, "HabitParty " + planTitle, pixDescription);
        if (pixProductId != null) {
          pixPriceDataBuilder.setProduct(pixProductId);
        } else {
          pixPriceDataBuilder.setProductData(
              SessionCreateParams.LineItem.PriceData.ProductData.builder()
                  .setName("HabitParty " + planTitle)
                  .setDescription(pixDescription)
                  .build());
        }

        sessionBuilder
            .setMode(SessionCreateParams.Mode.PAYMENT)
            .addPaymentMethodType(SessionCreateParams.PaymentMethodType.PIX)
            .putMetadata("days", String.valueOf(days))
            .setPaymentIntentData(piBuilder.build())
            .addLineItem(
                SessionCreateParams.LineItem.builder()
                    .setQuantity(1L)
                    .setPriceData(pixPriceDataBuilder.build())
                    .build());
      } else {
        com.stripe.param.checkout.SessionCreateParams.SubscriptionData.Builder subBuilder =
            SessionCreateParams.SubscriptionData.builder()
                .putMetadata("userId", user.getId().toString())
                .putMetadata("plan", plan.name());

        if (plan == PlanType.FOUNDER_ANNUAL) {
          subBuilder.putMetadata("isFounder", "true");
        }

        sessionBuilder
            .setMode(SessionCreateParams.Mode.SUBSCRIPTION)
            .addPaymentMethodType(SessionCreateParams.PaymentMethodType.CARD)
            .setSubscriptionData(subBuilder.build());

        String configuredPriceId = resolveConfiguredPriceId(plan, isEnglish);

        if (isValidStripePriceId(configuredPriceId)) {
          // O Stripe herda a moeda diretamente do Price ID configurado, evitando currency mismatch
          sessionBuilder.addLineItem(
              SessionCreateParams.LineItem.builder()
                  .setPrice(configuredPriceId)
                  .setQuantity(1L)
                  .build());
        } else {
          SessionCreateParams.LineItem.PriceData.Recurring.Interval interval =
              (plan == PlanType.ANNUAL || plan == PlanType.FOUNDER_ANNUAL)
                  ? SessionCreateParams.LineItem.PriceData.Recurring.Interval.YEAR
                  : SessionCreateParams.LineItem.PriceData.Recurring.Interval.MONTH;

          long amountInCents = isEnglish
              ? switch (plan) {
                  case FOUNDER_ANNUAL -> 1090L;
                  case ANNUAL -> 1990L;
                  case MONTHLY -> 199L;
                }
              : switch (plan) {
                  case FOUNDER_ANNUAL -> 5990L;
                  case ANNUAL -> 9900L;
                  case MONTHLY -> 990L;
                };
          String planTitle = isEnglish
              ? switch (plan) {
                  case FOUNDER_ANNUAL -> "Founding Member (Annual)";
                  case ANNUAL -> "Annual";
                  case MONTHLY -> "Monthly";
                }
              : switch (plan) {
                  case FOUNDER_ANNUAL -> "Membro Fundador (Anual)";
                  case ANNUAL -> "Anual";
                  case MONTHLY -> "Mensal";
                };
          String planDescription = isEnglish
              ? (plan == PlanType.FOUNDER_ANNUAL
                  ? "Special Annual Subscription with Exclusive Lifetime Founding Member Badge"
                  : "Recurring subscription with automatic renewal")
              : (plan == PlanType.FOUNDER_ANNUAL
                  ? "Assinatura Anual Especial com Insígnia Vitalícia de Membro Fundador"
                  : "Assinatura recorrente com renovação automática");

          SessionCreateParams.LineItem.PriceData.Builder subPriceDataBuilder =
              SessionCreateParams.LineItem.PriceData.builder()
                  .setCurrency(currency)
                  .setUnitAmount(amountInCents)
                  .setRecurring(
                      SessionCreateParams.LineItem.PriceData.Recurring.builder()
                          .setInterval(interval)
                          .build());
          productCacheKey = new ProductCacheKey(plan, isEnglish, false);
          String subProductId = resolveOrCreateProductId(
              productCacheKey, "HabitParty Premium (" + planTitle + ")", planDescription);
          if (subProductId != null) {
            subPriceDataBuilder.setProduct(subProductId);
          } else {
            subPriceDataBuilder.setProductData(
                SessionCreateParams.LineItem.PriceData.ProductData.builder()
                    .setName("HabitParty Premium (" + planTitle + ")")
                    .setDescription(planDescription)
                    .build());
          }

          sessionBuilder
              .setCurrency(currency)
              .addLineItem(
                  SessionCreateParams.LineItem.builder()
                      .setQuantity(1L)
                      .setPriceData(subPriceDataBuilder.build())
                      .build());
        }
      }

      int urlHash = Objects.hash(effectiveSuccessUrl, effectiveCancelUrl);
      String checkoutIdempotencyKey = "hp-chk-" + user.getId() + "-" + plan.name() + "-"
          + paymentMethod.name() + "-" + currency + "-" + Integer.toUnsignedString(urlHash, 36)
          + "-" + (Instant.now().getEpochSecond() / 60);
      RequestOptions checkoutOptions = RequestOptions.builder()
          .setIdempotencyKey(checkoutIdempotencyKey)
          .build();
      try {
        Session session = Session.create(sessionBuilder.build(), checkoutOptions);
        return session.getUrl();
      } catch (StripeException e) {
        if (productCacheKey != null && isMissingOrInactiveProductError(e)) {
          cachedProductIds.invalidate(productCacheKey);
        }
        if (isMissingCustomerError(e)) {
          String freshCustomerId = searchOrCreateStripeCustomer(
              user, "-recreate-" + (Instant.now().getEpochSecond() / 60));
          persistRecoveredCustomerId(user, freshCustomerId);
          sessionBuilder.setCustomer(freshCustomerId);
          RequestOptions retryOptions = RequestOptions.builder()
              .setIdempotencyKey(checkoutIdempotencyKey + "-retry")
              .build();
          return Session.create(sessionBuilder.build(), retryOptions).getUrl();
        }
        throw e;
      }
    } catch (StripeException e) {
      throw new PaymentProcessingException(
          "Falha ao criar sessão de checkout no Stripe: " + e.getMessage(), e);
    }
  }

  private String resolveConfiguredPriceId(PlanType plan, boolean isEnglish) {
    if (isEnglish) {
      return switch (plan) {
        case FOUNDER_ANNUAL -> usdFounderAnnualPriceId;
        case ANNUAL -> usdAnnualPriceId;
        case MONTHLY -> usdMonthlyPriceId;
      };
    }
    return switch (plan) {
      case FOUNDER_ANNUAL -> founderAnnualPriceId;
      case ANNUAL -> annualPriceId;
      case MONTHLY -> monthlyPriceId;
    };
  }

  private static boolean isValidStripePriceId(String priceId) {
    return priceId != null && !priceId.isBlank() && priceId.startsWith("price_") && !priceId.contains("...");
  }

  private String resolveOrCreateProductId(
      ProductCacheKey cacheKey,
      String defaultName,
      String defaultDescription) {
    String configuredProductId = switch (cacheKey.plan()) {
      case FOUNDER_ANNUAL -> founderAnnualProductId;
      case ANNUAL -> annualProductId;
      case MONTHLY -> monthlyProductId;
    };
    if (configuredProductId != null && !configuredProductId.isBlank() && configuredProductId.startsWith("prod_")) {
      return configuredProductId;
    }

    return cachedProductIds.get(cacheKey, key -> {
      try {
        String variant = key.variant();
        ProductSearchResult searchResult = Product.search(
            ProductSearchParams.builder()
                .setQuery("metadata['habitparty_plan']:'" + escapeStripeSearchValue(key.plan().name())
                    + "' AND metadata['habitparty_variant']:'" + variant + "'")
                .build());
        if (searchResult.getData() != null && !searchResult.getData().isEmpty()) {
          return searchResult.getData().get(0).getId();
        }

        Product created = Product.create(
            ProductCreateParams.builder()
                .setName(defaultName)
                .setDescription(defaultDescription)
                .putMetadata("habitparty_plan", key.plan().name())
                .putMetadata("habitparty_variant", variant)
                .build(),
            RequestOptions.builder()
                .setIdempotencyKey("hp-prod-" + key.plan().name() + "-" + variant)
                .build());
        return created.getId();
      } catch (StripeException e) {
        log.debug("Fallback para ProductData inline no checkout ({}): {}", key, e.getMessage());
        return null;
      }
    });
  }

  @Override
  public String createCustomerPortalSession(User user, String returnUrl) {
    try {
      String customerId = (user.getStripeCustomerId() != null && !user.getStripeCustomerId().isBlank())
          ? user.getStripeCustomerId()
          : searchOrCreateStripeCustomer(user, "");
      String finalReturnUrl = (returnUrl != null && !returnUrl.isBlank())
          ? returnUrl
          : frontendUrl + "/settings?tab=profile";

      com.stripe.param.billingportal.SessionCreateParams params =
          com.stripe.param.billingportal.SessionCreateParams.builder()
              .setCustomer(customerId)
              .setReturnUrl(finalReturnUrl)
              .build();

      try {
        return com.stripe.model.billingportal.Session.create(params).getUrl();
      } catch (StripeException e) {
        if (isMissingCustomerError(e)) {
          String freshCustomerId = searchOrCreateStripeCustomer(
              user, "-recreate-" + (Instant.now().getEpochSecond() / 60));
          persistRecoveredCustomerId(user, freshCustomerId);
          com.stripe.param.billingportal.SessionCreateParams retryParams =
              com.stripe.param.billingportal.SessionCreateParams.builder()
                  .setCustomer(freshCustomerId)
                  .setReturnUrl(finalReturnUrl)
                  .build();
          return com.stripe.model.billingportal.Session.create(retryParams).getUrl();
        }
        throw e;
      }
    } catch (StripeException e) {
      throw new PaymentProcessingException(
          "Falha ao gerar sessão do portal de cliente Stripe: " + e.getMessage(), e);
    }
  }

  @Override
  public java.util.Optional<PaymentWebhookEvent.CheckoutCompleted> retrievePaidCheckoutSession(String sessionId) {
    if (sessionId == null || sessionId.isBlank()) {
      return java.util.Optional.empty();
    }
    try {
      Session session = Session.retrieve(sessionId);
      if (session != null) {
        String paymentStatus = session.getPaymentStatus();
        if ("paid".equalsIgnoreCase(paymentStatus) || "no_payment_required".equalsIgnoreCase(paymentStatus)) {
          Instant sessionCreatedAt = session.getCreated() != null
              ? Instant.ofEpochSecond(session.getCreated())
              : null;
          return java.util.Optional.of(
              (PaymentWebhookEvent.CheckoutCompleted) mapCheckoutSession(
                  "direct_verify_" + session.getId(), session, sessionCreatedAt));
        }
      }
      return java.util.Optional.empty();
    } catch (StripeException e) {
      log.warn("Erro ao buscar sessão de checkout {} no Stripe: {}", sessionId, e.getMessage());
      return java.util.Optional.empty();
    }
  }

  @Override
  public void cancelSubscriptionImmediately(String subscriptionId) {
    if (subscriptionId == null || subscriptionId.isBlank()) {
      return;
    }
    try {
      Subscription subscription = Subscription.retrieve(subscriptionId);
      if (subscription == null) {
        return;
      }
      String status = subscription.getStatus();
      if ("canceled".equalsIgnoreCase(status) || "incomplete_expired".equalsIgnoreCase(status)) {
        log.info("Assinatura Stripe {} já está encerrada (status={}).", subscriptionId, status);
        return;
      }
      subscription.cancel();
      log.info("Assinatura Stripe {} cancelada imediatamente durante exclusão de conta.", subscriptionId);
    } catch (InvalidRequestException e) {
      if ("resource_missing".equals(e.getCode())
          || (e.getMessage() != null && e.getMessage().toLowerCase().contains("no such subscription"))) {
        log.info("Assinatura Stripe {} não encontrada no gateway (já removida ou inexistente).", subscriptionId);
        return;
      }
      throw new PaymentProcessingException(
          "Falha ao cancelar assinatura recorrente no Stripe antes de excluir a conta: " + e.getMessage(), e);
    } catch (StripeException e) {
      throw new PaymentProcessingException(
          "Falha ao cancelar assinatura recorrente no Stripe antes de excluir a conta: " + e.getMessage(), e);
    }
  }

  @Override
  public PaymentWebhookEvent parseWebhookEvent(String payload, String signatureHeader) {
    if (signatureHeader == null || signatureHeader.isBlank()) {
      throw new InvalidWebhookSignatureException("Cabeçalho Stripe-Signature ausente na requisição de webhook");
    }

    if (webhookSecret == null || webhookSecret.isBlank()) {
      throw new PaymentProcessingException("STRIPE_WEBHOOK_SECRET não configurado no servidor.");
    }

    Event event;
    try {
      event = Webhook.constructEvent(payload, signatureHeader, webhookSecret);
    } catch (SignatureVerificationException e) {
      throw new InvalidWebhookSignatureException("Assinatura do webhook Stripe inválida: " + e.getMessage(), e);
    } catch (Exception e) {
      throw new InvalidWebhookSignatureException("Erro ao validar payload do webhook Stripe: " + e.getMessage(), e);
    }

    String eventType = event.getType();
    Instant eventCreatedAt = event.getCreated() != null ? Instant.ofEpochSecond(event.getCreated()) : null;
    boolean isHandledBillingEvent = "checkout.session.completed".equals(eventType)
        || "checkout.session.async_payment_succeeded".equals(eventType)
        || "customer.subscription.created".equals(eventType)
        || "customer.subscription.updated".equals(eventType)
        || "customer.subscription.deleted".equals(eventType)
        || "charge.refunded".equals(eventType)
        || "charge.dispute.created".equals(eventType);

    if (!isHandledBillingEvent) {
      return new PaymentWebhookEvent.IgnoredEvent(event.getId(), eventType);
    }

    EventDataObjectDeserializer deserializer = event.getDataObjectDeserializer();
    StripeObject stripeObject = deserializer.getObject().orElseGet(() -> {
      try {
        return deserializer.deserializeUnsafe();
      } catch (Exception e) {
        log.error("Falha ao desserializar evento crítico de billing {} ({}): {}",
            event.getId(), eventType, e.getMessage());
        return null;
      }
    });

    if (stripeObject == null) {
      throw new PaymentProcessingException(
          "Não foi possível desserializar o payload do evento de pagamento " + eventType + ".");
    }

    return switch (eventType) {
      case "checkout.session.completed", "checkout.session.async_payment_succeeded" -> {
        if (!(stripeObject instanceof Session session)) {
          throw new InvalidWebhookSignatureException(
              "Objeto inesperado no evento " + eventType + ": " + stripeObject.getClass().getSimpleName());
        }
        yield mapPaidCheckoutSessionOrIgnore(event.getId(), eventType, session, eventCreatedAt);
      }
      case "customer.subscription.created", "customer.subscription.updated" -> {
        if (!(stripeObject instanceof Subscription subscription)) {
          throw new InvalidWebhookSignatureException(
              "Objeto inesperado no evento " + eventType + ": " + stripeObject.getClass().getSimpleName());
        }
        yield mapSubscriptionUpdated(event.getId(), subscription, eventCreatedAt);
      }
      case "customer.subscription.deleted" -> {
        if (!(stripeObject instanceof Subscription subscription)) {
          throw new InvalidWebhookSignatureException(
              "Objeto inesperado no evento " + eventType + ": " + stripeObject.getClass().getSimpleName());
        }
        yield mapSubscriptionDeleted(event.getId(), subscription, eventCreatedAt);
      }
      case "charge.refunded" -> {
        if (!(stripeObject instanceof Charge charge)) {
          throw new InvalidWebhookSignatureException(
              "Objeto inesperado no evento charge.refunded: " + stripeObject.getClass().getSimpleName());
        }
        if (!Boolean.TRUE.equals(charge.getRefunded())) {
          log.info("Reembolso parcial recebido no evento {} (charge={}). Ignorando revogação total.",
              event.getId(), charge.getId());
          yield new PaymentWebhookEvent.IgnoredEvent(event.getId(), eventType);
        }
        yield new PaymentWebhookEvent.ChargeRefundedOrDisputed(
            event.getId(),
            eventType,
            charge.getCustomer(),
            charge.getPaymentIntent(),
            eventCreatedAt,
            charge.getMetadata());
      }
      case "charge.dispute.created" -> {
        if (!(stripeObject instanceof Dispute dispute)) {
          throw new InvalidWebhookSignatureException(
              "Objeto inesperado no evento charge.dispute.created: " + stripeObject.getClass().getSimpleName());
        }
        String customerId = null;
        Map<String, String> metadata = dispute.getMetadata();
        String paymentIntentId = dispute.getPaymentIntent();
        boolean missingUserId = metadata == null || metadata.get("userId") == null || metadata.get("userId").isBlank();
        if (missingUserId || customerId == null) {
          try {
            String chargeId = dispute.getCharge();
            if (chargeId != null && !chargeId.isBlank()) {
              Charge charge = Charge.retrieve(chargeId);
              if (charge != null) {
                if (charge.getCustomer() != null && !charge.getCustomer().isBlank()) {
                  customerId = charge.getCustomer();
                }
                if (paymentIntentId == null || paymentIntentId.isBlank()) {
                  paymentIntentId = charge.getPaymentIntent();
                }
                if (missingUserId && charge.getMetadata() != null && !charge.getMetadata().isEmpty()) {
                  metadata = charge.getMetadata();
                  missingUserId = metadata.get("userId") == null || metadata.get("userId").isBlank();
                }
              }
            }
            if ((customerId == null || missingUserId) && paymentIntentId != null && !paymentIntentId.isBlank()) {
              PaymentIntent pi = PaymentIntent.retrieve(paymentIntentId);
              if (pi != null) {
                if ((customerId == null || customerId.isBlank())
                    && pi.getCustomer() != null && !pi.getCustomer().isBlank()) {
                  customerId = pi.getCustomer();
                }
                if (missingUserId && pi.getMetadata() != null && !pi.getMetadata().isEmpty()) {
                  metadata = pi.getMetadata();
                }
              }
            }
          } catch (StripeException e) {
            log.error("Falha ao consultar Charge/PaymentIntent para disputa {} (evento {}): {}",
                dispute.getId(), event.getId(), e.getMessage());
            throw new PaymentProcessingException(
                "Falha ao obter dados do cliente/metadados para disputa Stripe: " + e.getMessage(), e);
          }
        }
        yield new PaymentWebhookEvent.ChargeRefundedOrDisputed(
            event.getId(),
            eventType,
            customerId,
            paymentIntentId,
            eventCreatedAt,
            metadata);
      }
      default -> new PaymentWebhookEvent.IgnoredEvent(event.getId(), eventType);
    };
  }

  private PaymentWebhookEvent mapPaidCheckoutSessionOrIgnore(
      String eventId,
      String eventType,
      Session session,
      Instant eventCreatedAt) {
    String paymentStatus = session.getPaymentStatus();
    if (!"paid".equalsIgnoreCase(paymentStatus) && !"no_payment_required".equalsIgnoreCase(paymentStatus)) {
      log.info("Sessão de checkout {} recebida no evento {} com payment_status='{}'. Aguardando liquidação efetiva.",
          session.getId(), eventType, paymentStatus);
      return new PaymentWebhookEvent.IgnoredEvent(eventId, eventType);
    }
    return mapCheckoutSession(eventId, session, eventCreatedAt);
  }

  private PaymentWebhookEvent mapCheckoutSession(String eventId, Session session, Instant eventCreatedAt) {
    UUID userId = extractUserId(session.getClientReferenceId(), session.getMetadata());
    String email = session.getCustomerDetails() != null ? session.getCustomerDetails().getEmail() : null;
    int days = 30;
    if (session.getMetadata() != null && session.getMetadata().containsKey("days")) {
      try {
        days = Integer.parseInt(session.getMetadata().get("days"));
      } catch (NumberFormatException ignored) {
      }
    }

    return new PaymentWebhookEvent.CheckoutCompleted(
        eventId,
        session.getId(),
        session.getMode(),
        session.getCustomer(),
        session.getSubscription(),
        userId,
        email,
        days,
        session.getMetadata(),
        eventCreatedAt
    );
  }

  private PaymentWebhookEvent mapSubscriptionUpdated(
      String eventId,
      Subscription subscription,
      Instant eventCreatedAt) {
    UUID userId = extractUserId(null, subscription.getMetadata());
    LocalDateTime periodEnd = null;
    if (subscription.getCurrentPeriodEnd() != null) {
      periodEnd = LocalDateTime.ofInstant(
          Instant.ofEpochSecond(subscription.getCurrentPeriodEnd()),
          ZoneOffset.UTC);
    }
    boolean cancelAtPeriodEnd = Boolean.TRUE.equals(subscription.getCancelAtPeriodEnd())
        || subscription.getCancelAt() != null;

    return new PaymentWebhookEvent.SubscriptionUpdated(
        eventId,
        subscription.getId(),
        subscription.getCustomer(),
        userId,
        periodEnd,
        subscription.getStatus(),
        subscription.getMetadata(),
        cancelAtPeriodEnd,
        eventCreatedAt
    );
  }

  private PaymentWebhookEvent mapSubscriptionDeleted(
      String eventId,
      Subscription subscription,
      Instant eventCreatedAt) {
    UUID userId = extractUserId(null, subscription.getMetadata());
    return new PaymentWebhookEvent.SubscriptionDeleted(
        eventId,
        subscription.getId(),
        subscription.getCustomer(),
        userId,
        subscription.getMetadata(),
        eventCreatedAt
    );
  }

  private UUID extractUserId(String clientReferenceId, Map<String, String> metadata) {
    if (clientReferenceId != null && !clientReferenceId.isBlank()) {
      try {
        return UUID.fromString(clientReferenceId);
      } catch (IllegalArgumentException ignored) {
      }
    }
    if (metadata != null && metadata.containsKey("userId")) {
      try {
        return UUID.fromString(metadata.get("userId"));
      } catch (IllegalArgumentException ignored) {
      }
    }
    return null;
  }
}
