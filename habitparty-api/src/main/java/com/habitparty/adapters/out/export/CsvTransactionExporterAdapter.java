package com.habitparty.adapters.out.export;

import java.io.Writer;
import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVPrinter;
import org.springframework.stereotype.Component;

import com.habitparty.application.ports.TransactionCsvExporterPort;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.enums.RewardHistoryCategory;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserExperienceMode;
import com.habitparty.core.domain.enums.task.TaskDifficulty;

@Component
public class CsvTransactionExporterAdapter implements TransactionCsvExporterPort {
  private static final Pattern PROTECTED_DAY_PATTERN = Pattern.compile(
      "^Dia protegido:\\s*([^\\s•]+)\\s*•\\s*Ofensiva restaurada para\\s*(\\d+)\\s*dias?$",
      Pattern.CASE_INSENSITIVE);

  @Override
  public void exportTransactionsKeyset(
      BiFunction<LocalDateTime, UUID, List<TransactionHistory>> cursorBatchProvider,
      int batchSize,
      CsvExportOptions options,
      Writer writer,
      Runnable onBeforeWriteFirstByte) {
    exportTransactionsByLastItem(
        last -> cursorBatchProvider.apply(
            last != null ? last.getCreatedAt() : null,
            last != null ? last.getId() : null),
        batchSize,
        options,
        writer,
        onBeforeWriteFirstByte);
  }

