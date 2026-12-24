/**
 * Shares runs of `fn`: at most one runs, and every call made while it does gets the one run that
 * starts after it. So no caller gets a result older than its call, and a pile-up costs one more run.
 */
export function singleFlight<T>(fn: () => Promise<T>): () => Promise<T> {
  let running: Promise<void> | null = null;
  let next: Promise<T> | null = null;
  const start = () => {
    const result = fn();
    const clear = () => void (running = null);
    running = result.then(clear, clear);
    return result;
  };
  return () => {
    if (next) return next;
    if (!running) return start();
    return (next = running.then(() => {
      next = null;
      return start();
    }));
  };
}
