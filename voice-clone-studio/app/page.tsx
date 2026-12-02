import Studio from "@/components/Studio";
import { getServerConfig } from "@/lib/server/config";

// Read env vars on every request so switching keys doesn't require a rebuild.
export const dynamic = "force-dynamic";

export default function Page() {
  const { mode } = getServerConfig();
  return <Studio mode={mode} />;
}