  @Override
  public void exportTransactionsByLastItem(
      Function<TransactionHistory, List<TransactionHistory>> cursorBatchProvider,
      int batchSize,
      CsvExportOptions options,
      Writer writer,
      Runnable onBeforeWriteFirstByte) {
    CsvExportOptions effective = options != null ? options : CsvExportOptions.defaults(ZoneId.systemDefault());
    ZoneId effectiveStorageZone = effective.storageZone() != null ? effective.storageZone() : ZoneId.systemDefault();
    ZoneId effectiveZone = effective.userZone() != null ? effective.userZone() : effectiveStorageZone;
    int maxRows = effective.maxRows();
    boolean isEnglish = effective.locale() != null
        && effective.locale().getLanguage().toLowerCase(Locale.ROOT).startsWith("en");
    boolean isProductivity = effective.experienceMode() == UserExperienceMode.PRODUCTIVITY;

    // 1. Busca o primeiro lote ANTES de escrever qualquer byte ou cabeçalho HTTP 200/BOM
    List<TransactionHistory> batch = cursorBatchProvider.apply(null);

    if (onBeforeWriteFirstByte != null) {
      onBeforeWriteFirstByte.run();
    }

    char delimiter = isEnglish ? ',' : ';';
    String[] headers = buildHeaders(isEnglish, isProductivity);
    DateTimeFormatter dateFormatter = buildDateTimeFormatter(isEnglish, effective.dateFormat(), effective.timeFormat());
    DecimalFormat decimalFormat = buildDecimalFormat(isEnglish);

    CSVFormat format = CSVFormat.EXCEL.builder()
        .setHeader(headers)
        .setDelimiter(delimiter)
        .get();

    try (CSVPrinter printer = new CSVPrinter(writer, format)) {
      int safeBatchSize = Math.max(batchSize, 1);
      int writtenRows = 0;

      while (batch != null && !batch.isEmpty()) {
        for (TransactionHistory tx : batch) {
          if (maxRows > 0 && writtenRows >= maxRows) {
            break;
          }
          String formattedCreatedAt = tx.getCreatedAt() != null
              ? tx.getCreatedAt()
                  .atZone(effectiveStorageZone)
                  .withZoneSameInstant(effectiveZone)
                  .format(dateFormatter)
              : "";

          BigDecimal effectiveGold = tx.isReversed()
              ? BigDecimal.ZERO
              : tx.getGoldAmount().orElse(BigDecimal.ZERO);
          int effectiveXp = tx.isReversed() ? 0 : tx.getXpAmount();

          String formattedGold = formatAmount(effectiveGold, decimalFormat);
          String formattedPrice = tx.getPriceSnapshot()
              .map(price -> formatAmount(price, decimalFormat))
              .orElse("");
          String formattedDebtPrincipal = tx.getDebtPrincipalSnapshot()
              .map(val -> formatAmount(val, decimalFormat))
              .orElse("");
          String formattedDebtInterest = tx.getDebtInterestSnapshot()
              .map(val -> formatAmount(val, decimalFormat))
              .orElse("");
          String formattedDebtRemaining = tx.getDebtRemainingSnapshot()
              .map(val -> formatAmount(val, decimalFormat))
              .orElse("");
          String tagsJoined = tx.getTagsSnapshot()
              .filter(tags -> !tags.isEmpty())
              .map(tags -> String.join(", ", tags))
              .orElse("");

          String typeLabel = localizeTransactionType(tx.getTransactionType(), isEnglish, isProductivity);
          if (tx.isReversed()) {
            typeLabel = typeLabel + (isEnglish ? " (Reversed)" : " (Estornado)");
          }

          String effortLabel = tx.getEffortUnitsSnapshot()
              .filter(u -> u > 1)
              .map(u -> u + "x")
              .orElse("");
          String checklistLabel = tx.getChecklistCompletedSnapshot()
              .map(completed -> completed ? (isEnglish ? "Yes" : "Sim") : (isEnglish ? "No" : "Não"))
              .orElse("");

          printer.printRecord(
              sanitizeCsvCell(localizeNameSnapshot(tx.getNameSnapshot(), tx.getTransactionType(), isEnglish, isProductivity)),
              formattedGold,
              effectiveXp,
              typeLabel,
              tx.getDifficultySnapshot()
                  .map(diff -> localizeDifficulty(diff, isEnglish))
                  .orElse("-"),
              sanitizeCsvCell(tx.getColumnNameSnapshot().orElse("")),
              sanitizeCsvCell(tagsJoined),
              sanitizeCsvCell(localizeDescriptionSnapshot(tx.getDescriptionSnapshot().orElse(""), isEnglish)),
              formattedPrice,
              tx.getRewardTypeSnapshot()
                  .map(rt -> localizeRewardType(rt, tx.getTransactionType(), isEnglish, isProductivity))
                  .orElse(""),
              tx.getRewardCategorySnapshot()
                  .map(cat -> localizeRewardCategory(cat, isEnglish))
                  .orElse(""),
              tx.getDurationMinutesSnapshot()
                  .map(String::valueOf)
                  .orElse(""),
              formattedDebtPrincipal,
              formattedDebtInterest,
              formattedDebtRemaining,
              formattedCreatedAt,
              effortLabel,
              checklistLabel
          );
          writtenRows++;
        }

        printer.flush();

        if ((maxRows > 0 && writtenRows >= maxRows) || batch.size() < safeBatchSize) {
          break;
        }
        TransactionHistory last = batch.get(batch.size() - 1);
        batch = cursorBatchProvider.apply(last);
      }
    } catch (Exception e) {
      throw new RuntimeException("Erro ao gerar a exportação CSV do extrato.", e);
    }
  }

  private static String[] buildHeaders(boolean isEnglish, boolean isProductivity) {
    if (isEnglish) {
      return isProductivity
          ? new String[]{"Name", "Credits", "Points", "Type", "Complexity", "List", "Tags", "Description", "Original Price", "Reward Type", "Category", "Duration (min)", "Base Amount", "Surcharge", "Remaining Balance", "Date", "Effort", "Checklist Completed"}
          : new String[]{"Name", "Coins", "XP", "Type", "Difficulty", "List", "Tags", "Description", "Original Price", "Reward Type", "Category", "Duration (min)", "Base Amount", "Interest", "Remaining Balance", "Date", "Effort", "Checklist Completed"};
    }
    return isProductivity
        ? new String[]{"Nome", "Créditos", "Pontos", "Tipo", "Complexidade", "Lista", "Tags", "Descrição", "Preço Original", "Tipo de Recompensa", "Categoria", "Duração (min)", "Valor Base", "Acréscimo", "Saldo Restante", "Data", "Esforço", "Checklist Completo"}
        : new String[]{"Nome", "Moedas", "XP", "Tipo", "Dificuldade", "Lista", "Tags", "Descrição", "Preço Original", "Tipo de Recompensa", "Categoria", "Duração (min)", "Valor Base", "Juros", "Saldo Restante", "Data", "Esforço", "Checklist Completo"};
  }

