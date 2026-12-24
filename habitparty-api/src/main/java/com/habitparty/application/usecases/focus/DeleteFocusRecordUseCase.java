package com.habitparty.application.usecases.focus;

import java.time.Clock;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;


@Service
public class DeleteFocusRecordUseCase {
    private final FocusRecordRepository port;
    private final InventoryItemRepository inventoryItemPort;
    private final TransactionHistoryRepository transactionPort;
    private TaskRepository taskPort;
    private UserRepository userPort;
    private Clock clock = Clock.systemUTC();

    public DeleteFocusRecordUseCase(FocusRecordRepository port, InventoryItemRepository inventoryItemPort,
            TransactionHistoryRepository transactionPort) {
        this.port = port;
        this.inventoryItemPort = inventoryItemPort;
        this.transactionPort = transactionPort;
    }

    @Autowired(required = false)
    public void setClock(Clock clock) {
        this.clock = clock != null ? clock : Clock.systemUTC();
    }

    @Autowired(required = false)
    public void setTaskPort(TaskRepository taskPort) {
        this.taskPort = taskPort;
    }

    @Autowired(required = false)
    public void setUserPort(UserRepository userPort) {
        this.userPort = userPort;
    }

    @Transactional
    public void execute(UUID userIdLogado, UUID recordId) {
        execute(userIdLogado, recordId, false);
    }

    /**
     * @param deleteHistory quando verdadeiro, remove também o registro FOCUS_COMPLETED desta sessão no Histórico.
     */
    @Transactional
    public void execute(UUID userIdLogado, UUID recordId, boolean deleteHistory) {
        execute(userIdLogado, recordId, deleteHistory, false);
    }

    /**
     * @param deleteHistory quando verdadeiro, remove também o registro FOCUS_COMPLETED desta sessão no Histórico.
     * @param confirmPartialReversal quando verdadeiro, autoriza o estorno parcial mesmo sem moedas/XP suficientes.
     */
    @Transactional
    public void execute(UUID userIdLogado, UUID recordId, boolean deleteHistory, boolean confirmPartialReversal) {
    // Lock pessimista na ordem canônica User -> FocusRecord antes de validar estado/limites
    if (userPort != null) {
      userPort.findByIdForUpdate(userIdLogado)
          .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
    }
    FocusRecord record = port.findById(recordId)
        .orElseThrow(() -> new ResourceNotFoundException("Registro não encontrado."));
    record.validateOwnership(userIdLogado);

        if (record.isTaskLinkLocked()) {
            throw new DomainValidationException(
                "Não é possível excluir uma sessão de foco que já foi utilizada para elevar o esforço de uma tarefa concluída.");
        }

        FocusRecordReversalSupport.assertFullReversalOrConfirmed(
            userIdLogado,
            List.of(record),
            userPort,
            confirmPartialReversal);

        FocusRecordReversalSupport.revertDeletedRecords(
            userIdLogado,
            List.of(record),
            port,
            userPort,
            inventoryItemPort,
            taskPort,
            transactionPort,
            clock);

        if (record.getInventoryItemId().isEmpty()) {
            if (deleteHistory) {
                transactionPort.deleteAllByReferenceIdAndUserId(recordId, userIdLogado);
            } else {
                // Como o estorno econômico da sessão produtiva sempre ocorre na exclusão do registro,
                // remove também a transação FOCUS_COMPLETED para evitar ganhos fantasmas no Histórico.
                transactionPort.deleteAllByReferenceIdAndUserIdAndType(
                    recordId, userIdLogado, TransactionType.FOCUS_COMPLETED);
            }
        }

        port.deleteById(recordId);

        if (record.getInventoryItemId().isPresent() && inventoryItemPort != null) {
            UUID itemId = record.getInventoryItemId().get();
            inventoryItemPort.findById(itemId).ifPresent(item -> {
                if (item.getStatus() == com.habitparty.core.domain.enums.InventoryItemStatus.CONSUMED) {
                    FocusRecordSupport.syncConsumedItemDescriptionSnapshot(
                        userIdLogado, itemId, item, null, port, transactionPort);
                }
            });
        }
    }
}
