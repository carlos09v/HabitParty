package com.habitparty.adapters.out.persistence.mappers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotSame;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

import com.habitparty.adapters.out.persistence.entities.AchievementJpaEntity;
import com.habitparty.adapters.out.persistence.entities.ArtifactJpaEntity;
import com.habitparty.adapters.out.persistence.entities.BoardColumnJpaEntity;
import com.habitparty.adapters.out.persistence.entities.ChecklistItemJpaEntity;
import com.habitparty.adapters.out.persistence.entities.FocusActivityJpaEntity;
import com.habitparty.adapters.out.persistence.entities.FocusRecordJpaEntity;
import com.habitparty.adapters.out.persistence.entities.FriendshipJpaEntity;
import com.habitparty.adapters.out.persistence.entities.InventoryItemJpaEntity;
import com.habitparty.adapters.out.persistence.entities.ProfileHighlightJpaEntity;
import com.habitparty.adapters.out.persistence.entities.RefreshTokenJpaEntity;
import com.habitparty.adapters.out.persistence.entities.RewardJpaEntity;
import com.habitparty.adapters.out.persistence.entities.RewardQueueItemJpaEntity;
import com.habitparty.adapters.out.persistence.entities.SocialNotificationJpaEntity;
import com.habitparty.adapters.out.persistence.entities.TodoJpaEntity;
import com.habitparty.adapters.out.persistence.entities.TransactionHistoryJpaEntity;
import com.habitparty.adapters.out.persistence.entities.UserAchievementJpaEntity;
import com.habitparty.adapters.out.persistence.entities.UserArtifactJpaEntity;
import com.habitparty.adapters.out.persistence.entities.UserTokenJpaEntity;
import com.habitparty.adapters.out.persistence.entities.WorkspaceJpaEntity;
import com.habitparty.adapters.out.persistence.repository.ChecklistItemProjection;
import com.habitparty.core.domain.entities.BoardColumn;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.RefreshToken;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.UserToken;
import com.habitparty.core.domain.entities.Workspace;
import com.habitparty.core.domain.entities.achievement.ProfileHighlight;
import com.habitparty.core.domain.entities.focus.FocusActivity;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;
import com.habitparty.core.domain.entities.social.Friendship;
import com.habitparty.core.domain.entities.social.SocialNotification;
import com.habitparty.core.domain.entities.task.ChecklistItem;
import com.habitparty.core.domain.enums.AchievementCategory;
import com.habitparty.core.domain.enums.AchievementRarity;
import com.habitparty.core.domain.enums.ArtifactSourceType;
import com.habitparty.core.domain.enums.FocusRecordType;
import com.habitparty.core.domain.enums.FriendshipStatus;
import com.habitparty.core.domain.enums.HighlightType;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.SocialNotificationType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserTokenType;

@DisplayName("MapStruct — Round-trip dos 18 mappers JPA migrados na Onda 5")
class MapStructMappersTest {

