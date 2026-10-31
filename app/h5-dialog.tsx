"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { UiIcon } from "./ui-icon";

const focusable = 'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]';

export function H5Dialog({ title, onClose, children, footer, className = "", centered = false }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  centered?: boolean;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = layer.current;
    if (!element) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const oldOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const fitViewport = () => {
      const viewport = window.visualViewport;
      if (viewport && window.innerWidth <= 760) {
        element.style.height = `${viewport.height}px`;
        element.style.top = `${viewport.offsetTop}px`;
      } else {
        element.style.removeProperty("height");
        element.style.removeProperty("top");
      }
    };
    fitViewport();
    window.visualViewport?.addEventListener("resize", fitViewport);
    window.visualViewport?.addEventListener("scroll", fitViewport);
    window.addEventListener("resize", fitViewport);
    const siblings: Array<{ element: HTMLElement; inert: boolean }> = [];
    let branch: HTMLElement = element;
    while (branch.parentElement) {
      for (const sibling of branch.parentElement.children) {
        if (sibling !== branch && sibling instanceof HTMLElement) {
          siblings.push({ element: sibling, inert: sibling.inert });
          sibling.inert = true;
        }
      }
      branch = branch.parentElement;
      if (branch === document.body) break;
    }
    element.querySelector<HTMLElement>(focusable)?.focus({ preventScroll: true });
    return () => {
      document.documentElement.style.overflow = oldOverflow;
      window.visualViewport?.removeEventListener("resize", fitViewport);
      window.visualViewport?.removeEventListener("scroll", fitViewport);
      window.removeEventListener("resize", fitViewport);
      for (const sibling of siblings) sibling.element.inert = sibling.inert;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  return <div ref={layer} className={`h5-dialog-layer ${centered ? "centered" : ""}`}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    onKeyDown={event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onClose(); }
      if (event.key !== "Tab") return;
      const elements = Array.from(layer.current?.querySelectorAll<HTMLElement>(focusable) || []).filter(item => item.getClientRects().length);
      const first = elements[0]; const last = elements.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}>
    <section className={`h5-dialog-panel ${className}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <header className="h5-dialog-heading"><div className="handle" aria-hidden="true" /><h2 id={titleId}>{title}</h2><button onClick={onClose} aria-label={`关闭${title}`}><UiIcon name="close"/></button></header>
      <div className="h5-dialog-body">{children}</div>
      {footer && <footer className="h5-dialog-footer">{footer}</footer>}
    </section>
  </div>;
}
