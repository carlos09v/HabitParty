package com.habitparty.adapters.out.persistence.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

import com.habitparty.adapters.out.persistence.entities.SocialNotificationJpaEntity;
import com.habitparty.core.domain.entities.social.SocialNotification;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface SocialNotificationMapper {

  @Mapping(source = "notificationType", target = "type")
  SocialNotification toDomain(SocialNotificationJpaEntity entity);

  @Mapping(source = "type", target = "notificationType")
  SocialNotificationJpaEntity toEntity(SocialNotification domain);
}
