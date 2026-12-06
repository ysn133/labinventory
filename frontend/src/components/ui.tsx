import type { ReactNode } from "react";
import {
  Beaker,
  FlaskConical,
  Microscope,
  Monitor,
  ScanLine,
  Scale,
  X,
} from "lucide-react";
import type { EquipmentStatus } from "../types";

export const STATUS_STYLES: Record<EquipmentStatus, string> = {
  Disponible: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  "En utilisation": "bg-blue-50 text-blue-700 ring-blue-600/20",
  "En maintenance": "bg-amber-50 text-amber-700 ring-amber-600/20",
  "Hors service": "bg-rose-50 text-rose-700 ring-rose-600/20",
};

export const STATUS_COLORS: Record<EquipmentStatus, string> = {
  Disponible: "#10b981",
  "En utilisation": "#3b82f6",
  "En maintenance": "#f59e0b",
  "Hors service": "#f43f5e",
};

export function StatusBadge({ status }: { status: EquipmentStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${STATUS_STYLES[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

export function EquipmentIcon({
  type,
  className = "h-5 w-5",
}: {
  type: string;
  className?: string;
}) {
  const props = { className, strokeWidth: 1.8 };
  if (type === "microscope") return <Microscope {...props} />;
  if (type === "scan") return <ScanLine {...props} />;
  if (type === "monitor") return <Monitor {...props} />;
  if (type === "scale") return <Scale {...props} />;
  if (type === "beaker") return <Beaker {...props} />;
  return <FlaskConical {...props} />;
}

export function Modal({
  open,
  title,
  description,
  children,
  onClose,
  size = "md",
}: {
  open: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  size?: "sm" | "md" | "lg";
}) {
  if (!open) return null;

  const maxWidth =
    size === "sm" ? "sm:max-w-md" : size === "lg" ? "sm:max-w-2xl" : "sm:max-w-xl";

  return (
    <div
      aria-labelledby="dialog-title"
      aria-modal="true"
      className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"
      role="dialog"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-white/10 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6 ${maxWidth}`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              className="text-lg font-bold tracking-tight text-slate-950"
              id="dialog-title"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-sm leading-5 text-slate-500">
                {description}
              </p>
            )}
          </div>
          <button
            aria-label="Fermer"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <p className="mb-1.5 text-[11px] font-bold tracking-[0.14em] text-indigo-600 uppercase">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">
          {title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">
          {description}
        </p>
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  );
}

export const buttonPrimary =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm shadow-indigo-950/10 transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-200";

export const buttonSecondary =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-3 focus:ring-slate-100";

export const inputClass =
  "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100";

export const cardClass =
  "rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.035)]";
