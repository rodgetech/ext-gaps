import { HomeClient } from "@/components/home-client";
import { getRecentExtensions } from "@/lib/recentExtensions";

export default async function Home() {
  // Fetch recent extensions on the server
  const recentExtensions = await getRecentExtensions(3);

  return <HomeClient recentExtensions={recentExtensions} />;
}
