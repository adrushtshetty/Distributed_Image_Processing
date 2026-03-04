#!/bin/bash

# Run Worker Node
# Default worker_id is "worker-1", can be overridden with env variable

WORKER_ID="${WORKER_ID:-worker-1}"
KAFKA_BOOTSTRAP="${KAFKA_BOOTSTRAP_SERVERS:-localhost:9092}"

echo "[v0] Starting Worker: $WORKER_ID"
echo "[v0] Kafka Bootstrap Servers: $KAFKA_BOOTSTRAP"

export WORKER_ID=$WORKER_ID
export KAFKA_BOOTSTRAP_SERVERS=$KAFKA_BOOTSTRAP

python worker.py
