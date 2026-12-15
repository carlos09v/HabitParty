package com.habitparty.adapters.out.export;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.StringWriter;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.habitparty.adapters.in.web.dtos.response.TransactionHistoryResponseDTO;
import com.habitparty.application.ports.TransactionCsvExporterPort;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;

class CsvTransactionExporterAdapterTest {

  @Test
  @DisplayName("CSV e DTO de histórico devem converter createdAt para o fuso horário do usuário")
  void convertsTransactionTimestampToUserTimezoneInCsvAndDto() {
    CsvTransactionExporterAdapter adapter = new CsvTransactionExporterAdapter();
    ZoneId tokyoZone = ZoneId.of("Asia/Tokyo");

    // 2026-11-13 23:00:00 no fuso local do servidor -> convertido para Asia/Tokyo (+09:00)
    LocalDateTime serverCreatedAt = LocalDateTime.of(2026, 11, 13, 23, 0, 0);
    LocalDateTime expectedTokyoTime = serverCreatedAt
        .atZone(ZoneId.systemDefault())
        .withZoneSameInstant(tokyoZone)
        .toLocalDateTime();
    String expectedFormatted = String.format(
        "%02d/%02d/%04d %02d:%02d:%02d",
        expectedTokyoTime.getDayOfMonth(),
        expectedTokyoTime.getMonthValue(),
        expectedTokyoTime.getYear(),
        expectedTokyoTime.getHour(),
        expectedTokyoTime.getMinute(),
        expectedTokyoTime.getSecond());

    TransactionHistory tx = new TransactionHistory(
        UUID.randomUUID(),
        UUID.randomUUID(),
        UUID.randomUUID(),
        new BigDecimal("2.50"),
        15,
        null,
        TransactionType.TASK_COMPLETED,
        "Ler livro",
        null,
        null,
        null,
        null,
        null,
        serverCreatedAt);

    StringWriter writer = new StringWriter();
    adapter.exportTransactionsKeyset(
        (cursorCreatedAt, cursorId) -> cursorId == null ? List.of(tx) : List.of(),
        500,
        TransactionCsvExporterPort.CsvExportOptions.defaults(tokyoZone),
        writer,
        null);

    String csv = writer.toString();
    assertTrue(csv.contains(expectedFormatted), () -> "CSV esperado com horário convertido: " + expectedFormatted + "\nObtido:\n" + csv);

    TransactionHistoryResponseDTO dto = TransactionHistoryResponseDTO.fromDomain(tx, tokyoZone);
    assertEquals(OffsetDateTime.of(expectedTokyoTime, ZoneOffset.ofHours(9)), dto.createdAt());
  }

  @Test
  @DisplayName("CSV deve exportar transações DEBT_PAID com a descrição Dívida Paga e filtro SHOPPING deve incluí-las")
  void exportsDebtPaidDescriptionInCsvAndIncludesInShoppingTab() {
    CsvTransactionExporterAdapter adapter = new CsvTransactionExporterAdapter();
    TransactionHistory debtTx = new TransactionHistory(
        UUID.randomUUID(),
        UUID.randomUUID(),
        UUID.randomUUID(),
        new BigDecimal("-12.00"),
        0,
        new BigDecimal("12.00"),
        TransactionType.DEBT_PAID,
        "Tocar violão",
        "music",
        null,
        null,
        List.of(),
        LocalDateTime.of(2026, 11, 21, 10, 0, 0));

    StringWriter writer = new StringWriter();
    adapter.exportTransactionsKeyset(
        (cursorCreatedAt, cursorId) -> cursorId == null ? List.of(debtTx) : List.of(),
        500,
        TransactionCsvExporterPort.CsvExportOptions.defaults(ZoneId.of("UTC")),
        writer,
        null);

    String csv = writer.toString();
    assertTrue(csv.contains("Dívida Paga"), () -> "Esperado 'Dívida Paga' no CSV:\n" + csv);
    assertTrue(com.habitparty.application.usecases.transaction.ListUserTransactionsUseCase
        .resolveTypesForTab("SHOPPING")
        .containsAll(List.of(TransactionType.REWARD_BOUGHT, TransactionType.DEBT_PAID)));
  }

