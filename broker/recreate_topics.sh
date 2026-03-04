#!/bin/bash
KAFKA_DIR="/opt/kafka"

echo "Deleting  Kafka topics..."
$KAFKA_DIR/bin/kafka-topics.sh --bootstrap-server localhost:9092 --delete --topic tasks
$KAFKA_DIR/bin/kafka-topics.sh --bootstrap-server localhost:9092 --delete --topic results
$KAFKA_DIR/bin/kafka-topics.sh --bootstrap-server localhost:9092 --delete --topic heartbeats


echo "Creating Kafka topics..."
$KAFKA_DIR/bin/kafka-topics.sh --create --topic tasks --bootstrap-server localhost:9092 --partitions 2 --replication-factor 1
$KAFKA_DIR/bin/kafka-topics.sh --create --topic results --bootstrap-server localhost:9092 --partitions 2 --replication-factor 1
$KAFKA_DIR/bin/kafka-topics.sh --create --topic heartbeats --bootstrap-server localhost:9092 --partitions 1 --replication-factor 1

echo "Kafka topics recreated successfully."