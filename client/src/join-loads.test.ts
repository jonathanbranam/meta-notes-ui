import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { joinLoads } from "./join-loads";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** A load that stays running until `finish()`. */
function slowLoad() {
  let done: (() => void) | undefined;
  const load = vi.fn(() => new Promise<void>((r) => (done = r)));
  return { load, finish: () => done!() };
}

test("now() loads at once; calls while it runs remember one more", async () => {
  const { load, finish } = slowLoad();
  const loads = joinLoads(load, 100);
  loads.now();
  for (let i = 0; i < 50; i++) loads.soon();
  loads.now();
  await vi.advanceTimersByTimeAsync(1000);
  expect(load).toHaveBeenCalledTimes(1);
  finish();
  await vi.advanceTimersByTimeAsync(100);
  expect(load).toHaveBeenCalledTimes(2);
  finish();
  await vi.advanceTimersByTimeAsync(1000);
  expect(load).toHaveBeenCalledTimes(2);
});

test("a steady stream still loads by the longest wait", async () => {
  const load = vi.fn(async () => {});
  const loads = joinLoads(load, 100, 500);
  for (let i = 0; i < 20; i++) {
    loads.soon();
    await vi.advanceTimersByTimeAsync(50);
  }
  expect(load).toHaveBeenCalledTimes(2);
});

test("a failed load does not block the next", async () => {
  const load = vi.fn(async () => Promise.reject(new Error("offline")));
  const loads = joinLoads(load, 100);
  loads.now();
  await vi.advanceTimersByTimeAsync(0);
  loads.now();
  expect(load).toHaveBeenCalledTimes(2);
});