  private static String localizeNameSnapshot(
      String name, TransactionType type, boolean isEnglish, boolean isProductivity) {
    if (name == null || name.isBlank()) {
      return "";
    }
    if (type == TransactionType.MYSTERY_BOX_OPENED && name.startsWith("Caixa Aberta: ")) {
      String inner = name.substring("Caixa Aberta: ".length());
      String prefix = isEnglish
          ? (isProductivity ? "Pack Opened: " : "Mystery Box Opened: ")
          : (isProductivity ? "Pacote Aberto: " : "Caixa Aberta: ");
      return prefix + inner;
    }
    if (type == TransactionType.BAD_HABIT_PENALTY && name.startsWith("Penalidade de hábito: ")) {
      String inner = name.substring("Penalidade de hábito: ".length());
      String prefix = isEnglish
          ? (isProductivity ? "Negative habit: " : "Bad habit penalty: ")
          : (isProductivity ? "Hábito negativo: " : "Penalidade de hábito: ");
      return prefix + inner;
    }
    if (type == TransactionType.TASK_FAILED && name.startsWith("Falhou no prazo: ")) {
      String inner = name.substring("Falhou no prazo: ".length());
      String prefix = isEnglish
          ? (isProductivity ? "Missed deadline: " : "Failed deadline: ")
          : (isProductivity ? "Prazo não cumprido: " : "Falhou no prazo: ");
      return prefix + inner;
    }
    if (type == TransactionType.TASK_FAILED && name.startsWith("Falhou: ")) {
      String inner = name.substring("Falhou: ".length());
      String prefix = isEnglish
          ? (isProductivity ? "Missed: " : "Failed: ")
          : (isProductivity ? "Não cumprida: " : "Falhou: ");
      return prefix + inner;
    }
    if (type == TransactionType.FOCUS_COMPLETED && "Sessão de Foco Livre".equals(name)) {
      return isEnglish ? "Free Focus Session" : "Sessão de Foco Livre";
    }
    if (type == TransactionType.STREAK_RECOVERED
        && name.startsWith("Proteção de Ofensiva (")
        && name.endsWith(" dias)")) {
      String days = name.substring("Proteção de Ofensiva (".length(), name.length() - " dias)".length());
      return isEnglish
          ? "Streak Protection (" + days + " days)"
          : "Proteção de Ofensiva (" + days + " dias)";
    }
    return name;
  }

  private static String localizeDescriptionSnapshot(String description, boolean isEnglish) {
    if (description == null || description.isBlank()) {
      return "";
    }
    if (description.startsWith("ARTIFACT_DROP:")) {
      String code = description.substring("ARTIFACT_DROP:".length()).trim();
      return isEnglish ? "Bonus relic unlocked: " + code : "Relíquia bônus desbloqueada: " + code;
    }
    if (isEnglish && description.startsWith("Dia protegido: ")) {
      Matcher matcher = PROTECTED_DAY_PATTERN.matcher(description.trim());
      if (matcher.matches()) {
        String date = matcher.group(1);
        String days = matcher.group(2);
        String unit = "1".equals(days) ? " day" : " days";
        return "Protected day: " + date + " • Streak restored to " + days + unit;
      }
    }
    return description;
  }

