import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserOrNull } from "@/lib/supabase/auth-errors";

type ImportSource = "apple_notes" | "notion" | "keep" | "text";

const VALID_IMPORT_SOURCES: ImportSource[] = ["apple_notes", "notion", "keep", "text"];
const MAX_IMPORT_ITEMS = 500;

function isValidISODate(value: string): boolean {
  const ts = Date.parse(value);
  return Number.isFinite(ts) && new Date(ts).toISOString().startsWith(value.slice(0, 10));
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { user, error: userError } = await getUserOrNull(supabase);

  if (userError) {
    return NextResponse.json(
      { error: "Could not verify your session." },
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

  if (!VALID_IMPORT_SOURCES.includes(source)) {
    return NextResponse.json(
      { error: `Invalid import source. Must be one of: ${VALID_IMPORT_SOURCES.join(", ")}.` },
      { status: 400 }
    );
  }

  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "No items to import." }, { status: 400 });
  }

  if (items.length > MAX_IMPORT_ITEMS) {
    return NextResponse.json(
      { error: `Import exceeds the ${MAX_IMPORT_ITEMS}-item limit. Split into smaller batches.` },
      { status: 400 }
    );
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
    .map((item) => {
      const createdAt =
        item.created_at && isValidISODate(item.created_at)
          ? item.created_at
          : undefined;
      return {
        user_id: user.id,
        raw_content: item.raw_content,
        created_at: createdAt,
        last_edited_at: new Date().toISOString(),
      };
    });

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
