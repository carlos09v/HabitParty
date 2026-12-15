package com.habitparty.infrastructure.jobs;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.habitparty.application.usecases.transaction.CleanupTransactionHistoryUseCase;
import com.habitparty.application.usecases.transaction.CleanupTransactionHistoryUseCase.CleanupSummary;

import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;

@Component
public class TransactionHistoryCleanupJob {
  private static final Logger logger = LoggerFactory.getLogger(TransactionHistoryCleanupJob.class);

  private final CleanupTransactionHistoryUseCase cleanupUseCase;

  public TransactionHistoryCleanupJob(CleanupTransactionHistoryUseCase cleanupUseCase) {
    this.cleanupUseCase = cleanupUseCase;
  }

  // Padronizado em UTC (06:30 UTC = 03:30 BRT, 30 min após TokenCleanupJob) com lock distribuído
  @Scheduled(cron = "0 30 6 * * *", zone = "UTC")
  @SchedulerLock(name = "transactionHistoryCleanupJob", lockAtMostFor = "PT30M", lockAtLeastFor = "PT1M")
  public void cleanObsoleteHistoryRecords() {
    logger.info("[TransactionHistoryCleanupJob] Iniciando rotina de retenção e enxugamento do histórico...");
    try {
      CleanupSummary summary = cleanupUseCase.execute();
      if (summary.allSucceeded()) {
        logger.info(
            "[TransactionHistoryCleanupJob] Concluído: {} oculto(s) purgado(s), {} oculto(s) enxugado(s), {} reversal_snapshot(s) limpo(s).",
            summary.purgedHiddenRows(),
            summary.scrubbedHiddenRows(),
            summary.clearedReversalSnapshots());
      } else {
        logger.warn(
            "[TransactionHistoryCleanupJob] Finalizado com falhas parciais: {} purgado(s), {} enxugado(s), {} reversal_snapshot(s) limpo(s).",
            summary.purgedHiddenRows(),
            summary.scrubbedHiddenRows(),
            summary.clearedReversalSnapshots());
      }
    } catch (Exception e) {
      logger.error(
          "[TransactionHistoryCleanupJob] Falha inesperada na rotina de limpeza do histórico: {}",
          e.getMessage(),
          e);
    }
  }
}