  @Test
  @DisplayName("Workspace, BoardColumn, FocusActivity e RewardQueueItem preservam campos e ignoram IDs no update")
  void coreBoardAndFocusMappersRoundTrip() {
    UUID id = UUID.randomUUID();
    UUID userId = UUID.randomUUID();
    UUID wsId = UUID.randomUUID();
    UUID actId = UUID.randomUUID();
    LocalDateTime now = LocalDateTime.of(2026, 12, 24, 12, 0);

    WorkspaceMapper wsMapper = Mappers.getMapper(WorkspaceMapper.class);
    Workspace ws = new Workspace(id, userId, "Trabalho");
    WorkspaceJpaEntity wsEntity = wsMapper.toEntity(ws);
    assertEquals("Trabalho", wsMapper.toDomain(wsEntity).getName());
    wsMapper.updateEntityFromDomain(wsEntity, new Workspace(UUID.randomUUID(), UUID.randomUUID(), "Estudos"));
    assertEquals(id, wsEntity.getId());
    assertEquals(userId, wsEntity.getUserId());
    assertEquals("Estudos", wsEntity.getName());

    BoardColumnMapper colMapper = Mappers.getMapper(BoardColumnMapper.class);
    BoardColumn col = new BoardColumn(id, userId, wsId, "Hoje", 2, "flame", true, true, actId);
    BoardColumnJpaEntity colEntity = colMapper.toEntity(col);
    assertTrue(colEntity.isVisible());
    assertEquals("flame", colMapper.toDomain(colEntity).getIcon().orElse(null));
    assertEquals(actId, colMapper.toDomain(colEntity).getLinkedFocusActivityId());

    FocusActivityMapper actMapper = Mappers.getMapper(FocusActivityMapper.class);
    FocusActivity act = new FocusActivity(id, userId, "Estudar", "book", 1, FocusRecordType.POMO, 50, now);
    FocusActivityJpaEntity actEntity = actMapper.toEntity(act);
    assertEquals(50, actEntity.getPomoTimeMinutes());
    assertEquals(50, actMapper.toDomain(actEntity).getPomoDurationMinutes().orElse(null));

    RewardQueueItemMapper queueMapper = Mappers.getMapper(RewardQueueItemMapper.class);
    RewardQueueItem q = new RewardQueueItem(
        id, userId, wsId, "Hollow Knight", "https://example.com", true, true, now, 0, now);
    RewardQueueItemJpaEntity qEntity = queueMapper.toEntity(q);
    RewardQueueItem qBack = queueMapper.toDomain(qEntity);
    assertEquals("https://example.com", qBack.getUrl().orElse(null));
    assertTrue(qBack.isTrackTime());
    assertEquals(now, qBack.getCompletedAt().orElse(null));
  }

  @Test
  @DisplayName("Friendship, SocialNotification, RefreshToken e UserToken mapeiam nomes distintos e null-safety")
  void socialAndAuthMappersRoundTrip() {
    UUID id = UUID.randomUUID();
    UUID u1 = UUID.randomUUID();
    UUID u2 = UUID.randomUUID();
    Instant instant = Instant.parse("2026-12-24T15:00:00Z");
    LocalDateTime ldt = LocalDateTime.of(2026, 12, 24, 15, 0);

    FriendshipMapper friendshipMapper = Mappers.getMapper(FriendshipMapper.class);
    assertNull(friendshipMapper.toDomain(null));
    Friendship friendship = new Friendship(id, u1, u2, FriendshipStatus.ACCEPTED, instant, instant);
    FriendshipJpaEntity fe = friendshipMapper.toEntity(friendship);
    assertEquals(FriendshipStatus.ACCEPTED, friendshipMapper.toDomain(fe).getStatus());

    SocialNotificationMapper notifMapper = Mappers.getMapper(SocialNotificationMapper.class);
    SocialNotification notif = new SocialNotification(
        id, u1, u2, SocialNotificationType.FRIEND_REQUEST_RECEIVED, id, "payload", true, instant);
    SocialNotificationJpaEntity ne = notifMapper.toEntity(notif);
    assertEquals(SocialNotificationType.FRIEND_REQUEST_RECEIVED, ne.getNotificationType());
    assertEquals(SocialNotificationType.FRIEND_REQUEST_RECEIVED, notifMapper.toDomain(ne).getType());

    RefreshTokenMapper rtMapper = Mappers.getMapper(RefreshTokenMapper.class);
    RefreshToken rt = new RefreshToken(id, u1, u2, "hash", instant, instant.plusSeconds(3600), true, instant);
    RefreshTokenJpaEntity rte = rtMapper.toEntity(rt);
    assertTrue(rtMapper.toDomain(rte).isRevoked());
    assertEquals(u2, rtMapper.toDomain(rte).getFamilyId());

    UserTokenMapper utMapper = Mappers.getMapper(UserTokenMapper.class);
    UserToken ut = new UserToken(id, u1, UserTokenType.EMAIL_VERIFICATION, "tok", instant, true, instant, ldt);
    UserTokenJpaEntity ute = utMapper.toEntity(ut);
    assertTrue(utMapper.toDomain(ute).isUsed());
    assertEquals(ldt, utMapper.toDomain(ute).getCreatedAt());
  }

