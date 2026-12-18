type AppearanceOperation = {
  key: string;
  run: () => Promise<void>;
};

type IdleWaiter = {
  resolve: () => void;
  reject: (error: unknown) => void;
};

export class AppearanceUpdates {
  private readonly pending: AppearanceOperation[] = [];
  private readonly failures = new Map<string, unknown>();
  private readonly waiters: IdleWaiter[] = [];
  private readonly settleWaiters: Array<() => void> = [];
  private readonly onSuccess: () => void;
  private readonly onError: (error: unknown) => void;
  private running = false;
  private cancelled = false;

  constructor(onSuccess: () => void, onError: (error: unknown) => void) {
    this.onSuccess = onSuccess;
    this.onError = onError;
  }

  get healthy(): boolean {
    return !this.cancelled && this.failures.size === 0;
  }

  get busy(): boolean {
    return !this.cancelled && (this.running || this.pending.length > 0);
  }

  enqueue(key: string, operation: () => Promise<void>): void {
    if (this.cancelled) return;

    const previous = this.pending.findIndex((entry) => entry.key === key);
    if (previous !== -1) this.pending.splice(previous, 1);

    this.pending.push({ key, run: operation });
    if (!this.running) void this.process();
  }

  flush(): Promise<void> {
    if (this.cancelled) return Promise.reject(this.cancelError());
    if (!this.busy) {
      return this.healthy
        ? Promise.resolve()
        : Promise.reject(this.failureError());
    }

    return new Promise((resolve, reject) => {
      this.waiters.push({ resolve, reject });
    });
  }

  settle(): Promise<void> {
    if (!this.running) return Promise.resolve();
    return new Promise((resolve) => {
      this.settleWaiters.push(resolve);
    });
  }

  cancel(): void {
    if (this.cancelled) return;

    this.cancelled = true;
    this.pending.length = 0;
    const error = this.cancelError();
    for (const waiter of this.waiters.splice(0)) waiter.reject(error);
  }

  private async process(): Promise<void> {
    this.running = true;

    try {
      while (!this.cancelled && this.pending.length > 0) {
        const operation = this.pending.shift()!;

        try {
          await operation.run();
        } catch (error) {
          if (this.cancelled) break;
          this.failures.set(operation.key, error);
          this.onError(error);
          continue;
        }

        if (this.cancelled) break;
        this.failures.delete(operation.key);
        this.onSuccess();
      }
    } finally {
      this.running = false;
      const error = this.cancelled
        ? this.cancelError()
        : this.failures.size > 0
          ? this.failureError()
          : null;

      for (const waiter of this.waiters.splice(0)) {
        if (error) waiter.reject(error);
        else waiter.resolve();
      }
      for (const resolve of this.settleWaiters.splice(0)) resolve();
    }
  }

  private failureError(): AggregateError {
    return new AggregateError(
      Array.from(this.failures.values()),
      "Some appearance changes could not be applied. Retry those changes before saving.",
    );
  }

  private cancelError(): Error {
    const error = new Error("The appearance editor was closed.");
    error.name = "AbortError";
    return error;
  }
}
