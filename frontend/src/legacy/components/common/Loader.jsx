import { SkeletonBox } from "./Skeleton";

export default function Loader({
  text = "Curating listings...",
  fullScreen = false,
  size = "lg",
}) {
  return (
    <div
      className={`tn-loader ${fullScreen ? "tn-loader--fullscreen" : ""}`}
      role="status"
      aria-label={text}
    >
      <SkeletonBox
        className={
          fullScreen ? "tn-loader-skeleton tn-loader-skeleton--screen" : "tn-loader-skeleton"
        }
      />
    </div>
  );
}