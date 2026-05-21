import { rapidFireQueue } from "./queue";

export interface RapidFireJobData {
  matchId: string;
  user1Id: string;
  user2Id: string;
}

// Enqueues question generation for a new match.
// The actual Claude API call + session population runs in the worker (Phase 3).
export async function enqueueRapidFireGeneration(
  data: RapidFireJobData
): Promise<void> {
  await rapidFireQueue.add("generate-questions", data, {
    jobId: `rf-${data.matchId}`, // dedup: only one job per match
  });
}
