import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-3 bg-canvas p-6 text-center">
      <p className="text-5xl font-semibold text-brand-600">404</p>
      <p className="text-slate-500">We couldn’t find that page.</p>
      <Link to="/" className="text-sm font-medium text-brand-600 hover:underline">Go to your workspace</Link>
    </div>
  );
}
