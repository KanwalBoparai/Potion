import crypto from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type Redis from "ioredis";
import type { FastifyInstance } from "fastify";
import * as twilio from "./twilio";
import { REDIS_KEYS, TTL } from "../utils/redis-keys";

const OTP_RATE_LIMIT = 3;
const OTP_WINDOW_SECONDS = 600;
const REFRESH_TOKEN_DAYS = 30;

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "AppError";
  }
}

// ─── OTP ─────────────────────────────────────────────────────────────────────

export async function sendOtp(phone: string, redis: Redis): Promise<void> {
  const key = `otp:attempts:${phone}`;
  const attempts = await redis.incr(key);
  if (attempts === 1) await redis.expire(key, OTP_WINDOW_SECONDS);
  if (attempts > OTP_RATE_LIMIT) {
    throw new AppError(429, "Too many OTP requests. Try again in 10 minutes.");
  }
  await twilio.sendOtp(phone);
}

export async function verifyOtpAndGetUser(
  phone: string,
  code: string,
  prisma: PrismaClient
): Promise<{ userId: string; isNewUser: boolean }> {
  const valid = await twilio.verifyOtp(phone, code);
  if (!valid) throw new AppError(400, "Invalid or expired OTP");

  let isNewUser = false;
  let user = await prisma.user.findUnique({
    where: { phone },
    select: { id: true, isActive: true, isBanned: true },
  });

  if (!user) {
    user = await prisma.user.create({
      data: { phone },
      select: { id: true, isActive: true, isBanned: true },
    });
    isNewUser = true;
  } else {
    if (user.isBanned) throw new AppError(403, "Account suspended");
    if (!user.isActive) throw new AppError(403, "Account inactive");
    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    });
  }

  return { userId: user.id, isNewUser };
}

// ─── Token management ─────────────────────────────────────────────────────────

type JwtSign = FastifyInstance["jwt"]["sign"];

export async function createTokenPair(
  userId: string,
  phone: string,
  prisma: PrismaClient,
  redis: Redis,
  jwtSign: JwtSign
): Promise<{ accessToken: string; refreshToken: string }> {
  const accessToken = jwtSign(
    { userId, phone, type: "access" },
    { expiresIn: process.env.JWT_ACCESS_EXPIRES ?? "15m" }
  );

  const rawToken = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_DAYS * 86_400_000);

  await prisma.refreshToken.create({
    data: { userId, token: rawToken, expiresAt },
  });

  await redis.set(
    REDIS_KEYS.refreshToken(rawToken),
    userId,
    "EX",
    REFRESH_TOKEN_DAYS * 86_400
  );

  return { accessToken, refreshToken: rawToken };
}

export async function rotateRefreshToken(
  token: string,
  prisma: PrismaClient,
  redis: Redis,
  jwtSign: JwtSign
): Promise<{ accessToken: string; refreshToken: string }> {
  // Fast path via Redis
  let userId = await redis.get(REDIS_KEYS.refreshToken(token));

  if (!userId) {
    // Slow path: DB lookup (cache was evicted but token may still be valid)
    const stored = await prisma.refreshToken.findUnique({
      where: { token },
      select: { userId: true, expiresAt: true, revokedAt: true },
    });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new AppError(401, "Invalid or expired refresh token");
    }
    userId = stored.userId;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, phone: true, isActive: true, isBanned: true },
  });

  if (!user || !user.isActive || user.isBanned) {
    throw new AppError(401, "Account unavailable");
  }

  // Revoke old token before issuing new pair (rotation)
  await Promise.all([
    prisma.refreshToken.update({
      where: { token },
      data: { revokedAt: new Date() },
    }),
    redis.del(REDIS_KEYS.refreshToken(token)),
  ]);

  return createTokenPair(user.id, user.phone, prisma, redis, jwtSign);
}

export async function revokeRefreshToken(
  token: string,
  prisma: PrismaClient,
  redis: Redis
): Promise<void> {
  await Promise.all([
    prisma.refreshToken
      .update({ where: { token }, data: { revokedAt: new Date() } })
      .catch(() => null),
    redis.del(REDIS_KEYS.refreshToken(token)),
  ]);
}
