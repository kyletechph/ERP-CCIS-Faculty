import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";
import { useCallback, useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("rounded-2xl border border-slate-200 bg-white", className)}>{children}</section>;
}

type Tone = "blue" | "green" | "amber" | "red" | "purple" | "slate" | "teal";
const tones: Record<Tone, string> = {
  blue: "bg-brand-50 text-brand-600", green: "bg-emerald-50 text-emerald-700", amber: "bg-amber-100 text-amber-800",
  red: "bg-red-50 text-red-700", purple: "bg-violet-100 text-violet-700", slate: "bg-slate-100 text-slate-600", teal: "bg-cyan-50 text-cyan-700",
};
export function Badge({ tone = "slate", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium", tones[tone], className)}>{children}</span>;
}

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: "primary" | "secondary" | "ghost"; loading?: boolean; size?: "sm" | "md" }
export function Button({ variant = "secondary", size = "md", loading, className, children, disabled, ...rest }: BtnProps) {
  const v = {
    primary: "bg-brand-600 text-white hover:bg-brand-700",
    secondary: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
    ghost: "text-brand-600 hover:bg-brand-50",
  }[variant];
  return (
    <button {...rest} disabled={disabled || loading}
      className={cx("inline-flex items-center justify-center gap-2 rounded-lg font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2 text-sm", v, className)}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function PageHeader({ crumbs, title, subtitle, actions }: { crumbs: string[]; title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="mb-1 text-xs text-slate-400">{crumbs.join(" / ")}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, note, badge, tone = "blue", valueClass }: { label: string; value: ReactNode; note?: string; badge?: string; tone?: Tone; valueClass?: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-slate-500">{label}</p>
        {badge && <Badge tone={tone}>{badge}</Badge>}
      </div>
      <p className={cx("mt-2 text-4xl font-semibold text-ink", valueClass)}>{value}</p>
      {note && <p className="mt-2 text-xs text-slate-500">{note}</p>}
    </Card>
  );
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-400"><Loader2 className="h-4 w-4 animate-spin" />{label}</div>;
}

export function ErrorNote({ message }: { message?: string }) {
  if (!message) return null;
  return <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{message}</div>;
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return <div className="px-6 py-12 text-center"><p className="font-medium text-slate-600">{title}</p>{hint && <p className="mt-1 text-sm text-slate-400">{hint}</p>}</div>;
}

export function Banner({ tone = "amber", title, children, action }: { tone?: "amber" | "blue" | "green"; title: string; children?: ReactNode; action?: ReactNode }) {
  const t = { amber: "border-amber-200 bg-amber-50 text-amber-900", blue: "border-brand-100 bg-brand-50 text-brand-700", green: "border-emerald-200 bg-emerald-50 text-emerald-800" }[tone];
  return (
    <div className={cx("flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm", t)}>
      <div><p className="font-medium">{title}</p>{children && <p className="mt-0.5 text-[13px] opacity-90">{children}</p>}</div>
      {action}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx("max-h-[90vh] w-full overflow-auto rounded-2xl bg-white p-6 shadow-xl", wide ? "max-w-xl" : "max-w-md")}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

interface ConfirmOpts { title: string; message: string; confirmLabel?: string; danger?: boolean }
export function useConfirm() {
  const [req, setReq] = useState<(ConfirmOpts & { resolve: (ok: boolean) => void }) | null>(null);
  const confirm = useCallback((opts: ConfirmOpts) => new Promise<boolean>((resolve) => setReq({ ...opts, resolve })), []);
  const close = (ok: boolean) => { req?.resolve(ok); setReq(null); };
  const dialog = req ? (
    <Modal title={req.title} onClose={() => close(false)}>
      <p className="text-sm text-slate-600">{req.message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" onClick={() => close(false)}>Cancel</Button>
        <Button type="button" variant="primary" className={req.danger ? "bg-red-600 hover:bg-red-700" : ""} onClick={() => close(true)}>
          {req.confirmLabel ?? "Confirm"}
        </Button>
      </div>
    </Modal>
  ) : null;
  return { confirm, dialog };
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

export function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center gap-1 text-sm">
      <button disabled={page === 1} onClick={() => onPage(page - 1)} className="rounded px-2 py-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Previous page">‹</button>
      {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
        <button key={p} onClick={() => onPage(p)} className={cx("h-7 min-w-7 rounded px-2", p === page ? "bg-brand-50 font-semibold text-brand-600" : "text-slate-500 hover:bg-slate-100")}>{p}</button>
      ))}
      <button disabled={page === pages} onClick={() => onPage(page + 1)} className="rounded px-2 py-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Next page">›</button>
    </div>
  );
}

export function Avatar({ name, url, size = 36 }: { name: string; url?: string | null; size?: number }) {
  const ini = name.replace(/^(Prof\.|Dr\.)\s*/i, "").split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  return url
    ? <img src={url} alt={name} style={{ width: size, height: size }} className="rounded-full object-cover" />
    : <span style={{ width: size, height: size }} className="inline-flex items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600">{ini}</span>;
}
