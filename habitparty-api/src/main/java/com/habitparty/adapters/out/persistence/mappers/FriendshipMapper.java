package com.habitparty.adapters.out.persistence.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.FriendshipJpaEntity;
import com.habitparty.core.domain.entities.social.Friendship;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface FriendshipMapper {

  Friendship toDomain(FriendshipJpaEntity entity);

  FriendshipJpaEntity toEntity(Friendship domain);

  @Mapping(target = "id", ignore = true)
  @Mapping(target = "createdAt", ignore = true)
  void updateEntityFromDomain(@MappingTarget FriendshipJpaEntity entity, Friendship domain);
}