  @Test
  @DisplayName("CSV deve respeitar o teto maxRows e converter datas usando storageZone configurado")
  void respectsMaxRowsSafetyCapAndStorageZone() {
    CsvTransactionExporterAdapter adapter = new CsvTransactionExporterAdapter();
    TransactionHistory tx1 = new TransactionHistory(
        UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
        new BigDecimal("1.00"), 5, null, TransactionType.TASK_COMPLETED,
        "Item 1", null, null, null, null, null, LocalDateTime.of(2026, 11, 21, 12, 0, 0));
    TransactionHistory tx2 = new TransactionHistory(
        UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
        new BigDecimal("2.00"), 10, null, TransactionType.TASK_COMPLETED,
        "Item 2", null, null, null, null, null, LocalDateTime.of(2026, 11, 21, 13, 0, 0));

    StringWriter writer = new StringWriter();
    var options = new TransactionCsvExporterPort.CsvExportOptions(
        ZoneId.of("America/Sao_Paulo"),
        java.util.Locale.forLanguageTag("pt-BR"),
        com.habitparty.core.domain.enums.UserExperienceMode.GAMIFIED,
        "DD/MM/YYYY",
        "24h",
        ZoneId.of("UTC"),
        1);

    adapter.exportTransactionsKeyset(
        (cursorCreatedAt, cursorId) -> cursorId == null ? List.of(tx1, tx2) : List.of(),
        2,
        options,
        writer,
        null);

    String csv = writer.toString();
    assertTrue(csv.contains("Item 1"));
    assertTrue(csv.contains("21/11/2026 09:00:00"), () -> "Esperado 09:00:00 (UTC->Sao_Paulo):\n" + csv);
    assertTrue(!csv.contains("Item 2"), () -> "Não deveria exceder maxRows=1:\n" + csv);
  }

  @Test
  @DisplayName("CSV deve incluir colunas localizadas de Tipo de Recompensa, Categoria e Duração (min)")
  void exportsRewardTypeCategoryAndDurationColumns() {
    CsvTransactionExporterAdapter adapter = new CsvTransactionExporterAdapter();
    TransactionHistory debtTx = new TransactionHistory(
        UUID.randomUUID(),
        UUID.randomUUID(),
        UUID.randomUUID(),
        new BigDecimal("-60.00"),
        0,
        new BigDecimal("60.00"),
        TransactionType.DEBT_PAID,
        "Assistir Série",
        "tv",
        null,
        null,
        List.of(),
        null,
        null,
        null,
        null,
        RewardType.TIME_BASED,
        "CONSTRUCTIVE",
        150,
        LocalDateTime.of(2026, 11, 27, 15, 0, 0));

    TransactionHistory couponTx = new TransactionHistory(
        UUID.randomUUID(),
        UUID.randomUUID(),
        UUID.randomUUID(),
        new BigDecimal("-10.00"),
        0,
        new BigDecimal("10.00"),
        TransactionType.REWARD_BOUGHT,
        "YouTube",
        "tv",
        null,
        null,
        List.of(),
        null,
        null,
        null,
        null,
        RewardType.TIME_BASED,
        "ENTERTAINMENT",
        30,
        LocalDateTime.of(2026, 11, 27, 14, 0, 0));
    TransactionHistory singleUseTx = new TransactionHistory(
        UUID.randomUUID(),
        UUID.randomUUID(),
        UUID.randomUUID(),
        new BigDecimal("-15.00"),
        0,
        new BigDecimal("15.00"),
        TransactionType.REWARD_BOUGHT,
        "Café Especial",
        "coffee",
        null,
        null,
        List.of(),
        null,
        null,
        null,
        null,
        RewardType.SINGLE_USE,
        "SHOPPING",
        null,
        LocalDateTime.of(2026, 11, 27, 13, 0, 0));

    StringWriter ptWriter = new StringWriter();
    adapter.exportTransactionsKeyset(
        (cursorCreatedAt, cursorId) -> cursorId == null ? List.of(debtTx, couponTx, singleUseTx) : List.of(),
        500,
        TransactionCsvExporterPort.CsvExportOptions.defaults(ZoneId.of("UTC")),
        ptWriter,
        null);
    String ptCsv = ptWriter.toString();
    assertTrue(ptCsv.contains("Tipo de Recompensa;Categoria;Duração (min)"));
    assertTrue(ptCsv.contains("Por Tempo;Construtivo;150"));
    assertTrue(ptCsv.contains("Cupom de Tempo;Entretenimento;30"));
    assertTrue(ptCsv.contains("Uso Único;Compras;"));

    StringWriter enWriter = new StringWriter();
    adapter.exportTransactionsKeyset(
        (cursorCreatedAt, cursorId) -> cursorId == null ? List.of(debtTx, couponTx, singleUseTx) : List.of(),
        500,
        new TransactionCsvExporterPort.CsvExportOptions(
            ZoneId.of("UTC"),
            java.util.Locale.US,
            com.habitparty.core.domain.enums.UserExperienceMode.PRODUCTIVITY,
            "MM/DD/YYYY",
            "24h",
            ZoneId.of("UTC"),
            500),
        enWriter,
        null);
    String enCsv = enWriter.toString();
    assertTrue(enCsv.contains("Reward Type,Category,Duration (min)"));
    assertTrue(enCsv.contains("Time-Based,Constructive,150"));
    assertTrue(enCsv.contains("Time Coupon,Entertainment,30"));
    assertTrue(enCsv.contains("Single-Use,Shopping,"));
  }

