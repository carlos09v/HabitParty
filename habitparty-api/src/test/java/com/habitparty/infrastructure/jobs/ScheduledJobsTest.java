package com.habitparty.infrastructure.jobs;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.scheduling.annotation.Scheduled;

import com.habitparty.application.usecases.auth.CleanObsoleteTokensUseCase;
import com.habitparty.application.usecases.task.DailyResetUseCase;
import com.habitparty.application.usecases.task.SendTaskRemindersUseCase;
import com.habitparty.application.usecases.transaction.CleanupTransactionHistoryUseCase;

@DisplayName("Jobs @Scheduled — Isolamento de falhas e crons UTC escalonados")
class ScheduledJobsTest {

  @Test
  @DisplayName("Jobs devem isolar exceções inesperadas sem derrubar o scheduler")
  void jobsIsolateUnexpectedExceptions() {
    DailyResetUseCase dailyReset = mock(DailyResetUseCase.class);
    doThrow(new RuntimeException("boom")).when(dailyReset).executeDailyRolloverSummary();
    assertDoesNotThrow(() -> new DailyResetJob(dailyReset).runDailyReset());

    SendTaskRemindersUseCase reminders = mock(SendTaskRemindersUseCase.class);
    doThrow(new RuntimeException("boom")).when(reminders).execute();
    assertDoesNotThrow(() -> new TaskReminderJob(reminders).runTaskReminders());

    CleanObsoleteTokensUseCase tokenCleanup = mock(CleanObsoleteTokensUseCase.class);
    doThrow(new RuntimeException("boom")).when(tokenCleanup).execute();
    assertDoesNotThrow(() -> new TokenCleanupJob(tokenCleanup).cleanObsoleteTokens());

    CleanupTransactionHistoryUseCase historyCleanup = mock(CleanupTransactionHistoryUseCase.class);
    doThrow(new RuntimeException("boom")).when(historyCleanup).execute();
    assertDoesNotThrow(() -> new TransactionHistoryCleanupJob(historyCleanup).cleanObsoleteHistoryRecords());
  }

  @Test
  @DisplayName("TokenCleanupJob e TransactionHistoryCleanupJob devem executar seus use cases")
  void cleanupJobsDelegateToUseCases() {
    CleanObsoleteTokensUseCase tokenCleanup = mock(CleanObsoleteTokensUseCase.class);
    when(tokenCleanup.execute()).thenReturn(true);
    new TokenCleanupJob(tokenCleanup).cleanObsoleteTokens();
    verify(tokenCleanup).execute();

    CleanupTransactionHistoryUseCase historyCleanup = mock(CleanupTransactionHistoryUseCase.class);
    when(historyCleanup.execute())
        .thenReturn(new CleanupTransactionHistoryUseCase.CleanupSummary(2, 3, 4, true));
    new TransactionHistoryCleanupJob(historyCleanup).cleanObsoleteHistoryRecords();
    verify(historyCleanup).execute();
  }

  @Test
  @DisplayName("Todos os 4 jobs devem operar em UTC e DailyResetJob/TaskReminderJob devem ser escalonados")
  void jobsUseUtcAndStaggeredSchedules() throws Exception {
    Scheduled dailyCron = DailyResetJob.class.getMethod("runDailyReset").getAnnotation(Scheduled.class);
    Scheduled reminderCron = TaskReminderJob.class.getMethod("runTaskReminders").getAnnotation(Scheduled.class);
    Scheduled tokenCron = TokenCleanupJob.class.getMethod("cleanObsoleteTokens").getAnnotation(Scheduled.class);
    Scheduled historyCron = TransactionHistoryCleanupJob.class
        .getMethod("cleanObsoleteHistoryRecords").getAnnotation(Scheduled.class);

    assertEquals("UTC", dailyCron.zone());
    assertEquals("UTC", reminderCron.zone());
    assertEquals("UTC", tokenCron.zone());
    assertEquals("UTC", historyCron.zone());
    assertNotEquals(dailyCron.cron(), reminderCron.cron(), "DailyResetJob e TaskReminderJob devem estar escalonados");
    assertNotEquals(tokenCron.cron(), historyCron.cron(), "TokenCleanupJob e TransactionHistoryCleanupJob devem estar escalonados");
  }
}
