package com.habitparty.support;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Objects;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Factory centralizada de {@link Clock} determinísticos para testes, eliminando dependência de relógio de parede.
 */
public final class TestClock {

  public static final Instant DEFAULT_INSTANT = Instant.parse("2026-06-15T15:00:00Z");

  private TestClock() {
  }

  public static Clock fixedUtc() {
    return Clock.fixed(DEFAULT_INSTANT, ZoneOffset.UTC);
  }

  public static Clock fixedUtc(Instant instant) {
    return Clock.fixed(Objects.requireNonNull(instant, "instant"), ZoneOffset.UTC);
  }

  public static Clock fixedUtc(String isoInstant) {
    return Clock.fixed(Instant.parse(isoInstant), ZoneOffset.UTC);
  }

  public static MutableClock mutableUtc() {
    return new MutableClock(DEFAULT_INSTANT, ZoneOffset.UTC);
  }

  public static MutableClock mutableUtc(Instant initialInstant) {
    return new MutableClock(Objects.requireNonNull(initialInstant, "initialInstant"), ZoneOffset.UTC);
  }

  public static MutableClock mutableUtc(String isoInstant) {
    return new MutableClock(Instant.parse(isoInstant), ZoneOffset.UTC);
  }

  public static final class MutableClock extends Clock {
    private final AtomicReference<Instant> current;
    private final ZoneId zone;

    private MutableClock(Instant initialInstant, ZoneId zone) {
      this.current = new AtomicReference<>(initialInstant);
      this.zone = zone;
    }

    public void set(Instant instant) {
      current.set(Objects.requireNonNull(instant, "instant"));
    }

    public void advance(Duration duration) {
      current.updateAndGet(now -> now.plus(Objects.requireNonNull(duration, "duration")));
    }

    @Override
    public ZoneId getZone() {
      return zone;
    }

    @Override
    public Clock withZone(ZoneId newZone) {
      return new MutableClock(current.get(), Objects.requireNonNull(newZone, "newZone"));
    }

    @Override
    public Instant instant() {
      return current.get();
    }
  }
}
