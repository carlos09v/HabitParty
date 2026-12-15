package com.habitparty.adapters.out.persistence.entities;

import java.time.LocalDateTime;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "reward_queue_items")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@ToString(onlyExplicitlyIncluded = true)
public class RewardQueueItemJpaEntity extends BaseUuidJpaEntity {

  @Id
  @ToString.Include
  @Column(name = "reward_queue_item_id")
  private UUID id;

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Column(name = "reward_id", nullable = false)
  private UUID rewardId;

  @ToString.Include
  @Column(name = "title", nullable = false, length = 120)
  private String title;

  @Column(name = "url", length = 500)
  private String url;

  @Builder.Default
  @Column(name = "completed", nullable = false, columnDefinition = "boolean default false")
  private boolean completed = false;

  @Builder.Default
  @Column(name = "track_time", nullable = false, columnDefinition = "boolean default false")
  private boolean trackTime = false;

  @Column(name = "completed_at")
  private LocalDateTime completedAt;

  @Builder.Default
  @Column(name = "order_index", nullable = false)
  private int orderIndex = 0;

  @Column(name = "created_at", nullable = false, updatable = false)
  private LocalDateTime createdAt;

  @PrePersist
  void ensureCreatedAt() {
    if (this.createdAt == null) {
      this.createdAt = LocalDateTime.now();
    }
  }
}
