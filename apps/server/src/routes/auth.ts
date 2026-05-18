import type { FastifyInstance } from "fastify";
import { z } from "zod";
import * as authService from "../services/auth.service";

// E.164: +<country><number>, 8–15 digits total
const e164 = z
  .string()
  .regex(/^\+[1-9]\d{7,14}$/, "Phone must be in E.164 format (e.g. +12125551234)");

const sendOtpBody = z.object({ phone: e164 });

const verifyOtpBody = z.object({
  phone: e164,
  code: z.string().length(6).regex(/^\d{6}$/, "OTP must be 6 digits"),
});

const refreshBody = z.object({ refreshToken: z.string().min(1) });

function jwtSign(app: FastifyInstance) {
  return app.jwt.sign.bind(app.jwt) as typeof app.jwt.sign;
}

export default async function authRoutes(app: FastifyInstance) {
  // POST /auth/send-otp
  app.post(
    "/send-otp",
    { config: { rateLimit: { max: 5, timeWindow: "1 minute" } } },
    async (req, reply) => {
      const parsed = sendOtpBody.safeParse(req.body);
      if (!parsed.success) {
        return reply.badRequest(parsed.error.errors[0].message);
      }

      try {
        await authService.sendOtp(parsed.data.phone, app.redis);
      } catch (err) {
        if (err instanceof authService.AppError) {
          return reply.code(err.statusCode).send({ message: err.message });
        }
        throw err;
      }

      return reply.code(200).send({ data: { message: "OTP sent" } });
    }
  );

  // POST /auth/verify-otp
  app.post("/verify-otp", async (req, reply) => {
    const parsed = verifyOtpBody.safeParse(req.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.errors[0].message);
    }

    const { phone, code } = parsed.data;
    let userId: string;
    let isNewUser: boolean;

    try {
      ({ userId, isNewUser } = await authService.verifyOtpAndGetUser(
        phone,
        code,
        app.prisma
      ));
    } catch (err) {
      if (err instanceof authService.AppError) {
        return reply.code(err.statusCode).send({ message: err.message });
      }
      throw err;
    }

    const tokens = await authService.createTokenPair(
      userId,
      phone,
      app.prisma,
      app.redis,
      jwtSign(app)
    );

    return reply
      .code(isNewUser ? 201 : 200)
      .send({ data: { ...tokens, isNewUser } });
  });

  // POST /auth/refresh
  app.post("/refresh", async (req, reply) => {
    const parsed = refreshBody.safeParse(req.body);
    if (!parsed.success) {
      return reply.badRequest("refreshToken is required");
    }

    try {
      const tokens = await authService.rotateRefreshToken(
        parsed.data.refreshToken,
        app.prisma,
        app.redis,
        jwtSign(app)
      );
      return reply.send({ data: tokens });
    } catch (err) {
      if (err instanceof authService.AppError) {
        return reply.code(err.statusCode).send({ message: err.message });
      }
      throw err;
    }
  });

  // POST /auth/logout  (access token required)
  app.post(
    "/logout",
    { onRequest: [app.authenticate] },
    async (req, reply) => {
      const parsed = refreshBody.safeParse(req.body);
      if (parsed.success) {
        await authService.revokeRefreshToken(
          parsed.data.refreshToken,
          app.prisma,
          app.redis
        );
      }
      return reply.code(204).send();
    }
  );

  // PATCH /auth/push-token  — save Expo push token after app start
  app.patch(
    "/push-token",
    { onRequest: [app.authenticate] },
    async (req, reply) => {
      const body = req.body as { token?: string };
      if (!body?.token || typeof body.token !== "string") {
        return reply.badRequest("token is required");
      }
      await app.prisma.user.update({
        where: { id: req.user.userId },
        data: { pushToken: body.token },
      });
      return reply.code(204).send();
    }
  );

  // GET /auth/me  (access token required)
  app.get("/me", { onRequest: [app.authenticate] }, async (req) => {
    const { userId } = req.user;

    const user = await app.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        phone: true,
        premiumTier: true,
        premiumExpiresAt: true,
        lastActiveAt: true,
        createdAt: true,
        profile: {
          include: {
            interests: { include: { interest: true } },
          },
        },
        photos: { orderBy: { order: "asc" } },
      },
    });

    return { data: user };
  });
}
