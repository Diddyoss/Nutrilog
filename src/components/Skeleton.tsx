/** Shimmering placeholder block; size it inline where it's used. */
export function Skeleton({ width, height }: { width?: string; height?: string }) {
  return <div className="skeleton" style={{ width, height }} aria-hidden="true" />;
}

/** Placeholder for the meals card while the food log loads. */
export function MealsCardSkeleton() {
  return (
    <section className="card meals-card" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="meal-group">
          <div className="skeleton-row">
            <Skeleton width="34%" height="16px" />
            <Skeleton width="56px" height="12px" />
          </div>
        </div>
      ))}
    </section>
  );
}
