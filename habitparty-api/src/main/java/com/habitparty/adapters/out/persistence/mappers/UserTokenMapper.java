package com.habitparty.adapters.out.persistence.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.UserTokenJpaEntity;
import com.habitparty.core.domain.entities.UserToken;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface UserTokenMapper {

  UserTokenJpaEntity toEntity(UserToken domain);

  @Mapping(target = "id", ignore = true)
  @Mapping(target = "userId", ignore = true)
  @Mapping(target = "createdAt", ignore = true)
  void updateEntityFromDomain(@MappingTarget UserTokenJpaEntity entity, UserToken domain);

  default UserToken toDomain(UserTokenJpaEntity entity) {
    if (entity == null) {
      return null;
    }
    return new UserToken(
        entity.getId(),
        entity.getUserId(),
        entity.getTokenType(),
        entity.getToken(),
        entity.getExpirationDate(),
        entity.isUsed(),
        entity.getUsedAt(),
        entity.getCreatedAt());
  }
}
