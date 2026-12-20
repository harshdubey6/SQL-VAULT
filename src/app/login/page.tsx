import type { Metadata } from "next";
import { LoginCard } from "@/components/login/login-card";

export const metadata: Metadata = { title: "Sign in · SQL Vault" };

export default function LoginPage() {
  return (
    <main className="bg-grid grid h-full place-items-center overflow-auto p-4">
      <LoginCard />
    </main>
  );
}
