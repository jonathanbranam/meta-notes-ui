import { type ReactNode, useEffect, useRef, useState } from "react";
import { alertsItem, alertsNotice, closesMenu, type PushState } from "./menu-items";
import { nextTheme, setTheme, storedTheme, themeLabel } from "./theme";
import { disablePush, enablePush, pushAvailable, syncPush } from "./push";

/**
 * This device's alerts state, shared by the Menu's item and the Today view's notice: `push` is "off" until the
 * subscription check on load has finished; `run` does the alerts item's action and must be called from a tap.
 */
export function useAlerts() {
  const [push, setPush] = useState<PushState>("off");
  const [error, setError] = useState("");
  const [perm, setPerm] = useState(() => (typeof Notification === "undefined" ? "unsupported" : Notification.permission));

  useEffect(() => {
    void pushAvailable().then(async (ok) => {
      if (ok) setPush((await syncPush()) ? "on" : "available");
    });
  }, []);

  const item = alertsItem(push, perm);
  const subscribe = () =>
    void enablePush().then((err) => {
      setError(err);
      if (!err) setPush("on");
    });
  const run = () => {
    if (item?.action === "disable") void disablePush().then(() => setPush("available"));
    else if (item?.action === "enable") subscribe();
    else if (item?.action === "ask")
      void Notification.requestPermission().then((p) => {
        setPerm(p);
        if (p === "granted" && push === "available") subscribe();
      });
  };
  return { item, notice: alertsNotice(push, perm), error, run };
}

/** The top bar's dropdown: the alerts control, then `items`; every pick closes the menu. */
export function Menu({ items, alerts }: { items: { label: string; run: () => void }[]; alerts: ReturnType<typeof useAlerts> }) {
  const [shown, setShown] = useState(false);
  const [theme, setThemeState] = useState(storedTheme);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shown) return;
    const key = (e: KeyboardEvent) => closesMenu({ type: "keydown", key: e.key }) && setShown(false);
    const press = (e: PointerEvent) => closesMenu({ type: "pointerdown", inside: !!box.current?.contains(e.target as Node) }) && setShown(false);
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", press);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", press);
    };
  }, [shown]);

  const pick = (run: () => void) => () => {
    setShown(false);
    run();
  };

  let rows: ReactNode = null;
  if (shown)
    rows = (
      <ul className="menu-items" role="menu">
        {alerts.item && (
          <li role="none">
            {/* A permission prompt must run from this tap (iOS), so the alerts item runs its action directly. */}
            <button role="menuitem" disabled={!alerts.item.action} onClick={pick(alerts.run)}>{alerts.item.label}</button>
          </li>
        )}
        <li role="none">
          <button role="menuitem" onClick={pick(() => { const t = nextTheme(theme); setTheme(t); setThemeState(t); })}>{themeLabel(theme)}</button>
        </li>
        {items.map((it) => (
          <li key={it.label} role="none">
            <button role="menuitem" onClick={pick(it.run)}>{it.label}</button>
          </li>
        ))}
        {alerts.error && <li className="error">{alerts.error}</li>}
      </ul>
    );

  return (
    <div className="menu-box" ref={box}>
      <button className="menu-toggle" aria-haspopup="menu" aria-expanded={shown} aria-label="Menu" onClick={() => setShown(!shown)}>
        Menu
      </button>
      {rows}
    </div>
  );
}