  @Test
  @DisplayName("Reward, InventoryItem, FocusRecord e TransactionHistory preservam cópias defensivas e flags pós-construtor")
  void economyMappersPreserveDefensiveCopiesAndFlags() {
    UUID id = UUID.randomUUID();
    UUID userId = UUID.randomUUID();
    UUID refId = UUID.randomUUID();
    LocalDateTime now = LocalDateTime.of(2026, 12, 24, 12, 0);

    List<String> tags = new ArrayList<>(List.of("lazer", "fim-de-semana"));
    RewardMapper rewardMapper = Mappers.getMapper(RewardMapper.class);
    Reward reward = new Reward(
        id, userId, "Jogar", new BigDecimal("10.00"), tags, RewardType.TIME_BASED, 3,
        "gamepad", "Desc", RewardCategory.ENTERTAINMENT, 30, null, null,
        null, null, null, null, null, false, null, BigDecimal.ZERO, BigDecimal.ZERO, now, true);
    RewardJpaEntity re = rewardMapper.toEntity(reward);
    assertEquals(3, re.getOrderIndex());
    assertNotSame(tags, re.getTags());
    assertTrue(rewardMapper.toDomain(re).isGoal());

    InventoryItemMapper invMapper = Mappers.getMapper(InventoryItemMapper.class);
    InventoryItem item = new InventoryItem(
        id, userId, refId, "Caixa", new BigDecimal("15.00"), RewardType.TIME_BASED,
        InventoryItemStatus.AVAILABLE, 0, "gift", null, 1800, now, null, null, null, null, null, 1800);
    item.restoreOpenedFromMysteryBox(true);
    InventoryItemJpaEntity ie = invMapper.toEntity(item);
    assertTrue(ie.isOpenedFromMysteryBox());
    assertTrue(invMapper.toDomain(ie).isOpenedFromMysteryBox());

    FocusRecordMapper frMapper = Mappers.getMapper(FocusRecordMapper.class);
    FocusRecord record = new FocusRecord(
        id, userId, refId, null, null, null, "Nota", now.minusMinutes(30), now,
        FocusRecordType.POMO, 1, 25, 8, new BigDecimal("0.50"), false, true)
        .withTrackedQueueItem(refId, "Episódio 1");
    FocusRecordJpaEntity fre = frMapper.toEntity(record);
    FocusRecord frBack = frMapper.toDomain(fre);
    assertEquals(refId, frBack.getRewardQueueItemId().orElse(null));
    assertEquals("Episódio 1", frBack.getQueueItemTitleSnapshot().orElse(null));
    assertTrue(frBack.isTaskLinkLocked());

    TransactionHistoryMapper txMapper = Mappers.getMapper(TransactionHistoryMapper.class);
    TransactionHistory tx = new TransactionHistory(
        id, userId, refId, new BigDecimal("5.00"), 15, null, TransactionType.TASK_COMPLETED,
        "Tarefa", "check", null, null, tags, "Hoje", null, null, 1,
        null, null, null, null, null, null, now, null, null, false);
    TransactionHistoryJpaEntity txe = txMapper.toEntity(tx);
    assertNotSame(tags, txe.getTagsSnapshot());
    assertEquals(15, txMapper.toDomain(txe).getXpAmount());
  }

