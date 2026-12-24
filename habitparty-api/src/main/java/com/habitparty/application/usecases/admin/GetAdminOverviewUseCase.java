package com.habitparty.application.usecases.admin;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.AdminMetricsRepository;
import com.habitparty.application.ports.EmailDispatchLogRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.projections.AdminOverviewProjection;
import com.habitparty.application.ports.projections.UserStorageBreakdownProjection;
import com.habitparty.core.domain.enums.EmailDispatchStatus;
import com.habitparty.core.domain.enums.UserRole;

@Service
@Transactional(readOnly = true)
public class GetAdminOverviewUseCase {

  private final UserRepository userRepository;
  private final EmailDispatchLogRepository emailLogPort;
  private final AdminMetricsRepository adminMetricsPort;
  private final long resendMonthlyQuota;
  private final int resendResetDay;
  private final Clock clock;
  // Cache local single-replica (60s) para evitar varreduras repetidas ao recarregar o painel admin
  private final Cache<String, AdminOverviewProjection> overviewCache = Caffeine.newBuilder()
      .expireAfterWrite(Duration.ofSeconds(60))
      .maximumSize(1)
      .build();

  @Autowired
  public GetAdminOverviewUseCase(
      UserRepository userRepository,
      EmailDispatchLogRepository emailLogPort,
      AdminMetricsRepository adminMetricsPort,
      @Value("${resend.quota.monthly-limit:3000}") long resendMonthlyQuota,
      @Value("${resend.quota.reset-day:16}") int resendResetDay,
      Clock clock) {
    this.userRepository = userRepository;
    this.emailLogPort = emailLogPort;
    this.adminMetricsPort = adminMetricsPort;
    this.resendMonthlyQuota = resendMonthlyQuota > 0 ? resendMonthlyQuota : 3000L;
    this.resendResetDay = Math.max(1, Math.min(31, resendResetDay));
    this.clock = clock != null ? clock : Clock.systemDefaultZone();
  }

  public GetAdminOverviewUseCase(
      UserRepository userRepository,
      EmailDispatchLogRepository emailLogPort,
      AdminMetricsRepository adminMetricsPort,
      long resendMonthlyQuota,
      int resendResetDay) {
    this(userRepository, emailLogPort, adminMetricsPort, resendMonthlyQuota, resendResetDay, Clock.systemDefaultZone());
  }

  public AdminOverviewProjection execute() {
    return overviewCache.get("overview", key -> computeOverview());
  }

  public void invalidateOverviewCache() {
    overviewCache.invalidateAll();
  }

  private AdminOverviewProjection computeOverview() {
    UserRepository.AdminUserStatsSummary userStats = userRepository.summarizeAdminUserStats()
        .orElseGet(() -> new UserRepository.AdminUserStatsSummary(
            userRepository.countAll(),
            userRepository.countByIsPremium(false),
            userRepository.countByIsPremium(true),
            userRepository.countFounders(),
            userRepository.countByRole(UserRole.ADMIN),
            userRepository.countByEmailVerified(true)));

    long totalUsers = userStats.totalUsers();
    long freeUsers = userStats.freeUsers();
    long premiumUsers = userStats.premiumUsers();
    long founderUsers = userStats.founderUsers();
    long adminUsers = userStats.adminUsers();
    long verifiedUsers = userStats.verifiedUsers();

    LocalDate today = LocalDate.now(clock);
    LocalDate cycleStartDate = resolveCycleStartDate(today, resendResetDay);
    LocalDate cycleResetDate = resolveCycleResetDate(today, resendResetDay);
    LocalDateTime cycleStart = cycleStartDate.atStartOfDay();

    long emailsSentThisMonth = emailLogPort.countByStatusAndSentAtAfter(EmailDispatchStatus.SENT, cycleStart);

    double resendQuotaPercentage = Math.round(((double) emailsSentThisMonth / resendMonthlyQuota * 100.0) * 10.0) / 10.0;

    long totalTasks = adminMetricsPort.countTotalTasks();
    long totalActiveTasks = adminMetricsPort.countTotalActiveTasks();

    long storageBytes = adminMetricsPort.calculateTotalDatabaseStorageBytes();
    String formattedStorage = UserStorageBreakdownProjection.formatBytes(storageBytes);

    return new AdminOverviewProjection(
        totalUsers,
        freeUsers,
        premiumUsers,
        founderUsers,
        adminUsers,
        verifiedUsers,
        emailsSentThisMonth,
        resendMonthlyQuota,
        resendQuotaPercentage,
        cycleResetDate,
        totalTasks,
        totalActiveTasks,
        storageBytes,
        formattedStorage
    );
  }

  public static LocalDate resolveCycleStartDate(LocalDate today, int resetDay) {
    int safeDay = Math.max(1, Math.min(31, resetDay));
    YearMonth currentYm = YearMonth.from(today);
    LocalDate anchorThisMonth = currentYm.atDay(Math.min(safeDay, currentYm.lengthOfMonth()));

    if (!today.isBefore(anchorThisMonth)) {
      return anchorThisMonth;
    }
    YearMonth prevYm = currentYm.minusMonths(1);
    return prevYm.atDay(Math.min(safeDay, prevYm.lengthOfMonth()));
  }

  public static LocalDate resolveCycleResetDate(LocalDate today, int resetDay) {
    int safeDay = Math.max(1, Math.min(31, resetDay));
    YearMonth currentYm = YearMonth.from(today);
    LocalDate anchorThisMonth = currentYm.atDay(Math.min(safeDay, currentYm.lengthOfMonth()));

    if (!today.isBefore(anchorThisMonth)) {
      YearMonth nextYm = currentYm.plusMonths(1);
      return nextYm.atDay(Math.min(safeDay, nextYm.lengthOfMonth()));
    }
    return anchorThisMonth;
  }
}