  private static DateTimeFormatter buildDateTimeFormatter(boolean isEnglish, String dateFormat, String timeFormat) {
    String datePattern = "MM/DD/YYYY".equalsIgnoreCase(dateFormat)
        ? "MM/dd/yyyy"
        : ("YYYY-MM-DD".equalsIgnoreCase(dateFormat)
            ? "yyyy-MM-dd"
            : ("DD/MM/YYYY".equalsIgnoreCase(dateFormat)
                ? "dd/MM/yyyy"
                : (isEnglish ? "MM/dd/yyyy" : "dd/MM/yyyy")));

    String timePattern = "12h".equalsIgnoreCase(timeFormat) ? "hh:mm:ss a" : "HH:mm:ss";
    Locale fmtLocale = isEnglish ? Locale.US : Locale.forLanguageTag("pt-BR");
    return DateTimeFormatter.ofPattern(datePattern + " " + timePattern, fmtLocale);
  }

  private static DecimalFormat buildDecimalFormat(boolean isEnglish) {
    DecimalFormatSymbols symbols = new DecimalFormatSymbols(isEnglish ? Locale.US : Locale.forLanguageTag("pt-BR"));
    symbols.setDecimalSeparator(isEnglish ? '.' : ',');
    DecimalFormat df = new DecimalFormat("0.##", symbols);
    df.setGroupingUsed(false);
    return df;
  }

  private static String formatAmount(BigDecimal value, DecimalFormat df) {
    if (value == null) {
      return "0";
    }
    return df.format(value);
  }

  private static String localizeDifficulty(TaskDifficulty difficulty, boolean isEnglish) {
    if (!isEnglish) {
      return difficulty.getDescription();
    }
    return switch (difficulty) {
      case TRIVIAL -> "Trivial";
      case EASY -> "Easy";
      case MEDIUM -> "Medium";
      case HARD -> "Hard";
    };
  }

  private static String localizeRewardType(
      RewardType type, TransactionType txType, boolean isEnglish, boolean isProductivity) {
    if (type == null) {
      return "";
    }
    boolean isDebt = txType == TransactionType.DEBT_PAID;
    if (isEnglish) {
      return switch (type) {
        case TIME_BASED -> isDebt ? "Time-Based" : "Time Coupon";
        case SINGLE_USE -> "Single-Use";
        case MISTERY_BOX -> isProductivity ? "Break Draw" : "Mystery Box";
      };
    }
    return switch (type) {
      case TIME_BASED -> isDebt ? "Por Tempo" : "Cupom de Tempo";
      case SINGLE_USE -> "Uso Único";
      case MISTERY_BOX -> isProductivity ? "Sorteio de Pausa" : "Caixa Misteriosa";
    };
  }

  private static final Map<String, String> REWARD_CATEGORIES_EN = Map.of(
      RewardHistoryCategory.ENTERTAINMENT, "Entertainment",
      RewardHistoryCategory.CONSTRUCTIVE, "Constructive",
      RewardHistoryCategory.HOBBIES, "Hobbies",
      RewardHistoryCategory.DEVELOPMENT, "Development",
      RewardHistoryCategory.WELLNESS, "Wellness",
      RewardHistoryCategory.SHOPPING, "Shopping",
      RewardHistoryCategory.LUCK, "Luck");

  private static final Map<String, String> REWARD_CATEGORIES_PT = Map.of(
      RewardHistoryCategory.ENTERTAINMENT, "Entretenimento",
      RewardHistoryCategory.CONSTRUCTIVE, "Construtivo",
      RewardHistoryCategory.HOBBIES, "Hobbies",
      RewardHistoryCategory.DEVELOPMENT, "Desenvolvimento",
      RewardHistoryCategory.WELLNESS, "Bem-estar",
      RewardHistoryCategory.SHOPPING, "Compras",
      RewardHistoryCategory.LUCK, "Sorte");

