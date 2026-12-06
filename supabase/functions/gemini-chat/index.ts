import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

interface ChatRequest {
  message: string;
  history?: ChatTurn[];
  context?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({ error: "Method not allowed" }),
        { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Auth is enforced by the platform gateway (verify_jwt = true in
    // supabase/config.toml): only requests carrying a valid project JWT
    // (the anon key used by the app) reach this handler.

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    // Preferred: Bolt/Supabase secret GEMINI_API_KEY. Fallback: the key the
    // user saved in Settings (write-only column, readable only server-side).
    const envKey = (Deno.env.get("GEMINI_API_KEY") ?? "").trim();
    let apiKey = envKey;

    if (!apiKey) {
      const { data: keyStatus, error: rpcErr } = await supabase.rpc("gemini_key_status");
      if (rpcErr || keyStatus !== true) {
        return new Response(
          JSON.stringify({ error: "No Gemini API key configured. Add one in Settings." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      // Key column is not readable through the limited API roles; the service
      // client bypasses RLS/grants to fetch it server-side only.
      const { data, error: fetchErr } = await supabase
        .from("company_settings")
        .select("gemini_api_key")
        .eq("id", "app-settings")
        .maybeSingle();
      if (fetchErr || !data?.gemini_api_key) {
        return new Response(
          JSON.stringify({ error: "Could not load the saved API key." }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      apiKey = data.gemini_api_key.trim();
    }

    let body: ChatRequest;
    try {
      body = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ error: "Invalid request body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 4000) {
      return new Response(
        JSON.stringify({ error: "Message must be 1-4000 characters" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const history: ChatTurn[] = Array.isArray(body.history)
      ? body.history
          .filter((t) => t && (t.role === "user" || t.role === "assistant") && typeof t.content === "string")
          .slice(-10)
          .map((t) => ({ role: t.role, content: t.content.slice(0, 4000) }))
      : [];

    const context =
      typeof body.context === "string" ? body.context.slice(0, 6000) : "";

    const systemPrompt = `You are BillGuard AI, an accounting, GST and audit assistant for an Indian small-business user. Amounts are in INR. Be concise and practical. You may use this live snapshot of the user's invoice ledger:\n${context}`;

    const contents = [
      ...history.map((t) => ({
        role: t.role === "assistant" ? "model" : "user",
        parts: [{ text: t.content }],
      })),
      { role: "user", parts: [{ text: message }] },
    ];

    const geminiRes = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { maxOutputTokens: 1024, temperature: 0.4 },
        }),
      },
    );

    if (!geminiRes.ok) {
      const status = geminiRes.status;
      const generic =
        status === 401 || status === 403
          ? "Gemini rejected the API key. Check it in Settings."
          : status === 429
            ? "Gemini rate limit reached. Try again shortly."
            : "Gemini request failed. Please try again.";
      console.error("gemini upstream error", status, await geminiRes.text().catch(() => ""));
      return new Response(
        JSON.stringify({ error: generic }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const payload = await geminiRes.json();
    const reply: string | undefined = payload?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? "")
      .join("");
    if (!reply) {
      return new Response(
        JSON.stringify({ error: "Gemini returned an empty response." }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ reply }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("gemini-chat failure", err);
    return new Response(
      JSON.stringify({ error: "Unexpected server error. Please try again." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
