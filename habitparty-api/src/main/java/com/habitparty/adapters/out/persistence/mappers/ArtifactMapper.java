package com.habitparty.adapters.out.persistence.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.ArtifactJpaEntity;
import com.habitparty.core.domain.entities.achievement.Artifact;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface ArtifactMapper {

  Artifact toDomain(ArtifactJpaEntity entity);
}
