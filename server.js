require("dotenv").config();

const express = require("express");
const path = require("path");
const crypto = require("crypto");
const rateLimit = require("express-rate-limit");
const Razorpay = require("razorpay");

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

// ==========================================
// HARDCODED CREDENTIALS & IDs (From your prompt & screenshot)
// ==========================================
const RAZORPAY_KEY_ID = "rzp_live_U8nlNkL4exfEt1";
const RAZORPAY_KEY_SECRET = "uFbmG64k2x4eVCNjPyeKUD7o";
const RAZORPAY_PLAN_ID = "plan_U8QXj2PEbCa9UK"; // Study tracker | ₹29.00 every month
const RAZORPAY_OFFER_ID = "offer_U8QvQhViC4Dozk"; // Launch offer
// ==========================================

const razorpay = new Razorpay({
  key_id: RAZORPAY_KEY_ID,
  key_secret: RAZORPAY_KEY_SECRET
});

const createLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many attempts. Please wait a minute and try again." }
});

const verifyLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  standardHeaders: "draft-7",
  legacyHeaders: false
});

function cleanText(value, max = 120) {
  return String(value || "").trim().slice(0, max);
}

app.get("/api/config", (_req, res) => {
  res.json({
    keyId: RAZORPAY_KEY_ID,
    planId: RAZORPAY_PLAN_ID
  });
});

app.post("/api/create-subscription", createLimiter, async (req, res) => {
  try {
    const name = cleanText(req.body.name, 80);
    const email = cleanText(req.body.email, 120).toLowerCase();
    const phone = cleanText(req.body.phone, 20).replace(/[^\d+]/g, "");

    if (name.length < 2) {
      return res.status(400).json({ error: "Please enter your full name." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    if (!/^\+?[0-9]{10,15}$/.test(phone)) {
      return res.status(400).json({ error: "Please enter a valid phone number with country code if needed." });
    }

    const totalCount = Math.max(
      1,
      Math.min(120, Number.parseInt(process.env.SUBSCRIPTION_TOTAL_COUNT || "120", 10) || 120)
    );

    const payload = {
      plan_id: RAZORPAY_PLAN_ID,
      total_count: totalCount,
      quantity: 1,
      customer_notify: true,
      notes: {
        student_name: name,
        student_email: email,
        student_phone: phone,
        source: "Study App Subscription Page"
      }
    };

    // The offer must already exist in the same Razorpay account and be
    // configured correctly in the Dashboard. It is not a payment amount override.
    if (RAZORPAY_OFFER_ID) {
      payload.offer_id = RAZORPAY_OFFER_ID;
    }

    const subscription = await razorpay.subscriptions.create(payload);

    return res.json({
      subscriptionId: subscription.id,
      keyId: RAZORPAY_KEY_ID,
      planId: subscription.plan_id,
      status: subscription.status,
      shortUrl: subscription.short_url || null
    });
  } catch (error) {
    console.error("Create subscription error:", error?.error || error.message);
    return res.status(502).json({
      error: error?.error?.description || "Could not create the subscription. Check your Razorpay plan, offer and API credentials."
    });
  }
});

app.post("/api/verify-subscription", verifyLimiter, async (req, res) => {
  try {
    const subscriptionId = cleanText(req.body.razorpay_subscription_id, 80);
    const paymentId = cleanText(req.body.razorpay_payment_id, 80);
    const receivedSignature = cleanText(req.body.razorpay_signature, 200);

    if (!subscriptionId.startsWith("sub_") ||
        !paymentId.startsWith("pay_") ||
        !/^[a-f0-9]{64}$/i.test(receivedSignature)) {
      return res.status(400).json({ verified: false, error: "Invalid payment response." });
    }

    // Razorpay subscription checkout signature:
    // HMAC_SHA256(payment_id + "|" + subscription_id, key_secret)
    const expectedSignature = crypto
      .createHmac("sha256", RAZORPAY_KEY_SECRET)
      .update(`${paymentId}|${subscriptionId}`)
      .digest("hex");

    const a = Buffer.from(expectedSignature, "hex");
    const b = Buffer.from(receivedSignature, "hex");

    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(400).json({ verified: false, error: "Payment signature verification failed." });
    }

    // Fetch from Razorpay after signature verification; never trust browser status.
    const subscription = await razorpay.subscriptions.fetch(subscriptionId);

    if (subscription.plan_id !== RAZORPAY_PLAN_ID) {
      return res.status(400).json({ verified: false, error: "This subscription does not match the configured study plan." });
    }

    return res.json({
      verified: true,
      subscriptionId: subscription.id,
      status: subscription.status,
      message: "Razorpay signature verified. Final access should follow your subscription status and webhook events."
    });
  } catch (error) {
    console.error("Verify subscription error:", error?.error || error.message);
    return res.status(502).json({
      verified: false,
      error: error?.error?.description || "Could not verify with Razorpay. Please contact support before retrying."
    });
  }
});

app.get("/health", (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`Subscription page running at http://localhost:${PORT}`);
});
