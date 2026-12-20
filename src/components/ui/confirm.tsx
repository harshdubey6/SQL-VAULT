"use client";

import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Button } from "./button";

type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};
type Pending = ConfirmOptions & { resolve: (v: boolean) => void };

const ConfirmContext = createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false);

export function useConfirm() {
  return useContext(ConfirmContext);
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  const confirm = useCallback(
    (o: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...o, resolve })),
    [],
  );

  const close = useCallback(
    (v: boolean) => {
      pending?.resolve(v);
      setPending(null);
    },
    [pending],
  );

  useEffect(() => {
    if (!pending) return;
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, close]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AnimatePresence>
        {pending && (
          <motion.div
            className="fixed inset-0 z-[100] grid place-items-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <div className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]" onClick={() => close(false)} />
            <motion.div
              role="alertdialog"
              aria-modal
              aria-labelledby="confirm-title"
              className="card-hard relative w-full max-w-[440px] p-6 !shadow-[var(--shadow-hard-lg)]"
              initial={{ scale: 0.92, y: 16, rotate: -1, opacity: 0 }}
              animate={{ scale: 1, y: 0, rotate: 0, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0, transition: { duration: 0.12 } }}
              transition={{ type: "spring", stiffness: 480, damping: 30 }}
            >
              <div className={pending.danger ? "label-mono !text-danger" : "label-mono !text-coral-600"}>
                {pending.danger ? "Careful" : "Confirm"}
              </div>
              <h2 id="confirm-title" className="mt-2 text-xl font-bold tracking-tight text-ink">
                {pending.title}
              </h2>
              {pending.description && <p className="mt-2 text-sm leading-relaxed text-ink-2">{pending.description}</p>}
              <div className="mt-6 flex justify-end gap-2">
                <Button variant="outline" onClick={() => close(false)}>
                  {pending.cancelLabel ?? "Cancel"}
                </Button>
                <Button ref={confirmRef} variant={pending.danger ? "danger" : "primary"} onClick={() => close(true)}>
                  {pending.confirmLabel ?? "Confirm"}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ConfirmContext.Provider>
  );
}
