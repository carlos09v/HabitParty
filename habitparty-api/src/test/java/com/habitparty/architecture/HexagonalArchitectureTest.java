package com.habitparty.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noFields;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.RestController;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;

@DisplayName("ArchUnit — Regras da Arquitetura Hexagonal (habitparty-api)")
class HexagonalArchitectureTest {

  private static final JavaClasses MAIN_CLASSES = new ClassFileImporter()
      .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
      .withImportOption(location -> !location.contains("/db/migration/"))
      .importPackages("com.habitparty");

  @Test
  @DisplayName("core.domain não deve depender de Spring, JPA, Servlet, application, adapters ou infrastructure")
  void domainMustBePureAndFrameworkFree() {
    noClasses()
        .that().resideInAPackage("..core.domain..")
        .should().dependOnClassesThat().resideInAnyPackage(
            "org.springframework..",
            "jakarta.persistence..",
            "jakarta.servlet..",
            "com.habitparty.application..",
            "com.habitparty.adapters..",
            "com.habitparty.infrastructure..")
        .check(MAIN_CLASSES);
  }

  @Test
  @DisplayName("core.exceptions não deve depender de Spring, JPA, adapters ou infrastructure")
  void exceptionsMustNotDependOnFrameworksOrAdapters() {
    noClasses()
        .that().resideInAPackage("..core.exceptions..")
        .should().dependOnClassesThat().resideInAnyPackage(
            "org.springframework..",
            "jakarta.persistence..",
            "jakarta.servlet..",
            "com.habitparty.adapters..",
            "com.habitparty.infrastructure..")
        .check(MAIN_CLASSES);
  }

  @Test
  @DisplayName("application não deve depender de adapters, infrastructure, JPA ou Servlet")
  void applicationMustNotDependOnAdaptersOrInfra() {
    noClasses()
        .that().resideInAPackage("..application..")
        .should().dependOnClassesThat().resideInAnyPackage(
            "com.habitparty.adapters..",
            "com.habitparty.infrastructure..",
            "jakarta.persistence..",
            "jakarta.servlet..")
        .check(MAIN_CLASSES);
  }

  @Test
  @DisplayName("Controllers REST não devem acessar adapters.out diretamente")
  void controllersMustNotAccessOutboundAdaptersDirectly() {
    noClasses()
        .that().areAnnotatedWith(RestController.class)
        .should().dependOnClassesThat().resideInAPackage("com.habitparty.adapters.out..")
        .check(MAIN_CLASSES);
  }

  @Test
  @DisplayName("Use cases e Controllers não devem usar field injection (@Autowired em campo)")
  void noFieldInjectionInUseCasesOrControllers() {
    noFields()
        .that().areDeclaredInClassesThat().resideInAnyPackage(
            "com.habitparty.application.usecases..",
            "com.habitparty.adapters.in.web..")
        .should().beAnnotatedWith(Autowired.class)
        .check(MAIN_CLASSES);
  }
}
