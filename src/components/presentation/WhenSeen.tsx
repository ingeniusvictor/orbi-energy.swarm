import React, { useEffect, useRef, useState } from "react";

/** ES-20B: heavy children wait until their place is really on screen. */
export const WhenSeen: React.FC<{ className?: string; children: React.ReactNode }> = ({ className, children }) => {
  const place = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !place.current) return;
    if (typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const watcher = new IntersectionObserver((entries) => {
      if (entries.some(({ isIntersecting }) => isIntersecting)) setSeen(true);
    });
    watcher.observe(place.current);
    return () => watcher.disconnect();
  }, [seen]);
  return <div ref={place} className={className}>{seen && children}</div>;
};
