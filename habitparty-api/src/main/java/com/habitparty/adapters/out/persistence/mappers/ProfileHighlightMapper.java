package com.habitparty.adapters.out.persistence.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.ProfileHighlightJpaEntity;
import com.habitparty.core.domain.entities.achievement.ProfileHighlight;

@Mapper(
    componentModel = "spring",
    unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface ProfileHighlightMapper {

  ProfileHighlightJpaEntity toEntity(ProfileHighlight domain);

  ProfileHighlight toDomain(ProfileHighlightJpaEntity entity);
}
