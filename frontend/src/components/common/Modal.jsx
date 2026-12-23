import { useEffect } from "react";

export default function Modal({
  isOpen,
  onClose,
  title = "",
  subtitle = "",
  children,
  footer = null,
  size = "md", // "sm" | "md" | "lg"
  closeOnBackdrop = true,
}) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="tn-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title || "Modal Dialog"}
      onClick={closeOnBackdrop ? onClose : undefined}
    >
      <div
        className={`tn-modal tn-modal--${size}`}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || onClose) && (
          <div className="tn-modal-header">
            <div>
              {title && <h3 className="tn-modal-title">{title}</h3>}
              {subtitle && <p className="tn-modal-subtitle">{subtitle}</p>}
            </div>
            {onClose && (
              <button
                type="button"
                className="tn-modal-close"
                aria-label="Close modal"
                onClick={onClose}
              >
                ×
              </button>
            )}
          </div>
        )}

        <div className="tn-modal-body">{children}</div>

        {footer && <div className="tn-modal-footer">{footer}</div>}
      </div>
    </div>
  );
}