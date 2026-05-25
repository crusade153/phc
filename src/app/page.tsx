import { RoutineClient } from "@/app/routine-client";
import { getCurrentUser } from "@/lib/auth";
import { getDashboard, getTodayCheckins } from "@/lib/checkins";
import { listRoutineItems } from "@/lib/routines";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const routines = await listRoutineItems();
  const [checkins, dashboard] = await Promise.all([getTodayCheckins(user.id), getDashboard(user.id, "daily")]);

  return <RoutineClient routines={routines} displayName={user.displayName} initialCheckins={checkins} initialDashboard={dashboard} />;
}
