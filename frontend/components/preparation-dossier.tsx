"use client";

import { Folder, X } from "lucide-react";
import { useRef, useState } from "react";

export function PreparationDossier({
  notes,
  onChange,
}: {
  notes: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number }>();
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);
  return (
    <div className="guided-dossier">
      {open && (
        <section
          className="guided-dossier-panel"
          id="guided-dossier-panel"
          aria-label="会议卷宗"
        >
          <header>
            <h2>
              <Folder size={24} aria-hidden="true" /> 会议卷宗
            </h2>
            <button
              type="button"
              className="icon-button"
              aria-label="关闭卷宗"
              onClick={() => setOpen(false)}
            >
              <X size={20} />
            </button>
          </header>
          <label className="field">
            我的准备笔记
            <textarea
              rows={7}
              maxLength={5000}
              value={notes}
              onChange={(event) => onChange(event.target.value)}
            />
          </label>
        </section>
      )}
      <button
        type="button"
        className="guided-dossier-trigger"
        aria-label="会议卷宗，可拖动"
        aria-expanded={open}
        aria-controls={open ? "guided-dossier-panel" : undefined}
        style={
          position
            ? { left: position.x, top: position.y, bottom: "auto" }
            : undefined
        }
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          const box = event.currentTarget.getBoundingClientRect();
          drag.current = {
            x: event.clientX,
            y: event.clientY,
            left: box.left,
            top: box.top,
            moved: false,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start || !event.currentTarget.hasPointerCapture(event.pointerId))
            return;
          const x = event.clientX - start.x;
          const y = event.clientY - start.y;
          if (!start.moved && Math.hypot(x, y) < 6) return;
          start.moved = true;
          setPosition({
            x: Math.max(
              0,
              Math.min(
                innerWidth - event.currentTarget.offsetWidth,
                start.left + x,
              ),
            ),
            y: Math.max(
              0,
              Math.min(
                innerHeight - event.currentTarget.offsetHeight,
                start.top + y,
              ),
            ),
          });
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onClick={(event) => {
          if (event.detail === 0 || !drag.current?.moved)
            setOpen((value) => !value);
          drag.current = null;
        }}
      >
        <Folder size={27} aria-hidden="true" />
      </button>
    </div>
  );
}
