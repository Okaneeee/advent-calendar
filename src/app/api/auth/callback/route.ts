import { NextRequest, NextResponse } from "next/server";
import {
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE_NAME,
  createSessionToken,
  getAppUrl,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface DiscordUserResponse {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  const appUrl = getAppUrl(request);

  if (error || !code || !state) {
    console.error("[Discord OAuth] Callback missing code/state or error:", error);
    return NextResponse.redirect(`${appUrl}/?authError=cancelled`);
  }

  const savedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;
  if (!savedState || savedState !== state) {
    console.error("[Discord OAuth] Invalid state cookie", {
      hasSavedState: Boolean(savedState),
    });
    return NextResponse.redirect(`${appUrl}/?authError=invalid_state`);
  }

  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    console.error("[Discord OAuth] Missing DISCORD_CLIENT_ID or DISCORD_CLIENT_SECRET");
    return NextResponse.redirect(`${appUrl}/?authError=server_config`);
  }

  const redirectUri = `${appUrl}/api/auth/callback`;

  try {
    const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text().catch(() => "");
      console.error("[Discord OAuth] Token exchange failed:", tokenRes.status, errBody, {
        redirectUri,
      });
      return NextResponse.redirect(`${appUrl}/?authError=token_exchange`);
    }

    const tokenData = (await tokenRes.json()) as { access_token: string };

    const userRes = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userRes.ok) {
      console.error("[Discord OAuth] User fetch failed:", userRes.status);
      return NextResponse.redirect(`${appUrl}/?authError=user_fetch`);
    }

    const discordUser = (await userRes.json()) as DiscordUserResponse;

    const dbUser = await prisma.user.upsert({
      where: { discordId: discordUser.id },
      update: {
        username: discordUser.username,
        globalName: discordUser.global_name,
        avatar: discordUser.avatar,
      },
      create: {
        discordId: discordUser.id,
        username: discordUser.username,
        globalName: discordUser.global_name,
        avatar: discordUser.avatar,
      },
    });

    const sessionToken = await createSessionToken({
      userId: dbUser.id,
      discordId: dbUser.discordId,
      username: dbUser.username,
      globalName: dbUser.globalName,
      avatar: dbUser.avatar,
    });

    const response = NextResponse.redirect(`${appUrl}/`);
    response.cookies.delete(OAUTH_STATE_COOKIE);
    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: appUrl.startsWith("https://"),
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });

    return response;
  } catch (err) {
    console.error("[Discord OAuth] Unexpected callback error:", err);
    return NextResponse.redirect(`${appUrl}/?authError=unexpected`);
  }
}
