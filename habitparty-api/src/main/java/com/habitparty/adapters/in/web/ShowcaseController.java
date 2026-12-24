package com.habitparty.adapters.in.web;

import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

import com.habitparty.adapters.in.web.api.ShowcaseApi;
import com.habitparty.adapters.in.web.dtos.request.UpdateProfileHighlightsRequestDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateShowcaseProfileRequestDTO;
import com.habitparty.adapters.in.web.dtos.response.UserResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.showcase.AchievementItemResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.showcase.ProfileHighlightResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.showcase.PublicUserShowcaseResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.showcase.UserRetrospectiveResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.showcase.UserShowcaseResponseDTO;
import com.habitparty.application.usecases.achievement.GetPublicUserShowcaseUseCase;
import com.habitparty.application.usecases.achievement.GetUnseenAchievementsUseCase;
import com.habitparty.application.usecases.achievement.GetUserRetrospectiveUseCase;
import com.habitparty.application.usecases.achievement.GetUserShowcaseUseCase;
import com.habitparty.application.usecases.achievement.GetUserShowcaseUseCase.AchievementProgressItem;
import com.habitparty.application.usecases.achievement.MarkAchievementsSeenUseCase;
import com.habitparty.application.usecases.achievement.MarkArtifactsSeenUseCase;
import com.habitparty.application.usecases.achievement.UpdateProfileHighlightsUseCase;
import com.habitparty.application.usecases.achievement.UpdateProfileHighlightsUseCase.HighlightSlotCommand;
import com.habitparty.application.usecases.achievement.UpdateShowcaseProfileUseCase;
import com.habitparty.application.usecases.achievement.UpdateShowcaseProfileUseCase.UpdateShowcaseProfileCommand;
import com.habitparty.core.domain.entities.achievement.ProfileHighlight;
import com.habitparty.core.domain.enums.HighlightType;

import lombok.RequiredArgsConstructor;

@RequiredArgsConstructor
@RestController
public class ShowcaseController implements ShowcaseApi {
  private final GetUserShowcaseUseCase getUserShowcaseUseCase;
  private final UpdateProfileHighlightsUseCase updateProfileHighlightsUseCase;
  private final UpdateShowcaseProfileUseCase updateShowcaseProfileUseCase;
  private final GetUnseenAchievementsUseCase getUnseenAchievementsUseCase;
  private final MarkAchievementsSeenUseCase markAchievementsSeenUseCase;
  private final MarkArtifactsSeenUseCase markArtifactsSeenUseCase;
  private final GetPublicUserShowcaseUseCase getPublicUserShowcaseUseCase;
  private final GetUserRetrospectiveUseCase getUserRetrospectiveUseCase;

  @Override
  public ResponseEntity<UserShowcaseResponseDTO> getMyShowcase(UUID userId) {
    var result = getUserShowcaseUseCase.execute(userId);
    return ResponseEntity.ok(UserShowcaseResponseDTO.fromDomain(result));
  }

  @Override
  public ResponseEntity<List<ProfileHighlightResponseDTO>> updateMyHighlights(
      UUID userId,
      UpdateProfileHighlightsRequestDTO requestDto) {
    List<HighlightSlotCommand> commands = requestDto.highlights() == null
        ? List.of()
        : requestDto.highlights().stream()
            .map(h -> new HighlightSlotCommand(
                h.displayOrder(),
                h.highlightType(),
                h.referenceId(),
                h.highlightKey()))
            .toList();

    List<ProfileHighlight> saved = updateProfileHighlightsUseCase.execute(userId, commands);
    boolean hasTaskStreakHighlight = saved.stream()
        .anyMatch(h -> h.getHighlightType() == HighlightType.TASK_STREAK);
    if (!hasTaskStreakHighlight) {
      return ResponseEntity.ok(saved.stream().map(ProfileHighlightResponseDTO::fromDomain).toList());
    }
    var taskStreaks = getUserShowcaseUseCase.listTaskStreaksForUser(userId);
    return ResponseEntity.ok(ProfileHighlightResponseDTO.fromDomainList(saved, taskStreaks));
  }

  @Override
  public ResponseEntity<UserResponseDTO> updateMyShowcaseProfile(
      UUID userId,
      UpdateShowcaseProfileRequestDTO requestDto) {
    var updated = updateShowcaseProfileUseCase.executeWithEffectiveStreak(
        userId,
        new UpdateShowcaseProfileCommand(
            requestDto.bio(),
            requestDto.avatarFrame(),
            requestDto.equippedTitle(),
            requestDto.avatarPreset()));
    return ResponseEntity.ok(UserResponseDTO.fromDomain(updated));
  }

  @Override
  public ResponseEntity<List<AchievementItemResponseDTO>> getUnseenAchievements(UUID userId) {
    var items = getUnseenAchievementsUseCase.execute(userId);
    List<AchievementItemResponseDTO> dtos = items.stream()
        .map(item -> AchievementItemResponseDTO.fromDomain(
            new AchievementProgressItem(
                item.achievement(),
                true,
                item.unlockedAt(),
                false,
                item.achievement().getTargetValue(),
                100,
                item.grantedArtifact())))
        .toList();
    return ResponseEntity.ok(dtos);
  }

  @Override
  public ResponseEntity<Void> markAchievementsSeen(UUID userId) {
    markAchievementsSeenUseCase.execute(userId);
    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<Void> markArtifactsSeen(UUID userId) {
    markArtifactsSeenUseCase.execute(userId);
    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<PublicUserShowcaseResponseDTO> getUserShowcaseByUsername(
      UUID userId,
      String username) {
    var result = getPublicUserShowcaseUseCase.execute(userId, username);
    return ResponseEntity.ok(PublicUserShowcaseResponseDTO.fromDomain(result));
  }

  @Override
  public ResponseEntity<UserRetrospectiveResponseDTO> getMyRetrospective(
      UUID userId,
      Integer year) {
    var result = getUserRetrospectiveUseCase.executeForSelf(userId, year);
    return ResponseEntity.ok(UserRetrospectiveResponseDTO.fromDomain(result));
  }

  @Override
  public ResponseEntity<UserRetrospectiveResponseDTO> getUserRetrospectiveByUsername(
      UUID userId,
      String username,
      Integer year) {
    var result = getUserRetrospectiveUseCase.executeForUsername(userId, username, year);
    return ResponseEntity.ok(UserRetrospectiveResponseDTO.fromDomain(result));
  }
}
