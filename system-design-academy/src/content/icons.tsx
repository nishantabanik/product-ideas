import {
  Activity, Archive, ArchiveRestore, ArrowLeftRight, Bell, BellRing, Binary, BookLock, Bot, Brain, BrainCircuit, Building2, Cable, CalendarClock, ChartLine,
  CircuitBoard, ClipboardCheck, Cloud, Cog, Columns3, Combine, Compass, Copy, Cpu, CreditCard, Database, DatabaseZap, Dumbbell, Earth, FileClock, FileCode2,
  FileLock2, FileStack, FileText, FileVideo, Film, Fingerprint, FlaskConical, Folder, FolderTree, Gauge, GitBranch, GitMerge, Globe, HardDrive, HeartPulse,
  Hourglass, Image, Inbox, KeyRound, Landmark, Layers, ListOrdered, ListVideo, Lock, Mail, MapPinned, Megaphone, MemoryStick, MessageSquare, MessagesSquare,
  Network, Package, Plug, Radar, Radio, RefreshCw, Route, Rss, Scale, Scaling, Scissors, ScrollText, Search, SearchCode, Server, Settings2, Share2, Shield,
  ShieldAlert, ShieldCheck, Shuffle, Signpost, Smartphone, Sparkles, Split, Tags, Telescope, Upload, UserCheck, Users, Vault, Waves, Waypoints, Workflow,
  Wrench, Zap, Boxes, type LucideIcon,
} from 'lucide-react'
import { COMPONENT_MAP } from './components'

export const ICONS: Record<string, LucideIcon> = {
  'web-client': Globe, 'mobile-client': Smartphone,
  'app-server': Server, worker: Cog, serverless: Zap, 'image-processor': Image, 'video-transcoder': Film, 'search-indexer': SearchCode,
  'websocket-gateway': Radio, 'presence-service': Users, 'feed-service': Rss, 'ranking-service': ListOrdered, 'key-generator': KeyRound,
  'job-scheduler': CalendarClock, 'auth-service': ShieldCheck, 'notification-service': Bell, 'model-server': BrainCircuit, 'training-job': Dumbbell,
  'batch-job': Package, 'stream-processor': Waves, 'data-validator': ClipboardCheck, 'labeling-tool': Tags, 'experiment-tracker': FlaskConical,
  'model-registry': Archive, 'embedding-service': Binary, reranker: Shuffle, 'llm-gateway': Waypoints, llm: Sparkles, 'agent-runtime': Bot, 'eval-harness': Scale,
  'agent-planner': Compass, 'tool-router': Wrench, 'mcp-gateway': Plug, 'agent-memory': Brain, 'hitl-gate': UserCheck, 'guardrail-filter': Shield,
  'semantic-cache': Zap, 'trace-collector': Radar, 'control-tower': Building2, 'org-scp': FileLock2, 'terraform-state': FileCode2,
  'gitops-controller': GitMerge, 'slo-monitor': Gauge, 'dr-failover': ArrowLeftRight,
  'upload-service': Upload, transcoder: FileVideo, 'manifest-generator': ListVideo, 'chunking-service': Scissors, 'edge-compute': Cpu, 'config-service': Settings2,
  'telemetry-collector': Activity, 'collab-engine': Combine, 'media-packager': Boxes, 'notification-decider': BellRing,
  'load-balancer': Network, 'api-gateway': Landmark, cdn: Cloud, dns: Earth, 'rate-limiter': Gauge, 'service-mesh': Share2, 'email-provider': Mail,
  'push-provider': Megaphone, 'payment-gateway': CreditCard, 'traffic-router': Split, 'cell-router': Signpost, 'sms-provider': MessageSquare,
  'waiting-room': Hourglass, 'egress-proxy': Route, 'llm-router': GitBranch,
  postgres: Database, 'read-replica': Copy, mysql: Database, redis: MemoryStick, cassandra: Columns3, dynamodb: DatabaseZap, mongodb: FileText,
  elasticsearch: Search, 'object-storage': HardDrive, 'feature-store': Layers, 'vector-db': Telescope, 'data-warehouse': Building2, 'dataset-store': FileStack,
  'metrics-store': ChartLine, 'log-store': ScrollText, 'connection-pool': Cable, ledger: Vault, 'audit-log': FileClock, 'geo-index': MapPinned,
  'session-registry': Fingerprint, 'trace-store': Workflow, 'shared-fs': FolderTree, 'graph-store': Share2,
  queue: Inbox, 'event-stream': Activity, pubsub: MessagesSquare, dlq: ShieldAlert, 'labeling-queue': Folder,
  replica: Copy, 'health-check': HeartPulse, autoscaler: Scaling, 'circuit-breaker': CircuitBoard, 'retry-policy': RefreshCw, 'dr-region': Lock,
  'multi-az': Layers, backup: ArchiveRestore, 'availability-zone': BookLock,
}

export const iconFor = (type: string): LucideIcon => ICONS[type] ?? (COMPONENT_MAP[type]?.category === 'database' ? Database : Server)
