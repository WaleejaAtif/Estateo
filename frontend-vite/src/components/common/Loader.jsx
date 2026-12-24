import Spinner from "./Spinner";

export default function Loader({
  text = "Curating listings...",
  fullScreen = false,
  size = "lg",
}) {
  return (
    <div
      className={`tn-loader ${fullScreen ? "tn-loader--fullscreen" : ""}`}
      aria-live="polite"
    >
      <Spinner size={size} label={text} />
      {text && <p className="tn-loader-text">{text}</p>}
    </div>
  );
}