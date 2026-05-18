import fp from "fastify-plugin";
import jwt from "@fastify/jwt";
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";

export interface JWTPayload {
  userId: string;
  phone: string;
  type: "access" | "refresh";
}

export default fp(async (app: FastifyInstance) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET env var is required");

  await app.register(jwt, {
    secret,
    sign: { expiresIn: process.env.JWT_ACCESS_EXPIRES ?? "15m" },
  });

  // Decorator for protecting routes
  app.decorate(
    "authenticate",
    async (req: FastifyRequest, reply: FastifyReply) => {
      try {
        await req.jwtVerify<JWTPayload>();
        const payload = req.user as JWTPayload;
        if (payload.type !== "access") {
          return reply.unauthorized("Invalid token type");
        }
      } catch {
        return reply.unauthorized("Invalid or expired token");
      }
    }
  );
});

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: JWTPayload;
    user: JWTPayload;
  }
}
