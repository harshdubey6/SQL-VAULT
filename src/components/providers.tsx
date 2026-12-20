"use client";

import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { ConfirmProvider } from "./ui/confirm";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ConfirmProvider>
        {children}
        <Toaster
          position="top-center"
          theme="light"
          offset={14}
          toastOptions={{
            classNames: {
              toast:
                "!bg-card !border-[1.5px] !border-ink !text-ink !rounded-[10px] !shadow-[var(--shadow-hard)] !font-sans",
              description: "!text-muted !font-mono !text-[11px]",
              success: "[&_[data-icon]]:!text-ok",
              error: "[&_[data-icon]]:!text-danger",
            },
          }}
        />
      </ConfirmProvider>
    </MotionConfig>
  );
}
