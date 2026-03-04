# Distributed Image Processing System

This project provides a distributed image processing pipeline using Kafka, a FastAPI master node, and multiple worker nodes. The system coordinates task distribution through Kafka topics and exposes a web interface for interaction.

---



## Architecture Overview

**Master Node**: Receives images, tiles them, publishes to Kafka, consumes results
**Worker Nodes**: Consume tiles from Kafka, apply transformations, publish results
**Kafka Topics** (Static):
- `tasks` - Master publishes tiles here, workers consume
- `results` - Workers publish processed tiles here, master consumes  
- `heartbeats` - Workers publish status updates here, master consumes

## Prerequisites

- Python 3.8+
- Node.js 20+
- Apache Kafka 
- SQLite

## Topic Details

### tasks topic
- **Partitions**: 2 (distribute tiles across workers)
- **Replication Factor**: 1
- **Message Format**: 
  \`\`\`json
  {
    "tile_id": "job-123_tile_0",
    "job_id": "job-123",
    "tile_data": "base64_encoded_png",
    "transformation": "grayscale",
    "total_tiles": 16
  }
  \`\`\`

### results topic
- **Partitions**: 2
- **Message Format**:
  \`\`\`json
  {
    "tile_id": "job-123_tile_0",
    "job_id": "job-123",
    "processed_data": "base64_encoded_processed_png",
    "worker_id": "worker-1"
  }
  \`\`\`

### heartbeats topic
- **Partitions**: 1
- **Message Format**:
  \`\`\`json
  {
    "worker_id": "worker-1",
    "status": "healthy",
    "current_job": "job-123",
    "job_progress": 50,
    "tiles_processed": 8,
    "cpu_usage": 45.5
  }
  \`\`\`

## Troubleshooting

**Kafka connection refused**
- Ensure Kafka broker is running: `ps aux | grep kafka`
- Check `KAFKA_BOOTSTRAP_SERVERS` environment variable

**Workers not showing in monitoring dashboard**
- Check worker logs for errors
- Verify workers can connect to Kafka: `KAFKA_BOOTSTRAP_SERVERS=localhost:9092 python worker.py`
- Check if heartbeat topic exists

**No job progress**
- Check if tasks topic has messages: 
  \`\`\`bash
  /opt/kafka/bin/kafka-console-consumer.sh \
    --bootstrap-server localhost:9092 \
    --topic tasks \
    --from-beginning
  \`\`\`
- Verify workers are consuming from tasks topic

**Image not reconstructing**
- Check if results topic has messages
- Verify master consumer thread is running (check logs)
- Ensure all tiles completed: check database

## Architecture Diagram

\`\`\`
┌─────────────────┐
│   Frontend      │
│  (Next.js)      │
└────────┬────────┘
         │ HTTP
         ▼
┌─────────────────────────────────────────┐
│         Master Node (FastAPI)           │
│  ┌──────────────┐  ┌──────────────┐    │
│  │ Tile Image   │  │ Reconstruct  │    │
│  │ & Publish    │  │ from tiles   │    │
│  └──────────────┘  └──────────────┘    │
└────────┬───────────────────────────┬────┘
         │                           │
    Publish          Subscribe to results
     tiles           & heartbeats
         │                           │
         ▼                           ▼
    ┌─────────────────────────────────────┐
    │   Apache Kafka Broker (3 topics)    │
    │  ┌──────┐ ┌────────┐ ┌──────────┐  │
    │  │tasks │ │results │ │heartbeats│  │
    │  └──────┘ └────────┘ └──────────┘  │
    └─────────────────────────────────────┘
         ▲                   │
    Consume             Publish results
     tiles              & heartbeats
         │                   │
    ┌────┴────────────────────┴────┐
    │   Worker Nodes               │
    │  ┌──────────────────────┐    │
    │  │ Worker-1 (Grayscale) │    │
    │  └──────────────────────┘    │
    │  ┌──────────────────────┐    │
    │  │ Worker-2 (Grayscale) │    │
    │  └──────────────────────┘    │
    └──────────────────────────────┘


## 1. Start Kafka Services

### Start ZooKeeper

```bash
cd /opt/kafka
bin/zookeeper-server-start.sh config/zookeeper.properties
```

### Start Kafka Broker

```bash
cd /opt/kafka
bin/kafka-server-start.sh config/server.properties
```

---

## 2. Create Kafka Topics

A helper script is included in:

```
backend/scripts/setup-kafka.sh
```

Run the script to create the required topics:

```bash
sh backend/scripts/setup-kafka.sh
```

---

## 3. Configure Kafka Broker IP

Edit the `.env` file in the backend and set the correct Kafka broker address:

```
# Kafka Configuration
KAFKA_BOOTSTRAP_SERVERS=localhost:9092
```

Replace `localhost` with the IP of your Kafka broker when deploying in a distributed setup.

---

## 4. Run the Web Interface

From the project root directory:

```bash
npm run dev
```

This starts the frontend UI.

---

## 5. Run the Master Node

From the backend directory:

```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

This starts the FastAPI master node responsible for task distribution and coordination.

---

## 6. Run Worker Nodes

Two example worker launch scripts are included:

```
backend/run_worker.sh
backend/run_worker2.sh
```

Run them individually to start worker instances:

```bash
bash backend/run_worker.sh
bash backend/run_worker2.sh
```

Add more worker scripts if additional processing nodes are needed.

---

## 7. Required Execution Order

The system must be started in the following order:

1. **ZooKeeper**
2. **Kafka Broker**
3. **Run topic setup script**
4. **Start Master Node**
5. **Start Worker Nodes**
6. **Start Web Interface**

Following this sequence ensures stable registration, topic creation, and message flow between components.

---
