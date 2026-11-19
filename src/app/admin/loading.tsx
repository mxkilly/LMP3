export default function AdminLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-black px-4">
      <div className="text-center text-white" role="status">
        <p className="text-xl font-black tracking-[0.18em]">LAMPSI</p>
        <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-gray-400">
          Checking administrator access…
        </p>
      </div>
    </main>
  );
}
