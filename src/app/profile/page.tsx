import { redirect } from "next/navigation";
import { ProfileClient } from "@/components/ProfileClient";
import { getCurrentUser } from "@/lib/current-user";
import { getUserProfileOverview } from "@/services/user.service";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent("/profile")}`);
  }

  const overview = await getUserProfileOverview(user.id);

  return <ProfileClient activeUser={user} overview={overview} />;
}