  @Test
  @DisplayName("Mappers de catálogo e vitrine (Achievement, Artifact, UserAchievement, UserArtifact, ProfileHighlight)")
  void showcaseAndCatalogMappersRoundTrip() {
    UUID id = UUID.randomUUID();
    UUID userId = UUID.randomUUID();
    LocalDateTime now = LocalDateTime.of(2026, 12, 24, 12, 0);

    var achEntity = AchievementJpaEntity.builder()
        .id(id).code("FIRST_TASK").title("T").description("D").iconName("star")
        .points(10).category(AchievementCategory.TASKS).rarity(AchievementRarity.COMMON)
        .targetValue(1).displayOrder(1).secret(false).build();
    assertEquals("FIRST_TASK", Mappers.getMapper(AchievementMapper.class).toDomain(achEntity).getCode());

    var artEntity = ArtifactJpaEntity.builder()
        .id(id).code("RELIC_1").iconName("gem").rarity(AchievementRarity.RARE)
        .sourceType(ArtifactSourceType.MYSTERY_BOX).requiredAchievementCode(null).displayOrder(2).build();
    assertEquals("RELIC_1", Mappers.getMapper(ArtifactMapper.class).toDomain(artEntity).getCode());

    var uaEntity = UserAchievementJpaEntity.builder()
        .userId(userId).achievementId(id).unlockedAt(now).seen(true).build();
    assertTrue(Mappers.getMapper(UserAchievementMapper.class).toDomain(uaEntity).isSeen());

    var uartEntity = UserArtifactJpaEntity.builder()
        .userId(userId).artifactId(id).obtainedSource("MYSTERY_BOX").unlockedAt(now).seen(false).build();
    assertFalse(Mappers.getMapper(UserArtifactMapper.class).toDomain(uartEntity).isSeen());

    ProfileHighlightMapper phMapper = Mappers.getMapper(ProfileHighlightMapper.class);
    ProfileHighlight ph = new ProfileHighlight(id, userId, 1, HighlightType.ACHIEVEMENT, id, "key", now);
    ProfileHighlightJpaEntity phe = phMapper.toEntity(ph);
    assertEquals("key", phMapper.toDomain(phe).getHighlightKey().orElse(null));
    assertEquals(id, phMapper.toDomain(phe).getReferenceId().orElse(null));
  }

  @Test
  @DisplayName("ChecklistItemMapper preserva campos, projeção escalar, null-safety e ignora IDs/task no update")
  void checklistItemMapperRoundTripAndUpdate() {
    UUID id = UUID.randomUUID();
    UUID taskId = UUID.randomUUID();
    UUID userId = UUID.randomUUID();
    TodoJpaEntity task = TodoJpaEntity.builder().id(taskId).build();

    ChecklistItemMapper mapper = Mappers.getMapper(ChecklistItemMapper.class);
    assertNull(mapper.toDomain((ChecklistItemJpaEntity) null));
    assertNull(mapper.toDomain((ChecklistItemProjection) null));

    ChecklistItemProjection proj = new ChecklistItemProjection(id, taskId, userId, "Subtarefa", true, 2, true);
    ChecklistItem fromProj = mapper.toDomain(proj);
    assertEquals(id, fromProj.getId());
    assertEquals(taskId, fromProj.getTaskId());
    assertEquals(userId, fromProj.getUserId());
    assertEquals("Subtarefa", fromProj.getName());
    assertTrue(fromProj.isCompleted());
    assertEquals(2, fromProj.getOrderIndex());
    assertTrue(fromProj.isAutoCompleted());

    ChecklistItemJpaEntity entity = mapper.toEntity(fromProj, task);
    assertEquals(id, entity.getId());
    assertEquals(task, entity.getTask());
    assertEquals(userId, entity.getUserId());
    assertEquals("Subtarefa", entity.getName());
    assertTrue(entity.isCompleted());
    assertEquals(2, entity.getOrderIndex());
    assertTrue(entity.isAutoCompleted());

    ChecklistItem fromEntity = mapper.toDomain(entity);
    assertEquals(taskId, fromEntity.getTaskId());
    assertEquals("Subtarefa", fromEntity.getName());
    assertTrue(fromEntity.isAutoCompleted());

    ChecklistItem updated = new ChecklistItem(
        UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), "Atualizada", false, 5, true);
    mapper.updateEntityFromDomain(entity, updated);
    assertEquals(id, entity.getId());
    assertEquals(task, entity.getTask());
    assertEquals(userId, entity.getUserId());
    assertEquals("Atualizada", entity.getName());
    assertFalse(entity.isCompleted());
    assertEquals(5, entity.getOrderIndex());
    assertFalse(entity.isAutoCompleted());
  }
}
