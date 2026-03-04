#!/bin/bash

KAFKA_BIN="/opt/kafka/bin/kafka-topics.sh"
BOOTSTRAP="localhost:9092"

separator() {
    echo "----------------------------------------"
}

create_topic() {
    echo "Creating topic: $1"
    $KAFKA_BIN --create \
        --bootstrap-server $BOOTSTRAP \
        --topic "$1" \
        --partitions "$2" \
        --replication-factor "$3" \
        --if-not-exists
    echo "Done: $1"
    separator
}

echo
separator
echo "Kafka Topic Creation Script"
separator
echo

create_topic "tasks" 2 1
create_topic "results" 2 1
create_topic "heartbeats" 1 1

echo "All topics processed."
separator
