export default function ResultSkeleton() {
  return (
    <div data-testid="result-skeleton" aria-hidden="true" className="pt-2">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} data-testid="skeleton-card" className="border-b border-line py-5 last:border-b-0">
          <div className="skeleton-block h-5 w-3/5 rounded" />
          <div className="skeleton-block mt-3 h-3.5 w-2/5 rounded" />
          <div className="skeleton-block mt-3 h-3.5 w-full rounded" />
          <div className="skeleton-block mt-2 h-3.5 w-4/5 rounded" />
        </div>
      ))}
    </div>
  );
}
