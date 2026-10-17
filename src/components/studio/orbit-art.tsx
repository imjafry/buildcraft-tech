import { brandIconUrl } from "./brand-logo";
export function OrbitArt() {
  return (
    <div className="orbit-art" aria-hidden="true">
      <svg viewBox="0 0 520 520" fill="none">
        <defs>
          <pattern id="orbit-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" className="art-grid-line" />
          </pattern>
        </defs>
        <circle cx="260" cy="260" r="234" fill="url(#orbit-grid)" />
        <path d="M260 4V516M4 260H516" className="art-cross" />
        <g className="orbit-ring orbit-slow">
          <circle cx="260" cy="260" r="226" className="art-ring" />
          <circle cx="260" cy="34" r="5" className="art-dot" />
          <circle cx="260" cy="486" r="3" className="art-dot" />
        </g>
        <g className="orbit-ring orbit-reverse">
          <circle cx="260" cy="260" r="172" className="art-ring art-ring-dashed" />
          <circle cx="88" cy="260" r="7" className="art-dot" />
          <circle cx="432" cy="260" r="4" className="art-dot" />
        </g>
        <g className="orbit-ring orbit-fast">
          <ellipse
            cx="260"
            cy="260"
            rx="218"
            ry="94"
            transform="rotate(-40 260 260)"
            className="art-ring art-ring-lime"
          />
          <circle cx="426" cy="120" r="5" className="art-dot" />
        </g>
        <circle cx="260" cy="260" r="110" className="art-inner" />
        <circle cx="260" cy="260" r="82" className="art-core" />
        <image href={brandIconUrl} x="212" y="205" width="96" height="110" className="art-logo-mark" />
      </svg>
    </div>
  );
}
