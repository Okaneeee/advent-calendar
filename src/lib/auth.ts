import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "ado_advent_session";
const OAUTH_STATE_COOKIE = "ado_discord_oauth_state";

/**
 * Set to `true` to require Discord OAuth2 login before playing any quiz.
 * When `false`, guests can play unlocked days without logging in (no leaderboard tracking),
 * while logged-in Discord users still have their scores saved to the database.
 */
export const REQUIRE_DISCORD_LOGIN = false;

export interface SessionPayload {
  userId: string;
  discordId: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
}

export interface AuthUser extends SessionPayload {
  isAdmin: boolean;
  totalScore: number;
  completedCount: number;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET environment variable must be set in production.");
    }
    return new TextEncoder().encode("dev-only-insecure-secret-do-not-use-in-prod");
  }
  return new TextEncoder().encode(secret);
}

export function getAdminDiscordIds(): Set<string> {
  const raw = process.env.ADMIN_DISCORD_IDS ?? "";
  return new Set(
    raw
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
  );
}

export function isAdminDiscordId(discordId: string): boolean {
  return getAdminDiscordIds().has(discordId);
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId !== "string" ||
      typeof payload.discordId !== "string" ||
      typeof payload.username !== "string"
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      discordId: payload.discordId,
      username: payload.username,
      globalName: typeof payload.globalName === "string" ? payload.globalName : null,
      avatar: typeof payload.avatar === "string" ? payload.avatar : null,
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  // Verify user still exists in DB and fetch current score/progress summary
  const dbUser = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      discordId: true,
      username: true,
      globalName: true,
      avatar: true,
      progress: {
        select: {
          score: true,
          status: true,
        },
      },
    },
  });

  if (!dbUser) return null;

  const totalScore = dbUser.progress.reduce((sum, p) => sum + p.score, 0);
  const completedCount = dbUser.progress.filter(
    (p) => p.status === "WON" || p.status === "LOST"
  ).length;

  return {
    userId: dbUser.id,
    discordId: dbUser.discordId,
    username: dbUser.username,
    globalName: dbUser.globalName,
    avatar: dbUser.avatar,
    isAdmin: isAdminDiscordId(dbUser.discordId),
    totalScore,
    completedCount,
  };
}

export function getDiscordAvatarUrl(discordId: string, avatar: string | null): string {
  if (!avatar) {
    // Discord default avatar index
    const index = Number(BigInt(discordId) >> BigInt(22)) % 6;
    return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
  }
  const ext = avatar.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${discordId}/${avatar}.${ext}?size=128`;
}

export function getAppUrl(request?: NextRequest): string {
  // Bracket notation prevents Next.js from inlining NEXT_PUBLIC_* at build time
  const envUrl = process.env.APP_URL || process.env["NEXT_PUBLIC_APP_URL"];
  if (envUrl && envUrl !== "http://localhost:3000") {
    return envUrl.replace(/\/$/, "");
  }
  if (request) {
    const fwdHost = request.headers.get("x-forwarded-host") || request.headers.get("host");
    const fwdProto = request.headers.get("x-forwarded-proto") || "https";
    if (fwdHost && !fwdHost.includes("localhost")) {
      return `${fwdProto.split(",")[0].trim()}://${fwdHost.split(",")[0].trim()}`;
    }
  }
  return (envUrl || "http://localhost:3000").replace(/\/$/, "");
}

export { OAUTH_STATE_COOKIE };
