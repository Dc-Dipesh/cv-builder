import { type CvData, type CvSummary, ERROR_CODES, type UpdateCvInput } from '@europass/shared';
import { ApiError } from '@/lib/api-error';

export interface CvChanges {
  title?: string;
  templateId?: string;
  data?: CvData;
}

export type SaveState =
  | { status: 'saved' | 'pending' | 'saving' | 'conflict' }
  | { status: 'error'; message: string; willRetry: boolean };

interface SaveQueueOptions {
  revision: number;
  save: (input: UpdateCvInput) => Promise<Pick<CvSummary, 'revision'>>;
  /** Called after each successful save. */
  onSaved?: () => void;
  /** How long typing must pause before a save starts. */
  delay?: number;
  retryDelays?: number[];
}

/**
 * Sends changes to the server one request at a time.
 *
 * Every save names the revision it builds on, and the server refuses an outdated one. Two saves in
 * flight would therefore reject each other, so everything that changes a CV goes through here:
 * autosave, photo changes and the download, which must not be overtaken by an edit.
 */
export class SaveQueue {
  revision: number;
  private state: SaveState = { status: 'saved' };
  private pending: CvChanges | null = null;
  private tail: Promise<unknown> = Promise.resolve();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private readonly listeners = new Set<() => void>();
  private readonly delay: number;
  private readonly retryDelays: number[];

  constructor(private readonly options: SaveQueueOptions) {
    this.revision = options.revision;
    this.delay = options.delay ?? 1_000;
    this.retryDelays = options.retryDelays ?? [3_000, 10_000, 30_000];
  }

  readonly getState = (): SaveState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  get hasUnsavedChanges(): boolean {
    return this.pending !== null || this.state.status === 'saving';
  }

  /** Notes a change. Later values for the same part replace earlier ones. */
  push(changes: CvChanges): void {
    this.pending = { ...this.pending, ...changes };
    if (this.state.status === 'conflict') return;
    if (this.state.status !== 'saving') this.setState({ status: 'pending' });
    this.schedule(this.delay);
  }

  /** Saves everything now. Rejects if that does not work. */
  flush(): Promise<void> {
    clearTimeout(this.timer);
    return this.enqueue(() => this.savePending());
  }

  /** Runs something that must not overlap with a save, once all changes have been saved. */
  exclusive<T>(task: (revision: number) => Promise<T>): Promise<T> {
    clearTimeout(this.timer);
    return this.enqueue(async () => {
      await this.savePending();
      return task(this.revision);
    });
  }

  /** Settles a conflict in favour of this version, by building on the newest revision instead. */
  overwrite(latestRevision: number): Promise<void> {
    this.revision = latestRevision;
    this.setState({ status: 'pending' });
    return this.flush();
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.tail.then(task);
    this.tail = run.catch(() => undefined);
    return run;
  }

  private schedule(delay: number): void {
    clearTimeout(this.timer);
    // A failure is already visible in the state, so nothing is left to handle here.
    this.timer = setTimeout(() => void this.flush().catch(() => undefined), delay);
  }

  private async savePending(): Promise<void> {
    while (this.pending) {
      if (this.state.status === 'conflict') throw conflictError();
      const changes = this.pending;
      this.pending = null;
      this.setState({ status: 'saving' });
      try {
        const { revision } = await this.options.save({ ...changes, revision: this.revision });
        this.revision = revision;
        this.failures = 0;
      } catch (error) {
        // Anything typed while the request was running is newer and wins.
        this.pending = { ...changes, ...(this.pending as CvChanges | null) };
        this.handleFailure(ApiError.from(error));
        throw error;
      }
      this.options.onSaved?.();
    }
    if (this.state.status === 'saving' || this.state.status === 'pending') {
      this.setState({ status: 'saved' });
    }
  }

  private handleFailure(error: ApiError): void {
    if (error.code === ERROR_CODES.CV_REVISION_CONFLICT) {
      this.setState({ status: 'conflict' });
      return;
    }
    const willRetry = error.status === null || error.status === 429 || error.status >= 500;
    this.setState({ status: 'error', message: error.message, willRetry });
    if (willRetry) {
      this.schedule(this.retryDelays[Math.min(this.failures, this.retryDelays.length - 1)] ?? 30_000);
      this.failures += 1;
    }
  }

  private setState(state: SaveState): void {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
}

function conflictError(): ApiError {
  return new ApiError(
    'This CV was changed somewhere else. Choose which version to keep first.',
    409,
    ERROR_CODES.CV_REVISION_CONFLICT,
  );
}
