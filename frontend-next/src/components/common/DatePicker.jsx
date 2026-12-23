import { useEffect, useId, useMemo, useRef, useState } from "react";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const pad = (n) => String(n).padStart(2, "0");

const toDateInputValue = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const parseValue = (value, mode) => {
  if (!value) return null;
  const datePart = String(value).slice(0, 10);
  const [year, month, day] = datePart.split("-").map(Number);
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day);
  if (mode === "datetime") {
    const timePart = String(value).slice(11, 16) || "00:00";
    const [hours, minutes] = timePart.split(":").map(Number);
    date.setHours(hours || 0, minutes || 0, 0, 0);
  } else {
    date.setHours(0, 0, 0, 0);
  }
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatDisplay = (value, mode) => {
  const date = parseValue(value, mode);
  if (!date) return "";
  const dateText = date.toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  if (mode !== "datetime") return dateText;
  const timeText = date.toLocaleTimeString("en-PK", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${dateText}, ${timeText}`;
};

const buildValue = (date, mode, previousValue) => {
  const dateText = toDateInputValue(date);
  if (mode !== "datetime") return dateText;
  const timePart = previousValue && String(previousValue).length >= 16
    ? String(previousValue).slice(11, 16)
    : "09:00";
  return `${dateText}T${timePart}`;
};

export default function DatePicker({
  label,
  name,
  value = "",
  onChange,
  error = "",
  helperText = "",
  required = false,
  disabled = false,
  mode = "date",
  min = "",
  placeholder = "Select date",
  className = "",
}) {
  const generatedId = useId();
  const inputId = name || generatedId;
  const wrapRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => {
    const parsed = parseValue(value, mode) || new Date();
    return new Date(parsed.getFullYear(), parsed.getMonth(), 1);
  });

  const selected = useMemo(() => parseValue(value, mode), [value, mode]);
  const minDate = useMemo(() => parseValue(min, mode), [min, mode]);

  useEffect(() => {
    if (open) {
      const parsed = parseValue(value, mode) || new Date();
      setViewDate(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    }
  }, [open, value, mode]);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const emitChange = (nextValue) => {
    if (onChange) {
      onChange({ target: { name, value: nextValue } });
    }
  };

  const handleSelectDay = (day) => {
    const next = buildValue(day, mode, value);
    emitChange(next);
    if (mode === "date") setOpen(false);
  };

  const handleTimeChange = (event) => {
    const time = event.target.value || "00:00";
    const base = selected || new Date();
    const dateText = toDateInputValue(base);
    emitChange(`${dateText}T${time}`);
  };

  const handleClear = () => {
    emitChange("");
    if (mode === "date") setOpen(false);
  };

  const shiftMonth = (delta) => {
    setViewDate(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + delta, 1)
    );
  };

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayText = toDateInputValue(new Date());

  const cells = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push(<span key={`blank-${i}`} className="tn-datepicker-blank" />);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    const dateText = toDateInputValue(date);
    const isSelected = selected ? toDateInputValue(selected) === dateText : false;
    const isToday = dateText === todayText;
    const isDisabled = minDate ? date < minDate && !isSelected : false;
    cells.push(
      <button
        key={dateText}
        type="button"
        className={`tn-datepicker-day ${isSelected ? "is-selected" : ""} ${
          isToday ? "is-today" : ""
        }`}
        disabled={isDisabled}
        onClick={() => handleSelectDay(date)}
      >
        {day}
      </button>
    );
  }

  const displayValue = formatDisplay(value, mode);
  const timeValue = value && String(value).length >= 16
    ? String(value).slice(11, 16)
    : "";

  return (
    <div
      className={`tn-field tn-datepicker ${error ? "has-error" : ""} ${
        disabled ? "is-disabled" : ""
      } ${className}`.trim()}
      ref={wrapRef}
    >
      {label && (
        <label htmlFor={inputId} className="tn-label">
          {label}
          {required && <span className="tn-required">*</span>}
        </label>
      )}

      <div className="tn-datepicker-control">
        <input
          id={inputId}
          name={name}
          type="text"
          value={displayValue}
          placeholder={placeholder}
          readOnly
          disabled={disabled}
          aria-invalid={Boolean(error)}
          className="tn-input tn-datepicker-display"
          onClick={() => !disabled && setOpen((current) => !current)}
          onFocus={() => !disabled && setOpen(true)}
        />
        <button
          type="button"
          className="tn-datepicker-toggle"
          disabled={disabled}
          aria-label="Open calendar"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        </button>
      </div>

      {open && !disabled && (
        <div className="tn-datepicker-popup" role="dialog" aria-label="Choose date">
          <div className="tn-datepicker-head">
            <button
              type="button"
              className="tn-datepicker-nav"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
            >
              ‹
            </button>
            <span className="tn-datepicker-title">
              {MONTHS[month]} {year}
            </span>
            <button
              type="button"
              className="tn-datepicker-nav"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
            >
              ›
            </button>
          </div>

          <div className="tn-datepicker-weekdays">
            {WEEKDAYS.map((day) => (
              <span key={day} className="tn-datepicker-weekday">
                {day}
              </span>
            ))}
          </div>

          <div className="tn-datepicker-grid">{cells}</div>

          {mode === "datetime" && (
            <div className="tn-datepicker-time">
              <label htmlFor={`${inputId}-time`}>Time</label>
              <input
                id={`${inputId}-time`}
                type="time"
                className="tn-input"
                value={timeValue}
                onChange={handleTimeChange}
              />
            </div>
          )}

          <div className="tn-datepicker-actions">
            <button type="button" className="tn-datepicker-clear" onClick={handleClear}>
              Clear
            </button>
            <button
              type="button"
              className="tn-datepicker-done"
              onClick={() => setOpen(false)}
            >
              Done
            </button>
          </div>
        </div>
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
