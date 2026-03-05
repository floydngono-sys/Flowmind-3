import { createClient } from 'npm:@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

export type SubscriptionTier = 'free' | 'pro';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  tier: SubscriptionTier;
  resetAt?: string;
  error?: string;
}

export async function checkRateLimit(
  authHeader: string | null,
  featureKey: string,
  freeLimit: number
): Promise<RateLimitResult> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      allowed: false,
      remaining: 0,
      tier: 'free',
      error: 'Unauthorized: Missing or invalid authorization header',
    };
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const token = authHeader.replace('Bearer ', '');
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);

  if (authError || !user) {
    return {
      allowed: false,
      remaining: 0,
      tier: 'free',
      error: 'Unauthorized: Invalid token',
    };
  }

  const { data: userData } = await supabase
    .from('users')
    .select('subscription_tier')
    .eq('id', user.id)
    .maybeSingle();

  const tier = (userData?.subscription_tier as SubscriptionTier) || 'free';

  if (tier === 'pro') {
    return {
      allowed: true,
      remaining: 1000,
      tier: 'pro',
    };
  }

  const today = new Date().toISOString().split('T')[0];

  const { data: usage } = await supabase
    .from('feature_usage')
    .select('*')
    .eq('user_id', user.id)
    .eq('feature_key', featureKey)
    .eq('reset_date', today)
    .maybeSingle();

  if (!usage) {
    await supabase.from('feature_usage').insert({
      user_id: user.id,
      feature_key: featureKey,
      usage_count: 1,
      usage_limit: freeLimit,
      reset_date: today,
      last_used_at: new Date().toISOString(),
    });

    const resetDate = new Date(today);
    resetDate.setDate(resetDate.getDate() + 1);

    return {
      allowed: true,
      remaining: freeLimit - 1,
      tier: 'free',
      resetAt: resetDate.toISOString(),
    };
  }

  const canUse = usage.usage_count < usage.usage_limit!;
  const remaining = Math.max(0, usage.usage_limit! - usage.usage_count);

  if (canUse) {
    await supabase
      .from('feature_usage')
      .update({
        usage_count: usage.usage_count + 1,
        last_used_at: new Date().toISOString(),
      })
      .eq('id', usage.id);
  }

  const resetDate = new Date(today);
  resetDate.setDate(resetDate.getDate() + 1);

  return {
    allowed: canUse,
    remaining: remaining - (canUse ? 1 : 0),
    tier: 'free',
    resetAt: resetDate.toISOString(),
    error: canUse ? undefined : `Daily limit of ${freeLimit} ${featureKey} reached. Upgrade to Pro for unlimited access.`,
  };
}