  @Test
  @DisplayName("CSV e DTO de histórico devem expor Valor Base e Juros de dívidas quitadas")
  void exportsDebtPrincipalAndInterestSnapshotsInCsvAndDto() {
    CsvTransactionExporterAdapter adapter = new CsvTransactionExporterAdapter();
    TransactionHistory debtWithInterest = new TransactionHistory(
        UUID.randomUUID(),
        UUID.randomUUID(),
        UUID.randomUUID(),
        new BigDecimal("-14.40"),
        0,
        new BigDecimal("14.40"),
        TransactionType.DEBT_PAID,
        "YouTube Extra",
        "tv",
        null,
        null,
        List.of(),
        null,
        null,
        null,
        null,
        RewardType.TIME_BASED,
        "ENTERTAINMENT",
        30,
        new BigDecimal("12.00"),
        new BigDecimal("2.40"),
        new BigDecimal("40.00"),
        LocalDateTime.of(2026, 11, 27, 15, 0, 0));

    TransactionHistoryResponseDTO dto = TransactionHistoryResponseDTO.fromDomain(debtWithInterest, ZoneId.of("UTC"));
    assertEquals(new BigDecimal("12.00"), dto.debtPrincipalSnapshot());
    assertEquals(new BigDecimal("2.40"), dto.debtInterestSnapshot());
    assertEquals(new BigDecimal("40.00"), dto.debtRemainingSnapshot());

    StringWriter ptWriter = new StringWriter();
    adapter.exportTransactionsKeyset(
        (cursorCreatedAt, cursorId) -> cursorId == null ? List.of(debtWithInterest) : List.of(),
        500,
        TransactionCsvExporterPort.CsvExportOptions.defaults(ZoneId.of("UTC")),
        ptWriter,
        null);
    String ptCsv = ptWriter.toString();
    assertTrue(ptCsv.contains("Valor Base;Juros;Saldo Restante;Data"));
    assertTrue(ptCsv.contains(";12;2,4;40;"));
  }

  @Test
  @DisplayName("CSV deve zerar impacto líquido de moedas e XP em transações estornadas mantendo rótulo (Estornado) e Preço Original")
  void exportsReversedTransactionsWithZeroNetCoinsAndXp() {
    CsvTransactionExporterAdapter adapter = new CsvTransactionExporterAdapter();
    TransactionHistory reversedPurchase = new TransactionHistory(
        UUID.randomUUID(),
        UUID.randomUUID(),
        UUID.randomUUID(),
        new BigDecimal("-25.00"),
        0,
        new BigDecimal("25.00"),
        TransactionType.REWARD_BOUGHT,
        "Jogo",
        "gamepad",
        null,
        null,
        List.of(),
        null,
        null,
        null,
        null,
        RewardType.SINGLE_USE,
        "ENTERTAINMENT",
        null,
        null,
        null,
        null,
        LocalDateTime.of(2026, 12, 1, 14, 0, 0),
        null,
        LocalDateTime.of(2026, 12, 1, 15, 0, 0));

    StringWriter ptWriter = new StringWriter();
    adapter.exportTransactionsKeyset(
        (cursorCreatedAt, cursorId) -> cursorId == null ? List.of(reversedPurchase) : List.of(),
        500,
        TransactionCsvExporterPort.CsvExportOptions.defaults(ZoneId.of("UTC")),
        ptWriter,
        null);
    String ptCsv = ptWriter.toString();
    assertTrue(ptCsv.contains("Jogo;0;0;Gasto da loja (Estornado);"), () -> "CSV inesperado:\n" + ptCsv);
    assertTrue(ptCsv.contains(";25;Uso Único;"));
  }

