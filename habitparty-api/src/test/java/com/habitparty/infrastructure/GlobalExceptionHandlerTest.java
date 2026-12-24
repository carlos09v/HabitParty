package com.habitparty.infrastructure;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.sql.SQLException;
import java.util.Set;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.LimitExceededException;
import com.habitparty.core.exceptions.PaymentProcessingException;
import com.habitparty.core.exceptions.ResourceNotFoundException;
import com.habitparty.core.exceptions.UnauthenticatedException;
import com.habitparty.core.exceptions.UnauthorizedException;

import jakarta.persistence.OptimisticLockException;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;

@DisplayName("GlobalExceptionHandler — Mapeamento HTTP e mascaramento de dados sensíveis")
class GlobalExceptionHandlerTest {

  private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

  @Test
  @DisplayName("Unauthenticated (401), Unauthorized (403), LimitExceeded (403), NotFound (404), Domain (400)")
  void standardDomainExceptionsMapToExpectedStatuses() {
    assertEquals(
        HttpStatus.UNAUTHORIZED,
        handler.handleUnauthenticated(new UnauthenticatedException("Sem token.")).getStatusCode());
    assertEquals(
        HttpStatus.FORBIDDEN,
        handler.handleUnauthorized(new UnauthorizedException("Sem permissão.")).getStatusCode());
    assertEquals(
        HttpStatus.FORBIDDEN,
        handler.handleLimitExceeded(new LimitExceededException("Limite.")).getStatusCode());
    assertEquals(
        HttpStatus.NOT_FOUND,
        handler.handleResourceNotFound(new ResourceNotFoundException("Não encontrado.")).getStatusCode());
    assertEquals(
        HttpStatus.BAD_REQUEST,
        handler.handleDomainValidation(new DomainValidationException("Inválido.")).getStatusCode());
  }

  @Test
  @DisplayName("E-mail duplicado (SQLSTATE 23505) retorna 409 sem ecoar o endereço")
  void uniqueEmailViolationMasksEmailAndReturns409() {
    SQLException cause = new SQLException(
        "ERROR: duplicate key value violates unique constraint\n  Detail: Key (email)=(secret@example.com) already exists.",
        "23505");
    var response = handler.handleDataIntegrityViolation(new DataIntegrityViolationException("dup", cause));

    assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
    assertNotNull(response.getBody());
    assertFalse(response.getBody().message().contains("secret@example.com"));
  }

  @Test
  @DisplayName("Conflito otimista (409), upload grande (413), gateway Stripe (502) e erro genérico (500) mascaram detalhes internos")
  void infrastructureExceptionsMaskInternalDetails() {
    assertEquals(
        HttpStatus.CONFLICT,
        handler.handleOptimisticLockingFailure(new OptimisticLockException("row v3")).getStatusCode());
    assertEquals(
        HttpStatus.CONTENT_TOO_LARGE,
        handler.handleMaxUploadSizeExceeded(new MaxUploadSizeExceededException(5_000_000)).getStatusCode());

    var paymentResp = handler.handlePaymentProcessing(new PaymentProcessingException("sk_live_secret_leak"));
    assertEquals(HttpStatus.BAD_GATEWAY, paymentResp.getStatusCode());
    assertNotNull(paymentResp.getBody());
    assertFalse(paymentResp.getBody().message().contains("sk_live"));

    var genericResp = handler.handleGenericException(new RuntimeException("NullPointer at internal SQL"));
    assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, genericResp.getStatusCode());
    assertNotNull(genericResp.getBody());
    assertFalse(genericResp.getBody().message().contains("SQL"));
  }

  @Test
  @DisplayName("ConstraintViolationException retorna apenas mensagens amigáveis sem vazar método/parâmetro Java")
  void constraintViolationStripsMethodAndParameterNames() {
    @SuppressWarnings("unchecked")
    ConstraintViolation<Object> violation = mock(ConstraintViolation.class);
    when(violation.getMessage()).thenReturn("A busca deve ter no máximo 100 caracteres.");
    ConstraintViolationException ex = new ConstraintViolationException(
        "searchUsers.query: A busca deve ter no máximo 100 caracteres.",
        Set.of(violation));

    var response = handler.handleConstraintViolation(ex);

    assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    assertNotNull(response.getBody());
    assertEquals("A busca deve ter no máximo 100 caracteres.", response.getBody().message());
    assertFalse(response.getBody().message().contains("searchUsers"));
  }
}
