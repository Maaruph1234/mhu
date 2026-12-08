import { Link } from "react-router-dom";
import { Logo } from "../components/ui/Logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#03060d] px-6 text-center">
      <Logo size="xl" />
      <div className="mt-8 text-7xl font-extrabold tracking-tight text-accent">404</div>
      <h1 className="mt-3 text-2xl font-semibold text-white">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-400">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <div className="mt-8 flex gap-3">
        <Link
          to="/"
          className="rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-white hover:opacity-90"
        >
          Go home
        </Link>
        <Link
          to="/dashboard"
          className="rounded-xl border border-white/15 px-6 py-3 text-sm font-semibold text-white hover:bg-white/5"
        >
          Dashboard
        </Link>
      </div>
    </div>
  );
}
