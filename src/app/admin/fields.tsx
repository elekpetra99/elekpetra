"use client";

import { useState, type DragEvent, type ReactNode } from "react";
import type { Loc } from "@/lib/content";

/** Immutable array move, used by both drag and the up/down buttons. */
export const move = <T,>(arr: T[], from: number, to: number): T[] => {
  const next = arr.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

/**
 * Drag to reorder, with a keyboard/pointer alternative in the row tools.
 * Drag is the shortcut, never the only way — a handle that only works with a
 * mouse is an accessibility bug, not a feature.
 */
export function useSortable(onMove: (from: number, to: number) => void) {
  const [dragging, setDragging] = useState<number | null>(null);

  const onHandleDragStart = (index: number) => (event: DragEvent<HTMLButtonElement>) => {
    setDragging(index);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(index));
  };

  const onRowDragEnter = (index: number) => () => {
    if (dragging === null || dragging === index) return;
    onMove(dragging, index);
    setDragging(index);
  };

  const onDragEnd = () => setDragging(null);

  return { dragging, onHandleDragStart, onRowDragEnter, onDragEnd };
}

export function Row({
  index,
  total,
  label,
  sortable,
  onMove,
  onRemove,
  children,
}: {
  index: number;
  total: number;
  label: string;
  sortable: ReturnType<typeof useSortable>;
  onMove: (index: number, delta: number) => void;
  onRemove: (index: number) => void;
  children: ReactNode;
}) {
  return (
    <div
      className="row"
      data-dragging={sortable.dragging === index ? "true" : undefined}
      onDragOver={(e) => e.preventDefault()}
      onDragEnter={sortable.onRowDragEnter(index)}
    >
      <div className="row-rail">
        <button
          type="button"
          className="handle"
          draggable
          onDragStart={sortable.onHandleDragStart(index)}
          onDragEnd={sortable.onDragEnd}
          aria-label={`${label}: áthelyezés húzással`}
          title="Húzd a sor áthelyezéséhez"
        >
          ⠿
        </button>
        <span className="row-index">{String(index + 1).padStart(2, "0")}</span>
      </div>

      <div className="row-body">{children}</div>

      <div className="row-tools">
        <button
          type="button"
          onClick={() => onMove(index, -1)}
          disabled={index === 0}
          aria-label={`${label}: mozgatás fel`}
        >
          ↑
        </button>
        <button
          type="button"
          onClick={() => onMove(index, 1)}
          disabled={index === total - 1}
          aria-label={`${label}: mozgatás le`}
        >
          ↓
        </button>
        <button
          type="button"
          className="danger"
          onClick={() => onRemove(index)}
          aria-label={`${label}: törlés`}
        >
          ×
        </button>
      </div>
    </div>
  );
}

export function Group({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="group">
      <div className="group-head">
        <h2>{title}</h2>
        {note && <span className="group-note">{note}</span>}
      </div>
      {children}
    </section>
  );
}

const overCap = (a: string, b: string, max: number) => Math.max(a.length, b.length) > max;

export function LocField({
  label,
  value,
  max,
  rows = 1,
  onChange,
  hint,
  mono,
  hardCap,
}: {
  label: string;
  value: Loc;
  max: number;
  rows?: number;
  onChange: (next: Loc) => void;
  hint?: string;
  mono?: boolean;
  /** Hard-limit single-line fields; long prose gets a warning instead of a wall. */
  hardCap?: boolean;
}) {
  const hu = value.hu ?? "";
  const en = value.en ?? "";
  const over = overCap(hu, en, max);
  const missing = hu.trim() !== "" && en.trim() === "";

  return (
    <div className="field">
      <div className="field-head">
        <span className="field-label">{label}</span>
        {missing && <span className="badge-miss">EN hiányzik</span>}
        <span className={over ? "counter over" : "counter"}>
          {Math.max(hu.length, en.length)} / {max}
        </span>
      </div>

      <div className="pair">
        {(["hu", "en"] as const).map((lang) => (
          <div className="lang" key={lang}>
            <span className="lang-tag">{lang === "hu" ? "MAGYAR" : "ANGOL"}</span>
            {rows > 1 ? (
              <textarea
                aria-label={`${label} — ${lang === "hu" ? "magyar" : "angol"}`}
                className={mono ? "mono" : undefined}
                rows={rows}
                value={lang === "hu" ? hu : en}
                onChange={(e) => onChange({ ...value, [lang]: e.target.value })}
              />
            ) : (
              <input
                type="text"
                aria-label={`${label} — ${lang === "hu" ? "magyar" : "angol"}`}
                className={mono ? "mono" : undefined}
                maxLength={hardCap ? max : undefined}
                value={lang === "hu" ? hu : en}
                onChange={(e) => onChange({ ...value, [lang]: e.target.value })}
              />
            )}
          </div>
        ))}
      </div>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function TextField({
  label,
  value,
  max,
  onChange,
  hint,
  mono,
  placeholder,
}: {
  label: string;
  value: string;
  max: number;
  onChange: (next: string) => void;
  hint?: string;
  mono?: boolean;
  placeholder?: string;
}) {
  return (
    <div className="field">
      <div className="field-head">
        <span className="field-label">{label}</span>
        <span className={value.length > max ? "counter over" : "counter"}>
          {value.length} / {max}
        </span>
      </div>
      <input
        type="text"
        aria-label={label}
        className={mono ? "mono" : undefined}
        maxLength={max}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function AddRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="add-row" onClick={onClick}>
      + {label}
    </button>
  );
}
