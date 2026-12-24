import { redirect } from "next/navigation";
import { getSessionUser, REQUIRE_DISCORD_LOGIN } from "@/lib/auth";
import { DayGame } from "@/components/DayGame";

export default async function DayPage({
  params,
}: {
  params: Promise<{ day: string }>;
}) {
  const user = await getSessionUser();
  // Gate access to logged-in Discord users only when REQUIRE_DISCORD_LOGIN is enabled
  if (!user && REQUIRE_DISCORD_LOGIN) {
    redirect("/");
  }

  const { day: dayStr } = await params;
  const day = Number(dayStr);
  if (!Number.isInteger(day) || day < 1 || day > 24) {
    redirect("/");
  }

  return <DayGame day={day} initialUser={user} />;
}
