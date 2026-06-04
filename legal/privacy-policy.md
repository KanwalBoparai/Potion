# Privacy Policy — Potion

_Last updated: 2026-05-25_

> ⚠️ **Template — not legal advice.** This is a working draft based on
> common dating-app practice. Before launching, have a lawyer (or a
> dedicated service like Termly / iubenda) review it against the
> jurisdictions you operate in.

## 1. Who we are

Potion ("we", "us", "our") operates the Potion mobile app and the
website at https://potion.app. We are the data controller for
information you provide through the app.

Contact: **privacy@potion.app**

## 2. What we collect

### You give us
| Data | Why |
|---|---|
| Phone number | Account identity, OTP login |
| Date of birth | Age gate (18+), age shown on profile |
| Name, gender, pronouns | Profile basics |
| Photos | Profile content (you control which are public) |
| Voice intro | Profile content |
| Prompt answers / bio | Profile content |
| Reports & blocks | Trust & safety records |

### We collect automatically
| Data | Why |
|---|---|
| Precise location (when permission granted) | Compute proximity to venues. **We never share your coordinates with other users** — only the venue names you're at. |
| Device info (model, OS, app version) | Crash debugging, supported device targeting |
| Usage events (matches, messages sent — not content) | Analytics (PostHog), product improvement |
| IP address | Rate limiting, fraud prevention |

### We do NOT collect
- Contact list
- Browsing history outside the app
- Social media activity
- Camera roll content beyond photos you explicitly upload
- Background location (we only read foreground location)

## 3. How we use your data

- **Match-making**: showing you people near you, calculating compatibility
- **Communications**: push notifications, SMS OTP, transactional emails
- **Trust & safety**: reviewing reports, banning abusive users
- **Service operations**: hosting, backups, analytics
- **Legal compliance**: responding to lawful requests

We **do not** sell your data, share it with advertisers, or use it for
unrelated marketing.

## 4. Who we share data with

| Recipient | Purpose | Data |
|---|---|---|
| Twilio | SMS OTP delivery | Phone number, OTP code |
| AWS S3 / CloudFront | Photo storage & delivery | Photos |
| Expo Push Service | Push notifications | Push token + message content |
| RevenueCat | Subscription billing | RevenueCat user ID (pseudonymous) |
| Sentry | Crash reporting | Crash stack traces, device info |
| PostHog | Analytics | Event names, anonymous user ID |
| Law enforcement | Lawful requests only | Whatever a court order specifies |

## 5. Your rights (GDPR / CCPA)

You can, at any time:

- **Access** all data we hold: Settings → Privacy → Export my data
- **Delete** your account and all associated data: Settings → Delete account
- **Object** to processing for analytics: Settings → Privacy → Disable analytics
- **Lodge a complaint** with your local data protection authority

For EU users we rely on legitimate interest (matching, safety) and your
consent (location, notifications, marketing).

## 6. Retention

| Data | Kept for |
|---|---|
| Active account | While account exists |
| Deleted account | Hard-deleted within 30 days |
| Backups | 90 days then purged |
| Trust & safety reports | 2 years (we may keep beyond if needed for an investigation) |
| OTP codes | 10 minutes |

## 7. Security

- Passwords: none — we only support phone OTP.
- TLS 1.2+ for all client/server traffic.
- Photos served via signed CloudFront URLs with short expiry.
- Database encrypted at rest.
- Production secrets in Fly Secrets / 1Password, never in source.

## 8. Children

Potion is for adults 18+. We do not knowingly collect data from minors.
If you believe a minor is using Potion, report the account through the
app or email **safety@potion.app**.

## 9. Changes to this policy

We'll notify you in-app and via email at least 30 days before any
material changes take effect.

## 10. Contact

**privacy@potion.app** — general questions
**safety@potion.app** — report abuse, underage users
**dpo@potion.app** — GDPR data protection officer (EU)
