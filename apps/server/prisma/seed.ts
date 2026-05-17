import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const interests = [
  // Music
  { name: "Live music", category: "Music" },
  { name: "Festivals", category: "Music" },
  { name: "DJing", category: "Music" },
  { name: "Playing guitar", category: "Music" },
  { name: "Piano", category: "Music" },
  // Food & Drink
  { name: "Brunch", category: "Food & Drink" },
  { name: "Cooking", category: "Food & Drink" },
  { name: "Wine tasting", category: "Food & Drink" },
  { name: "Coffee snob", category: "Food & Drink" },
  { name: "Street food", category: "Food & Drink" },
  // Fitness
  { name: "Gym", category: "Fitness" },
  { name: "Running", category: "Fitness" },
  { name: "Yoga", category: "Fitness" },
  { name: "Climbing", category: "Fitness" },
  { name: "Cycling", category: "Fitness" },
  { name: "Hiking", category: "Fitness" },
  { name: "Swimming", category: "Fitness" },
  // Arts & Culture
  { name: "Art galleries", category: "Arts & Culture" },
  { name: "Theatre", category: "Arts & Culture" },
  { name: "Photography", category: "Arts & Culture" },
  { name: "Writing", category: "Arts & Culture" },
  { name: "Film", category: "Arts & Culture" },
  { name: "Museums", category: "Arts & Culture" },
  // Outdoors
  { name: "Travel", category: "Outdoors" },
  { name: "Camping", category: "Outdoors" },
  { name: "Surfing", category: "Outdoors" },
  { name: "Skiing", category: "Outdoors" },
  // Social
  { name: "Board games", category: "Social" },
  { name: "Trivia nights", category: "Social" },
  { name: "Comedy shows", category: "Social" },
  { name: "Karaoke", category: "Social" },
  { name: "Cocktail bars", category: "Social" },
  // Tech & Learning
  { name: "Podcasts", category: "Tech & Learning" },
  { name: "Gaming", category: "Tech & Learning" },
  { name: "Reading", category: "Tech & Learning" },
  { name: "Startups", category: "Tech & Learning" },
  // Lifestyle
  { name: "Dogs", category: "Lifestyle" },
  { name: "Cats", category: "Lifestyle" },
  { name: "Sustainability", category: "Lifestyle" },
  { name: "Meditation", category: "Lifestyle" },
  { name: "Astrology", category: "Lifestyle" },
];

const venues = [
  {
    name: "The Alchemist",
    address: "3 Hardman St, Manchester",
    latitude: 53.4808,
    longitude: -2.2426,
    radiusMeters: 150,
  },
  {
    name: "Fabric",
    address: "77A Charterhouse St, London",
    latitude: 51.5207,
    longitude: -0.1015,
    radiusMeters: 120,
  },
  {
    name: "The Box",
    address: "11-12 Walker's Court, London",
    latitude: 51.5131,
    longitude: -0.1321,
    radiusMeters: 100,
  },
  {
    name: "Printworks",
    address: "Surrey Quays Rd, London",
    latitude: 51.4975,
    longitude: -0.0516,
    radiusMeters: 200,
  },
  {
    name: "Egg London",
    address: "200 York Way, London",
    latitude: 51.5462,
    longitude: -0.1145,
    radiusMeters: 150,
  },
];

async function main() {
  console.log("Seeding interests...");
  await prisma.interest.createMany({
    data: interests,
    skipDuplicates: true,
  });
  console.log(`Seeded ${interests.length} interests.`);

  console.log("Seeding venues...");
  await prisma.venue.createMany({
    data: venues,
    skipDuplicates: true,
  });
  console.log(`Seeded ${venues.length} venues.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
