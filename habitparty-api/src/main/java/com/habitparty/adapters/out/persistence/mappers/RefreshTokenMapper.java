package com.habitparty.adapters.out.persistence.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.RefreshTokenJpaEntity;
import com.habitparty.core.domain.entities.RefreshToken;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface RefreshTokenMapper {

  RefreshTokenJpaEntity toEntity(RefreshToken domain);

  @Mapping(target = "id", ignore = true)
  @Mapping(target = "userId", ignore = true)
  void updateEntityFromDomain(@MappingTarget RefreshTokenJpaEntity entity, RefreshToken domain);

  default RefreshToken toDomain(RefreshTokenJpaEntity entity) {
    if (entity == null) {
      return null;
    }
    return new RefreshToken(
        entity.getId(),
        entity.getUserId(),
        entity.getFamilyId(),
        entity.getToken(),
        entity.getExpirationDate(),
        entity.getAbsoluteExpirationDate(),
        entity.isRevoked(),
        entity.getRotatedAt());
  }
}
