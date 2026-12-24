import { expect, test } from "vitest";
import { singleFlight } from "./single-flight";

test("calls during a run share the one that follows; a failure does not stick", async () => {
  const ends: ((ok: boolean) => void)[] = [];
  const run = singleFlight(
    () => new Promise<number>((res, rej) => {
      const n = ends.length + 1;
      ends.push((ok) => (ok ? res(n) : rej(new Error("boom"))));
    }),
  );
  const first = run();
  const later = [run(), run(), run()];
  expect(ends).toHaveLength(1);
  ends[0](false);
  await expect(first).rejects.toThrow("boom");
  await new Promise((r) => setImmediate(r));
  expect(ends).toHaveLength(2);
  ends[1](true);
  expect(await Promise.all(later)).toEqual([2, 2, 2]);
  const after = run();
  ends[2](true);
  expect(await after).toBe(3);
});
