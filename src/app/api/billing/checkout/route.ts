import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserOrNull } from "@/lib/supabase/auth-errors";
import { STRIPE_PRICES, getStripe, type StripePlan } from "@/lib/stripe/server";

function getSafeOrigin(requestOrigin: string | null): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  if (!requestOrigin) return appUrl;

  try {
    const incoming = new URL(requestOrigin);
    const configured = new URL(appUrl);
    const isLocal =
      incoming.hostname === "localhost" || incoming.hostname === "127.0.0.1";
    if (incoming.hostname === configured.hostname || isLocal) {
      return requestOrigin;
    }
  } catch {
    // Malformed origin — ignore
  }

  return appUrl;
}

export async function POST(request: NextRequest) {
  try {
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

    const { plan } = (await request.json()) as { plan: StripePlan };
    const priceId = STRIPE_PRICES[plan];
    if (!priceId) {
      return NextResponse.json(
        { error: `No Stripe price configured for plan "${plan}".` },
        { status: 400 }
      );
    }

    const stripe = getStripe();
    const origin = getSafeOrigin(request.headers.get("origin"));

    // Look up existing customer if already recorded in user_profiles.
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .single();

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: profile?.stripe_customer_id ?? undefined,
      customer_email: profile?.stripe_customer_id ? undefined : user.email,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${origin}/inbox?billing=success`,
      cancel_url: `${origin}/settings?billing=cancelled`,
      client_reference_id: user.id,
      metadata: { user_id: user.id, plan },
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout failed." },
      { status: 500 }
    );
  }
}
