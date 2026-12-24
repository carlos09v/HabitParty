package com.habitparty.adapters.out.persistence.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.WorkspaceJpaEntity;
import com.habitparty.core.domain.entities.Workspace;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface WorkspaceMapper {

  WorkspaceJpaEntity toEntity(Workspace domain);

  @Mapping(target = "id", ignore = true)
  @Mapping(target = "userId", ignore = true)
  void updateEntityFromDomain(@MappingTarget WorkspaceJpaEntity entity, Workspace domain);

  Workspace toDomain(WorkspaceJpaEntity entity);
}
