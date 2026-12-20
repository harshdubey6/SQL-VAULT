"use client";

import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, LockOpen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { login, type LoginState } from "@/app/actions/auth";
import { VaultLogo } from "@/components/fx/vault-logo";

export function LoginCard() {
  const router = useRouter();
  const [state, action, pending] = useActionState<LoginState, FormData>(login, { ok: false, attempt: 0 });
  const [show, setShow] = useState(false);
  const unlocked = state.ok;
  const shake = useAnimationControls();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.attempt === 0) return;
    if (state.ok) {
      const t = setTimeout(() => router.replace("/"), 850);
      return () => clearTimeout(t);
    }
    shake.start({ x: [0, -12, 10, -7, 4, 0], rotate: [0, -1, 1, 0], transition: { duration: 0.45 } });
    inputRef.current?.select();
  }, [state, shake, router]);

  return (
    <div className="relative pt-6">
      {/* floating status bubble, like the canvas callouts */}
      <motion.div
        className="absolute left-1/2 top-0 z-10 -translate-x-1/2"
        initial={{ y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.35, type: "spring", stiffness: 400, damping: 20 }}
      >
        <div className="flex items-center gap-1.5 rounded-lg border-[1.5px] border-ink bg-card px-3 py-1 text-[12.5px] font-semibold shadow-[var(--shadow-hard)]">
          <AnimatePresence mode="wait" initial={false}>
            {unlocked ? (
              <motion.span key="u" className="flex items-center gap-1.5 text-ok" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                <LockOpen className="size-3.5" /> unlocked
              </motion.span>
            ) : pending ? (
              <motion.span key="p" className="flex items-center gap-1.5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Loader2 className="size-3.5 animate-spin" /> checking…
              </motion.span>
            ) : (
              <motion.span key="l" className="flex items-center gap-1.5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Lock className="size-3.5" /> vault is locked
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      <motion.div animate={shake}>
        <motion.div
          initial={{ opacity: 0, y: 24, rotate: -1.5 }}
          animate={unlocked ? { opacity: 0, y: -16, scale: 0.97 } : { opacity: 1, y: 0, rotate: 0 }}
          transition={{ type: "spring", stiffness: 220, damping: 22, delay: unlocked ? 0.45 : 0.05 }}
          className="card-hard w-[min(92vw,420px)] !shadow-[var(--shadow-hard-coral-lg)]"
        >
          <div className="flex items-center gap-2 border-b-[1.5px] border-ink px-4 py-3">
            <span className="size-2.5 rounded-full border border-ink bg-coral-500" />
            <span className="size-2.5 rounded-full border border-ink bg-card" />
            <span className="size-2.5 rounded-full border border-ink bg-card" />
            <span className="ml-2 flex-1 truncate rounded-md bg-chip px-2 py-0.5 font-mono text-[11px] text-muted">
              vault://sign-in
            </span>
          </div>

          <div className="px-7 pb-7 pt-6">
            <div className="flex items-center justify-between">
              <span className="label-mono">Step 1 / 1</span>
              <span className="rounded-md bg-coral-50 px-2 py-0.5 font-mono text-[10.5px] font-bold tracking-[0.14em] text-coral-600">
                PRIVATE
              </span>
            </div>

            <div className="mt-4 flex items-center gap-3">
              <VaultLogo size={40} />
              <h1 className="text-[26px] font-bold leading-tight tracking-tight">
                SQL <span className="rounded-md bg-coral-50 px-1.5 text-coral-500">Vault</span>
              </h1>
            </div>
            <p className="mt-3 text-[14.5px] leading-relaxed text-ink-2">
              Your Fabric queries live in here. Enter your password to open the library.
            </p>

            <form action={action} className="mt-6">
              <label htmlFor="password" className="label-mono">
                Password
              </label>
              <div className="relative mt-2">
                <input
                  id="password"
                  ref={inputRef}
                  name="password"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  autoFocus
                  required
                  maxLength={256}
                  aria-invalid={!!state.error}
                  placeholder="••••••••••"
                  className="h-11 w-full rounded-lg border-[1.5px] border-ink bg-card px-3.5 pr-11 font-mono text-[14px] text-ink outline-none transition-shadow placeholder:text-faint focus:shadow-[var(--shadow-hard-coral)] aria-[invalid=true]:border-danger"
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? "Hide password" : "Show password"}
                  className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-muted hover:bg-hover hover:text-ink"
                >
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>

              <AnimatePresence mode="wait">
                {state.error && !pending && (
                  <motion.p
                    key={state.attempt}
                    role="alert"
                    className="mt-2.5 rounded-md border border-dashed border-danger/50 bg-[#fdecec] px-3 py-2 text-[13px] text-danger"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                  >
                    {state.error}
                  </motion.p>
                )}
              </AnimatePresence>

              <motion.button
                type="submit"
                disabled={pending || unlocked}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                className="mt-6 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-coral-500 text-[14.5px] font-semibold text-white shadow-[0_8px_20px_-8px_rgb(232_103_63/0.7)] transition-colors hover:bg-coral-600 disabled:cursor-wait"
              >
                {unlocked ? "Opening…" : pending ? "Checking…" : "Unlock vault"}
                <motion.span animate={pending ? { x: [0, 4, 0] } : { x: 0 }} transition={{ repeat: pending ? Infinity : 0, duration: 0.7 }}>
                  <ArrowRight className="size-4" />
                </motion.span>
              </motion.button>
            </form>
          </div>
        </motion.div>
      </motion.div>

      <p className="mt-6 text-center font-mono text-[11px] text-faint">signed session · rate-limited · private to you</p>
    </div>
  );
}
