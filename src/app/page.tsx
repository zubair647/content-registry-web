import { redirect } from "next/navigation";
import { bootstrapAction } from "./actions";
import AppClient from "./AppClient";

// The registry reads/writes a live Google Sheet, so it must never be statically
// cached — always render per request.
export const dynamic = "force-dynamic";

export default async function Home() {
  const boot = await bootstrapAction();
  if (!boot.authed) redirect("/login");
  return <AppClient initial={boot} />;
}
