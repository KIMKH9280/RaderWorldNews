export function MapViewportPlaceholder() {
  return (
    <div className="radar-map-placeholder flex flex-1 min-h-0 flex-col items-center justify-center rounded border border-[rgba(0,255,156,0.2)] bg-[#0b0f0f] p-6">
      <div className="radar-map-placeholder__grid" aria-hidden />
      <p className="relative z-10 text-center text-sm uppercase tracking-widest text-[#7aa694]">
        MAP VIEWPORT
      </p>
      <p className="relative z-10 mt-1 text-center text-xs text-[#7aa694]/80">
        World map will be rendered here
      </p>
    </div>
  )
}
