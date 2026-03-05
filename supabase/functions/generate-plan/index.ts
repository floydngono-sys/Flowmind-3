import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { checkRateLimit } from "./rateLimiter.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const ROUTELLM_API_KEY = Deno.env.get("ROUTELLM_API_KEY");

type Subtask = {
  title: string;
  estimated_duration: number;
  order: number;
  micro_steps?: string[];
  priority?: 'high' | 'medium' | 'low';
  micro_instructions?: string;
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    const rateLimitResult = await checkRateLimit(authHeader, 'ai_plans', 1);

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
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { goal, deadline } = await req.json();

    if (!goal) {
      return new Response(
        JSON.stringify({ error: "Goal is required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!ROUTELLM_API_KEY) {
      console.error("ROUTELLM_API_KEY is not set in environment");
      return new Response(
        JSON.stringify({ error: "RouteLLM API key not configured. Please add ROUTELLM_API_KEY to Supabase secrets." }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const currentDate = new Date().toISOString();
    const deadlineText = deadline ? `Deadline: ${deadline}` : "No specific deadline";

    const prompt = `You are an expert project decomposition assistant specializing in adaptive task breakdown. Analyze this goal and break it into 3-8 focused, actionable subtasks optimized for single Pomodoro sessions.

Goal: ${goal}
${deadlineText}
Current time: ${currentDate}

ANALYSIS STEPS:
1. Identify goal complexity: simple (routine, familiar), moderate (standard), or complex (novel, technical, creative)
2. Determine work type: writing, learning, coding, design, research, analysis, planning, or mixed
3. Assess dependencies: what must be done sequentially vs. what can be parallel

DECOMPOSITION RULES:
- Each subtask: 5-45 minutes, concrete, measurable, has clear success criteria
- Simple goals (1-3 steps): brainstorm → execute → review
- Moderate goals (3-5 steps): plan → research/gather → execute → review
- Complex goals (5-8 steps): explore → plan → implement → test/refine → finalize
- Order by logical dependency and momentum building
- Include buffer tasks for complex work (checkpoint, validation, integration)

TIMING GUIDANCE:
- Simple: 15-20 min per task
- Moderate: 20-25 min per task
- Complex: 20-30 min per task with 2-3 "integration" tasks
- Technical: Add validation/testing as separate task
- Creative: Add refinement/iteration phases
- Learning: Include practice/application steps

MICRO-INSTRUCTIONS REQUIREMENT:
- For each subtask, provide clear step-by-step instructions (micro_instructions) that explain HOW to complete the task
- Micro-instructions should be a detailed yet concise paragraph (3-5 sentences)
- Format as: "1. [Action] 2. [Action] 3. [Action]"
- Include specific details like tools, resources, or techniques to use
- Make instructions concrete and actionable so users can follow them directly

SPECIFICITY RULES:
- Write titles as imperatives: "Research X", "Draft Y", "Review Z"
- Avoid generic titles like "Start task" or "Continue work"
- Include success criteria implicitly in title: "Write 500-word draft" not just "Write"

Respond with ONLY a valid JSON array, no markdown, no preamble:
[
  {"title": "Specific, measurable first task", "estimated_duration": 15, "order": 1, "micro_instructions": "1. [First step] 2. [Second step] 3. [Third step]"},
  {"title": "Second task with clear success criteria", "estimated_duration": 20, "order": 2, "micro_instructions": "1. [Action] 2. [Action] 3. [Action]"},
  {"title": "Third task", "estimated_duration": 25, "order": 3, "micro_instructions": "1. [Setup] 2. [Execute] 3. [Validate]"}
]`;

    const response = await fetch("https://routellm.abacus.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${ROUTELLM_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "Qwen/Qwen3-32B",
        messages: [
          {
            role: "system",
            content: "You are an expert task decomposition assistant. Always respond with valid JSON arrays only. Be specific and actionable."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 800,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("RouteLLM API error:", response.status, errorData);
      throw new Error(`RouteLLM API error: ${response.status} - ${(errorData as any).error?.message || 'Unknown error'}`);
    }

    const data = await response.json() as any;
    const content = data.choices[0]?.message?.content;

    if (!content) {
      throw new Error("No content in RouteLLM response");
    }

    let subtasks: Subtask[];
    try {
      const jsonMatch = content.match(/\[.*\]/s);
      if (jsonMatch) {
        subtasks = JSON.parse(jsonMatch[0]);
      } else {
        subtasks = JSON.parse(content);
      }
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      throw new Error("Invalid AI response format");
    }

    if (!Array.isArray(subtasks) || subtasks.length === 0 || subtasks.length > 8) {
      throw new Error("Invalid number of subtasks");
    }

    for (const subtask of subtasks) {
      if (!subtask.title || typeof subtask.estimated_duration !== 'number' || !subtask.order) {
        throw new Error("Invalid subtask format");
      }
    }

    const totalMinutes = subtasks.reduce((sum, s) => sum + s.estimated_duration, 0);

    return new Response(
      JSON.stringify({
        subtasks,
        total_estimated_minutes: totalMinutes,
        rate_limit: {
          remaining: rateLimitResult.remaining,
          resetAt: rateLimitResult.resetAt,
          tier: rateLimitResult.tier,
        },
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error generating plan:", error);
    const errorMessage = error instanceof Error ? error.message : "Failed to generate plan";
    return new Response(
      JSON.stringify({
        error: errorMessage,
        details: error instanceof Error ? error.stack : undefined
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});