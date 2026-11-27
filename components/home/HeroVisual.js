import Image from "next/image";

const COLLAGE = [
  {
    label: "4",
    src: "https://images.unsplash.com/photo-1773332585754-f1436987743b?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDF8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    clip: "polygon(6% 2%, 98% 0%, 100% 92%, 4% 100%)",
    className: "absolute right-0 top-0 z-20 h-[46%] w-[58%] rotate-[3deg]",
  },
  { 
    label: "3",
    src: "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    clip: "polygon(50% 0%, 100% 28%, 94% 100%, 12% 92%, 0% 32%)",
    className: "absolute left-0 top-[8%] z-10 h-[40%] w-[52%] -rotate-[4deg]",
  },
  {
    label: "2",
    src: "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?q=80&w=765&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    clip: "polygon(0 12%, 88% 0%, 100% 78%, 18% 100%)",
    className: "absolute left-[18%] top-[38%] z-30 h-[38%] w-[50%] rotate-[2deg]",
  },
  {
    label: "1",
    src: "https://images.unsplash.com/photo-1523473125050-1c9405e8b208?q=80&w=1171&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    clip: "polygon(12% 0%, 100% 8%, 92% 100%, 0% 86%)",
    className: "absolute bottom-[6%] right-[4%] z-20 h-[36%] w-[48%] -rotate-[2deg]",
  },
];

export default function HeroVisual() {
  return (
    <div
      className="collage-board relative mx-auto h-[360px] w-full max-w-[340px] sm:h-[400px] sm:max-w-[380px] lg:ml-auto"
      aria-hidden
    >
      {COLLAGE.map((item) => (
        <CollagePiece key={item.label} {...item} priority />
      ))}

      {/* Solid accent shard — no photo, breaks the grid */}
      <div
        className="collage-tile absolute bottom-[18%] left-0 z-40 flex h-[28%] w-[38%] -rotate-6 flex-col justify-end border border-[var(--border)] bg-[var(--accent)] p-3 shadow-[var(--shadow-lg)]"
        style={{ clipPath: "polygon(0 18%, 100% 0%, 88% 100%, 8% 92%)" }}
      >
        <p className="text-[9px] font-medium uppercase tracking-[0.2em] text-[#f5f0e6]/75">
          Campus
        </p>
        <p className="font-display text-lg leading-tight text-[#f5f0e6]">Diversity</p>
      </div>
    </div>
  );
}

function CollagePiece({ src, clip, className, priority }) {
  return (
    <div className={`collage-tile group/tile ${className}`}>
      <div className="h-full w-full transition-[clip-path] duration-500" style={{ clipPath: clip }}>
        <div className="relative h-full w-full overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-secondary)]">
          <Image
            src={src}
            alt=""
            fill
            className="object-cover transition-transform duration-700 ease-out group-hover/tile:scale-110"
            sizes="200px"
            priority={priority}
          />
          <div className="absolute inset-0 bg-gradient-to-t transition-opacity duration-500" />
        </div>
      </div>
    </div>
  );
}
