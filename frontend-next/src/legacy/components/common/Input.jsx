import { useId, useState } from "react";

export default function Input({
  label,
  type = "text",
  name,
  value,
  onChange,
  onBlur,
  placeholder = "",
  error = "",
  helperText = "",
  required = false,
  disabled = false,
  showPasswordToggle = false,
  className = "",
  ...props
}) {
  const generatedId = useId();
  const inputId = props.id || name || generatedId;
  const [passwordVisible, setPasswordVisible] = useState(false);

  const isPassword = type === "password";
  const effectiveType =
    isPassword && showPasswordToggle && passwordVisible ? "text" : type;

  const togglePasswordVisibility = () => {
    setPasswordVisible((prev) => !prev);
  };

  return (
    <div
      className={`tn-field ${error ? "has-error" : ""} ${
        disabled ? "is-disabled" : ""
      } ${className}`.trim()}
    >
      {label && (
        <label htmlFor={inputId} className="tn-label">
          {label}
          {required && <span className="tn-required">*</span>}
        </label>
      )}

      {isPassword && showPasswordToggle ? (
        <div className="tn-input-wrap">
          <input
            id={inputId}
            name={name}
            type={effectiveType}
            value={value ?? ""}
            onChange={onChange}
            onBlur={onBlur}
            placeholder={placeholder}
            required={required}
            disabled={disabled}
            aria-invalid={Boolean(error)}
            className="tn-input tn-input--with-toggle"
            {...props}
          />
          <button
            type="button"
            className="tn-password-toggle"
            onClick={togglePasswordVisibility}
            aria-label={passwordVisible ? "Hide password" : "Show password"}
            aria-pressed={passwordVisible}
            tabIndex={-1}
          >
            {passwordVisible ? (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>
      ) : (
        <input
          id={inputId}
          name={name}
          type={effectiveType}
          value={value ?? ""}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          className="tn-input"
          {...props}
        />
      )}

      {error ? (
        <span className="tn-field-error" role="alert">
          {error}
        </span>
      ) : (
        helperText && <span className="tn-field-helper">{helperText}</span>
      )}
    </div>
  );
}