package com.habitparty.adapters.out.persistence.entities;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

import com.habitparty.core.domain.enums.FocusRecordType;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "focus_records")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@ToString(onlyExplicitlyIncluded = true)
public class FocusRecordJpaEntity extends BaseUuidJpaEntity {

  @Id
  @ToString.Include
  @Column(name = "focus_record_id", updatable = false, nullable = false)
  private UUID id;

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Column(name = "focus_activity_id")
  private UUID focusActivityId;

  @Column(name = "inventory_item_id")
  private UUID inventoryItemId;

  @Column(name = "reward_queue_item_id")
  private UUID rewardQueueItemId;

  @Column(name = "queue_item_title_snapshot", length = 120)
  private String queueItemTitleSnapshot;

  @Column(name = "task_id")
  private UUID taskId;

  @Column(name = "task_name_snapshot", length = 255)
  private String taskNameSnapshot;

  @Column(name = "notes", length = 500)
  private String notes;

  @Column(name = "start_time", nullable = false)
  private LocalDateTime startTime;

  @Column(name = "end_time", nullable = false)
  private LocalDateTime endTime;

  @Enumerated(EnumType.STRING)
  @Column(name = "record_type")
  private FocusRecordType recordType;

  @Column(name = "completed_pomos")
  private Integer completedPomos;

  @Column(name = "pomo_target_minutes")
  private Integer pomoTargetMinutes;

  @Column(name = "duration_minutes", nullable = false)
  private int durationMinutes;

  @Column(name = "xp_earned")
  private Integer xpEarned;

  @Column(name = "coins_earned", precision = 10, scale = 2)
  private BigDecimal coinsEarned;

  @Builder.Default
  @Column(name = "reward_locked", nullable = false, columnDefinition = "boolean default false")
  private boolean rewardLocked = false;

  @Builder.Default
  @Column(name = "task_link_locked", nullable = false, columnDefinition = "boolean default false")
  private boolean taskLinkLocked = false;
}
