export default function StudentLoading() {
  return (
    <main className="min-h-screen bg-[var(--color-neutral-50)] pb-10" aria-busy="true">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10">
        <div className="h-8 w-64 animate-pulse rounded-xl bg-[var(--color-neutral-200)]" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-48 animate-pulse rounded-2xl bg-[var(--color-neutral-200)]"
            />
          ))}
        </div>
      </div>
      <span className="sr-only">Đang tải...</span>
    </main>
  );
}
