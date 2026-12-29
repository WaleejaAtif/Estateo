import { useState } from "react";
import { Skeleton } from "./Skeleton";

const DEFAULT_FALLBACK = "/images/placeholders/property-placeholder.jpg";

export default function ImageWithSkeleton({
  src,
  alt = "",
  className = "",
  wrapperClassName = "",
  fallbackSrc = DEFAULT_FALLBACK,
  loading = "lazy",
  onLoad,
  onError,
  style,
  imgStyle,
  ...props
}) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [status, setStatus] = useState(src ? "loading" : "empty");

  const handleLoad = (event) => {
    setStatus("loaded");
    onLoad?.(event);
  };

  const handleError = (event) => {
    if (fallbackSrc && currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc);
      setStatus("loading");
    } else {
      setStatus("error");
    }
    onError?.(event);
  };

  const showSkeleton = status === "loading" || status === "empty";

  return (
    <span
      className={`tn-img-skeleton ${wrapperClassName}`.trim()}
      style={style}
      aria-hidden={status === "loaded" ? undefined : true}
    >
      {showSkeleton && <Skeleton className="tn-skeleton-fill" />}
      {currentSrc && status !== "error" && (
        <img
          src={currentSrc}
          alt={alt}
          className={className}
          loading={loading}
          onLoad={handleLoad}
          onError={handleError}
          style={imgStyle}
          {...props}
        />
      )}
    </span>
  );
}
