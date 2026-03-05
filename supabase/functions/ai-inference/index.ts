import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface InferenceRequest {
  operation: 'adaptive_duration' | 'task_ranking' | 'work_style' | 'natural_language';
  data: Record<string, unknown>;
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

    const { operation, data }: InferenceRequest = await req.json();

    if (!operation || !data) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    let result;

    switch (operation) {
      case 'adaptive_duration':
        result = await handleAdaptiveDuration(data);
        break;
      case 'task_ranking':
        result = await handleTaskRanking(data);
        break;
      case 'work_style':
        result = await handleWorkStyle(data);
        break;
      case 'natural_language':
        result = await handleNaturalLanguage(data);
        break;
      default:
        return new Response(
          JSON.stringify({ error: "Unknown operation" }),
          {
            status: 400,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
    }

    return new Response(
      JSON.stringify({ result }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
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

async function handleAdaptiveDuration(data: Record<string, unknown>) {
  const taskTitle = (data.task_title as string) || '';
  const history = (data.history as unknown[]) || [];
  const completedCount = (data.completed_count as number) || 0;
  const avgActualDuration = (data.avg_actual_duration as number) || 0;
  const avgEstimatedDuration = (data.avg_estimated_duration as number) || 0;
  const stdDeviation = (data.std_deviation as number) || 0;

  if (completedCount < 1) {
    return {
      recommended_duration: 25 * 60,
      confidence: 0.4,
      reasoning: 'No history available, using standard Pomodoro duration (25 min)',
    };
  }

  const recentDurations = (history as any[]).slice(-5).map((h) => h.actual_duration || h.estimated_duration || 0);
  let recommendedDuration = avgActualDuration;

  if (recentDurations.length >= 2) {
    const trend = recentDurations[recentDurations.length - 1] / (recentDurations[0] || 1);

    if (trend > 1.1) {
      recommendedDuration = Math.round(recommendedDuration * 1.15);
    } else if (trend < 0.9) {
      recommendedDuration = Math.round(recommendedDuration * 0.85);
    }
  } else {
    recommendedDuration = Math.round(recommendedDuration * 1.1);
  }

  let confidence = 0.4;
  if (completedCount >= 3) confidence = 0.6;
  if (completedCount >= 10) confidence = 0.8;
  if (stdDeviation <= avgActualDuration * 0.3) confidence += 0.1;
  if (completedCount >= 20) confidence = 0.95;

  confidence = Math.min(0.95, Math.max(0.4, confidence));

  const reasoningParts = [];
  if (completedCount === 1) {
    reasoningParts.push(`Based on your single attempt`);
  } else {
    reasoningParts.push(`Based on ${completedCount} completions`);
  }

  reasoningParts.push(`average actual duration is ${Math.round(avgActualDuration / 60)}m`);

  if (stdDeviation > avgActualDuration * 0.3) {
    reasoningParts.push(`with high variability`);
  } else {
    reasoningParts.push(`with consistent timing`);
  }

  const estimationAccuracy = avgEstimatedDuration > 0
    ? 1 - Math.abs(avgActualDuration - avgEstimatedDuration) / avgEstimatedDuration
    : 0;

  if (estimationAccuracy > 0.75) {
    reasoningParts.push(`Your estimates are typically accurate`);
  } else if (estimationAccuracy < 0.6) {
    reasoningParts.push(`Your estimates tend to be optimistic`);
  }

  return {
    recommended_duration: recommendedDuration,
    confidence: Math.round(confidence * 100) / 100,
    reasoning: reasoningParts.join('. ') + '.',
  };
}

async function handleTaskRanking(data: Record<string, unknown>) {
  const tasks = (data.tasks as any[]) || [];
  const context = (data.context as Record<string, unknown>) || {};

  return tasks.map((task, idx) => ({
    task_id: task.id,
    priority_score: Math.max(0, 1 - idx * 0.15),
    reasoning: `Prioritized based on order and current context`,
  }));
}

async function handleWorkStyle(data: Record<string, unknown>) {
  const sessions = (data.sessions as any[]) || [];

  if (sessions.length === 0) {
    return {
      style: 'balanced',
      recommendation: 'Use standard Pomodoro technique (25min focus, 5min breaks)',
    };
  }

  const avgFocus = sessions.reduce((sum, s) => sum + (s.planned_duration || 25), 0) / sessions.length;
  let style = 'balanced';

  if (avgFocus > 40) style = 'deep_work';
  if (avgFocus < 15) style = 'fragmented';

  return {
    style,
    recommendation: `You work best in ${style} sessions. Adjust timer accordingly.`,
  };
}

async function handleNaturalLanguage(data: Record<string, unknown>) {
  const text = (data.text as string) || '';

  const taskMatch = text.match(/(\d+)\s*(?:min|hour|h)/i);
  const estimatedDuration = taskMatch ? parseInt(taskMatch[1]) : undefined;

  return [
    {
      title: text,
      estimated_duration: estimatedDuration,
      category: 'general',
      priority: 'medium',
    },
  ];
}
