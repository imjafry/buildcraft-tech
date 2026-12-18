import { Link } from "@tanstack/react-router";

/** The BuildCraft wordmark (isometric ">_" cube + name), served from /public/brand. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link to="/" className={`wordmark ${className}`} aria-label="BuildCraft — home">
      <img
        src="/brand/buildcraft-wordmark.webp"
        alt=""
        width={377}
        height={78}
        fetchPriority="high"
      />
    </Link>
  );
}

export function BrandCube({ size = 28 }: { size?: number }) {
  return (
    <img
      src="/brand/buildcraft-icon.png"
      alt=""
      width={size}
      height={Math.round((size * 183) / 160)}
      decoding="async"
    />
  );
}
