import type { FirestoreTimestampLike } from "../types";

export function toDate(ts?: FirestoreTimestampLike | null): Date | null {
  if (!ts) return null;
  if (typeof ts.toDate === "function") return ts.toDate();
  if (typeof ts.seconds === "number") return new Date(ts.seconds * 1000);
  return null;
}

export function formatShortDate(ts?: FirestoreTimestampLike | null): string {
  const d = toDate(ts);
  if (!d) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateTime(ts?: FirestoreTimestampLike | null): string {
  const d = toDate(ts);
  if (!d) return "Just now";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatRelativeTime(ts?: FirestoreTimestampLike | null): string {
  const d = toDate(ts);
  if (!d) return "Just now";
  const diffMs = Date.now() - d.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatShortDate(ts);
}

export function getMonthKey(ts?: FirestoreTimestampLike | null): string {
  const d = toDate(ts) ?? new Date();
  return d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
}
