import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';

// Bottom sheet. Tap outside, press Esc or drag the top down to close.
export function Sheet({ title, subtitle, icon, accent, onClose, children }) {
  const [dragY, setDragY] = useState(0);
  const startY = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('sheet-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('sheet-open');
    };
  }, [onClose]);

  const down = (e) => {
    startY.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => startY.current != null && setDragY(Math.max(0, e.clientY - startY.current));
  const up = () => {
    if (dragY > 110) onClose();
    startY.current = null;
    setDragY(0);
  };

  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        style={dragY ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined}
      >
        <div className="sheet-drag" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className="sheet-grabber" />
          <div className="sheet-header">
            {icon && (
              <div className="sheet-icon" style={{ color: accent }}>
                <Icon name={icon} />
              </div>
            )}
            <div className="sheet-titles">
              <div className="sheet-title">{title}</div>
              {subtitle && <div className="sheet-sub">{subtitle}</div>}
            </div>
            <button className="round-btn" onClick={onClose} onPointerDown={(e) => e.stopPropagation()} aria-label="Close">
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

// Big Apple-style slider. vertical for brightness / blinds, horizontal for volume.
// onCommit fires once when the finger lifts, so HA isn't flooded with calls.
export function Slider({ value, onCommit, onChange, color = 'var(--amber)', vertical = true, label, ariaLabel, disabled }) {
  const ref = useRef();
  const [drag, setDrag] = useState(null);
  const [pending, setPending] = useState(null);

  useEffect(() => {
    setPending(null);
  }, [value]);
  useEffect(() => {
    if (pending == null) return;
    const t = setTimeout(() => setPending(null), 5000);
    return () => clearTimeout(t);
  }, [pending]);

  const calc = (e) => {
    const r = ref.current.getBoundingClientRect();
    const ratio = vertical ? (r.bottom - e.clientY) / r.height : (e.clientX - r.left) / r.width;
    return Math.round(Math.max(0, Math.min(1, ratio)) * 100);
  };
  const down = (e) => {
    if (disabled) return;
    ref.current.setPointerCapture(e.pointerId);
    const v = calc(e);
    setDrag(v);
    onChange?.(v);
  };
  const move = (e) => {
    if (drag == null) return;
    const v = calc(e);
    setDrag(v);
    onChange?.(v);
  };
  const up = () => {
    if (drag == null) return;
    setPending(drag);
    onCommit(drag);
    setDrag(null);
  };
  const key = (e) => {
    const step = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 5 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -5 : 0;
    if (!step) return;
    e.preventDefault();
    const v = Math.max(0, Math.min(100, (pending ?? value ?? 0) + step));
    setPending(v);
    onCommit(v);
  };

  const shown = drag ?? pending ?? value ?? 0;
  return (
    <div
      ref={ref}
      className={`slider ${vertical ? 'vertical' : 'horizontal'}${disabled ? ' disabled' : ''}${vertical && shown > 14 ? ' label-on-fill' : ''}`}
      style={{ '--fill': color }}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
    >
      <div className="slider-fill" style={vertical ? { height: `${shown}%` } : { width: `${shown}%` }} />
      <div className="slider-label">{label ? label(shown) : `${shown}%`}</div>
    </div>
  );
}

// Press and hold to confirm. Used for the gate and for stopping a running
// dishwasher or dryer, so a pocket tap can't do either.
export function HoldButton({ label, onConfirm, color = 'var(--orange)', duration = 900, icon, disabled }) {
  const [holding, setHolding] = useState(false);
  const [done, setDone] = useState(false);
  const timer = useRef();

  useEffect(() => () => clearTimeout(timer.current), []);

  const start = (e) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setHolding(true);
    timer.current = setTimeout(() => {
      setHolding(false);
      setDone(true);
      navigator.vibrate?.(30);
      onConfirm();
      setTimeout(() => setDone(false), 1400);
    }, duration);
  };
  const cancel = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };

  return (
    <button
      className={`hold${holding ? ' holding' : ''}${done ? ' done' : ''}`}
      style={{ '--accent': color, '--dur': `${duration}ms` }}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      disabled={disabled}
    >
      <span className="hold-fill" />
      <span className="hold-label">
        {icon && <Icon name={done ? 'check' : icon} size={20} />}
        {done ? 'Sent' : holding ? 'Keep holding…' : label}
      </span>
    </button>
  );
}

export function Chips({ options, value, onSelect, ariaLabel, labelOf = (o) => o }) {
  return (
    <div className="chips" role="radiogroup" aria-label={ariaLabel}>
      {options.map((opt) => (
        <button key={opt} role="radio" aria-checked={opt === value} className={`chip${opt === value ? ' active' : ''}`} onClick={() => onSelect(opt)}>
          {labelOf(opt)}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} className={`toggle${checked ? ' on' : ''}`} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}
