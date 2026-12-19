import {
  CheckCircle2,
  Clock,
  Eye,
  Flag,
  UserCheck,
  Wrench,
  XCircle,
} from "lucide-react";
import { PRIORITY_STYLES, STATUS_STYLES } from "../../constants";
import type { ComplaintPriority, ComplaintStatus } from "../../types";

export function StatusLabel({ status }: { status: ComplaintStatus }) {
  const style = STATUS_STYLES[status];

  const Icon =
    status === "Submitted"
      ? Clock
      : status === "Under Review"
        ? Eye
        : status === "Assigned"
          ? UserCheck
          : status === "In Progress"
            ? Wrench
            : status === "Resolved"
              ? CheckCircle2
              : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${style.bg} ${style.text} ${style.border}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{style.label}</span>
    </span>
  );
}

export function PriorityLabel({ priority }: { priority: ComplaintPriority }) {
  const style = PRIORITY_STYLES[priority];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${style.bg} ${style.text} ${style.border}`}
    >
      <Flag className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{priority}</span>
    </span>
  );
}
