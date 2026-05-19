import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { AppError } from "../services/auth.service";

const genderEnum = z.enum(["MAN", "WOMAN", "NONBINARY", "OTHER"]);

const createProfileBody = z.object({
  name: z.string().min(1).max(50).trim(),
  age: z.number().int().min(18).max(99),
  gender: genderEnum,
});

const updateBioBody = z.object({
  bio: z.string().max(500).optional(),
});

const interestsBody = z.object({
  interestIds: z.array(z.string()).min(1).max(20),
});

const preferencesBody = z.object({
  genderPref: z.array(genderEnum).min(1),
  ageMin: z.number().int().min(18).max(99),
  ageMax: z.number().int().min(18).max(99),
  maxDistanceKm: z.number().int().min(1).max(500),
});

function ageToDate(age: number): Date {
  const d = new Date();
  d.setFullYear(d.getFullYear() - age, 0, 1);
  return d;
}

export default async function profileRoutes(app: FastifyInstance) {
  const auth = { onRequest: [app.authenticate] };

  // POST /profile — create profile (step 1 of onboarding)
  app.post("/", auth, async (req, reply) => {
    const parsed = createProfileBody.safeParse(req.body);
    if (!parsed.success) return reply.badRequest(parsed.error.errors[0].message);

    const { userId } = req.user;
    const { name, age, gender } = parsed.data;

    const profile = await app.prisma.profile.upsert({
      where: { userId },
      create: { userId, name, birthdate: ageToDate(age), gender },
      update: { name, birthdate: ageToDate(age), gender },
    });

    return reply.code(201).send({ data: profile });
  });

  // PATCH /profile/bio — update bio (step 3)
  app.patch("/bio", auth, async (req, reply) => {
    const parsed = updateBioBody.safeParse(req.body);
    if (!parsed.success) return reply.badRequest(parsed.error.errors[0].message);

    const { userId } = req.user;
    const profile = await app.prisma.profile.update({
      where: { userId },
      data: { bio: parsed.data.bio ?? null },
    });

    return { data: profile };
  });

  // PUT /profile/interests — replace all interests (step 3)
  app.put("/interests", auth, async (req, reply) => {
    const parsed = interestsBody.safeParse(req.body);
    if (!parsed.success) return reply.badRequest(parsed.error.errors[0].message);

    const { userId } = req.user;
    const profile = await app.prisma.profile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!profile) throw new AppError(404, "Profile not found");

    // Validate all interest IDs exist
    const valid = await app.prisma.interest.findMany({
      where: { id: { in: parsed.data.interestIds } },
      select: { id: true },
    });
    if (valid.length !== parsed.data.interestIds.length) {
      return reply.badRequest("One or more interest IDs are invalid");
    }

    // Replace in transaction
    await app.prisma.$transaction([
      app.prisma.userInterest.deleteMany({ where: { profileId: profile.id } }),
      app.prisma.userInterest.createMany({
        data: valid.map((i) => ({ profileId: profile.id, interestId: i.id })),
      }),
    ]);

    return { data: { message: "Interests updated" } };
  });

  // PUT /profile/preferences — update matching preferences (step 4)
  app.put("/preferences", auth, async (req, reply) => {
    const parsed = preferencesBody.safeParse(req.body);
    if (!parsed.success) return reply.badRequest(parsed.error.errors[0].message);

    if (parsed.data.ageMin > parsed.data.ageMax) {
      return reply.badRequest("ageMin must be ≤ ageMax");
    }

    const { userId } = req.user;
    const profile = await app.prisma.profile.update({
      where: { userId },
      data: {
        genderPref: parsed.data.genderPref,
        ageMin: parsed.data.ageMin,
        ageMax: parsed.data.ageMax,
        maxDistanceKm: parsed.data.maxDistanceKm,
      },
    });

    return { data: profile };
  });

  // GET /profile/interests-list — public list of all interests
  app.get("/interests-list", async () => {
    const interests = await app.prisma.interest.findMany({
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });
    return { data: interests };
  });

  // GET /profile/:userId — view another user's profile (protected)
  app.get("/:userId", auth, async (req, reply) => {
    const { userId: targetId } = req.params as { userId: string };

    const user = await app.prisma.user.findUnique({
      where: { id: targetId, isActive: true, isBanned: false },
      select: {
        id: true,
        profile: {
          include: {
            interests: { include: { interest: true } },
          },
        },
        photos: { orderBy: { order: "asc" } },
      },
    });

    if (!user) return reply.notFound("User not found");
    return { data: user };
  });
}
