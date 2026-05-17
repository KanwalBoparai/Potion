import fp from "fastify-plugin";
import multipart from "@fastify/multipart";
import type { FastifyInstance } from "fastify";
import { PHOTOS } from "@potion/shared";

export default fp(async (app: FastifyInstance) => {
  await app.register(multipart, {
    limits: {
      fileSize: PHOTOS.MAX_SIZE_MB * 1024 * 1024,
      files: 1,
    },
  });
});
