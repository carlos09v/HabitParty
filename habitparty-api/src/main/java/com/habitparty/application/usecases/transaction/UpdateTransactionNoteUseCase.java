package com.habitparty.application.usecases.transaction;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class UpdateTransactionNoteUseCase {
  public static final int MAX_NOTE_LENGTH = 500;

  private final TransactionHistoryRepository transactionHistoryPort;
  private final FocusRecordRepository focusRecordPort;

  @Autowired
  public UpdateTransactionNoteUseCase(
      TransactionHistoryRepository transactionHistoryPort,
      FocusRecordRepository focusRecordPort) {
    this.transactionHistoryPort = transactionHistoryPort;
    this.focusRecordPort = focusRecordPort;
  }

  public UpdateTransactionNoteUseCase(TransactionHistoryRepository transactionHistoryPort) {
    this(transactionHistoryPort, null);
  }

  @Transactional
  public String execute(UUID transactionId, String rawNote, UUID userId) {
    TransactionHistory tx = transactionHistoryPort.findByIdAndUserId(transactionId, userId)
        .orElseThrow(() -> new ResourceNotFoundException("Transação não encontrada no histórico."));

    if (!tx.isNoteEditable()) {
      if (tx.isReversed()) {
        throw new DomainValidationException("Não é possível editar a descrição de uma transação estornada.");
      }
      throw new DomainValidationException("Não é possível editar a descrição de um registro automático de relíquia bônus.");
    }

    String normalizedNote = normalizeNote(rawNote);
    int updated = transactionHistoryPort.updateDescriptionSnapshotByIdAndUserId(
        tx.getId(), userId, normalizedNote);
    if (updated == 0) {
      throw new DomainValidationException("Não foi possível atualizar a descrição desta transação.");
    }

    if (tx.getTransactionType() == TransactionType.FOCUS_COMPLETED
        && tx.getReferenceId().isPresent()
        && focusRecordPort != null) {
      focusRecordPort.findById(tx.getReferenceId().get())
          .filter(record -> Objects.equals(record.getUserId(), userId))
          .ifPresent(record -> {
            record.updateNotes(normalizedNote);
            focusRecordPort.save(record);
          });
    } else if (tx.getTransactionType() == TransactionType.ITEM_CONSUMED
        && tx.getRewardTypeSnapshot().orElse(null) == RewardType.TIME_BASED
        && tx.getReferenceId().isPresent()
        && focusRecordPort != null) {
      List<FocusRecord> records = focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(
          tx.getReferenceId().get());
      if (records != null && records.size() == 1) {
        FocusRecord single = records.get(0);
        if (single != null && Objects.equals(single.getUserId(), userId)) {
          single.updateNotes(normalizedNote);
          focusRecordPort.save(single);
        }
      }
    }

    return normalizedNote;
  }

  private static String normalizeNote(String rawNote) {
    if (rawNote == null) {
      return null;
    }
    String trimmed = rawNote.trim();
    if (trimmed.isEmpty()) {
      return null;
    }
    if (trimmed.length() > MAX_NOTE_LENGTH) {
      throw new DomainValidationException("A anotação deve ter no máximo 500 caracteres.");
    }
    return trimmed;
  }
}
