# Settings Feature Testing Plan

## Overview
This document outlines test scenarios to verify that the Settings page correctly stores user preferences, enforces subscription tiers, validates input, and displays sync status accurately.

## Pre-Test Setup
- Create two test accounts: one Free tier and one Pro tier user
- Ensure both have valid user_settings records in database
- Note: Pro tier can be set via admin tools or by simulating a purchase
- Have a valid Stripe price ID configured in `.env.local` (or use fallback `price_pro_monthly`)

## Timer Settings Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| S1 | Load Settings page | Page displays current values from user_settings table | |
| S2 | Change Focus duration | Input accepts 1-120 minutes; value persists after save | |
| S3 | Change Short Break duration | Input accepts 1-30 minutes; value persists after save | |
| S4 | Change Long Break duration | Input accepts 1-60 minutes; value persists after save | |
| S5 | Focus duration too low (< 1 min) | Error message: "Focus duration must be between 1 and 120 minutes" | |
| S6 | Focus duration too high (> 120 min) | Error message displays; save blocked | |
| S7 | Short break too high (> 30 min) | Error message: "Short break must be between 1 and 30 minutes" | |
| S8 | Long break too high (> 60 min) | Error message: "Long break must be between 1 and 60 minutes" | |
| S9 | Zero duration input | Error message displays; save blocked | |
| S10 | Non-numeric input | Input field rejects or shows validation error | |
| S11 | Save valid durations | "Saved!" confirmation appears; button grays out briefly | |
| S12 | Verify DB persistence | Query user_settings table; values match what was saved | |

## Daily Goal Settings Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| S13 | Change Daily Goal | Input accepts 1-20 sessions; value persists after save | |
| S14 | Daily Goal too low (< 1) | Error message: "Daily goal must be between 1 and 20 sessions" | |
| S15 | Daily Goal too high (> 20) | Error message displays; save blocked | |
| S16 | Zero goal input | Error message displays; save blocked | |
| S17 | Goal affects Today's Goal card | Analytics page shows updated daily goal in progress bar | |

## Notifications & Preferences Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| S18 | Toggle notifications | Checkbox updates immediately (visual feedback) | |
| S19 | Save notification preference | Value persists in user_settings table | |
| S20 | Notifications disabled | No browser notifications sent for sessions | |
| S21 | Notifications enabled | Browser notifications appear at session completion (if browser permits) | |

## Subscription Status Display Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| S22 | Free user view | Page shows "Upgrade to Pro" button (no Pro badge) | |
| S23 | Pro user view | Page shows "Pro" badge with crown icon (no upgrade button) | |
| S24 | Click upgrade button (Free) | Redirects to Stripe checkout with correct price ID from env | |
| S25 | Subscription tier verification | User's tier matches subscription_tier column in user_profiles | |
| S26 | Pro features locked (Free) | Strict Focus section shows lock icon; features disabled | |
| S27 | Pro features unlocked (Pro) | Strict Focus section fully accessible; no lock icons | |

