package com.habitparty.adapters.out.persistence.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.AchievementJpaEntity;
import com.habitparty.core.domain.entities.achievement.Achievement;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface AchievementMapper {

  Achievement toDomain(AchievementJpaEntity entity);
}
