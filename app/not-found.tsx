import Link from "next/link";
export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="text-center">
        <div className="text-5xl font-semibold text-slate-300">404</div>
        <h1 className="mt-2 text-xl">Page not found</h1>
        <p className="muted mt-1">The page you are looking for does not exist or you do not have access.</p>
        <Link href="/" className="btn-primary mt-5">Go to home</Link>
      </div>
    </main>
  );
}
