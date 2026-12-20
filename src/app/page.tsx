import { Suspense } from "react";
import { Workspace } from "@/components/vault/workspace";
import { VaultSkeleton } from "@/components/vault/vault-skeleton";
import { getVaultData } from "@/lib/dal";

export default function Home() {
  return (
    <Suspense fallback={<VaultSkeleton />}>
      <Vault />
    </Suspense>
  );
}

/** Reads the session cookie (via getVaultData → requireOwner), so it streams in at request time. */
async function Vault() {
  const data = await getVaultData();
  return <Workspace initial={data} />;
}
