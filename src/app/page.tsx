import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUserOrNull } from "@/lib/supabase/auth-errors";

export default async function Home() {
  const supabase = await createClient();
  const { user } = await getUserOrNull(supabase);

  if (user) {
    redirect("/capture");
  } else {
    redirect("/login");
  }
}