  private static String localizeRewardCategory(String category, boolean isEnglish) {
    if (category == null || category.isBlank()) {
      return "";
    }
    String upper = category.trim().toUpperCase(Locale.ROOT);
    Map<String, String> labels = isEnglish ? REWARD_CATEGORIES_EN : REWARD_CATEGORIES_PT;
    String localized = labels.get(upper);
    return localized != null ? localized : sanitizeCsvCell(category);
  }

  private static String localizeTransactionType(TransactionType type, boolean isEnglish, boolean isProductivity) {
    if (type == null) {
      return "";
    }
    if (!isEnglish) {
      if (isProductivity) {
        return switch (type) {
          case HABIT_COMPLETED -> "Hábito Concluído";
          case DAILY_COMPLETED -> "Rotina Concluída";
          case TODO_COMPLETED -> "Afazer Concluído";
          case TASK_COMPLETED -> "Tarefa Concluída";
          case TASK_FAILED -> "Rotina Não Cumprida";
          case BAD_HABIT_PENALTY -> "Hábito Negativo";
          case REWARD_BOUGHT -> "Recompensa Resgatada";
          case DEBT_PAID -> "Pendência Quitada";
          case ITEM_CONSUMED -> "Item Utilizado";
          case ITEM_DISCARDED -> "Item Descartado";
          case MYSTERY_BOX_OPENED -> "Pacote Aberto";
          case FOCUS_COMPLETED -> "Sessão de Foco";
          case MANUAL_ADJUSTMENT -> "Ajuste Manual";
          case STREAK_RECOVERED -> "Ofensiva Recuperada";
        };
      }
      return type.getDescription();
    }
    return switch (type) {
      case HABIT_COMPLETED -> "Habit Completed";
      case DAILY_COMPLETED -> isProductivity ? "Routine Completed" : "Daily Completed";
      case TODO_COMPLETED -> "To-Do Completed";
      case TASK_COMPLETED -> "Task Completed";
      case TASK_FAILED -> isProductivity ? "Routine Missed" : "Task Failed";
      case BAD_HABIT_PENALTY -> isProductivity ? "Negative Habit" : "Bad Habit Penalty";
      case REWARD_BOUGHT -> "Reward Redeemed";
      case DEBT_PAID -> "Debt Paid";
      case ITEM_CONSUMED -> "Item Used";
      case ITEM_DISCARDED -> "Item Discarded";
      case MYSTERY_BOX_OPENED -> isProductivity ? "Pack Opened" : "Mystery Box Opened";
      case FOCUS_COMPLETED -> "Focus Session";
      case MANUAL_ADJUSTMENT -> "Manual Adjustment";
      case STREAK_RECOVERED -> "Streak Recovered";
    };
  }

  static String sanitizeCsvCell(String value) {
    if (value == null || value.isEmpty()) {
      return "";
    }
    // Normaliza CR/CRLF isolado e neutraliza fórmulas no início (mesmo precedidas por espaços/tabs) e em cada linha
    String normalized = value.replace("\r\n", "\n").replace('\r', '\n');
    String[] lines = normalized.split("\n", -1);
    StringBuilder sb = new StringBuilder(normalized.length() + 4);
    for (int i = 0; i < lines.length; i++) {
      if (i > 0) {
        sb.append('\n');
      }
      String line = lines[i];
      if (startsWithFormulaTrigger(line)) {
        sb.append('\'').append(line);
      } else {
        sb.append(line);
      }
    }
    return sb.toString();
  }

  private static boolean startsWithFormulaTrigger(String line) {
    if (line == null || line.isEmpty()) {
      return false;
    }
    char first = line.charAt(0);
    if (first == '\t' || first == '\r') {
      return true;
    }
    int idx = 0;
    while (idx < line.length()) {
      char ch = line.charAt(idx);
      if (ch == ' ' || ch == '\t' || ch == '\r') {
        idx++;
        continue;
      }
      return ch == '=' || ch == '+' || ch == '-' || ch == '@' || ch == '|';
    }
    return false;
  }
}
