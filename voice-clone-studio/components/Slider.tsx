"use client";

interface SliderProps {
  id: string;
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  leftLabel?: string;
  rightLabel?: string;
  disabled?: boolean;
}

export default function Slider(p: SliderProps) {
  const fill = ((p.value - p.min) / (p.max - p.min)) * 100;
  return (
    <div className={p.disabled ? "opacity-50" : undefined}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={p.id} className="label" title={p.hint}>
          {p.label}
        </label>
        <span className="font-mono text-xs text-zinc-300">{p.format ? p.format(p.value) : p.value.toFixed(2)}</span>
      </div>
      <input
        id={p.id}
        type="range"
        className="slider"
        min={p.min}
        max={p.max}
        step={p.step}
        value={p.value}
        disabled={p.disabled}
        onChange={(e) => p.onChange(Number(e.target.value))}
        style={{ ["--fill" as string]: `${fill}%` }}
        aria-describedby={p.hint ? `${p.id}-hint` : undefined}
      />
      {(p.leftLabel || p.rightLabel) && (
        <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
          <span>{p.leftLabel}</span>
          <span>{p.rightLabel}</span>
        </div>
      )}
      {p.hint && (
        <p id={`${p.id}-hint`} className="sr-only">
          {p.hint}
        </p>
      )}
    </div>
  );
}
