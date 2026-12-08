export interface ImageTileJob {
  containerID: number;
  containerName: string;
  renderKey: string;
  produceBytes: () => Promise<number[] | null>;
}

export interface ImageSendOutcome {
  ok: boolean;
  detail?: string;
}

export type ImageSenderFn = (
  containerID: number,
  containerName: string,
  imageData: number[]
) => Promise<ImageSendOutcome>;

/**
 * Serialized, epoch-cancellable, hash-deduplicated BLE image queue for Even G2.
 * - Strictly awaits one `updateImageRawData` transfer at a time (never sends concurrently).
 * - `bumpEpoch()` immediately cancels stale queued tiles when switching pages or rebuilding layout.
 * - Skips re-transmission when `(containerID, renderKey)` matches the last successfully delivered tile.
 */
export class ImageTransferQueue {
  private epoch = 0;
  private pendingByContainer = new Map<number, ImageTileJob>();
  private pendingOrder: number[] = [];
  private sentKeyByContainer = new Map<number, string>();
  private running = false;

  constructor(
    private readonly sender: ImageSenderFn,
    private readonly onError?: (msg: string) => void
  ) {}

  get currentEpoch(): number {
    return this.epoch;
  }

  /** Cancel all pending tiles and reset deduplication cache (call on page rebuild/switch). */
  bumpEpoch(clearSentCache = true): number {
    this.epoch += 1;
    this.pendingByContainer.clear();
    this.pendingOrder = [];
    if (clearSentCache) {
      this.sentKeyByContainer.clear();
    }
    return this.epoch;
  }

  enqueue(jobs: ImageTileJob[], expectedEpoch?: number): void {
    const targetEpoch = expectedEpoch ?? this.epoch;
    if (targetEpoch !== this.epoch) return;

    for (const job of jobs) {
      if (this.sentKeyByContainer.get(job.containerID) === job.renderKey) {
        continue;
      }
      if (!this.pendingByContainer.has(job.containerID)) {
        this.pendingOrder.push(job.containerID);
      }
      // Latest job for a container supersedes any older queued job for the same container
      this.pendingByContainer.set(job.containerID, job);
    }

    if (!this.running && this.pendingOrder.length > 0) {
      void this.drain();
    }
  }

  async waitIdle(): Promise<void> {
    while (this.running || this.pendingOrder.length > 0) {
      await new Promise((r) => setTimeout(r, 10));
    }
  }

  private async drain(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      while (this.pendingOrder.length > 0) {
        const jobEpoch = this.epoch;
        const containerID = this.pendingOrder.shift()!;
        const job = this.pendingByContainer.get(containerID);
        this.pendingByContainer.delete(containerID);
        if (!job) continue;

        if (jobEpoch !== this.epoch) continue;
        if (this.sentKeyByContainer.get(job.containerID) === job.renderKey) continue;

        let bytes: number[] | null = null;
        try {
          bytes = await job.produceBytes();
        } catch (err) {
          this.onError?.(`Tile render error (${job.containerName}): ${String(err)}`);
          continue;
        }

        if (jobEpoch !== this.epoch || !bytes || bytes.length === 0) continue;

        try {
          const outcome = await this.sender(job.containerID, job.containerName, bytes);
          if (jobEpoch === this.epoch) {
            if (outcome.ok) {
              this.sentKeyByContainer.set(job.containerID, job.renderKey);
            } else {
              this.onError?.(
                `Image transfer non-success (${job.containerName}): ${outcome.detail ?? "failed"}`
              );
            }
          }
        } catch (err) {
          this.onError?.(`Image transfer exception (${job.containerName}): ${String(err)}`);
        }
      }
    } finally {
      this.running = false;
      if (this.pendingOrder.length > 0) {
        void this.drain();
      }
    }
  }
}
