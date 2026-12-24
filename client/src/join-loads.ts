/**
 * Joins the loads a burst of changes asks for. `soon()` loads `wait` ms after the last call (but no
 * later than `maxWait` after the first, so a steady stream still updates); `now()` loads at once. While
 * a load runs, at most one more is remembered, and it runs after.
 */
export function joinLoads(load: () => Promise<unknown>, wait = 300, maxWait = 2000) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let since = 0;
  let running = false;
  let again = false;
  const run = () => {
    clearTimeout(timer);
    timer = undefined;
    running = true;
    void load()
      .catch(() => {})
      .then(() => {
        running = false;
        if (!again) return;
        again = false;
        soon();
      });
  };
  const soon = () => {
    if (running) return void (again = true);
    if (timer === undefined) since = Date.now();
    else clearTimeout(timer);
    timer = setTimeout(run, Math.max(0, Math.min(wait, since + maxWait - Date.now())));
  };
  const now = () => (running ? void (again = true) : run());
  return { soon, now };
}
