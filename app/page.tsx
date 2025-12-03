import { HomeClient } from "@/components/home-client";
import { getRecentExtensions } from "@/lib/recentExtensions";

// Disable caching so we always fetch fresh recent extensions
export const dynamic = "force-dynamic";

export default async function Home() {
  // Fetch recent extensions on the server
  const recentExtensions = await getRecentExtensions(3);

  return <HomeClient recentExtensions={recentExtensions} />;
}
