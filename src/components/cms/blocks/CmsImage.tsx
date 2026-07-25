/**
 * Every image a built page renders. A plain <img> on purpose: the src is an
 * arbitrary operator-supplied URL (Supabase storage, or anywhere they paste
 * from), which next/image would need allow-listed per host. The classes here
 * are the only thing standing between a 4000px upload and a broken phone
 * layout, so they live in one place rather than at each call site.
 */
export function CmsImage({
  src,
  alt,
  className,
  priority = false,
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- arbitrary operator URLs, see above
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={["h-auto w-full rounded-card object-cover", className].filter(Boolean).join(" ")}
    />
  );
}
