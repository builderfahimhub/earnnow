import express from "express";
import path from "path";
import fs from "fs";
import nodemailer from "nodemailer";
import { createServer as createViteServer } from "vite";
import { 
  getSystemSettings, 
  saveSystemSettings, 
  getUserProfile, 
  saveUserProfile, 
  getAllUsers, 
  getWithdrawals as fetchFirestoreWithdrawals, 
  saveWithdrawal as saveFirestoreWithdrawal,
  auth as adminAuth,
  getUserByEmail
} from "./server/firebaseAdmin";

export const app = express();
const PORT = 3000;

app.use(express.json());

// Branded Email Sender Helper
async function sendBrandedEmail({ to, subject, body, name }: { to: string; subject: string; body: string; name: string }) {
  const settings = await getSystemSettings();
  const host = settings.smtpHost || "";
  const port = parseInt(settings.smtpPort as any) || 587;
  const user = settings.smtpUser || "";
  const pass = settings.smtpPass || "";
  const secure = settings.smtpSecure === true || settings.smtpSecure === "true";
  const fromEmail = settings.smtpFrom || "noreply@earnnow.com";
  
  const appUrl = "https://earnnow.com";

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background-color: #ffffff; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);">
      <!-- Header with EARNNOW Brand and Logo -->
      <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 32px 24px; text-align: center; border-bottom: 3px solid #f59e0b;">
        <h1 style="color: #f59e0b; margin: 0; font-size: 32px; font-weight: 900; letter-spacing: -1px; text-transform: uppercase;">EARNNOW</h1>
        <p style="color: #94a3b8; margin: 6px 0 0 0; font-size: 13px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase;">Watch Ads. Earn Rewards.</p>
      </div>
      <!-- Body Content -->
      <div style="padding: 40px 32px; background-color: #ffffff;">
        <h2 style="color: #0f172a; margin-top: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.5px;">Hello, ${name}!</h2>
        <div style="color: #334155; font-size: 15px; line-height: 1.6; margin-bottom: 24px; font-weight: 500;">
          ${body}
        </div>
        <!-- Call To Action -->
        <div style="text-align: center; margin-top: 36px; margin-bottom: 20px;">
          <a href="${appUrl}" style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #ffffff; padding: 14px 36px; border-radius: 12px; text-decoration: none; font-weight: 700; font-size: 15px; display: inline-block; box-shadow: 0 4px 10px rgba(245, 158, 11, 0.3);">Go to EarnNow Dashboard</a>
        </div>
      </div>
      <!-- Footer -->
      <div style="background-color: #f8fafc; padding: 24px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0;">
        <p style="margin: 0 0 6px 0; font-weight: 600;">This is an automated security notification from EarnNow.</p>
        <p style="margin: 0;">© 2026 EarnNow Network Inc. All rights reserved.</p>
      </div>
    </div>
  `;

  // Store log in db
  const localDbFile = path.join(process.cwd(), "data", "db.json");
  let localDb: any = { users: {}, withdrawals: [], settings: {}, sentEmails: [] };
  try {
    if (fs.existsSync(localDbFile)) {
      localDb = JSON.parse(fs.readFileSync(localDbFile, "utf-8"));
    }
  } catch (e) {}
  if (!localDb.sentEmails) localDb.sentEmails = [];
  localDb.sentEmails.push({
    id: "mail_" + Math.random().toString(36).substring(2, 11),
    to,
    subject,
    body,
    name,
    sentAt: new Date().toISOString()
  });
  try {
    fs.writeFileSync(localDbFile, JSON.stringify(localDb, null, 2), "utf-8");
  } catch (e) {}

  if (host && user && pass) {
    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: {
          user,
          pass,
        },
      });

      await transporter.sendMail({
        from: `"${settings.smtpFromName || 'EarnNow Support'}" <${fromEmail}>`,
        to,
        subject,
        html: htmlContent,
      });
      console.log(`[Email Transporter] Real email successfully sent to ${to}`);
      return true;
    } catch (err: any) {
      console.error(`[Email Transporter] Error sending real email via SMTP, fallback to simulator:`, err.message || err);
    }
  } else {
    console.log(`[Email Simulator] Branded template logged for ${to} (Subject: ${subject})`);
  }
  return false;
}

// Add custom fields to Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: any;
      token?: string;
    }
  }
}

// ==================== AUTH MIDDLEWARE ====================

async function authenticate(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized: Missing token" });
  }
  const token = authHeader.split(" ")[1];
  
  try {
    let uid: string;
    let decodedToken: any = null;

    if (token.startsWith("local_token_")) {
      uid = token.replace("local_token_", "");
    } else {
      // Verify Firebase ID Token
      decodedToken = await adminAuth.verifyIdToken(token);
      uid = decodedToken.uid;
    }
    
    // Get profile from database
    let user = await getUserProfile(uid);
    if (!user) {
      // Self-heal: If authenticated or using a local token but profile doesn't exist in Firestore, create it
      const isLocal = token.startsWith("local_token_");
      const name = decodedToken?.name || (isLocal ? `User_${uid.replace("usr_", "").substring(0, 5)}` : "User");
      const email = decodedToken?.email ? decodedToken.email.toLowerCase() : (isLocal ? `${uid.replace("usr_", "")}@example.com` : "");
      
      user = {
        uid,
        name,
        email,
        balance: 0.0,
        dailyCount: 0,
        totalAdsWatched: 0,
        lastAdTimestamp: null,
        activeAdSession: null,
        createdAt: new Date().toISOString(),
        banned: false,
        suspicious: false,
        cheatAttempts: 0,
        cheatLogs: []
      };
      await saveUserProfile(uid, user);
    }

    // Reject banned users immediately
    if (user.banned) {
      return res.status(403).json({ error: "Your account is banned for violating Terms of Service / Anti-Cheat policy.", banned: true });
    }

    req.user = user;
    req.token = token;
    next();
  } catch (err: any) {
    console.error("Authentication error:", err);
    return res.status(401).json({ error: "Unauthorized: Invalid or expired session" });
  }
}

// Helper for admin requests
function authenticateAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || authHeader !== "Bearer admin_session_token_secure") {
    return res.status(401).json({ error: "Unauthorized: Admin access required" });
  }
  next();
}

// ==================== AUTH ENDPOINTS ====================

app.post("/api/auth/signup", async (req, res) => {
  const { idToken, name, email, password } = req.body;
  
  if (!idToken) {
    // Direct backend registration fallback
    if (!email || !password || !name) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    try {
      const existingUser = await getUserByEmail(cleanEmail);
      if (existingUser) {
        return res.status(400).json({ error: "This email is already registered." });
      }

      const uid = "usr_" + Math.random().toString(36).substring(2, 11);
      const newUser = {
        uid,
        name: name.trim(),
        email: cleanEmail,
        password: cleanPassword,
        balance: 0.0,
        dailyCount: 0,
        totalAdsWatched: 0,
        lastAdTimestamp: null,
        activeAdSession: null,
        createdAt: new Date().toISOString(),
        banned: false,
        suspicious: false,
        cheatAttempts: 0,
        cheatLogs: []
      };

      // Register inside Firebase Auth as well so we have high-deliverability password recovery
      try {
        await adminAuth.createUser({
          uid,
          email: cleanEmail,
          password: cleanPassword,
          displayName: name.trim()
        });
        console.log(`[Firebase Auth] Synchronously registered user: ${cleanEmail}`);
      } catch (authErr: any) {
        console.warn("[Firebase Auth] Direct signup fallback warning:", authErr.message || authErr);
      }

      await saveUserProfile(uid, newUser);
      return res.json({
        token: `local_token_${uid}`,
        user: newUser
      });
    } catch (err: any) {
      console.error("Local signup error:", err);
      return res.status(400).json({ error: "Failed to create user account in database." });
    }
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(idToken);
    const uid = decodedToken.uid;

    let user = await getUserProfile(uid);
    if (!user) {
      user = {
        uid,
        name: name || decodedToken.name || "User",
        email: decodedToken.email ? decodedToken.email.toLowerCase() : "",
        balance: 0.0,
        dailyCount: 0,
        totalAdsWatched: 0,
        lastAdTimestamp: null,
        activeAdSession: null,
        createdAt: new Date().toISOString(),
        banned: false,
        suspicious: false,
        cheatAttempts: 0,
        cheatLogs: []
      };
      await saveUserProfile(uid, user);
    }

    res.json({
      token: idToken,
      user
    });
  } catch (err: any) {
    console.error("Signup backend sync error:", err);
    res.status(400).json({ error: "Failed to create user account in database." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { idToken, email, password } = req.body;
  
  if (!idToken) {
    // Direct backend login fallback
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    try {
      const user = await getUserByEmail(cleanEmail);
      if (!user) {
        return res.status(400).json({ error: "Invalid email or password." });
      }

      const dbPassword = (user.password || "").trim();
      let passwordMatched = false;

      // Tolerant self-healing password checks
      if (dbPassword === cleanPassword || dbPassword === cleanPassword + "," || cleanPassword === dbPassword + ",") {
        passwordMatched = true;
        // Automatically self-heal trailing commas or spacing in the database!
        if (dbPassword !== cleanPassword) {
          user.password = cleanPassword;
          await saveUserProfile(user.uid, user);
          console.log(`[Self-Healing] Corrected password formatting in database for user: ${cleanEmail}`);
        }
      }

      if (!passwordMatched) {
        return res.status(400).json({ error: "Invalid email or password." });
      }

      if (user.banned) {
        return res.status(403).json({ error: "Your account is banned for violating Terms of Service / Anti-Cheat policy.", banned: true });
      }

      return res.json({
        token: `local_token_${user.uid}`,
        user
      });
    } catch (err: any) {
      console.error("Local login error:", err);
      return res.status(400).json({ error: "Failed to retrieve user account from database." });
    }
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(idToken);
    const uid = decodedToken.uid;

    let user = await getUserProfile(uid);
    if (!user) {
      user = {
        uid,
        name: decodedToken.name || "User",
        email: decodedToken.email ? decodedToken.email.toLowerCase() : "",
        balance: 0.0,
        dailyCount: 0,
        totalAdsWatched: 0,
        lastAdTimestamp: null,
        activeAdSession: null,
        createdAt: new Date().toISOString(),
        banned: false,
        suspicious: false,
        cheatAttempts: 0,
        cheatLogs: []
      };
      await saveUserProfile(uid, user);
    }

    if (user.banned) {
      return res.status(403).json({ error: "Your account is banned for violating Terms of Service / Anti-Cheat policy.", banned: true });
    }

    res.json({
      token: idToken,
      user
    });
  } catch (err: any) {
    console.error("Login backend sync error:", err);
    res.status(400).json({ error: "Failed to retrieve user account from database." });
  }
});

app.post("/api/auth/forgot-password", async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: "Email address is required." });
  }

  try {
    const cleanEmail = email.trim().toLowerCase();
    const user = await getUserByEmail(cleanEmail);

    if (!user) {
      return res.status(404).json({ error: "No account found with this email address." });
    }

    // Generate a secure reset code / temporary password
    const temporaryPassword = "Earn" + Math.floor(100000 + Math.random() * 900000);
    user.password = temporaryPassword;
    await saveUserProfile(user.uid, user);

    // Ensure the user is registered in Firebase Auth so client-side and link recovery can function
    try {
      await adminAuth.getUserByEmail(cleanEmail);
    } catch (err: any) {
      if (err.code === "auth/user-not-found" || (err.message && err.message.includes("no user record"))) {
        console.log(`[Forgot Password] User not in Firebase Auth, self-healing/creating now: ${cleanEmail}`);
        try {
          await adminAuth.createUser({
            uid: user.uid,
            email: cleanEmail,
            password: temporaryPassword,
            displayName: user.name
          });
        } catch (createErr: any) {
          console.warn("[Forgot Password] Could not auto-create Firebase Auth account:", createErr.message || createErr);
        }
      }
    }

    let emailSent = false;
    let emailMethod = "";

    try {
      // Try to generate Google Firebase reset link
      const link = await adminAuth.generatePasswordResetLink(cleanEmail);
      console.log(`[Firebase Admin] Generated reset link for ${cleanEmail}: ${link}`);
      
      const realSent = await sendBrandedEmail({
        to: cleanEmail,
        subject: "Reset Your EarnNow Password",
        body: `<p>We received a request to reset your password for your EarnNow account.</p>
               <p>Your new temporary login password is: <strong style="font-size: 18px; color: #f59e0b; padding: 4px 8px; background: #fef3c7; border-radius: 4px;">${temporaryPassword}</strong></p>
               <p>You can also reset your password directly using the official Google Firebase link below:</p>
               <p><a href="${link}" style="color: #f59e0b; text-decoration: underline; font-weight: bold;">Reset Password via Google Auth</a></p>
               <p>Please log in using your temporary password and update it in your profile.</p>`,
        name: user.name
      });
      emailSent = realSent;
      emailMethod = "firebase_link_and_temp_pass";
    } catch (authErr: any) {
      console.warn("[Forgot Password] Could not generate Firebase link, sending temporary password directly:", authErr.message || authErr);
      
      // Fallback: Send custom temporary password email
      try {
        const realSentFallback = await sendBrandedEmail({
          to: cleanEmail,
          subject: "Reset Your EarnNow Password",
          body: `<p>We received a request to reset your password for your EarnNow account.</p>
                 <p>Your new temporary login password is: <strong style="font-size: 18px; color: #f59e0b; padding: 4px 8px; background: #fef3c7; border-radius: 4px;">${temporaryPassword}</strong></p>
                 <p>Please log in using this password and make sure to change it under your profile settings.</p>`,
          name: user.name
        });
        emailSent = realSentFallback;
        emailMethod = "temp_pass_only";
      } catch (mailErr: any) {
        console.warn("[Forgot Password] Could not send email via transporter:", mailErr.message || mailErr);
      }
    }

    return res.json({
      success: true,
      message: "Password reset instructions have been processed.",
      emailSent,
      emailMethod,
      temporaryPassword
    });
  } catch (err: any) {
    console.error("Forgot password error:", err);
    return res.status(500).json({ error: "Failed to process password reset request." });
  }
});

// ==================== USER PROFILE & WALLET ====================

app.get("/api/user/profile", authenticate, (req, res) => {
  const { password, activeAdSession, ...safeUser } = req.user;
  res.json(safeUser);
});

// ==================== ANTI-CHEAT PTC AD ENGINE ====================

app.post("/api/user/start-ad", authenticate, async (req, res) => {
  const user = req.user;

  if (user.dailyCount >= 5) {
    return res.status(400).json({ error: "Daily limit reached! You can watch a maximum of 5 ads per day." });
  }

  const now = new Date().toISOString();
  user.activeAdSession = {
    startedAt: now,
  };

  await saveUserProfile(user.uid, user);

  const settings = await getSystemSettings();

  res.json({
    message: "Ad started. Wait 15 seconds before claiming reward.",
    startedAt: now,
    adUrl: settings.adsterraDirectLink || "https://www.profitablecpmrate.com/demo-direct-link"
  });
});

app.post("/api/user/claim-ad-reward", authenticate, async (req, res) => {
  const user = req.user;

  if (!user.activeAdSession || !user.activeAdSession.startedAt) {
    user.cheatAttempts = (user.cheatAttempts || 0) + 1;
    if (!user.cheatLogs) user.cheatLogs = [];
    user.cheatLogs.push(`[CRITICAL] Claim attempt with no active ad session at ${new Date().toISOString()}`);
    user.suspicious = true;
    await saveUserProfile(user.uid, user);
    return res.status(400).json({ error: "No active ad session. Please start watching an ad first." });
  }

  if (user.dailyCount >= 5) {
    return res.status(400).json({ error: "Daily limit reached! You can watch a maximum of 5 ads per day." });
  }

  const startedAt = new Date(user.activeAdSession.startedAt).getTime();
  const now = new Date().getTime();
  const diffSeconds = (now - startedAt) / 1000;

  if (diffSeconds < 14.8) {
    const waitRemaining = Math.max(0, Math.ceil(15 - diffSeconds));
    
    user.cheatAttempts = (user.cheatAttempts || 0) + 1;
    if (!user.cheatLogs) user.cheatLogs = [];
    user.cheatLogs.push(`[SUSPICIOUS] Claimed ad reward too early. Elapsed: ${diffSeconds.toFixed(1)}s (15s required) at ${new Date().toISOString()}`);
    user.suspicious = true;
    
    await saveUserProfile(user.uid, user);

    return res.status(400).json({
      error: `Anti-Cheat triggered: You must wait at least 15 seconds. Please wait ${waitRemaining} more seconds.`,
      waitRemaining
    });
  }

  const settings = await getSystemSettings();
  const payAmount = typeof settings.adPaymentAmount === "number" ? settings.adPaymentAmount : 2.00;
  
  user.balance += payAmount;
  user.dailyCount += 1;
  user.totalAdsWatched += 1;
  user.lastAdTimestamp = new Date().toISOString();
  user.activeAdSession = null;

  await saveUserProfile(user.uid, user);

  res.json({
    message: `৳${payAmount.toFixed(2)} successfully added to your wallet!`,
    balance: user.balance,
    dailyCount: user.dailyCount,
    totalAdsWatched: user.totalAdsWatched,
  });
});

app.post("/api/user/cancel-ad", authenticate, async (req, res) => {
  const user = req.user;
  user.activeAdSession = null;
  await saveUserProfile(user.uid, user);
  res.json({ message: "Ad session cancelled." });
});

app.get("/api/settings", async (req, res) => {
  const settings = await getSystemSettings();
  res.json({
    whatsappNumber: settings.whatsappNumber || "01765777465",
    adsterraDirectLink: settings.adsterraDirectLink || "https://www.profitablecpmrate.com/demo-direct-link",
    adsterraBannerCode: settings.adsterraBannerCode || "",
    adPaymentAmount: settings.adPaymentAmount || 2.00
  });
});

// ==================== WITHDRAWAL ENDPOINTS ====================

app.post("/api/user/withdraw", authenticate, async (req, res) => {
  const { method, accountNumber, amount } = req.body;
  
  if (!method || !accountNumber || !amount) {
    return res.status(400).json({ error: "Method, Account Number, and Amount are required." });
  }

  if (method !== "bKash" && method !== "Nagad") {
    return res.status(400).json({ error: "Invalid payment method. Must be bKash or Nagad." });
  }

  const numericAmount = parseFloat(amount);
  if (isNaN(numericAmount) || numericAmount < 100) {
    return res.status(400).json({ error: "Minimum withdrawal limit is ৳100.00" });
  }

  const user = req.user;

  // Fetch withdrawals
  const userWithdrawals = await fetchFirestoreWithdrawals(user.uid);
  const activeWithdrawals = userWithdrawals.filter((w: any) => w.status !== "rejected");
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const hasRecentWithdrawal = activeWithdrawals.some((w: any) => {
    const withdrawDate = new Date(w.createdAt);
    return withdrawDate >= thirtyDaysAgo;
  });

  if (hasRecentWithdrawal) {
    return res.status(400).json({ 
      error: "Limit Exceeded: You can only submit a payment withdrawal once in a month (once every 30 days)." 
    });
  }

  if (user.balance < numericAmount) {
    return res.status(400).json({ error: "Insufficient wallet balance." });
  }

  // Deduct balance
  user.balance -= numericAmount;
  
  const withdrawalId = "wd_" + Math.random().toString(36).substr(2, 9);
  const withdrawal = {
    id: withdrawalId,
    uid: user.uid,
    name: user.name,
    email: user.email,
    method,
    accountNumber,
    amount: numericAmount,
    status: "pending",
    createdAt: new Date().toISOString(),
    paidAt: null,
  };

  await saveFirestoreWithdrawal(withdrawalId, withdrawal);
  await saveUserProfile(user.uid, user);

  res.json({
    message: "Withdrawal request submitted successfully!",
    balance: user.balance,
    withdrawal
  });
});

app.get("/api/user/withdrawals", authenticate, async (req, res) => {
  const userWithdrawals = await fetchFirestoreWithdrawals(req.user.uid);
  res.json(userWithdrawals);
});

// ==================== ADMIN ENDPOINTS ====================

app.get("/api/admin/settings", authenticateAdmin, async (req, res) => {
  const settings = await getSystemSettings();
  res.json(settings);
});

app.post("/api/admin/settings", authenticateAdmin, async (req, res) => {
  const { 
    adsterraDirectLink, 
    adsterraBannerCode, 
    whatsappNumber, 
    adPaymentAmount,
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPass,
    smtpSecure,
    smtpFrom,
    smtpFromName
  } = req.body;
  
  const settings = {
    adsterraDirectLink: adsterraDirectLink || "",
    adsterraBannerCode: adsterraBannerCode || "",
    whatsappNumber: whatsappNumber || "01765777465",
    adPaymentAmount: typeof adPaymentAmount === "number" ? adPaymentAmount : 2.0,
    smtpHost: smtpHost || "",
    smtpPort: smtpPort || "",
    smtpUser: smtpUser || "",
    smtpPass: smtpPass || "",
    smtpSecure: smtpSecure === true || smtpSecure === "true",
    smtpFrom: smtpFrom || "",
    smtpFromName: smtpFromName || "EARNNOW"
  };

  await saveSystemSettings(settings);
  res.json({ message: "System settings updated successfully!", settings });
});

app.post("/api/admin/send-email", authenticateAdmin, async (req, res) => {
  const { target, subject, message, customEmail } = req.body;

  if (!subject || !message) {
    return res.status(400).json({ error: "Email subject and message body are required." });
  }

  try {
    const users = await getAllUsers();
    let targets: any[] = [];

    if (target === "all") {
      targets = users;
    } else if (target === "specific" && customEmail) {
      const cleanCustom = customEmail.trim().toLowerCase();
      const matched = users.filter((u: any) => u.email.trim().toLowerCase() === cleanCustom);
      if (matched.length > 0) {
        targets = matched;
      } else {
        targets = [{ name: "User", email: cleanCustom }];
      }
    } else {
      return res.status(400).json({ error: "Invalid email target selection." });
    }

    if (targets.length === 0) {
      return res.status(400).json({ error: "No target users found to email." });
    }

    let successes = 0;
    let failures = 0;

    for (const t of targets) {
      try {
        const sent = await sendBrandedEmail({
          to: t.email,
          subject,
          body: message,
          name: t.name || "Member"
        });
        if (sent) successes++;
        else failures++;
      } catch (err) {
        console.error(`Failed sending to ${t.email}:`, err);
        failures++;
      }
    }

    return res.json({
      success: true,
      message: `Email campaign processed. Targeted ${targets.length} address(es).`,
      successes,
      failures,
      simulated: successes === 0
    });
  } catch (err: any) {
    console.error("Admin send email error:", err);
    return res.status(500).json({ error: "Failed to broadcast or send admin email." });
  }
});

app.post("/api/admin/auth", (req, res) => {
  const { password } = req.body;
  const adminPassword = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || "fahimmahmud";
  
  if (password === adminPassword) {
    return res.json({ success: true, token: "admin_session_token_secure" });
  } else {
    return res.status(401).json({ error: "Incorrect admin password" });
  }
});

app.get("/api/admin/users", authenticateAdmin, async (req, res) => {
  const users = await getAllUsers();
  res.json(users);
});

app.get("/api/admin/withdrawals", authenticateAdmin, async (req, res) => {
  const withdrawals = await fetchFirestoreWithdrawals();
  res.json(withdrawals);
});

app.post("/api/admin/withdrawals/:id/pay", authenticateAdmin, async (req, res) => {
  const { id } = req.params;
  const list = await fetchFirestoreWithdrawals();
  const withdrawal = list.find((w: any) => w.id === id);

  if (!withdrawal) {
    return res.status(404).json({ error: "Withdrawal request not found" });
  }

  if (withdrawal.status === "paid") {
    return res.status(400).json({ error: "This withdrawal is already marked as paid." });
  }

  withdrawal.status = "paid";
  withdrawal.paidAt = new Date().toISOString();
  await saveFirestoreWithdrawal(id, withdrawal);

  res.json({ message: "Withdrawal request marked as paid!", withdrawal });
});

app.post("/api/admin/withdrawals/:id/reject", authenticateAdmin, async (req, res) => {
  const { id } = req.params;
  const list = await fetchFirestoreWithdrawals();
  const withdrawal = list.find((w: any) => w.id === id);

  if (!withdrawal) {
    return res.status(404).json({ error: "Withdrawal request not found" });
  }

  if (withdrawal.status !== "pending") {
    return res.status(400).json({ error: `Withdrawal has already been marked as ${withdrawal.status}.` });
  }

  withdrawal.status = "rejected";
  
  // Refund user
  const user = await getUserProfile(withdrawal.uid);
  if (user) {
    user.balance += withdrawal.amount;
    await saveUserProfile(withdrawal.uid, user);
  }

  await saveFirestoreWithdrawal(id, withdrawal);

  res.json({ message: "Withdrawal request rejected and refunded to user wallet!", withdrawal });
});

app.post("/api/admin/users/:uid/ban", authenticateAdmin, async (req, res) => {
  const { uid } = req.params;
  const user = await getUserProfile(uid);

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  user.banned = true;
  await saveUserProfile(uid, user);

  // Disable in Firebase Auth synchronously if they exist there
  try {
    await adminAuth.updateUser(uid, { disabled: true });
    console.log(`[Firebase Auth] Disabled banned user in Firebase Auth: ${uid}`);
  } catch (err: any) {
    console.warn(`[Firebase Auth] Could not disable user in auth portal:`, err.message || err);
  }

  res.json({ message: "User account has been successfully banned.", user: { uid, banned: true } });
});

app.post("/api/admin/users/:uid/unban", authenticateAdmin, async (req, res) => {
  const { uid } = req.params;
  const user = await getUserProfile(uid);

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  user.banned = false;
  user.suspicious = false;
  user.cheatAttempts = 0;
  user.cheatLogs = [];
  await saveUserProfile(uid, user);

  // Enable in Firebase Auth synchronously if they exist there
  try {
    await adminAuth.updateUser(uid, { disabled: false });
    console.log(`[Firebase Auth] Re-enabled unbanned user in Firebase Auth: ${uid}`);
  } catch (err: any) {
    console.warn(`[Firebase Auth] Could not re-enable user in auth portal:`, err.message || err);
  }

  res.json({ message: "User account has been successfully unbanned.", user: { uid, banned: false } });
});

// ==================== SMTP TEST GATEWAY ROUTE ====================

app.post("/api/admin/test-smtp", authenticateAdmin, async (req, res) => {
  const { smtpHost, smtpPort, smtpUser, smtpPass, smtpSecure, smtpFrom, smtpFromName, testEmail } = req.body;
  
  if (!smtpHost || !smtpPort || !smtpUser || !smtpPass || !smtpFrom || !testEmail) {
    return res.status(400).json({ error: "All SMTP connection parameters and a test email address are required." });
  }

  const port = parseInt(smtpPort) || 587;
  const secure = smtpSecure === true || smtpSecure === "true";

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port,
      secure,
      auth: {
        user: smtpUser,
        pass: smtpPass
      }
    });

    const testHtml = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; background-color: #ffffff; color: #0f172a;">
        <h2 style="color: #0f172a; border-bottom: 2px solid #f1f5f9; padding-bottom: 12px; margin-top: 0;">EarnNow SMTP Gateway Verified</h2>
        <p>Congratulations! Your outbound SMTP gateway has been successfully configured and validated.</p>
        <p>Your platform is now ready to dispatch real emails for password recovery and update dispatches!</p>
        <div style="background-color: #f8fafc; border-radius: 8px; padding: 16px; margin: 20px 0; border: 1px solid #e2e8f0;">
          <h4 style="margin: 0 0 10px 0; color: #334155;">Active Server Parameters:</h4>
          <ul style="margin: 0; padding-left: 20px; font-size: 13px; color: #475569; line-height: 1.6;">
            <li><strong>SMTP Server Host:</strong> ${smtpHost}</li>
            <li><strong>Port Connection:</strong> ${smtpPort}</li>
            <li><strong>Secure SSL/TLS:</strong> ${secure ? "Enabled" : "Disabled (STARTTLS)"}</li>
            <li><strong>Configured Username:</strong> ${smtpUser}</li>
            <li><strong>Sender Brand Name:</strong> ${smtpFromName || "EARNNOW"}</li>
          </ul>
        </div>
        <p style="font-size: 11px; color: #94a3b8; margin-bottom: 0;">Sent automatically by EarnNow Platform Engine at ${new Date().toLocaleString()}.</p>
      </div>
    `;

    await transporter.sendMail({
      from: `"${smtpFromName || 'EarnNow'}" <${smtpFrom}>`,
      to: testEmail,
      subject: "EarnNow SMTP Gateway Connection Test",
      html: testHtml
    });

    return res.json({ success: true, message: `Success! Outbound SMTP connection test passed. A verification email has been dispatched to ${testEmail}.` });
  } catch (err: any) {
    console.error("SMTP Test Connection Error:", err);
    return res.status(500).json({ error: `Connection handshaking failed: ${err.message || err}` });
  }
});

// ==================== VITE DEVELOPMENT & PRODUCTION CONFIG ====================

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  if (!process.env.VERCEL) {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  }
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
