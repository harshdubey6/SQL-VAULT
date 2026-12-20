"use client";

import { motion, type HTMLMotionProps } from "motion/react";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "outline" | "hard" | "ink" | "ghost" | "danger" | "icon";

const styles: Record<Variant, string> = {
  primary: "bg-coral-500 text-white font-semibold hover:bg-coral-600 shadow-[0_6px_16px_-6px_rgb(232_103_63/0.6)]",
  outline: "border border-line-2 bg-card text-muted hover:text-ink hover:border-ink",
  hard: "border-[1.5px] border-ink bg-card text-ink font-semibold shadow-[var(--shadow-hard)] hover:shadow-[var(--shadow-hard-lg)] hover:-translate-x-px hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
  ink: "bg-ink text-white font-semibold hover:bg-ink-2",
  ghost: "text-ink-2 hover:bg-hover",
  danger: "bg-danger text-white font-semibold hover:bg-[#a61e1e]",
  icon: "size-9 justify-center !px-0 text-ink-2 hover:bg-hover",
};

export type ButtonProps = HTMLMotionProps<"button"> & { variant?: Variant };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "ghost", className, children, type = "button", ...props },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      type={type}
      whileTap={variant === "hard" ? undefined : { scale: 0.96 }}
      transition={{ type: "spring", stiffness: 600, damping: 30 }}
      className={cn(
        "relative inline-flex h-9 cursor-pointer select-none items-center gap-2 rounded-lg px-3.5 text-[13.5px] transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-coral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0",
        styles[variant],
        className,
      )}
      {...props}
    >
      {children as React.ReactNode}
    </motion.button>
  );
});
