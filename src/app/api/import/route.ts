import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserOrNull } from "@/lib/supabase/auth-errors";

type ImportSource = "apple_notes" | "notion" | "keep" | "text";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { user, error: userError } = await getUserOrNull(supabase);

  if (userError) {
    return NextResponse.json(
      {
        error:
          userError instanceof Error
            ? userError.message
            : "Could not verify your session.",
      },
      { status: 500 }
    );
  }

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { source, items } = (await request.json()) as {
    source: ImportSource;
    items: Array<{ raw_content: string; created_at?: string }>;
  };

  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "No items to import." }, { status: 400 });
  }

  const { data: importRow } = await supabase
    .from("imports")
    .insert({
      user_id: user.id,
      source,
      item_count: items.length,
      processed_count: 0,
    })
    .select("id")
    .single();

  const rows = items
    .filter((item) => item.raw_content && item.raw_content.trim())
    .map((item) => ({
      user_id: user.id,
      raw_content: item.raw_content,
      created_at: item.created_at ?? undefined,
      last_edited_at: new Date().toISOString(),
    }));

  const { error } = await supabase.from("notes").insert(rows);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (importRow?.id) {
    await supabase
      .from("imports")
      .update({
        processed_count: rows.length,
        completed_at: new Date().toISOString(),
      })
      .eq("id", importRow.id);
  }

  await supabase
    .from("user_profiles")
    .update({ onboarded: true })
    .eq("user_id", user.id);

  return NextResponse.json({ ok: true, imported: rows.length });
}
