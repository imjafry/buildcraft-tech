import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { db } from "./session";

/**
 * Clock aligned to the database server: the browser's clock is never trusted for deadlines.
 * We read now() from Postgres once a minute and keep an offset against performance.now().
 */
export function useServerClock() {
  const { data } = useQuery({
    queryKey: ["server-time"],
    refetchInterval: 60_000,
    staleTime: 55_000,
    queryFn: async () => {
      const t0 = performance.now();
      const { data: server, error } = await db().rpc("server_time");
      const t1 = performance.now();
      if (error || !server) return null;
      return { serverMs: new Date(server).getTime(), at: t0 + (t1 - t0) / 2 };
    },
  });
  const [tick, setTick] = useState(() => performance.now());
  useEffect(() => {
    const id = window.setInterval(() => setTick(performance.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return data ? data.serverMs + (tick - data.at) : null;
}

export function formatDuration(ms: number) {
  const s = Math.max(0, Math.floor(Math.abs(ms) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

interface Timed {
  status: string;
  deadline_at: string | null;
  paused_at: string | null;
  accepted_at?: string | null;
  completed_at?: string | null;
}

export function remainingMs(s: Timed, now: number | null) {
  if (!s.deadline_at || now === null) return null;
  const deadline = new Date(s.deadline_at).getTime();
  if (s.status === "paused" && s.paused_at) return deadline - new Date(s.paused_at).getTime();
  if (
    (s.status === "completed" || s.status === "delivered" || s.status === "closed") &&
    s.completed_at
  )
    return deadline - new Date(s.completed_at).getTime();
  return deadline - now;
}

export function ChallengeClock({
  submission,
  clock,
  compact = false,
}: {
  submission: Timed;
  clock: number | null;
  compact?: boolean;
}) {
  const ms = remainingMs(submission, clock);
  if (ms === null)
    return (
      <span className="ad-clock ad-clock-idle">
        {submission.deadline_at ? "Syncing…" : "Not started"}
      </span>
    );
  const paused = submission.status === "paused";
  const finished = ["completed", "delivered", "closed"].includes(submission.status);
  const overdue = ms < 0;
  const total = 24 * 3600 * 1000;
  const pct = Math.max(0, Math.min(1, ms / total));
  const label = finished
    ? overdue
      ? `Finished ${formatDuration(ms)} late`
      : `Finished with ${formatDuration(ms)} to spare`
    : paused
      ? `Paused · ${formatDuration(ms)} left`
      : overdue
        ? `Overdue by ${formatDuration(ms)}`
        : `${formatDuration(ms)} left`;
  return (
    <span
      className="ad-clock"
      data-state={
        finished ? "done" : paused ? "paused" : overdue ? "overdue" : pct < 0.25 ? "low" : "ok"
      }
      role="timer"
      aria-live="off"
      aria-label={label}
    >
      {!compact && (
        <span className="ad-clock-bar" aria-hidden="true">
          <i style={{ width: `${pct * 100}%` }} />
        </span>
      )}
      <span className="ad-clock-text">{label}</span>
    </span>
  );
}
