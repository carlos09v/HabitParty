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

# Orçamento de memória explícito para evitar que *RAMPercentage escale com limites altos do host (ex.: 8GB no Railway).
# Defaults calibrados para baixo consumo contínuo de RAM em produção:
# ~224MB Heap + ~160MB Metaspace + ~48MB CodeCache + ~32MB DirectMemory + overhead nativo/threads.
JAVA_XMS_VAL="${JAVA_XMS:-32m}"
JAVA_XMX_VAL="${JAVA_XMX:-224m}"
MAX_METASPACE_SIZE="${JAVA_MAX_METASPACE_SIZE:-160m}"
RESERVED_CODE_CACHE_SIZE="${JAVA_RESERVED_CODE_CACHE_SIZE:-48m}"
MAX_DIRECT_MEMORY_SIZE="${JAVA_MAX_DIRECT_MEMORY_SIZE:-32m}"
THREAD_STACK_SIZE="${JAVA_XSS:-512k}"
GC_MODE="$(printf '%s' "${JAVA_GC:-serial}" | tr '[:upper:]' '[:lower:]')"
EXTRA_OPTS="${JAVA_EXTRA_OPTS:-}"

case "$GC_MODE" in
  serial)
    GC_FLAGS="-XX:+UseSerialGC -XX:MinHeapFreeRatio=15 -XX:MaxHeapFreeRatio=30"
    ;;
  g1)
    GC_FLAGS="-XX:+UseG1GC -XX:G1PeriodicGCInterval=60000 -XX:MinHeapFreeRatio=15 -XX:MaxHeapFreeRatio=30 -XX:+UseStringDeduplication"
    ;;
  *)
    echo "ERROR: Invalid JAVA_GC='$GC_MODE'. Supported values: serial, g1." >&2
    exit 1
    ;;
esac

# Executa o Java 25 com usuário appuser (não-root) e flags previsíveis para containers de baixo custo
# shellcheck disable=SC2086
exec $EXEC_PREFIX java \
  -Djava.net.preferIPv4Stack=true \
  -Djava.net.preferIPv4Addresses=true \
  -Dnetworkaddress.cache.negative.ttl=0 \
  -Djdk.httpclient.keepalive.timeout=30 \
  -Djava.security.egd=file:/dev/./urandom \
  -XX:+UseContainerSupport \
  -Xms"$JAVA_XMS_VAL" \
  -Xmx"$JAVA_XMX_VAL" \
  -XX:MaxMetaspaceSize="$MAX_METASPACE_SIZE" \
  -XX:ReservedCodeCacheSize="$RESERVED_CODE_CACHE_SIZE" \
  -XX:MaxDirectMemorySize="$MAX_DIRECT_MEMORY_SIZE" \
  -Xss"$THREAD_STACK_SIZE" \
  $GC_FLAGS \
  -XX:+UseCompactObjectHeaders \
  -XX:+ExitOnOutOfMemoryError \
  -XshowSettings:vm \
  $EXTRA_OPTS \
  -jar app.jar
