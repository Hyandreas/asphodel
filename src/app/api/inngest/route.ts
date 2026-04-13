import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/client";
import { agingNotes, analyzeNote, weeklyPattern } from "@/lib/inngest/functions";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [analyzeNote, weeklyPattern, agingNotes],
});
