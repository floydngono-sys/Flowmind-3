# Analytics Feature Testing Plan

## Overview
This document outlines test scenarios to verify that the Analytics dashboard displays accurate productivity metrics, handles errors gracefully, and provides meaningful insights to users.

## Pre-Test Setup
- Create test user account and log in
- Generate test data: Create at least 3-5 focus sessions across different dates in the past 7 days
- Tag sessions with different categories (e.g., "Work", "Learning", "Project A")
- Mark some sessions as completed and some as incomplete
- Ensure at least 2 sessions span multiple days for daily activity chart

## Core Metrics Display Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| A1 | Load Analytics page | Page loads with spinner; stats appear after data loads | |
| A2 | Verify Total Sessions count | Count matches number of focus sessions in selected period | |
| A3 | Verify Total Time calculation | Total minutes = sum of all session durations; displayed as "Xh Ym" format | |
| A4 | Verify Average Session Length | Avg = Total Minutes ÷ Session Count (rounded) | |
| A5 | Verify Completion Rate | Percentage = (Completed Sessions ÷ Total Sessions) × 100; shows progress bar | |
| A6 | Verify Current Streak | Shows current streak days; displays best streak in subtitle | |
| A7 | Verify Today's Goal progress | Shows X/Y sessions; progress bar fills proportionally | |
| A8 | Verify This Week sessions count | Accurate count from past 7 days (completed focus sessions only) | |
| A9 | Verify This Month sessions count | Accurate count from past 30 days (completed focus sessions only) | |

## Period Filter Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| A10 | Click "Last 7 Days" button | Button highlights blue; data refreshes to show 7-day view | |
| A11 | Click "Last 30 Days" button | Button highlights blue; data refreshes to show 30-day view | |
| A12 | Switch between periods | Daily Activity chart updates correctly for each period | |
| A13 | Daily Activity shows correct date range | Earliest date is 7 or 30 days ago; latest is today | |

## Daily Activity Chart Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| A14 | No sessions in period | Empty state shows "No sessions recorded in this period" | |
| A15 | Single session visible | Bar chart shows one day with 1 session | |
| A16 | Multiple sessions same day | Bar width scales to session count; shows correct number in right column | |
| A17 | Variable session counts | Bars scale proportionally; tallest bar represents max sessions in period | |
| A18 | Time display | Minutes shown in right column (e.g., "120m"); shows "—" for zero sessions | |
| A19 | Date format | Dates displayed as "Mon DD" (e.g., "Feb 28") | |

## Top Tags Panel Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| A20 | No tagged sessions | Empty state shows icon and message about adding tags | |
| A21 | Tagged sessions exist | Shows top 5 tags by total minutes | |
| A22 | Tag ranking | Tags sorted by total minutes (descending); ranked 1-5 | |
| A23 | Tag metrics | Each tag shows minutes, session count, and proportion bar | |
| A24 | Proportion bars | Bar width = (tag minutes ÷ top tag minutes) × 100 | |
| A25 | Single tag multiple sessions | Correctly aggregates multiple sessions under same tag | |

## Productivity Score Panel Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| A26 | Score calculation | Overall Score = (Consistency + Efficiency + Focus) ÷ 3 | |
| A27 | Consistency metric | Displays 0-100%; color-coded (green ≥75, amber 50-74, red <50) | |
| A28 | Efficiency metric | Based on avg daily focus minutes (120min = 100%); capped at 100% | |
| A29 | Focus metric | Based on completion rate × 100; displays correctly | |
| A30 | Trend indicator | Shows green up arrow for "improving", red down for "declining", gray dash for "stable" | |
| A31 | Score badge | Displays "Score/100" with appropriate background color based on score | |
| A32 | Progress bars animate | Bars animate when page loads (200-500ms duration) | |
| A33 | Recommendations display | Shows 0-4 recommendations based on metrics thresholds | |
| A34 | Recommendation accuracy | "Consistency" rec shown if consistency < 60%, "Efficiency" if < 50%, etc. | |

## Strengths & Weaknesses Panel Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| A35 | No strengths/weaknesses | Panels don't display when no data meets thresholds | |
| A36 | Strengths panel | Shows categories with completion rate > 75%; sorted by score descending | |
| A37 | Weaknesses panel | Shows categories with completion rate < 50%; sorted by score ascending | |
| A38 | Goal completion strength | "Goal Completion" appears in strengths if rate > 70% | |
| A39 | Goal completion weakness | "Goal Completion" appears in weaknesses if rate < 30% | |
| A40 | Peak hours strength | Shows top performing hour (e.g., "Peak Hours (14:00)") | |
| A41 | Improvement suggestions | Shows 1-2 actionable suggestions based on weaknesses/strengths | |
| A42 | Max 3 items per panel | Each panel displays maximum 3 strengths or weaknesses | |

## Error Handling Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| A43 | Network error on load | Error card displays with message and "Retry" button | |
| A44 | Retry after error | Clicking "Retry" button re-fetches data and clears error | |
| A45 | Failed query grace | If productivity metrics fail to load, main stats still display | |
| A46 | Insights load silently | If strengths/weaknesses fail, page doesn't show error (non-critical) | |
| A47 | No user authentication | Analytics page not accessible without login (redirects to auth) | |

## Refresh & Performance Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| A48 | Click refresh button | Spinner shows; data re-fetches; page updates with latest data | |
| A49 | Rapid period switches | No loading lag; data updates smoothly | |
| A50 | Large dataset (30 days) | Page loads within 3 seconds even with 100+ sessions | |
| A51 | Empty period | Page loads quickly (< 1 second) with empty states | |

## Mobile Responsiveness Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| A52 | Mobile layout (320px) | Stat cards stack single column; text readable; no overflow | |
| A53 | Tablet layout (768px) | Stat cards display 2 columns; daily chart spans full width | |
| A54 | Period buttons mobile | Buttons stack or wrap without breaking layout | |
| A55 | Charts mobile | Daily Activity and Top Tags readable on small screens | |
| A56 | Productivity Score mobile | Metric cards stack vertically; score badge visible | |

## Integration Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| A57 | Create new session; refresh | New session appears in daily activity immediately | |
| A58 | Complete pending session | Completion rate updates; stats recalculate | |
| A59 | Add tag to existing session | Top Tags panel updates with new tag | |
| A60 | Multiple user isolation | User A's data doesn't appear in User B's analytics (RLS verified) | |

## Notes
- All tests assume UTC timezone; adjust for timezone offset if applicable
- Metrics are based on 30-day historical data; initial accounts may show lower values
- Productivity Score requires data from at least 2 days to calculate trend
- Session counts filter for `completed=true` and `type='focus'` only
