export function SectionPlaceholder({ title, note }: { title: string; note: string }) {
  return (
    <section>
      <h1 className="text-3xl font-semibold tracking-tight text-[#1c2430]">{title}</h1>
      <p className="mt-1 text-sm text-[#6d7885]">Shared admin navigation · sample shell</p>
      <div className="mt-6 max-w-xl rounded-xl border border-[#e7eef2] bg-white px-5 py-6 text-sm leading-6 text-[#3d4c5c] shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        {note}
      </div>
    </section>
  );
}
