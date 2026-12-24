package com.habitparty.adapters.out.persistence.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.FocusActivityJpaEntity;
import com.habitparty.core.domain.entities.focus.FocusActivity;

@Mapper(
    componentModel = "spring",
    uses = MapStructOptionalSupport.class,
    unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface FocusActivityMapper {

  @Mapping(source = "pomoDurationMinutes", target = "pomoTimeMinutes")
  FocusActivityJpaEntity toEntity(FocusActivity domain);

  @Mapping(target = "id", ignore = true)
  @Mapping(target = "userId", ignore = true)
  @Mapping(target = "createdAt", ignore = true)
  @Mapping(source = "pomoDurationMinutes", target = "pomoTimeMinutes")
  void updateEntityFromDomain(@MappingTarget FocusActivityJpaEntity entity, FocusActivity domain);

  @Mapping(source = "pomoTimeMinutes", target = "pomoDurationMinutes")
  FocusActivity toDomain(FocusActivityJpaEntity entity);
}
