"use client";

import { motion } from "motion/react";

/** Dark tile with a database glyph (coral middle ring) that draws itself on mount. */
export function VaultLogo({ size = 36, className }: { size?: number; className?: string }) {
  const draw = (delay: number) => ({
    initial: { pathLength: 0 },
    animate: { pathLength: 1 },
    transition: { duration: 0.8, delay, ease: [0.65, 0, 0.35, 1] as const },
  });
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      whileHover={{ rotate: -8, scale: 1.06 }}
      transition={{ type: "spring", stiffness: 400, damping: 14 }}
      aria-hidden
    >
      <rect width="64" height="64" rx="14" fill="#1c1b19" />
      <motion.ellipse cx="32" cy="20" rx="14" ry="6" fill="none" stroke="#fff" strokeWidth={3.5} {...draw(0)} />
      <motion.path d="M18 20v24c0 3.3 6.3 6 14 6s14-2.7 14-6V20" fill="none" stroke="#fff" strokeWidth={3.5} {...draw(0.2)} />
      <motion.path d="M18 32c0 3.3 6.3 6 14 6s14-2.7 14-6" fill="none" stroke="#e8673f" strokeWidth={3.5} {...draw(0.45)} />
    </motion.svg>
  );
}
