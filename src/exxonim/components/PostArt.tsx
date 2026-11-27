import type { CSSProperties } from "react";
import type { LucideIcon } from "lucide-react";
import {
  BadgeCheck,
  BookOpen,
  Briefcase,
  Building2,
  CalendarCheck,
  HandHeart,
  IdCard,
  Landmark,
  Plane,
  Receipt,
  Stamp,
  Store,
} from "lucide-react";
import type { BlogPost } from "@/exxonim/types";
import { cn } from "@/exxonim/utils/cn";

/**
 * PostArt - the cover a post wears when it has no photo, or its photo fails.
 *
 * The owner has no photos for most posts, and the old stand-in (a blurry grey
 * box with a letter E in it) read as a broken image, repeated across every
 * card. This draws a cover from the post itself instead: a plate in the brand
 * teal, a faint ruled texture like a filing ledger, and one large line drawing
 * picked from what the post is about (a building for company registration, an
 * ID card for a TIN, a plane for work permits). A page of posts without photos
 * then reads as a designed series rather than a row of gaps.
 *
 * Fixed colours rather than theme tokens on purpose: a cover is content, like
 * a photo, so it looks the same in light and dark mode.
 */

type Rule = { test: RegExp; icon: LucideIcon };

// First match wins, so the specific topics sit above the broad ones
// ("register an NGO" is an NGO post before it is a registration post).
const TOPICS: Rule[] = [
  { test: /\bngos?\b|non-?profit|charit/, icon: HandHeart },
  { test: /permit|foreign|residen|immigra|visa/, icon: Plane },
  { test: /\btin\b|taxpayer ident/, icon: IdCard },
  { test: /annual return/, icon: CalendarCheck },
  { test: /payroll|\bpaye\b|employer|\bnssf\b|\bsdl\b|filing/, icon: Receipt },
  { test: /licen[cs]e/, icon: BadgeCheck },
  { test: /trademark|intellectual|\bbrand\b/, icon: Stamp },
  { test: /business name/, icon: Store },
  { test: /regist|incorporat|company/, icon: Building2 },
  { test: /\btax|\bvat\b|\btra\b/, icon: Landmark },
  { test: /business|setup/, icon: Briefcase },
];

/** Three steps of the brand teal; a category keeps its shade so neighbours differ. */
const PLATES: [string, string][] = [
  ["#11636a", "#0b4b51"],
  ["#0b4b51", "#072f33"],
  ["#14555a", "#0f3d41"],
];

function pick(post: BlogPost) {
  const about = [post.title, post.slug, post.category?.label, post.category?.id]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const icon = TOPICS.find((r) => r.test.test(about))?.icon ?? BookOpen;
  const key = post.category?.id ?? post.category?.label ?? post.slug ?? "";
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return { icon, plate: PLATES[hash % PLATES.length] };
}

/** Where the drawing sits for each place a cover appears. */
const PLACEMENT = {
  // Bleeds off the bottom right corner of a card.
  card: "right-[-6%] bottom-[-16%] h-[78%]",
  // Centred in a small square thumbnail.
  thumb: "inset-0 m-auto h-[54%]",
  // Top right of the featured post, clear of the title written over its foot.
  hero: "right-[-4%] top-[-6%] h-[70%]",
  // Right of centre in the wide cover at the top of an article.
  banner: "right-[6%] top-0 bottom-0 my-auto h-[72%]",
} as const;

export function PostArt({
  post,
  variant,
  className,
}: {
  post: BlogPost;
  variant: keyof typeof PLACEMENT;
  className?: string;
}) {
  const { icon: Icon, plate } = pick(post);
  const ground: CSSProperties = {
    backgroundImage: `radial-gradient(120% 90% at 0% 0%, rgba(255,255,255,0.12), transparent 60%), linear-gradient(155deg, ${plate[0]}, ${plate[1]})`,
  };
  const ruled: CSSProperties = {
    backgroundImage:
      "linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)",
    backgroundSize: variant === "thumb" ? "12px 12px" : "28px 28px",
    maskImage: "radial-gradient(ellipse at 75% 80%, #000 10%, transparent 75%)",
    WebkitMaskImage: "radial-gradient(ellipse at 75% 80%, #000 10%, transparent 75%)",
  };

  return (
    <span aria-hidden="true" className={cn("absolute inset-0 overflow-hidden", className)} style={ground}>
      <span className="absolute inset-0" style={ruled} />
      <Icon
        strokeWidth={variant === "thumb" ? 1.75 : 1.5}
        className={cn(
          "absolute aspect-square w-auto text-white/40 transition-transform duration-500 ease-out group-hover:scale-[1.04]",
          "[&_*]:[vector-effect:non-scaling-stroke]",
          variant === "thumb" && "text-white/55",
          PLACEMENT[variant],
        )}
      />
    </span>
  );
}