  @Test
  @DisplayName("CSV deve localizar prefixos legados em PT-BR e exportar esforço/checklist e relíquia bônus")
  void localizesLegacyPtPrefixesAndExportsEffortChecklistAndArtifactDrop() {
    CsvTransactionExporterAdapter adapter = new CsvTransactionExporterAdapter();
    TransactionHistory taskTx = TransactionHistory.builder()
        .userId(UUID.randomUUID())
        .referenceId(UUID.randomUUID())
        .goldAmount(new BigDecimal("12.00"))
        .xpAmount(30)
        .transactionType(TransactionType.TODO_COMPLETED)
        .nameSnapshot("Estudar SQL")
        .effortUnitsSnapshot(3)
        .checklistCompletedSnapshot(true)
        .createdAt(LocalDateTime.of(2026, 12, 1, 14, 0, 0))
        .build();
    TransactionHistory boxTx = TransactionHistory.builder()
        .userId(UUID.randomUUID())
        .referenceId(UUID.randomUUID())
        .goldAmount(BigDecimal.ZERO)
        .xpAmount(0)
        .priceSnapshot(new BigDecimal("50.00"))
        .transactionType(TransactionType.MYSTERY_BOX_OPENED)
        .nameSnapshot("Caixa Aberta: Voucher 1h")
        .descriptionSnapshot("ARTIFACT_DROP:QUARTZ_HOURGLASS")
        .rewardTypeSnapshot(RewardType.TIME_BASED)
        .durationMinutesSnapshot(60)
        .createdAt(LocalDateTime.of(2026, 12, 1, 15, 0, 0))
        .build();

    StringWriter enWriter = new StringWriter();
    adapter.exportTransactionsByLastItem(
        last -> last == null ? List.of(taskTx, boxTx) : List.of(),
        500,
        new TransactionCsvExporterPort.CsvExportOptions(
            ZoneId.of("UTC"),
            java.util.Locale.US,
            com.habitparty.core.domain.enums.UserExperienceMode.PRODUCTIVITY,
            "MM/DD/YYYY",
            "24h",
            ZoneId.of("UTC"),
            500),
        enWriter,
        null);
    String enCsv = enWriter.toString();
    assertTrue(enCsv.contains("Date,Effort,Checklist Completed"), () -> enCsv);
    assertTrue(enCsv.contains(",3x,Yes"), () -> enCsv);
    assertTrue(enCsv.contains("Pack Opened: Voucher 1h"), () -> enCsv);
    assertTrue(enCsv.contains("Bonus relic unlocked: QUARTZ_HOURGLASS"), () -> enCsv);
    assertTrue(enCsv.contains(",60,"), () -> enCsv);

    TransactionHistory deadlineTx = TransactionHistory.builder()
        .userId(UUID.randomUUID())
        .referenceId(UUID.randomUUID())
        .goldAmount(new BigDecimal("-5.00"))
        .xpAmount(-10)
        .transactionType(TransactionType.TASK_FAILED)
        .nameSnapshot("Falhou no prazo: Entregar relatório")
        .createdAt(LocalDateTime.of(2026, 12, 1, 16, 0, 0))
        .build();
    TransactionHistory protectedDayTx = TransactionHistory.builder()
        .userId(UUID.randomUUID())
        .goldAmount(new BigDecimal("-10.00"))
        .xpAmount(0)
        .transactionType(TransactionType.STREAK_RECOVERED)
        .nameSnapshot("Proteção de Ofensiva (1 dias)")
        .descriptionSnapshot("Dia protegido: 01/12/2026 • Ofensiva restaurada para 1 dia")
        .createdAt(LocalDateTime.of(2026, 12, 1, 17, 0, 0))
        .build();
    TransactionHistory customDayNoteTx = TransactionHistory.builder()
        .userId(UUID.randomUUID())
        .goldAmount(new BigDecimal("-10.00"))
        .xpAmount(0)
        .transactionType(TransactionType.STREAK_RECOVERED)
        .nameSnapshot("Proteção de Ofensiva (3 dias)")
        .descriptionSnapshot("Dia protegido: diário")
        .createdAt(LocalDateTime.of(2026, 12, 1, 18, 0, 0))
        .build();

    StringWriter ptProdWriter = new StringWriter();
    adapter.exportTransactionsByLastItem(
        last -> last == null ? List.of(deadlineTx) : List.of(),
        500,
        new TransactionCsvExporterPort.CsvExportOptions(
            ZoneId.of("UTC"),
            java.util.Locale.forLanguageTag("pt-BR"),
            com.habitparty.core.domain.enums.UserExperienceMode.PRODUCTIVITY,
            "DD/MM/YYYY",
            "24h",
            ZoneId.of("UTC"),
            500),
        ptProdWriter,
        null);
    assertTrue(ptProdWriter.toString().contains("Prazo não cumprido: Entregar relatório"), ptProdWriter::toString);

    StringWriter enStreakWriter = new StringWriter();
    adapter.exportTransactionsByLastItem(
        last -> last == null ? List.of(protectedDayTx, customDayNoteTx) : List.of(),
        500,
        new TransactionCsvExporterPort.CsvExportOptions(
            ZoneId.of("UTC"),
            java.util.Locale.US,
            com.habitparty.core.domain.enums.UserExperienceMode.PRODUCTIVITY,
            "MM/DD/YYYY",
            "24h",
            ZoneId.of("UTC"),
            500),
        enStreakWriter,
        null);
    String enStreakCsv = enStreakWriter.toString();
    assertTrue(enStreakCsv.contains("Protected day: 01/12/2026 • Streak restored to 1 day"), () -> enStreakCsv);
    assertTrue(enStreakCsv.contains("Dia protegido: diário"), () -> enStreakCsv);
  }
}
