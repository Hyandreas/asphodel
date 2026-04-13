import { createClient } from "@/lib/supabase/server";
import { getUserOrNull } from "@/lib/supabase/auth-errors";
import { SettingsClient } from "./settings-client";
import type { UserProfile } from "@/lib/types";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { user } = await getUserOrNull(supabase);

  let profile: UserProfile | null = null;
  if (user) {
    const { data } = await supabase
      .from("user_profiles")
      .select("*")
      .eq("user_id", user.id)
      .single();
    profile = data ?? null;
  }

  return <SettingsClient profile={profile} />;
}
