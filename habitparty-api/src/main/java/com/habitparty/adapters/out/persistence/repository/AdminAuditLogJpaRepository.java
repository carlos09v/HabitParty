package com.habitparty.adapters.out.persistence.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.habitparty.adapters.out.persistence.entities.AdminAuditLogJpaEntity;

public interface AdminAuditLogJpaRepository extends JpaRepository<AdminAuditLogJpaEntity, UUID> {
}
