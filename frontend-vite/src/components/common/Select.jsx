import { useId } from "react";

export default function Select({
  label,
  name,
  value,
  onChange,
  onBlur,
  options = [], // array of { value, label } or strings
  placeholder = "Select an option",
  error = "",
  helperText = "",
  required = false,
  disabled = false,
  className = "",
  ...props
}) {
  const generatedId = useId();
  const selectId = props.id || name || generatedId;

  return (
    <div
      className={`tn-field ${error ? "has-error" : ""} ${
        disabled ? "is-disabled" : ""
      } ${className}`.trim()}
    >
      {label && (
        <label htmlFor={selectId} className="tn-label">
          {label}
          {required && <span className="tn-required">*</span>}
        </label>
      )}

      <select
        id={selectId}
        name={name}
        value={value ?? ""}
        onChange={onChange}
        onBlur={onBlur}
        required={required}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        className="tn-select"
        {...props}
      >
        {placeholder && (
          <option value="" disabled={required}>
            {placeholder}
          </option>
        )}
        {options.map((opt) => {
          const optValue = typeof opt === "object" ? opt.value : opt;
          const optLabel = typeof opt === "object" ? opt.label : opt;
          return (
            <option key={String(optValue)} value={optValue}>
              {optLabel}
            </option>
          );
        })}
      </select>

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