## Strict Focus Mode Tests (Pro Feature)

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| S28 | Free user strict focus | Section displays locked; toggle disabled; message: "Pro feature" | |
| S29 | Pro user strict focus | Toggle enabled; all inputs accessible | |
| S30 | Enable Strict Focus | Toggle switches on; saves to both localStorage and database | |
| S31 | Disable Strict Focus | Toggle switches off; feature deactivates | |
| S32 | Grace period input (1-10 sec) | Accepts valid range; persists after save | |
| S33 | Grace period invalid | Shows validation for min/max bounds | |
| S34 | Penalty duration input (1-60 sec) | Accepts valid range; persists after save | |
| S35 | Penalty duration invalid | Shows validation error for out-of-range values | |
| S36 | Emergency exit toggle | Checkbox toggles on/off; preference saved | |
| S37 | Blocked websites list | Displays current blocked sites (if any) | |
| S38 | Add blocked website | Input + Add button; new site appears in list | |
| S39 | Remove blocked website | Click X button; site removed from list; removes from database | |
| S40 | Invalid website format | Shows error or sanitizes input (e.g., requires http:// or domain) | |
| S41 | Add blank website | Button disabled or error shown | |
| S42 | Duplicate blocked site | Prevents adding same site twice | |
| S43 | Strict Focus note displays | Shows note about browser/desktop limitations | |

## Timer Presets Tests (Pro Feature)

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| S44 | Free user presets limit | Shows "3 / 3 presets used"; Add button hidden at limit | |
| S45 | Pro user presets limit | Shows "X / ∞ presets used"; Add button always visible | |
| S46 | Free at limit upgrade message | Alert: "Upgrade to Pro for unlimited presets" | |
| S47 | Pro at limit no upgrade msg | No upgrade message shown; unlimited presets available | |
| S48 | Add new preset (Free) | Shows form; can create if below limit | |
| S49 | Add new preset (Pro) | Form accessible; can create unlimited presets | |
| S50 | Preset form validation | Name required; durations must be 1-120 minutes | |
| S51 | Save preset | New preset appears in list; saved to database | |
| S52 | Activate preset | Radio button selects; preset durations apply to timer settings | |
| S53 | Activate preset persists | Timer displays preset values after page reload | |
| S54 | Delete preset | X button removes preset from list and database | |
| S55 | Delete confirmation | Ideally shows confirmation; deletes on confirm (test without = lower priority) | |
| S56 | Preset usage count | Counter updates when add/delete presets | |
| S57 | Empty presets state | "No presets yet" message displays | |

## Strict Focus Stats Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| S58 | No violations recorded | Shows "No violations recorded yet" message | |
| S59 | Violations exist | Displays Total Violations (7-day window) | |
| S60 | Total penalty time | Aggregates all penalties applied in period | |
| S61 | Violations by type | Breakdown shows tab switch, blocked site, window blur counts | |
| S62 | Best day vs worst day | Displays days with least and most violations | |
| S63 | Stats update | Completing session with violations updates stats | |

## Cloud Sync Status Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| S64 | Online status indicator | Shows green circle + "Online" when connected | |
| S65 | Offline status indicator | Shows gray circle + "Offline" when disconnected (test with network disabled) | |
| S66 | Last synced timestamp | Displays relative time (e.g., "2 minutes ago") or recent datetime | |
| S67 | Pending changes counter | Shows number of unsaved changes in offline queue | |
| S68 | Device ID display | Shows unique device identifier (UUID format) | |
| S69 | Manual sync button | Click syncs offline queue; "Syncing..." state shows | |
| S70 | Sync completion | After manual sync, "Last synced" updates; pending count resets | |
| S71 | Info box | Explains auto-sync behavior; visible without scrolling | |
| S72 | Sync on reconnect | After regaining connection, offline changes automatically sync | |

## Error Handling & Edge Cases

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| S73 | Save with invalid input | Error banner shows specific validation message above Save button | |
| S74 | Database save fails | Error message: "Failed to save settings. Please try again." | |
| S75 | Retry after error | Clicking Save again after error attempts to save; clears error if successful | |
| S76 | Invalid Stripe price ID | Upgrade button still works but may show Stripe error (out of scope if env configured) | |
| S77 | Settings not found for user | Creates default settings record on first load | |
| S78 | Unauthenticated access | Settings page not accessible without login (redirects to auth) | |

## Mobile Responsiveness Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| S79 | Mobile layout (320px) | Sections stack vertically; inputs full width; no overflow | |
| S80 | Tablet layout (768px) | 2-column grid for timer settings; inputs readable | |
| S81 | Number inputs mobile | Keyboard shows numeric input on mobile (type="number") | |
| S82 | Modal/overflow handling | Strict Focus section scrollable if content exceeds viewport | |
| S83 | Button sizing mobile | "Save Settings" and "Add Preset" buttons large enough to tap | |

## Integration & Data Consistency Tests

| Test ID | Scenario | Expected Result | Status |
|---------|----------|-----------------|--------|
| S84 | Preset activates timer | Activate preset in Settings; Timer component shows preset durations | |
| S85 | Timer changes don't override | Edit timer in Settings; Timer component reflects changes on next session | |
| S86 | Multi-device sync | Change settings on Device A; Device B reflects changes after sync | |
| S87 | Tier downgrade behavior | User downgrades from Pro; Strict Focus preset removed gracefully | |
| S88 | Tier upgrade behavior | User upgrades to Pro; Strict Focus option immediately available | |

## Notes
- Input validation error messages display above the Save button in red banner
- All changes are saved to Supabase `user_settings` table (RLS should verify user owns record)
- Strict Focus settings synced to both localStorage and database for persistence
- Timer Presets stored in `timer_presets` table with user_id foreign key
- Stripe price ID should be in `.env` as `VITE_STRIPE_PRICE_ID`; fallback is `price_pro_monthly`
- Focus Statistics component updates automatically when violations recorded
- Cloud Sync status checks connection state and pending offline queue periodically
