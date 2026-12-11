export const SkeletonBlock = ({ className = "" }) => (
  <div aria-hidden="true" className={`animate-pulse rounded bg-[#e8e0d1] ${className}`} />
);

export const ProductGridSkeleton = ({
  count = 5,
  className = "grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5",
}) => (
  <div
    role="status"
    aria-label="Loading products"
    className={`grid ${className}`}
  >
    {Array.from({ length: count }, (_, index) => (
      <article
        key={index}
        aria-hidden="true"
        className="overflow-hidden rounded-3xl border border-[#e7ded2] bg-white"
      >
        <SkeletonBlock className="h-64 rounded-none" />
        <div className="space-y-3 p-5">
          <SkeletonBlock className="h-3 w-1/3" />
          <SkeletonBlock className="h-5 w-3/4" />
          <SkeletonBlock className="h-6 w-1/2" />
          <SkeletonBlock className="h-11 w-full rounded-2xl" />
        </div>
      </article>
    ))}
  </div>
);

export const DetailPageSkeleton = () => (
  <main className="min-h-screen bg-[#f7f3ed] py-16">
    <div
      role="status"
      aria-label="Loading details"
      className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:gap-12"
    >
      <SkeletonBlock className="aspect-square w-full rounded-3xl" />
      <div aria-hidden="true" className="space-y-5 py-4">
        <SkeletonBlock className="h-4 w-1/3" />
        <SkeletonBlock className="h-9 w-3/4" />
        <SkeletonBlock className="h-5 w-1/2" />
        <SkeletonBlock className="h-28 w-full rounded-2xl" />
        <SkeletonBlock className="h-8 w-1/3" />
        <SkeletonBlock className="h-12 w-full rounded-2xl" />
        <SkeletonBlock className="h-12 w-full rounded-2xl" />
      </div>
    </div>
  </main>
);

export const GalleryGridSkeleton = ({ viewMode = "card" }) => (
  <div
    role="status"
    aria-label="Loading gallery"
    className={
      viewMode === "card"
        ? "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5"
        : "overflow-hidden rounded-xl border border-[#e7e0d8] bg-white"
    }
  >
    {Array.from({ length: viewMode === "card" ? 10 : 6 }, (_, index) =>
      viewMode === "card" ? (
        <SkeletonBlock key={index} className="aspect-square rounded-xl" />
      ) : (
        <div key={index} aria-hidden="true" className="flex items-center gap-4 border-b border-[#eee8e1] p-3">
          <SkeletonBlock className="h-10 w-10 shrink-0" />
          <SkeletonBlock className="h-14 flex-1" />
          <SkeletonBlock className="h-5 w-24" />
        </div>
      ),
    )}
  </div>
);
