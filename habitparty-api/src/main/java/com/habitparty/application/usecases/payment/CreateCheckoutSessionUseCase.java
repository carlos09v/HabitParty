package com.habitparty.application.usecases.payment;

import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import com.habitparty.application.ports.PaymentGatewayPort;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.PaymentMethodType;
import com.habitparty.core.domain.enums.PlanType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class CreateCheckoutSessionUseCase {
  private final UserRepository userRepository;
  private final PaymentGatewayPort paymentGatewayPort;
  private TransactionOperations transactionOperations;

  public CreateCheckoutSessionUseCase(
      UserRepository userRepository,
      PaymentGatewayPort paymentGatewayPort) {
    this.userRepository = userRepository;
    this.paymentGatewayPort = paymentGatewayPort;
  }

  @Autowired(required = false)
  public void setTransactionManager(@Nullable PlatformTransactionManager transactionManager) {
    this.transactionOperations = transactionManager != null
        ? new TransactionTemplate(transactionManager)
        : null;
  }

  public String execute(UUID userId, PlanType plan, PaymentMethodType paymentMethod) {
    return execute(userId, plan, paymentMethod, null);
  }

  public String execute(UUID userId, PlanType plan, PaymentMethodType paymentMethod, String locale) {
    boolean isEnglish = isEnglishLocale(locale);

    if (plan == null || paymentMethod == null) {
      throw new DomainValidationException(
          isEnglish ? "Plan and payment method are required." : "O plano e a forma de pagamento são obrigatórios.");
    }

    User user = userRepository.findById(userId)
        .orElseThrow(() -> new ResourceNotFoundException(
            isEnglish ? "User not found." : "Usuário não encontrado."));

    // Ação crítica condicionada à verificação de e-mail
    user.validateEmailVerified("assinar um plano ou realizar pagamentos");

    // Pix é exclusivo para pagamentos em BRL (Brasil)
    if (isEnglish && paymentMethod == PaymentMethodType.PIX) {
      throw new DomainValidationException(
          "Pix payment is only available in BRL (Brazil). Please select Credit Card.");
    }

    // Impede assinaturas duplicadas no cartão se já houver uma assinatura Stripe cancelável (ACTIVE, cancelAtPeriodEnd ou PAST_DUE)
    if (paymentMethod == PaymentMethodType.CREDIT_CARD && user.hasCancelableStripeSubscription()) {
      throw new DomainValidationException(
          isEnglish
              ? "You already have an active Credit Card subscription! Please use the Customer Portal in your account to manage your plan."
              : "Você já possui uma assinatura ativa via Cartão de Crédito! Para gerenciar seu plano ou forma de pagamento, utilize o Portal da sua conta.");
    }

    // Impede novas adesões ao plano de Membro Fundador se o lote de 30 vagas já estiver esgotado,
    // mas permite que Membros Fundadores existentes renovem pelo plano Fundador sem ocupar vaga extra.
    if (plan == PlanType.FOUNDER_ANNUAL
        && !user.isFounder()
        && userRepository.countFounders() >= GetFoundersQuotaUseCase.MAX_FOUNDER_SLOTS) {
      throw new DomainValidationException(
          isEnglish
              ? "The Founding Member promotional batch (30 slots) is sold out! Enjoy the regular Annual plan."
              : "O lote promocional de Membros Fundadores (30 vagas) já foi esgotado! Aproveite o plano Anual regular.");
    }

    // Usa stripeCustomerId local sem round-trip remoto quando já persistido no banco
    String customerId = (user.getStripeCustomerId() != null && !user.getStripeCustomerId().isBlank())
        ? user.getStripeCustomerId()
        : paymentGatewayPort.createOrGetCustomer(user);
    if (user.getStripeCustomerId() == null || !user.getStripeCustomerId().equals(customerId)) {
      String resolvedCustomerId = customerId;
      User updatedUser = persistStripeCustomerIdSafely(userId, resolvedCustomerId);
      if (updatedUser != null) {
        user = updatedUser;
        customerId = updatedUser.getStripeCustomerId();
      } else {
        user.setStripeCustomerId(resolvedCustomerId);
        userRepository.save(user);
      }
    }

    if (locale == null || locale.isBlank()) {
      return paymentGatewayPort.createCheckoutSession(
          user,
          plan,
          paymentMethod,
          customerId);
    }

    String normalizedLocale = isEnglish ? "en" : "pt-BR";
    return paymentGatewayPort.createCheckoutSession(
        user,
        plan,
        paymentMethod,
        customerId,
        normalizedLocale);
  }

  private User persistStripeCustomerIdSafely(UUID userId, String candidateCustomerId) {
    if (transactionOperations == null) {
      return null;
    }
    return transactionOperations.execute(status -> {
      User lockedUser = userRepository.findByIdForUpdate(userId)
          .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
      if (lockedUser.getStripeCustomerId() == null || lockedUser.getStripeCustomerId().isBlank()) {
        lockedUser.setStripeCustomerId(candidateCustomerId);
        return userRepository.save(lockedUser);
      }
      return lockedUser;
    });
  }

  private boolean isEnglishLocale(String locale) {
    if (locale == null || locale.isBlank()) {
      return false;
    }
    return locale.trim().toLowerCase().startsWith("en");
  }
}
