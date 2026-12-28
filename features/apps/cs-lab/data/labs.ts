export type LabId = 'overview' | 'wal' | 'btree' | 'lsm' | 'buffer';

export interface LabMeta {
  id: Exclude<LabId, 'overview'>;
  number: string;
  title: string;
  shortTitle: string;
  question: string;
  summary: string;
  takeaways: string[];
  tryIt: string[];
  duration: string;
}

export const DB_INTERNALS_LABS: LabMeta[] = [
  {
    id: 'wal',
    number: '01',
    title: 'Write-Ahead Log & Recovery',
    shortTitle: 'WAL & Recovery',
    question: 'How does a database survive a sudden power cut without losing committed writes?',
    summary:
      'Appending sequentially to a disk log is far faster than updating random data pages. Flip between WAL mode and naive writes, cut the power mid-transaction, and watch replay recover the truth.',
    takeaways: [
      'Every mutation writes an immutable log record with an LSN before touching RAM pages.',
      'COMMIT only needs a sequential fsync to the log, keeping latency low.',
      'On restart, committed transactions are redone and uncommitted ones are undone.',
    ],
    tryIt: [
      'Put a key, commit it, then cut the power before checkpointing.',
      'Start another put without committing, crash again, and watch it roll back.',
      'Switch to Naive mode, repeat, and verify what disappears forever.',
    ],
    duration: '4 min',
  },
  {
    id: 'btree',
    number: '02',
    title: 'B-Tree Page Splitting',
    shortTitle: 'B-Tree Index',
    question: 'How do databases locate one row out of millions in three or four disk reads?',
    summary:
      'Keys stay sorted inside fixed-size pages. When a leaf page fills up, it splits in half and promotes its median key upward, keeping every leaf at the exact same depth.',
    takeaways: [
      'High fanout keeps tree height tiny even for very large tables.',
      'Point lookups follow one child pointer per level instead of scanning every row.',
      'Click any page node to inspect its simulated 4 KB header and slot range.',
    ],
    tryIt: [
      'Insert keys until the root node overflows and grows a new level.',
      'Search for an existing key and compare page reads against a full scan.',
      'Lower max keys per page to 3 to trigger more frequent splits.',
    ],
    duration: '5 min',
  },
  {
    id: 'lsm',
    number: '03',
    title: 'LSM-Tree & Compaction',
    shortTitle: 'LSM & Compaction',
    question: 'How do write-heavy engines ingest millions of writes per second on disk?',
    summary:
      'Instead of mutating pages in place, writes append to a sorted Memtable in RAM and flush as immutable SSTable files. Compaction merges overlapping runs and reclaims deleted tombstones.',
    takeaways: [
      'Random disk I/O disappears on the write path — everything appends sequentially.',
      'Reads check Memtable first, then L0 newest to oldest, then non-overlapping L1 runs.',
      'Bloom filters skip SSTables that definitely do not contain the lookup key.',
    ],
    tryIt: [
      'Burst-write 5 keys to trigger automatic Memtable flushes into L0.',
      'Delete an existing key and observe the tombstone shadow the older SSTable.',
      'Toggle Bloom Filters off and run a lookup to count extra disk reads.',
    ],
    duration: '5 min',
  },
  {
    id: 'buffer',
    number: '04',
    title: 'Buffer Pool & Eviction',
    shortTitle: 'Buffer Pool',
    question: 'When RAM holds only a few pages, which page gets kicked out?',
    summary:
      'A database cannot fit an entire disk in memory. Compare LRU and Clock (Second-Chance) eviction as you click disk pages or run workloads, and watch dirty victims flush back before replacement.',
    takeaways: [
      'Cache hits return instantly with zero disk reads and refresh recency.',
      'Dirty pages cost an extra disk write when evicted back to storage.',
      'Clock approximates LRU with a single reference bit per frame and a sweeping hand.',
    ],
    tryIt: [
      'Run the Sequential Scan workload and watch hit ratio collapse.',
      'Switch to Hot Set (80/20) to see frequently accessed pages stay pinned.',
      'Enable Write mode on a page and watch its dirty flush when evicted.',
    ],
    duration: '4 min',
  },
];

export const SUBJECT_ROADMAP = [
  {
    title: 'Database Internals',
    status: 'Available now',
    detail: '4 interactive labs · WAL, B-Tree, LSM-Tree, Buffer Pool',
    active: true,
  },
  {
    title: 'Networking & Packets',
    status: 'Planned next',
    detail: 'TCP handshake, congestion window, DNS resolution, TLS flow',
    active: false,
  },
  {
    title: 'Operating Systems',
    status: 'Planned',
    detail: 'Virtual memory paging, CPU scheduling, mutexes & deadlocks',
    active: false,
  },
  {
    title: 'Distributed Consensus',
    status: 'Planned',
    detail: 'Raft leader election, log replication, split-brain partitions',
    active: false,
  },
];
