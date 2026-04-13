import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SharedNotePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();

  // RLS allows anyone to read notes with a non-null share_token.
  const { data: note } = await supabase
    .from("notes")
    .select("raw_content, distilled_content, type_tag, created_at")
    .eq("share_token", token)
    .maybeSingle();

  if (!note) {
    notFound();
  }

  const text = note.distilled_content ?? note.raw_content ?? "";

  return (
    <main
      className="min-h-screen flex flex-col items-center justify-center p-8"
      style={{ background: "#000000" }}
    >
      <article
        className="max-w-2xl w-full"
        style={{
          fontFamily: note.distilled_content
            ? "var(--font-serif)"
            : "var(--font-mono)",
          color: "#FFFFFF",
          fontSize: "17px",
          lineHeight: 1.7,
          whiteSpace: "pre-wrap",
        }}
      >
        {text}
      </article>
      <footer
        className="mt-12 text-[10px]"
        style={{ color: "#303030", fontFamily: "var(--font-mono)" }}
      >
        made in asphodel.
      </footer>
    </main>
  );
}
