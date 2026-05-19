import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { pipeline } from "stream/promises";
import { createWriteStream, unlinkSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { readFile } from "fs/promises";
import * as s3 from "../services/s3";
import { PHOTOS } from "@potion/shared";

const ALLOWED_MIME = PHOTOS.ALLOWED_TYPES as readonly string[];

const reorderBody = z.object({
  // Array of { id, order } pairs for all the user's photos
  photos: z
    .array(z.object({ id: z.string(), order: z.number().int().min(0).max(5) }))
    .min(1)
    .max(6),
});

export default async function photoRoutes(app: FastifyInstance) {
  const auth = { onRequest: [app.authenticate] };

  // POST /photos — upload a new photo (multipart/form-data, field name: "photo")
  app.post("/", auth, async (req, reply) => {
    const { userId } = req.user;

    // Check photo count
    const count = await app.prisma.photo.count({ where: { userId } });
    if (count >= PHOTOS.MAX_COUNT) {
      return reply.badRequest(`Maximum ${PHOTOS.MAX_COUNT} photos allowed`);
    }

    const data = await req.file();
    if (!data) return reply.badRequest("No file uploaded");

    if (!ALLOWED_MIME.includes(data.mimetype)) {
      return reply.badRequest("Only JPEG, PNG, and WebP images are allowed");
    }

    // Buffer the file via a temp file to avoid memory issues with large uploads
    const ext = data.mimetype.split("/")[1].replace("jpeg", "jpg");
    const tmpPath = join(tmpdir(), `potion-${Date.now()}.${ext}`);

    try {
      await pipeline(data.file, createWriteStream(tmpPath));
      const buffer = await readFile(tmpPath);

      const key = s3.buildPhotoKey(userId, ext);
      const url = await s3.uploadPhoto(key, buffer, data.mimetype);

      const photo = await app.prisma.photo.create({
        data: { userId, s3Key: key, url, order: count },
      });

      return reply.code(201).send({ data: photo });
    } finally {
      try { unlinkSync(tmpPath); } catch { /* ignore */ }
    }
  });

  // DELETE /photos/:id — delete a photo
  app.delete("/:id", auth, async (req, reply) => {
    const { userId } = req.user;
    const { id } = req.params as { id: string };

    const photo = await app.prisma.photo.findFirst({
      where: { id, userId },
    });
    if (!photo) return reply.notFound("Photo not found");

    // Don't allow deleting the last photo if profile is complete
    const count = await app.prisma.photo.count({ where: { userId } });
    if (count <= PHOTOS.MIN_COUNT) {
      return reply.badRequest("You must have at least one photo");
    }

    await Promise.all([
      app.prisma.photo.delete({ where: { id } }),
      s3.deletePhoto(photo.s3Key),
    ]);

    // Re-normalise order values after deletion
    const remaining = await app.prisma.photo.findMany({
      where: { userId },
      orderBy: { order: "asc" },
    });
    await Promise.all(
      remaining.map((p, i) =>
        app.prisma.photo.update({ where: { id: p.id }, data: { order: i } })
      )
    );

    return reply.code(204).send();
  });

  // PATCH /photos/reorder — set new order for all photos
  app.patch("/reorder", auth, async (req, reply) => {
    const parsed = reorderBody.safeParse(req.body);
    if (!parsed.success) return reply.badRequest(parsed.error.errors[0].message);

    const { userId } = req.user;

    // Verify all IDs belong to this user
    const owned = await app.prisma.photo.findMany({
      where: { userId },
      select: { id: true },
    });
    const ownedIds = new Set(owned.map((p) => p.id));
    const allOwned = parsed.data.photos.every((p) => ownedIds.has(p.id));
    if (!allOwned) return reply.forbidden("Photo does not belong to user");

    await app.prisma.$transaction(
      parsed.data.photos.map(({ id, order }) =>
        app.prisma.photo.update({ where: { id }, data: { order } })
      )
    );

    return { data: { message: "Order updated" } };
  });
}
