package com.habitparty.adapters.out.persistence.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.BoardColumnJpaEntity;
import com.habitparty.core.domain.entities.BoardColumn;

@Mapper(
    componentModel = "spring",
    uses = MapStructOptionalSupport.class,
    unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface BoardColumnMapper {

  @Mapping(source = "visible", target = "isVisible")
  BoardColumnJpaEntity toEntity(BoardColumn domain);

  @Mapping(target = "id", ignore = true)
  void updateEntityFromDomain(@MappingTarget BoardColumnJpaEntity entity, BoardColumn domain);

  default BoardColumn toDomain(BoardColumnJpaEntity entity) {
    if (entity == null) {
      return null;
    }
    return new BoardColumn(
        entity.getId(),
        entity.getUserId(),
        entity.getWorkspaceId(),
        entity.getName(),
        entity.getOrderIndex(),
        entity.getIcon(),
        entity.isVisible(),
        entity.isIncludeInFocus(),
        entity.getLinkedFocusActivityId());
  }
}
