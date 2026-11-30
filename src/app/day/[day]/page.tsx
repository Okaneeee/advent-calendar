import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { DayGame } from "@/components/DayGame";

export default async function DayPage({
  params,
  searchParams,
}: {
  params: Promise<{ day: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/");
  }

  const { day: dayStr } = await params;
  const day = Number(dayStr);
  if (!Number.isInteger(day) || day < 1 || day > 24) {
    redirect("/");
  }

  const sp = await searchParams;
  const preview = user.isAdmin && sp.preview === "1";

  return <DayGame day={day} preview={preview} initialUser={user} />;
}
