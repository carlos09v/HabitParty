package com.habitparty.infrastructure;

import java.lang.reflect.Method;
import java.util.concurrent.Executor;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.aop.interceptor.AsyncUncaughtExceptionHandler;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.task.SimpleAsyncTaskExecutor;
import org.springframework.scheduling.annotation.AsyncConfigurer;

/**
 * Configura o executor assíncrono com Virtual Threads e concorrência limitada
 * abaixo do tamanho máximo do pool HikariCP, evitando saturação de conexões sob picos de eventos.
 */
@Configuration
public class AsyncConfig implements AsyncConfigurer {

  private static final Logger log = LoggerFactory.getLogger(AsyncConfig.class);

  private final int concurrencyLimit;
  private final int emailConcurrencyLimit;

  @org.springframework.beans.factory.annotation.Autowired
  public AsyncConfig(
      @Value("${app.async.concurrency-limit:6}") int concurrencyLimit,
      @Value("${app.async.email-concurrency-limit:4}") int emailConcurrencyLimit) {
    this.concurrencyLimit = Math.max(1, concurrencyLimit);
    this.emailConcurrencyLimit = Math.max(1, emailConcurrencyLimit);
  }

  public AsyncConfig(int concurrencyLimit) {
    this(concurrencyLimit, 4);
  }

  @Bean(name = "applicationTaskExecutor")
  public Executor applicationTaskExecutor() {
    SimpleAsyncTaskExecutor executor = new SimpleAsyncTaskExecutor("hp-async-");
    executor.setVirtualThreads(true);
    executor.setConcurrencyLimit(concurrencyLimit);
    executor.setTaskTerminationTimeout(15_000L);
    return executor;
  }

  /**
   * Bulkhead dedicado para envios SMTP/Resend, evitando que latência externa de e-mail
   * sature o executor de avaliação de conquistas e notificações sociais.
   */
  @Bean(name = "emailTaskExecutor")
  public Executor emailTaskExecutor() {
    SimpleAsyncTaskExecutor executor = new SimpleAsyncTaskExecutor("hp-email-");
    executor.setVirtualThreads(true);
    executor.setConcurrencyLimit(emailConcurrencyLimit);
    executor.setTaskTerminationTimeout(15_000L);
    return executor;
  }

  @Override
  public Executor getAsyncExecutor() {
    return applicationTaskExecutor();
  }

  @Override
  public AsyncUncaughtExceptionHandler getAsyncUncaughtExceptionHandler() {
    return (Throwable ex, Method method, Object... params) -> log.error(
        "[Async] Exceção não capturada em {}.{}: {}",
        method.getDeclaringClass().getSimpleName(),
        method.getName(),
        ex.getMessage(),
        ex);
  }
}
