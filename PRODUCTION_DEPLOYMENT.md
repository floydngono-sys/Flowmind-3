# FlowMind Production Deployment Guide

## Overview

This document provides complete instructions for deploying FlowMind to production, including infrastructure setup, configuration, monitoring, and maintenance procedures.

---

## Table of Contents

1. [Pre-Deployment Checklist](#1-pre-deployment-checklist)
2. [Infrastructure Setup](#2-infrastructure-setup)
3. [Environment Configuration](#3-environment-configuration)
4. [Database Deployment](#4-database-deployment)
5. [Edge Functions Deployment](#5-edge-functions-deployment)
6. [Frontend Deployment](#6-frontend-deployment)
7. [Third-Party Services](#7-third-party-services)
8. [Security Configuration](#8-security-configuration)
9. [Monitoring & Alerts](#9-monitoring--alerts)
10. [Backup & Recovery](#10-backup--recovery)
11. [CI/CD Pipeline](#11-cicd-pipeline)
12. [Post-Deployment Verification](#12-post-deployment-verification)
13. [Rollback Procedures](#13-rollback-procedures)
14. [Maintenance Windows](#14-maintenance-windows)

---

## 1. Pre-Deployment Checklist

### Code Quality

- [ ] All tests passing (unit, integration, E2E)
- [ ] Code review completed
- [ ] No critical security vulnerabilities
- [ ] TypeScript builds without errors
- [ ] Linting passes with no warnings
- [ ] Bundle size optimized (< 500KB main bundle)

### Documentation

- [ ] API documentation complete
- [ ] User guides updated
- [ ] Changelog prepared
- [ ] Migration guide (if breaking changes)

### Configuration

- [ ] Environment variables documented
- [ ] Secrets rotation plan in place
- [ ] Feature flags configured
- [ ] Rate limits defined

### Testing

- [ ] Staging environment tested
- [ ] Load testing completed
- [ ] Security audit passed
- [ ] Performance benchmarks met

---

## 2. Infrastructure Setup

### 2.1 Supabase Project

#### Create Production Project

1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Click "New Project"
3. Configure:
   - **Name**: flowmind-production
   - **Database Password**: Use strong generated password (store in password manager)
   - **Region**: Choose closest to your users (e.g., us-east-1)
   - **Pricing Plan**: Pro or higher for production

#### Enable Required Extensions

```sql
-- Enable required Postgres extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";
```

### 2.2 Hosting Platform (Vercel/Netlify)

#### Vercel Setup (Recommended)

```bash
# Install Vercel CLI
npm install -g vercel

# Login to Vercel
vercel login

# Link project
vercel link

# Configure production deployment
vercel --prod
```

**Vercel Configuration** (`vercel.json`):

```json
{
  "version": 2,
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "installCommand": "npm install",
  "devCommand": "npm run dev",
  "routes": [
    {
      "src": "/assets/(.*)",
      "headers": {
        "cache-control": "public, max-age=31536000, immutable"
      }
    },
    {
      "src": "/(.*)",
      "dest": "/index.html"
    }
  ],
  "env": {
    "NODE_ENV": "production"
  }
}
```

#### Alternative: Netlify Setup

```toml
# netlify.toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[build.environment]
  NODE_VERSION = "18"

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"
```

### 2.3 CDN Configuration

#### Cloudflare Setup

1. Add domain to Cloudflare
2. Update nameservers at domain registrar
3. Configure settings:
   - **SSL/TLS**: Full (strict)
   - **Always Use HTTPS**: On
   - **Auto Minify**: Enable for HTML, CSS, JS
   - **Brotli**: On
   - **HTTP/3**: On

---

## 3. Environment Configuration

### 3.1 Production Environment Variables

Create `.env.production`:

```bash
# Supabase Configuration
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here

# Stripe Configuration
VITE_STRIPE_PUBLISHABLE_KEY=pk_live_xxxxx
STRIPE_SECRET_KEY=sk_live_xxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxx

# Application Configuration
VITE_APP_URL=https://flowmind.app
VITE_API_URL=https://your-project.supabase.co/functions/v1
NODE_ENV=production

# Feature Flags
VITE_ENABLE_ANALYTICS=true
VITE_ENABLE_AI_FEATURES=true
VITE_ENABLE_PREMIUM_FEATURES=true

# Rate Limiting
VITE_API_RATE_LIMIT=100
VITE_AI_RATE_LIMIT=10

# Monitoring
VITE_SENTRY_DSN=https://xxxxx@sentry.io/xxxxx
VITE_ANALYTICS_ID=G-XXXXXXXXXX
```

### 3.2 Secure Environment Variables

**Never commit these to version control!**

Store in:
- Vercel/Netlify dashboard (encrypted)
- GitHub Secrets (for CI/CD)
- Password manager for team access

### 3.3 Supabase Environment Variables

Edge functions automatically have access to:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_DB_URL`

Additional secrets:

```bash
# Set Stripe secret for edge functions
supabase secrets set STRIPE_SECRET_KEY=sk_live_xxxxx
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_xxxxx
```

---

## 4. Database Deployment

### 4.1 Apply Migrations

```bash
# Run all migrations in order
supabase db push

# Or manually apply:
psql $DATABASE_URL -f supabase/migrations/20251215142301_create_core_schema.sql
psql $DATABASE_URL -f supabase/migrations/20251215145725_add_users_insert_policy.sql
# ... (all migrations)
```

### 4.2 Verify Migration Success

```sql
-- Check all tables exist
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- Verify RLS is enabled
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND rowsecurity = false;
-- Expected: 0 rows (all tables should have RLS enabled)

-- Check policies
SELECT schemaname, tablename, policyname
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
-- Expected: 80+ policies
```

### 4.3 Create Database Indexes

```sql
-- Verify all indexes are created
SELECT tablename, indexname
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

-- Performance check
SELECT schemaname, tablename, attname, n_distinct, correlation
FROM pg_stats
WHERE schemaname = 'public'
  AND tablename IN ('tasks', 'focus_sessions', 'sync_logs')
ORDER BY tablename, attname;
```

### 4.4 Database Configuration

```sql
-- Connection pooling (via Supabase)
-- Default pool size: 15 connections
-- Adjust in Supabase dashboard if needed

-- Performance tuning
ALTER DATABASE postgres SET shared_buffers = '256MB';
ALTER DATABASE postgres SET effective_cache_size = '1GB';
ALTER DATABASE postgres SET maintenance_work_mem = '128MB';
ALTER DATABASE postgres SET checkpoint_completion_target = 0.9;
ALTER DATABASE postgres SET wal_buffers = '16MB';
ALTER DATABASE postgres SET default_statistics_target = 100;
```

---

## 5. Edge Functions Deployment

### 5.1 Deploy All Functions

```bash
# Deploy AI chat function
supabase functions deploy ai-chat

# Deploy AI inference function
supabase functions deploy ai-inference

# Deploy plan generation
supabase functions deploy generate-plan

# Deploy Stripe checkout
supabase functions deploy create-checkout-session

# Deploy webhook handler (to be created)
supabase functions deploy stripe-webhook
```

### 5.2 Verify Deployment

```bash
# Test each function
curl https://your-project.supabase.co/functions/v1/ai-chat \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"test": true}'
```

### 5.3 Configure Function Limits

In Supabase Dashboard → Edge Functions:
- **Timeout**: 10 seconds (AI functions may need 30s)
- **Memory**: 256MB (AI functions may need 512MB)
- **Concurrent Executions**: 50

---

## 6. Frontend Deployment

### 6.1 Build Optimization

```bash
# Install dependencies
npm ci --production

# Build for production
npm run build

# Analyze bundle size
npx vite-bundle-visualizer
```

### 6.2 Build Configuration

**vite.config.ts** (production optimizations):

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';

export default defineConfig({
  plugins: [
    react(),
    visualizer({ open: false, gzipSize: true })
  ],
  build: {
    target: 'es2015',
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true
      }
    },
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'supabase-vendor': ['@supabase/supabase-js'],
          'ui-vendor': ['lucide-react', 'recharts']
        }
      }
    },
    chunkSizeWarningLimit: 600
  }
});
```

### 6.3 PWA Configuration

**Service Worker** (`public/sw.js`):

```javascript
const CACHE_NAME = 'flowmind-v1.0.0';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(urlsToCache))
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => response || fetch(event.request))
  );
});
```

### 6.4 Deploy to Vercel

```bash
# Production deployment
vercel --prod

# Or via GitHub integration (auto-deploy on push to main)
```

### 6.5 Configure Custom Domain

```bash
# Add domain in Vercel dashboard
vercel domains add flowmind.app

# Configure DNS
# Add CNAME record: @ → cname.vercel-dns.com
# Add A records for apex domain if needed
```

---

## 7. Third-Party Services

### 7.1 Stripe Configuration

#### 1. Create Products and Prices

```bash
# Via Stripe Dashboard or CLI
stripe products create \
  --name="FlowMind Pro" \
  --description="Professional productivity features"

stripe prices create \
  --product=prod_xxxxx \
  --unit-amount=999 \
  --currency=usd \
  --recurring[interval]=month
```

#### 2. Configure Webhook

1. Go to Stripe Dashboard → Developers → Webhooks
2. Add endpoint: `https://your-project.supabase.co/functions/v1/stripe-webhook`
3. Select events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
4. Copy webhook signing secret to edge function secrets

#### 3. Test Mode vs Live Mode

```bash
# Development uses test keys
STRIPE_PUBLISHABLE_KEY=pk_test_xxxxx
STRIPE_SECRET_KEY=sk_test_xxxxx

# Production uses live keys
STRIPE_PUBLISHABLE_KEY=pk_live_xxxxx
STRIPE_SECRET_KEY=sk_live_xxxxx
```

### 7.2 Analytics Setup

#### Google Analytics 4

```typescript
// src/lib/analytics.ts
import ReactGA from 'react-ga4';

if (import.meta.env.PROD) {
  ReactGA.initialize(import.meta.env.VITE_ANALYTICS_ID);
}

export const trackEvent = (category: string, action: string) => {
  if (import.meta.env.PROD) {
    ReactGA.event({ category, action });
  }
};
```

### 7.3 Error Tracking (Sentry)

```typescript
// src/main.tsx
import * as Sentry from '@sentry/react';

if (import.meta.env.PROD) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: 'production',
    tracesSampleRate: 0.1,
    beforeSend(event, hint) {
      // Filter out sensitive data
      if (event.request) {
        delete event.request.cookies;
      }
      return event;
    }
  });
}
```

---

## 8. Security Configuration

### 8.1 SSL/TLS Configuration

- **Force HTTPS**: Enabled via Cloudflare/Vercel
- **HSTS**: `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
- **Certificate**: Auto-managed by Let's Encrypt

### 8.2 Security Headers

**Vercel Configuration**:

```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        },
        {
          "key": "X-Frame-Options",
          "value": "DENY"
        },
        {
          "key": "X-XSS-Protection",
          "value": "1; mode=block"
        },
        {
          "key": "Referrer-Policy",
          "value": "strict-origin-when-cross-origin"
        },
        {
          "key": "Permissions-Policy",
          "value": "camera=(), microphone=(), geolocation=()"
        },
        {
          "key": "Content-Security-Policy",
          "value": "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://*.supabase.co https://api.stripe.com"
        }
      ]
    }
  ]
}
```

### 8.3 API Security

#### Rate Limiting

Implement in edge functions:

```typescript
// _shared/rateLimiter.ts
const RATE_LIMITS = {
  free: { requests: 100, window: 3600 },
  pro: { requests: 1000, window: 3600 },
  premium: { requests: 10000, window: 3600 }
};

export async function checkRateLimit(userId: string, tier: string) {
  // Implementation
}
```

#### CORS Configuration

```typescript
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://flowmind.app",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
  "Access-Control-Max-Age": "86400"
};
```

### 8.4 Database Security

```sql
-- Ensure RLS is enabled on all tables
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND rowsecurity = false
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
END $$;

-- Revoke public access
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;

-- Grant specific access through RLS policies only
```

---

## 9. Monitoring & Alerts

### 9.1 Application Monitoring

#### Supabase Logs

Monitor in Supabase Dashboard:
- Database queries performance
- Edge function invocations
- API errors and response times

#### Custom Metrics Dashboard

```sql
-- Create monitoring view
CREATE VIEW monitoring_dashboard AS
SELECT
  'active_users_24h' as metric,
  COUNT(DISTINCT user_id) as value
FROM focus_sessions
WHERE created_at > NOW() - INTERVAL '24 hours'
UNION ALL
SELECT
  'sync_errors_24h' as metric,
  COUNT(*) as value
FROM sync_error_logs
WHERE created_at > NOW() - INTERVAL '24 hours'
UNION ALL
SELECT
  'failed_payments_7d' as metric,
  COUNT(*) as value
FROM subscription_events
WHERE event_type = 'payment_failed'
  AND created_at > NOW() - INTERVAL '7 days';
```

### 9.2 Uptime Monitoring

**Recommended Services**:
- UptimeRobot (free tier)
- Pingdom
- StatusCake

**Endpoints to Monitor**:
- `https://flowmind.app` (every 5 minutes)
- `https://your-project.supabase.co/functions/v1/health` (every 5 minutes)

### 9.3 Alert Configuration

#### Critical Alerts (Immediate)

- Website down (> 30 seconds)
- Database connection errors
- Payment processing failures
- Edge function failures (> 10% error rate)

#### Warning Alerts (15 minutes)

- High API latency (> 1 second p95)
- Sync conflict rate > 5%
- High disk usage (> 80%)
- Memory usage spikes

#### Info Alerts (Daily Digest)

- Daily active users
- New signups
- Subscription conversions
- Feature usage stats

### 9.4 Alerting Channels

```yaml
# Example: PagerDuty integration
alerts:
  - name: "API Down"
    condition: "uptime < 99.9%"
    severity: "critical"
    channels: ["pagerduty", "slack"]

  - name: "High Error Rate"
    condition: "error_rate > 5%"
    severity: "warning"
    channels: ["slack", "email"]
```

---

## 10. Backup & Recovery

### 10.1 Database Backups

#### Automated Backups (Supabase Pro)

- **Daily backups**: Automatic (retained 7 days)
- **Point-in-time recovery**: Available (up to 7 days)

#### Manual Backups

```bash
# Full database backup
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql

# Specific tables backup
pg_dump -t users -t tasks -t focus_sessions $DATABASE_URL > critical_tables.sql

# Compressed backup
pg_dump $DATABASE_URL | gzip > backup_$(date +%Y%m%d).sql.gz
```

### 10.2 Backup Storage

- **Primary**: Supabase automatic backups
- **Secondary**: AWS S3 or Google Cloud Storage
- **Retention**: 30 days rolling

```bash
# Upload to S3
aws s3 cp backup_$(date +%Y%m%d).sql.gz s3://flowmind-backups/db/

# Automated backup script
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="flowmind_backup_$DATE.sql.gz"

pg_dump $DATABASE_URL | gzip > $BACKUP_FILE
aws s3 cp $BACKUP_FILE s3://flowmind-backups/db/
echo "Backup completed: $BACKUP_FILE"
```

### 10.3 Recovery Procedures

#### Database Recovery

```bash
# Restore from backup
gunzip < backup_20250122.sql.gz | psql $DATABASE_URL

# Point-in-time recovery (Supabase dashboard)
# 1. Go to Database → Backups
# 2. Select timestamp
# 3. Restore to new project or overwrite
```

#### Application Recovery

```bash
# Rollback deployment on Vercel
vercel rollback

# Or redeploy previous version
git checkout <previous-commit>
vercel --prod
```

---

## 11. CI/CD Pipeline

### 11.1 GitHub Actions Workflow

**.github/workflows/deploy.yml**:

```yaml
name: Deploy to Production

on:
  push:
    branches:
      - main

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm run test
        env:
          SUPABASE_URL: ${{ secrets.TEST_SUPABASE_URL }}
          SUPABASE_KEY: ${{ secrets.TEST_SUPABASE_KEY }}

      - name: Type check
        run: npm run typecheck

      - name: Lint
        run: npm run lint

  deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          vercel-args: '--prod'

      - name: Deploy Edge Functions
        run: |
          npx supabase functions deploy --project-ref ${{ secrets.SUPABASE_PROJECT_REF }}
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}

      - name: Run smoke tests
        run: npm run test:smoke
        env:
          APP_URL: https://flowmind.app

      - name: Notify deployment
        uses: 8398a7/action-slack@v3
        with:
          status: ${{ job.status }}
          text: 'Deployment to production completed'
          webhook_url: ${{ secrets.SLACK_WEBHOOK }}
```

### 11.2 Deployment Branches

- **main**: Auto-deploy to production
- **staging**: Auto-deploy to staging
- **feature/***: Deploy to preview environments

### 11.3 Pre-Deployment Checks

```bash
# Pre-deployment verification script
#!/bin/bash

echo "Running pre-deployment checks..."

# 1. Check tests
npm run test || exit 1

# 2. Check build
npm run build || exit 1

# 3. Check bundle size
SIZE=$(du -sk dist | cut -f1)
if [ $SIZE -gt 1000 ]; then
  echo "Warning: Bundle size exceeds 1MB"
fi

# 4. Check migrations
psql $STAGING_DATABASE_URL -c "\dt" || exit 1

echo "All checks passed!"
```

---

## 12. Post-Deployment Verification

### 12.1 Smoke Tests

```bash
# Test critical endpoints
curl -f https://flowmind.app || exit 1
curl -f https://flowmind.app/api/health || exit 1

# Test authentication
curl -X POST https://your-project.supabase.co/auth/v1/signup \
  -H "apikey: $SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"testpass123"}'
```

### 12.2 Manual Verification Checklist

- [ ] Homepage loads correctly
- [ ] User can sign up
- [ ] User can log in
- [ ] Tasks can be created
- [ ] Timer works
- [ ] AI features respond
- [ ] Payment flow works (test mode)
- [ ] Mobile app syncs with web
- [ ] Analytics tracking works
- [ ] Email notifications sent

### 12.3 Performance Verification

```bash
# Lighthouse CI
npx lighthouse https://flowmind.app --output=json --output-path=./report.json

# Expected scores:
# Performance: > 90
# Accessibility: > 95
# Best Practices: > 95
# SEO: > 90
```

---

## 13. Rollback Procedures

### 13.1 Application Rollback

```bash
# Vercel rollback
vercel rollback

# Manual rollback via Git
git revert HEAD
git push origin main  # Triggers auto-deploy
```

### 13.2 Database Rollback

```bash
# Restore previous backup
gunzip < backup_previous.sql.gz | psql $DATABASE_URL

# Or use Supabase point-in-time recovery
```

### 13.3 Edge Functions Rollback

```bash
# Redeploy previous version
git checkout <previous-commit>
supabase functions deploy ai-chat
supabase functions deploy generate-plan
```

### 13.4 Rollback Decision Matrix

| Issue | Severity | Action |
|-------|----------|--------|
| Minor UI bug | Low | Fix forward |
| Performance regression | Medium | Monitor, fix in 24h |
| Payment processing failure | Critical | Immediate rollback |
| Data corruption | Critical | Immediate rollback + restore backup |
| Security vulnerability | Critical | Immediate rollback + hotfix |

---

## 14. Maintenance Windows

### 14.1 Scheduled Maintenance

**Weekly**: Sunday 2:00 AM - 4:00 AM UTC
- Database maintenance
- Index optimization
- Log rotation

**Monthly**: First Sunday 2:00 AM - 6:00 AM UTC
- Major updates
- Schema changes
- Performance tuning

### 14.2 Maintenance Procedures

```sql
-- Weekly maintenance script
-- Run during maintenance window

-- 1. Vacuum and analyze
VACUUM ANALYZE;

-- 2. Reindex tables
REINDEX DATABASE postgres;

-- 3. Update statistics
ANALYZE;

-- 4. Archive old logs
DELETE FROM sync_error_logs
WHERE created_at < NOW() - INTERVAL '90 days';

DELETE FROM feature_access_logs
WHERE created_at < NOW() - INTERVAL '90 days';

-- 5. Check index health
SELECT schemaname, tablename, indexname, idx_scan
FROM pg_stat_user_indexes
WHERE idx_scan = 0
ORDER BY schemaname, tablename;
```

### 14.3 Emergency Maintenance

For critical issues requiring immediate maintenance:

1. Enable maintenance mode
2. Notify users via status page
3. Perform maintenance
4. Verify fixes
5. Disable maintenance mode
6. Post-mortem analysis

---

## 15. Production Monitoring Dashboard

### Key Metrics to Track

```sql
-- Real-time monitoring queries

-- 1. Active users (last hour)
SELECT COUNT(DISTINCT user_id) as active_users
FROM focus_sessions
WHERE created_at > NOW() - INTERVAL '1 hour';

-- 2. API error rate
SELECT
  COUNT(*) FILTER (WHERE status >= 400) * 100.0 / COUNT(*) as error_rate
FROM api_logs
WHERE created_at > NOW() - INTERVAL '1 hour';

-- 3. Average sync latency
SELECT AVG(duration_ms) as avg_sync_latency
FROM sync_logs
WHERE created_at > NOW() - INTERVAL '1 hour';

-- 4. Payment success rate
SELECT
  COUNT(*) FILTER (WHERE status = 'succeeded') * 100.0 / COUNT(*) as success_rate
FROM subscription_events
WHERE event_type = 'payment'
  AND created_at > NOW() - INTERVAL '24 hours';
```

---

## 16. Incident Response Plan

### Severity Levels

**P0 - Critical** (Response: Immediate)
- Complete service outage
- Payment processing down
- Data breach

**P1 - High** (Response: < 1 hour)
- Partial service outage
- Major feature broken
- Performance degradation > 50%

**P2 - Medium** (Response: < 4 hours)
- Minor feature broken
- Non-critical bugs
- Performance degradation < 50%

**P3 - Low** (Response: < 24 hours)
- Cosmetic issues
- Feature requests
- Documentation updates

### Incident Response Workflow

1. **Detect**: Monitoring alerts trigger
2. **Assess**: Determine severity level
3. **Notify**: Alert on-call engineer
4. **Mitigate**: Implement temporary fix or rollback
5. **Resolve**: Deploy permanent fix
6. **Document**: Write post-mortem
7. **Improve**: Update monitoring and procedures

---

## 17. Production Checklist Summary

### Initial Deployment

- [ ] Supabase production project created
- [ ] All migrations applied
- [ ] RLS policies verified
- [ ] Edge functions deployed
- [ ] Frontend deployed to Vercel
- [ ] Custom domain configured
- [ ] SSL/TLS enabled
- [ ] Environment variables set
- [ ] Stripe configured
- [ ] Webhooks configured
- [ ] Monitoring enabled
- [ ] Backups configured
- [ ] CI/CD pipeline active

### Pre-Launch

- [ ] Load testing completed
- [ ] Security audit passed
- [ ] Performance benchmarks met
- [ ] Documentation complete
- [ ] Support team trained
- [ ] Status page ready
- [ ] Analytics tracking verified
- [ ] Error tracking verified

### Post-Launch

- [ ] Monitor metrics for 24 hours
- [ ] Verify user signups work
- [ ] Verify payments process
- [ ] Check error rates
- [ ] Review performance
- [ ] Gather user feedback

---

## 18. Support and Maintenance Contacts

### On-Call Rotation

- **Primary**: [Name] - [Phone] - [Email]
- **Secondary**: [Name] - [Phone] - [Email]
- **Escalation**: [Name] - [Phone] - [Email]

### External Services

- **Supabase Support**: support@supabase.com
- **Vercel Support**: support@vercel.com
- **Stripe Support**: support@stripe.com

---

## Conclusion

This production deployment guide ensures FlowMind is deployed securely, reliably, and maintainably. Follow these procedures carefully and maintain this document as the application evolves.

### Quick Reference Commands

```bash
# Deploy everything
npm run build && vercel --prod
supabase db push
supabase functions deploy --all

# Check status
curl https://flowmind.app
psql $DATABASE_URL -c "SELECT COUNT(*) FROM users"

# Rollback
vercel rollback
git revert HEAD && git push

# Monitor
tail -f /var/log/application.log
```

---

**Last Updated**: 2025-01-22
**Version**: 1.0.0
**Next Review**: 2025-02-22
