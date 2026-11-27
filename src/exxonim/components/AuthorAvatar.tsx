import { useState } from "react";
import { getAuthorInitials } from "@/exxonim/utils/blog";

/**
 * An author's photo, or their initials when there is no photo or it fails to
 * load. A photo path that pointed at a missing file used to show the
 * browser's broken-image icon on every blog card.
 */
export function AuthorAvatar({
  name,
  src,
  imgClassName,
  fallbackClassName,
}: {
  name: string;
  src?: string;
  imgClassName: string;
  fallbackClassName: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (src && failedSrc !== src) {
    return (
      <img
        className={imgClassName}
        src={src}
        alt=""
        loading="lazy"
        onError={() => setFailedSrc(src)}
      />
    );
  }
  return (
    <span aria-hidden="true" className={fallbackClassName}>
      {getAuthorInitials(name)}
    </span>
  );
}
