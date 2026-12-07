/**
 * Visible fallback for a lazily loaded page. The guide and catalogue chunks are
 * large, so an empty black `main` read as a broken page on a slow connection.
 */
export default function PageLoading({ label }: { label: string }) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-dvh items-center justify-center px-6"
      aria-busy="true"
    >
      <p role="status" className="text-sm text-zinc-400">
        {label}
      </p>
    </main>
  );
}
