import twilio from "twilio";

let _client: twilio.Twilio | null = null;

// Dev bypass: when Twilio creds are missing or look like placeholders, accept
// any phone number with the magic code "123456". Lets you exercise the auth
// flow end-to-end without paying for Twilio during development.
function isDevBypass(): boolean {
  const sid = process.env.TWILIO_ACCOUNT_SID ?? "";
  const token = process.env.TWILIO_AUTH_TOKEN ?? "";
  if (!sid || !token) return true;
  if (sid.startsWith("ACxxxx") || token.startsWith("xxxx")) return true;
  return process.env.NODE_ENV !== "production" && process.env.OTP_DEV_BYPASS === "1";
}

const DEV_CODE = "123456";

function getClient(): twilio.Twilio {
  if (_client) return _client;
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) throw new Error("TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN missing");
  _client = twilio(sid, token);
  return _client;
}

function getServiceSid(): string {
  const sid = process.env.TWILIO_VERIFY_SERVICE_SID;
  if (!sid) throw new Error("TWILIO_VERIFY_SERVICE_SID missing");
  return sid;
}

export async function sendOtp(phone: string): Promise<void> {
  if (isDevBypass()) {
    console.log(`[OTP-DEV] sendOtp(${phone}) — bypass active. Use code ${DEV_CODE}.`);
    return;
  }
  await getClient()
    .verify.v2.services(getServiceSid())
    .verifications.create({ to: phone, channel: "sms" });
}

export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  if (isDevBypass()) {
    const ok = code === DEV_CODE;
    console.log(`[OTP-DEV] verifyOtp(${phone}, ${code}) -> ${ok}`);
    return ok;
  }
  const check = await getClient()
    .verify.v2.services(getServiceSid())
    .verificationChecks.create({ to: phone, code });
  return check.status === "approved";
}
