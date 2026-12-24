#!/bin/sh
set -e

# Garante que o diretório de uploads exista e pertença ao appuser (UID/GID 1001) quando iniciado como root.
# Também suporta execução direta com runAsNonRoot: true (UID != 0), pulando chown/gosu.
UPLOAD_DIR="${APP_STORAGE_UPLOAD_DIR:-/app/uploads}"
case "$UPLOAD_DIR" in
  /*) ;;
  *) UPLOAD_DIR="/app/$UPLOAD_DIR" ;;
esac
mkdir -p "$UPLOAD_DIR"
if [ "$(id -u)" -eq 0 ]; then
  if [ "$(stat -c '%U' "$UPLOAD_DIR" 2>/dev/null)" != "appuser" ]; then
    chown -R appuser:appgroup "$UPLOAD_DIR"
  fi
  chmod 775 "$UPLOAD_DIR"
fi

EXEC_PREFIX=""
if [ "$(id -u)" -eq 0 ]; then
  if command -v gosu >/dev/null 2>&1; then
    EXEC_PREFIX="gosu appuser"
  elif command -v su-exec >/dev/null 2>&1; then
    EXEC_PREFIX="su-exec appuser"
  else
    echo "ERROR: Neither gosu nor su-exec is installed; refusing to run Java as root." >&2
    exit 1
  fi
fi

# Orçamento de memória calibrado para containers de 1GB (evita OOMKill):
# ~480MB Heap + ~200MB Metaspace + ~64MB CodeCache + ~64MB DirectMemory + ~80MB GC/Threads < 1000MB
# G1PeriodicGCInterval devolve páginas ociosas de Heap ao kernel após 60s.
INITIAL_RAM_PERCENTAGE="${JAVA_INITIAL_RAM_PERCENTAGE:-25.0}"
MAX_RAM_PERCENTAGE="${JAVA_MAX_RAM_PERCENTAGE:-48.0}"
MAX_METASPACE_SIZE="${JAVA_MAX_METASPACE_SIZE:-200m}"
RESERVED_CODE_CACHE_SIZE="${JAVA_RESERVED_CODE_CACHE_SIZE:-64m}"
MAX_DIRECT_MEMORY_SIZE="${JAVA_MAX_DIRECT_MEMORY_SIZE:-64m}"

# Executa o Java 25 com usuário appuser (não-root) e flags otimizadas para containers de baixa latência
# shellcheck disable=SC2086
exec $EXEC_PREFIX java \
  -Djava.net.preferIPv4Stack=true \
  -Djava.net.preferIPv4Addresses=true \
  -Dnetworkaddress.cache.negative.ttl=0 \
  -Djdk.httpclient.keepalive.timeout=30 \
  -Djava.security.egd=file:/dev/./urandom \
  -XX:+UseContainerSupport \
  -XX:InitialRAMPercentage="$INITIAL_RAM_PERCENTAGE" \
  -XX:MaxRAMPercentage="$MAX_RAM_PERCENTAGE" \
  -XX:MaxMetaspaceSize="$MAX_METASPACE_SIZE" \
  -XX:ReservedCodeCacheSize="$RESERVED_CODE_CACHE_SIZE" \
  -XX:MaxDirectMemorySize="$MAX_DIRECT_MEMORY_SIZE" \
  -Xss512k \
  -XX:+UseG1GC \
  -XX:G1PeriodicGCInterval=60000 \
  -XX:+UseCompactObjectHeaders \
  -XX:+UseStringDeduplication \
  -XX:+ExitOnOutOfMemoryError \
  -XshowSettings:vm \
  -jar app.jar
