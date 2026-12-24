import { redirect } from "next/navigation";
import { getSessionUser, REQUIRE_DISCORD_LOGIN } from "@/lib/auth";
import { BonusGame } from "@/components/BonusGame";

export default async function BonusPage({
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
  if (day !== 7 && day !== 14 && day !== 21) {
    redirect("/");
  }

  return <BonusGame day={day} initialUser={user} />;
}
