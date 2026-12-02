import { Suspense, useEffect, useState, type ReactNode } from 'react';

/** Mount on the first visit and retain local editor and filter state on return. */
export function DeferredScreen({
  active,
  className = '',
  children,
}: {
  active: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [visited, setVisited] = useState(active);
  useEffect(() => {
    if (active) setVisited(true);
  }, [active]);

  if (!active && !visited) return null;
  return (
    <section className={`screen ${className}${active ? ' active' : ''}`}>
      <Suspense fallback={<p className="small" role="status">正在加载内容…</p>}>
        {children}
      </Suspense>
    </section>
  );
}
