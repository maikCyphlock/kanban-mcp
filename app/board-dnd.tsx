"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type DragEvent, type ReactNode } from "react";

// Drag-and-drop nativo. Solo se suelta donde el flujo lo permite; el resto explica por qué no.
const FREE = ["backlog", "ready", "blocked"];
const WHY: Record<string, string> = {
  in_progress: "Solo se pueden tomar tareas que están en Por hacer",
  review: "A Revisión se llega con «Enviar a revisión» desde la tarea",
  human_review: "A Revisión humana se llega con «Enviar a revisión» desde la tarea",
  done: "A Hecho solo se llega aprobando la revisión",
};
const why = (from: string, to: string) =>
  from === to || FREE.includes(to) || (to === "in_progress" && from === "ready") ? null : WHY[to];

export function BoardDnd({ move, children }: { move: (id: number, status: string) => Promise<string | void>; children: ReactNode }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const drag = useRef<{ id: number; st: string; el: HTMLElement } | null>(null);
  const over = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(""), 4000);
    return () => clearTimeout(t);
  }, [error]);

  const col = (e: DragEvent) => (e.target as HTMLElement).closest<HTMLElement>("[data-col]");
  const mark = (c: HTMLElement | null) => {
    over.current?.classList.remove("drop-ok", "drop-no");
    over.current = c;
    if (c && drag.current) c.classList.add(why(drag.current.st, c.dataset.col!) ? "drop-no" : "drop-ok");
  };
  const end = () => {
    mark(null);
    drag.current?.el.classList.remove("dragging");
  };

  return (
    <div
      className="board"
      aria-busy={pending}
      onDragStart={(e) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>("[data-id]");
        if (!el) return;
        drag.current = { id: Number(el.dataset.id), st: el.dataset.st!, el };
        e.dataTransfer.effectAllowed = "move";
        el.classList.add("dragging");
      }}
      onDragOver={(e) => {
        const c = col(e);
        if (!c || !drag.current) return;
        e.preventDefault();
        if (c !== over.current) mark(c);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) mark(null);
      }}
      onDrop={(e) => {
        e.preventDefault();
        const c = col(e);
        const d = drag.current;
        end();
        drag.current = null;
        if (!c || !d || c.dataset.col === d.st) return;
        const no = why(d.st, c.dataset.col!);
        if (no) return setError(no);
        start(async () => {
          const err = await move(d.id, c.dataset.col!);
          if (err) setError(err);
          router.refresh();
        });
      }}
      onDragEnd={() => {
        end();
        drag.current = null;
      }}
    >
      {children}
      {error && <div className="toast floating" role="alert">{error}</div>}
    </div>
  );
}
