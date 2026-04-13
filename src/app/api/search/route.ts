import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { embedText, getAIErrorMessage } from "@/lib/ai/server";
import { getUserOrNull } from "@/lib/supabase/auth-errors";

export async function POST(request: NextRequest) {
  try {
    const { query, since, until, limit } = (await request.json()) as {
      query: string;
      since?: string | null;
      until?: string | null;
      limit?: number;
    };

    if (!query || !query.trim()) {
      return NextResponse.json({ results: [] });
    }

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

    const embedding = await embedText(query);

    const { data, error } = await supabase.rpc("semantic_search", {
      p_user_id: user.id,
      p_embedding: embedding,
      p_limit: Math.min(Math.max(limit ?? 8, 1), 24),
      p_since: since ?? null,
      p_until: until ?? null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ results: data ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: getAIErrorMessage(err) },
      { status: 500 }
    );
  }
}
