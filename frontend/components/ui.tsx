"use client";
import { useLocale } from "@/lib/i18n";
import { useEffect, useRef, type ReactNode } from "react";
import { ArrowUpRight, Globe2, X } from "lucide-react";
import Link from "next/link";
export function Brand({ compact = false }: { compact?: boolean }) {
  const { tx, locale } = useLocale();

  return (
    <Link
      href="/"
      dir="ltr" className={`brand ${compact ? "compact" : ""}`}
      aria-label={tx("MUN.AI home")}
    >
      <Globe2 strokeWidth={1} />
      <span>
        {tx("MUN")}
        <span className="brand-dot">.</span>
        {tx("AI")}
      </span>
    </Link>
  );
}
export function ArrowLink({
  href,
  children,
  className = "",
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link className={`button ${className}`} href={href}>
      {children}
      <ArrowUpRight size={17} />
    </Link>
  );
}
export function Label({ children }: { children: ReactNode }) {
  return <div className="section-label">{children}</div>;
}
export function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const { tx, locale } = useLocale();

  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    const d = ref.current;
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button
          className="icon-button"
          onClick={onClose}
          aria-label={tx("Close dialog")}
        >
          <X size={21} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Nation({
  id,
  color,
  size = "",
}: {
  id: string;
  color?: string;
  size?: string;
}) {
  return (
    <span
      dir="ltr" className={`nation ${size}`}
      style={{ background: color ?? "#284e68" }}
    >
      {id}
    </span>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="empty">
      <Globe2 size={30} strokeWidth={1} />
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
