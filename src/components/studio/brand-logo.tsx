import wordmark from "@/assets/buildcraft-wordmark.png.asset.json";
import icon from "@/assets/buildcraft-icon.png.asset.json";
import { studio } from "@/data/studio";

export const brandIconUrl = icon.url;

/** Full wordmark on larger screens, cube icon only on small phones. */
export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand-logo">
      {!compact && (
        <img className="brand-logo-full" src={wordmark.url} alt={studio.name} width={600} height={124} />
      )}
      <img
        className={compact ? "brand-logo-icon always" : "brand-logo-icon"}
        src={icon.url}
        alt={compact ? studio.name : ""}
        aria-hidden={compact ? undefined : true}
        width={160}
        height={183}
      />
    </span>
  );
}
