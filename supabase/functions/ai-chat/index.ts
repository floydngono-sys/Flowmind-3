import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { checkRateLimit } from "./rateLimiter.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatRequest {
  messages: ChatMessage[];
  context?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({ error: "Method not allowed" }),
        {
          status: 405,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const authHeader = req.headers.get('Authorization');
    const rateLimitResult = await checkRateLimit(authHeader, 'ai_chat_messages', 10);

    if (!rateLimitResult.allowed) {
      return new Response(
        JSON.stringify({
          error: rateLimitResult.error || 'Rate limit exceeded',
          remaining: rateLimitResult.remaining,
          resetAt: rateLimitResult.resetAt,
          tier: rateLimitResult.tier,
        }),
        {
          status: rateLimitResult.error?.includes('Unauthorized') ? 401 : 429,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const { messages, context }: ChatRequest = await req.json();

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return new Response(
        JSON.stringify({ error: "Messages array required" }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const routellmApiKey = Deno.env.get("ROUTELLM_API_KEY");
    if (!routellmApiKey) {
      return new Response(
        JSON.stringify({ error: "RouteLLM API key not configured" }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const systemPrompt = `You are FlowMind, a helpful AI assistant for productivity and focus. You help users:
- Plan and organize their tasks
- Manage their focus sessions
- Improve their productivity strategies
- Break down complex goals into actionable steps
- Overcome procrastination and distractions
- Track and celebrate their progress

You are encouraging, practical, and always focus on actionable advice.
${context ? `Additional context: ${context}` : ""}

Be concise but helpful. Ask clarifying questions when needed.`;

    const chatMessages = [
      {
        role: "system",
        content: systemPrompt,
      },
      ...messages,
    ];

    const response = await fetch("https://routellm.abacus.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${routellmApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "Qwen/Qwen3-32B",
        messages: chatMessages,
        temperature: 0.7,
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("RouteLLM API error:", response.status, errorData);
      throw new Error(`RouteLLM API error: ${response.status}`);
    }

    const data = await response.json() as any;
    const content = data.choices[0]?.message?.content;

    if (!content) {
      throw new Error("No response content from RouteLLM");
    }

    return new Response(
      JSON.stringify({
        message: content,
        usage: {
          prompt_tokens: data.usage?.prompt_tokens || 0,
          completion_tokens: data.usage?.completion_tokens || 0,
          total_tokens: data.usage?.total_tokens || 0,
        },
        rate_limit: {
          remaining: rateLimitResult.remaining,
          resetAt: rateLimitResult.resetAt,
          tier: rateLimitResult.tier,
        },
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Internal server error",
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});