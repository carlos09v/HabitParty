package com.habitparty.adapters.out.persistence.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.ChecklistItemJpaEntity;
import com.habitparty.adapters.out.persistence.entities.TaskJpaEntity;
import com.habitparty.adapters.out.persistence.repository.ChecklistItemProjection;
import com.habitparty.core.domain.entities.task.ChecklistItem;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface ChecklistItemMapper {

  default ChecklistItem toDomain(ChecklistItemProjection projection) {
    if (projection == null) {
      return null;
    }
    return new ChecklistItem(
        projection.id(),
        projection.taskId(),
        projection.userId(),
        projection.name(),
        projection.isCompleted(),
        projection.orderIndex(),
        projection.autoCompleted());
  }

  default ChecklistItem toDomain(ChecklistItemJpaEntity entity) {
    if (entity == null) {
      return null;
    }
    return new ChecklistItem(
        entity.getId(),
        entity.getTask().getId(),
        entity.getUserId(),
        entity.getName(),
        entity.isCompleted(),
        entity.getOrderIndex(),
        entity.isAutoCompleted());
  }

  @Mapping(source = "domain.id", target = "id")
  @Mapping(source = "taskEntity", target = "task")
  @Mapping(source = "domain.userId", target = "userId")
  @Mapping(source = "domain.name", target = "name")
  @Mapping(source = "domain.completed", target = "isCompleted")
  @Mapping(source = "domain.orderIndex", target = "orderIndex")
  @Mapping(source = "domain.autoCompleted", target = "autoCompleted")
  ChecklistItemJpaEntity toEntity(ChecklistItem domain, TaskJpaEntity taskEntity);

  @Mapping(target = "id", ignore = true)
  @Mapping(target = "task", ignore = true)
  @Mapping(target = "userId", ignore = true)
  void updateEntityFromDomain(@MappingTarget ChecklistItemJpaEntity entity, ChecklistItem domain);
}
