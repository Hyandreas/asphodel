// Paid tier gates. The brief specs a hard cap on free plan of 50 notes per
// week and limited distillations — adjust constants here as the product
// evolves. Call from the server before mutating state.

import { createClient } from "@/lib/supabase/server";

export const FREE_WEEKLY_NOTE_CAP = 50;
export const FREE_WEEKLY_DISTILL_CAP = 10;

export interface PlanGate {
  plan: "free" | "paid";
  overCapture: boolean;
  overDistill: boolean;
}

export async function checkPlanGates(userId: string): Promise<PlanGate> {
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("plan")
    .eq("user_id", userId)
    .single();

  const plan = (profile?.plan as "free" | "paid") ?? "free";
  if (plan === "paid") {
    return { plan, overCapture: false, overDistill: false };
  }

  const weekStart = new Date(
    Date.now() - 7 * 24 * 60 * 60 * 1000
  ).toISOString();

  const { count: noteCount } = await supabase
    .from("notes")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", weekStart);

  const { count: distillCount } = await supabase
    .from("notes")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("distilled_at", weekStart);

  return {
    plan,
    overCapture: (noteCount ?? 0) >= FREE_WEEKLY_NOTE_CAP,
    overDistill: (distillCount ?? 0) >= FREE_WEEKLY_DISTILL_CAP,
  };
}
