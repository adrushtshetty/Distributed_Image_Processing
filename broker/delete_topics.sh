#!/bin/bash
KAFKA_DIR="/opt/kafka"

echo "Deleting  Kafka topics..."
$KAFKA_DIR/bin/kafka-topics.sh --bootstrap-server localhost:9092 --delete --topic tasks
$KAFKA_DIR/bin/kafka-topics.sh --bootstrap-server localhost:9092 --delete --topic results
$KAFKA_DIR/bin/kafka-topics.sh --bootstrap-server localhost:9092 --delete --topic heartbeats