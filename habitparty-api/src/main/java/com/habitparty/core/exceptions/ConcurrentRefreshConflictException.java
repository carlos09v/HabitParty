package com.habitparty.core.exceptions;

/**
 * Exceção lançada quando múltiplas requisições concorrentes tentam rotacionar a mesma família
 * de refresh tokens dentro da janela de tolerância e atingem o limite de tokens ativos simultâneos.
 * Mapeada para HTTP 409 (Conflict) com {@code Retry-After} para que o cliente preserve a sessão válida.
 */
public class ConcurrentRefreshConflictException extends RuntimeException {
  public ConcurrentRefreshConflictException(String message) {
    super(message);
  }
}
