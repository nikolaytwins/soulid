"use client";

import { useState } from "react";
import { translatePendingAction } from "../actions";

type Labels = {
  button: string;
  hint: string;
  running: string;
  done: string;
  failed: string;
  stopped: string;
};

function fill(text: string, values: Record<string, number>): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));
}

export function TranslateAllButton({ labels }: { labels: Labels }) {
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");

  async function run() {
    setRunning(true);
    const failedIds: string[] = [];
    let done = 0;
    try {
      for (;;) {
        const result = await translatePendingAction(failedIds);
        if (!result.ok) {
          setMessage(labels.stopped);
          return;
        }
        done += result.translated;
        failedIds.push(...result.failedIds);
        const left = Math.max(0, result.remaining - result.failedIds.length);
        if (left === 0 || (result.translated === 0 && result.failedIds.length === 0)) {
          setMessage(
            fill(labels.done, { done }) + (failedIds.length ? " " + fill(labels.failed, { failed: failedIds.length }) : "")
          );
          return;
        }
        setMessage(fill(labels.running, { done, left }));
      }
    } catch {
      setMessage(fill(labels.stopped, { done }));
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="mt-3 flex max-w-2xl flex-col gap-1.5">
      <button
        type="button"
        onClick={run}
        disabled={running}
        className="v3-btn-red self-start rounded-none px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
      >
        {labels.button}
      </button>
      <p className="text-xs text-muted">{message || labels.hint}</p>
    </div>
  );
}
