"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const noopSubscribe = () => () => {};

/**
 * Small animated popover menu. `trigger` receives the toggle handler.
 * The flyout renders in a portal with fixed positioning, so scroll areas and
 * overflow-hidden parents (e.g. collapsing tree groups) never clip it.
 */
export function Menu({
  trigger,
  children,
  align = "right",
  className,
  open: controlledOpen,
  onOpenChange,
}: {
  trigger: (toggle: () => void, open: boolean) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: "left" | "right";
  className?: string;
  /** Optional controlled state, e.g. to open the menu from a right-click. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [innerOpen, setInnerOpen] = useState(false);
  const open = controlledOpen ?? innerOpen;
  const setOpen = (v: boolean | ((o: boolean) => boolean)) => {
    const next = typeof v === "function" ? v(open) : v;
    setInnerOpen(next);
    onOpenChange?.(next);
  };
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!anchorRef.current?.contains(t) && !panelRef.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onScroll = (e: Event) => {
      if (!panelRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /** Places the flyout next to the anchor, flipping up/left when it would leave the viewport. */
  const place = (el: HTMLDivElement | null) => {
    panelRef.current = el;
    const anchor = anchorRef.current;
    if (!el || !anchor) return;
    const a = anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const gap = 4;
    let top = a.bottom + gap;
    if (top + h > window.innerHeight - 8 && a.top - gap - h > 8) top = a.top - gap - h;
    let left = align === "right" ? a.right - w : a.left;
    left = Math.min(Math.max(8, left), window.innerWidth - w - 8);
    el.style.top = `${Math.max(8, top)}px`;
    el.style.left = `${left}px`;
    el.style.visibility = "visible";
  };

  return (
    <div ref={anchorRef} className="relative">
      {trigger(() => setOpen((o) => !o), open)}
      {isClient &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={place}
                role="menu"
                style={{ position: "fixed", top: 0, left: 0, visibility: "hidden" }}
                className={cn(
                  "z-[95] min-w-52 rounded-[10px] border-[1.5px] border-ink bg-card p-1.5 shadow-[var(--shadow-hard)]",
                  className,
                )}
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, transition: { duration: 0.1 } }}
                transition={{ type: "spring", stiffness: 600, damping: 36 }}
              >
                {children(() => setOpen(false))}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}

export function MenuItem({
  icon,
  children,
  onClick,
  danger,
  hint,
}: {
  icon?: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  hint?: string;
}) {
  return (
    <button
      role="menuitem"
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left text-[13px] transition-colors",
        danger ? "text-danger hover:bg-[#fdecec]" : "text-ink hover:bg-coral-50",
      )}
    >
      {icon && <span className={cn("[&>svg]:size-4", danger ? "" : "text-muted")}>{icon}</span>}
      <span className="flex-1">{children}</span>
      {hint && <kbd className="font-mono text-[10.5px] text-faint">{hint}</kbd>}
    </button>
  );
}

export function MenuDivider() {
  return <div className="my-1 border-t border-dashed border-line-2" />;
}
