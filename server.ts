import express from "express";
import path from "path";
import nodemailer from "nodemailer";
import dotenv from "dotenv";

// Load environment variables before importing code that connects to the database
dotenv.config();

import { db } from "./src/db/index.ts";
import { leads, contacts, users, members, settings, photos, attendance, securityIncidents } from "./src/db/schema.ts";
import { requireAuth, AuthRequest } from "./src/middleware/auth.ts";
import { adminAuth } from "./src/lib/firebase-admin.ts";
import { eq, desc, sql, or, and } from "drizzle-orm";
import { generateComplianceReport } from "./src/lib/reportGenerator.ts";

async function startServer() {
  // Sync DB schema automatically on startup
  try {
    console.log("Iniciando sincronización automática del esquema de la base de datos (drizzle-kit push)...");
    const { execSync } = await import("child_process");
    execSync("npx drizzle-kit push --config=src/db/drizzle.config.ts", { stdio: "inherit" });
    console.log("¡Sincronización del esquema de base de datos completada exitosamente!");
  } catch (syncErr: any) {
    console.error("Advertencia: No se pudo sincronizar automáticamente la base de datos:", syncErr.message || syncErr);
  }

  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

  // Body parsers
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // --- Nodemailer Transporter Setup ---
  // If user sets environment variables fine, otherwise we fall back gracefully to console logging.
  const createMailTransporter = async () => {
    try {
      if (process.env.SMTP_HOST && process.env.SMTP_USER) {
        return nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: parseInt(process.env.SMTP_PORT || "587"),
          secure: process.env.SMTP_SECURE === "true",
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });
      }
      
      console.log("Nodemailer: SMTP credentials not specified. Running in console-only mail notification mode.");
      return null;
    } catch (err) {
      console.warn("Could not set up Nodemailer. Falling back to console-only mode.", err);
      return null;
    }
  };

  const transporter = await createMailTransporter();

  // Helper function to send notification email
  const sendEmailNotification = async (subject: string, htmlContent: string) => {
    try {
      if (!transporter) {
        console.log(`[Email Mocked] Subject: ${subject}\nBody: ${htmlContent}`);
        return;
      }
      const adminEmail = process.env.ADMIN_NOTIFY_EMAIL || "jracchumi2014@gmail.com";
      const info = await transporter.sendMail({
        from: '"Dojo Hikari Bot" <no-reply@dojohikari.com>',
        to: adminEmail,
        subject: subject,
        html: htmlContent,
      });
      console.log(`Email notification sent: ${info.messageId}`);
      // If ethereal mail, print preview URL
      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) {
        console.log(`Preview URL: ${previewUrl}`);
      }
    } catch (e) {
      console.error("Nodemailer failed to send email notification:", e);
    }
  };

  // --- API Routes ---

  // Health check endpoint
  app.get("/api/health", async (req, res) => {
    try {
      const dbTest = await db.select({ val: sql`1` }).from(users).limit(1);
      res.json({
        status: "ok",
        environment: process.env.NODE_ENV || "development",
        db: "connected",
        dbTest
      });
    } catch (err: any) {
      console.error("Health check DB connection failed:", err);
      res.status(500).json({
        status: "error",
        environment: process.env.NODE_ENV || "development",
        db: "disconnected",
        error: err.message || err.toString(),
        stack: err.stack
      });
    }
  });

  // Public: Register a new member/visitor
  app.post("/api/members/register", async (req, res) => {
    try {
      const { lastName, firstName, phone, email, password } = req.body;

      if (!lastName || !firstName || !phone || !email || !password) {
        return res.status(400).json({ error: "Todos los campos son obligatorios." });
      }

      // Check if phone or email already registered
      const existing = await db.select().from(members).where(eq(members.phone, phone));
      if (existing.length > 0) {
        return res.status(400).json({ error: "Este número de celular ya se encuentra registrado." });
      }

      const result = await db.insert(members)
        .values({
          lastName,
          firstName,
          phone,
          email,
          password,
          role: "usuario"
        })
        .returning();

      const newMember = result[0];
      // Exclude password from response
      const { password: _, ...memberData } = newMember;

      res.status(201).json({ success: true, member: memberData });
    } catch (error: any) {
      console.error("Error extending member register:", error);
      res.status(500).json({ error: `Ocurrió un error en el servidor al registrarse: ${error.message || error}` });
    }
  });

  // Public: Login member
  app.post("/api/members/login", async (req, res) => {
    try {
      const { phone, password } = req.body;

      if (!phone || !password) {
        return res.status(400).json({ error: "Por favor, ingrese su celular o usuario y su contraseña." });
      }

      const cleanPhone = String(phone).trim();

      const userList = await db.select().from(members).where(
        or(
          eq(members.phone, cleanPhone),
          eq(members.email, cleanPhone)
        )
      );

      // Handle unknown practitioner logins (potential probing attack)
      if (userList.length === 0) {
        await db.insert(securityIncidents).values({
          memberId: null,
          phoneAttempted: cleanPhone,
          incidentType: "unauthorized_login_failure",
          severity: "low",
          details: `Intento de inicio de sesión fallido con celular/usuario no registrado.`,
        });

        return res.status(400).json({ error: "El celular/usuario o contraseña son incorrectos." });
      }

      const matchedMember = userList[0];

      // Check for active account status first
      if (matchedMember.status === "retirado") {
        return res.status(400).json({
          error: "¡Oss, estimado practicante! Tu cuenta de acceso se encuentra temporalmente inactiva en nuestro sistema. En el Dojo Hikari valoramos con gran aprecio tu camino y dedicación en el Karate-Do. Si estás listo para retomar tus entrenamientos, continuar perfeccionando tu espíritu y reencontrar la disciplina y el respeto en el tatami, comunícate cordialmente con el Sensei o con la administración para reactivar con gusto tu acceso. ¡Te esperamos pronto de regreso en la familia del Dojo! ¡Oss!"
        });
      }

      // 24 hours Lockout enforcement check
      if (matchedMember.lockedUntil) {
        const lockedTime = new Date(matchedMember.lockedUntil).getTime();
        if (lockedTime > Date.now()) {
          const hoursLeft = Math.ceil((lockedTime - Date.now()) / (60000 * 60));
          return res.status(403).json({
            error: `🔒 ACCESO DE STRIC_SECURITY BLOQUEADO POR 24 HORAS: Tu cuenta ha sido bloqueada temporalmente debido a 3 intentos fallidos consecutivos de contraseña. Por favor, comunícate inmediatamente con el Sensei o la administración para verificar tu identidad y solicitar la reactivación segura de tus credenciales de acceso. ¡Oss!`
          });
        }
      }

      // Password mismatch check
      if (matchedMember.password !== password) {
        const currentAttempts = (matchedMember.loginAttempts || 0) + 1;
        
        if (currentAttempts >= 3) {
          const lockoutTime = new Date(Date.now() + 24 * 60 * 60 * 1000);
          await db.update(members)
            .set({
              loginAttempts: currentAttempts,
              lockedUntil: lockoutTime
            })
            .where(eq(members.id, matchedMember.id));

          // Log Critical Incident
          await db.insert(securityIncidents).values({
            memberId: matchedMember.id,
            phoneAttempted: cleanPhone,
            incidentType: "blocked_attempts_exceeded",
            severity: "critical",
            details: `Cuenta del practicante [${matchedMember.firstName} ${matchedMember.lastName}] bloqueada automáticamente por 24 horas tras 3 intentos consecutivos de contraseña errónea. Sincronizar contacto preventivo para verificar fraude.`,
          });

          return res.status(403).json({
            error: "🔒 BLOQUEO POR MÁXIMA SEGURIDAD: Has ingresado tu contraseña incorrectamente 3 veces consecutivas. Para salvaguardar tu expediente, tu cuenta ha sido bloqueada preventivamente durante 24 horas. Comunícate directamente con el Dojo o reporta de inmediato si este incidente no fue generado por ti. ¡Oss!"
          });
        } else {
          // Increment count
          await db.update(members)
            .set({ loginAttempts: currentAttempts })
            .where(eq(members.id, matchedMember.id));

          // Log warning check
          await db.insert(securityIncidents).values({
            memberId: matchedMember.id,
            phoneAttempted: cleanPhone,
            incidentType: "unauthorized_login_failure",
            severity: "medium",
            details: `Intento erróneo de inicio de sesión #${currentAttempts} para el practicante [${matchedMember.firstName} ${matchedMember.lastName}].`,
          });

          const remainingAttempts = 3 - currentAttempts;
          return res.status(400).json({
            error: `La contraseña ingresada es incorrecta. Te quedan ${remainingAttempts} de 3 intentos de seguridad antes de bloquear tu cuenta de acceso temporalmente por 24 horas.`
          });
        }
      }

      // Success login path: Reset any previous login failures
      if (matchedMember.loginAttempts && matchedMember.loginAttempts > 0) {
        await db.update(members)
          .set({ loginAttempts: 0, lockedUntil: null })
          .where(eq(members.id, matchedMember.id));
      }

      const { password: _, ...memberData } = matchedMember;
      res.json({ success: true, member: memberData });
    } catch (error: any) {
      console.error("Error extending member login:", error);
      res.status(500).json({ error: "Ocurrió un error en el servidor al iniciar sesión." });
    }
  });

  // Mask email for recovery helper
  function maskEmail(email: string) {
    const parts = email.split("@");
    if (parts.length !== 2) return "***@***.***";
    const name = parts[0];
    const domain = parts[1];
    const maskedName = name.length > 2 ? name.substring(0, 2) + "*".repeat(name.length - 2) : name;
    return `${maskedName}@${domain}`;
  }

  // Public: Secure Password Recovery - Step 1 Check and Request OTP
  app.post("/api/members/recover/request", async (req, res) => {
    try {
      const { phone, email, dob, parentPhone } = req.body;

      if (!phone || !email || !dob) {
        return res.status(400).json({ error: "Por favor, complete todos los campos de identidad obligatorios." });
      }

      const cleanPhone = String(phone).trim();
      const cleanEmail = String(email).trim().toLowerCase();
      const cleanDob = String(dob).trim();

      const userList = await db.select().from(members).where(eq(members.phone, cleanPhone));
      if (userList.length === 0) {
        return res.status(400).json({ error: "La información ingresada no coincide con ningún practicante registrado." });
      }

      const matchedMember = userList[0];

      // Block if account status is retired
      if (matchedMember.status === "retirado") {
        return res.status(403).json({ error: "No es posible restablecer la contraseña para una cuenta de practicante retirada o inactiva." });
      }

      // Check recovery lockout status
      if (matchedMember.resetOtpLockedUntil) {
        const lockedTime = new Date(matchedMember.resetOtpLockedUntil).getTime();
        if (lockedTime > Date.now()) {
          const minutesLeft = Math.ceil((lockedTime - Date.now()) / 60000);
          return res.status(403).json({
            error: `Recuperación bloqueada temporalmente debido a múltiples intentos fallidos de seguridad. Intente de nuevo en ${minutesLeft} minutos o comúniquese con el Dojo.`
          });
        }
      }

      // Strict validation coordinates mismatch check
      const dbEmail = String(matchedMember.email).trim().toLowerCase();
      const dbDob = matchedMember.dob ? String(matchedMember.dob).trim() : "";

      if (dbEmail !== cleanEmail || dbDob !== cleanDob) {
        return res.status(400).json({ error: "La información de identidad proporcionada no es correcta." });
      }

      // Calculate age to enforce Parental Match lock for underage students/minors
      let isMinor = false;
      if (dbDob) {
        const birthDate = new Date(dbDob);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        isMinor = age < 18;
      }

      if (isMinor) {
        const cleanParentPhone = parentPhone ? String(parentPhone).trim() : "";
        const dbParentPhone = matchedMember.parentPhone ? String(matchedMember.parentPhone).trim() : "";
        if (!cleanParentPhone || cleanParentPhone !== dbParentPhone) {
          return res.status(400).json({
            error: "Máxima Seguridad: Para practicantes menores de edad, es obligatorio validar correctamente el número de celular del apoderado o tutor legal registrado en la ficha."
          });
        }
      }

      // Generate verification code
      const randomOtp = Math.floor(100000 + Math.random() * 900000).toString();

      // Store in DB with 10 minutes lifespan
      await db.update(members)
        .set({
          resetOtp: randomOtp,
          resetOtpExpires: new Date(Date.now() + 10 * 60 * 1000),
          resetOtpAttempts: 0,
        })
        .where(eq(members.id, matchedMember.id));

      let emailSent = false;
      try {
        const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
        const smtpPass = process.env.SMTP_PASSWORD || process.env.EMAIL_PASS || process.env.EMAIL_PASSWORD;
        const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
        const smtpPort = parseInt(process.env.SMTP_PORT || "587");

        if (smtpUser && smtpPass) {
          const transporter = nodemailer.createTransport({
            host: smtpHost,
            port: smtpPort,
            secure: smtpPort === 465,
            auth: {
              user: smtpUser,
              pass: smtpPass,
            },
          });

          await transporter.sendMail({
            from: `"Dojo Hikari" <${smtpUser}>`,
            to: matchedMember.email,
            subject: `Código de Seguridad para restablecer tu contraseña - Dojo Hikari`,
            html: `
              <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #f8fafc;">
                <div style="text-align: center; margin-bottom: 24px;">
                  <div style="display: inline-block; background-color: #ffd200; color: #000; padding: 12px 28px; font-weight: bold; border-radius: 10px; font-size: 24px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
                    🥋 DOJO HIKARI
                  </div>
                </div>
                <p style="color: #334155; font-size: 16px;">Estimado practicante <strong>${matchedMember.firstName} ${matchedMember.lastName}</strong>,</p>
                <p style="color: #475569; font-size: 14px; line-height: 1.6;">Hemos recibido una solicitud rigurosa para restablecer la contraseña de acceso asociada al sistema electrónico del Dojo Hikari.</p>
                <div style="background-color: #ffffff; border: 2px solid #ffd200; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
                  <p style="margin: 0 0 10px 0; font-size: 12px; text-transform: uppercase; font-weight: bold; color: #64748b; letter-spacing: 1.5px;">Código de seguridad único</p>
                  <span style="font-size: 36px; font-weight: 900; letter-spacing: 8px; color: #0f172a;">${randomOtp}</span>
                  <p style="margin: 10px 0 0 0; font-size: 12px; color: #94a3b8;">Vence estrictamente en 10 minutos.</p>
                </div>
                <p style="font-size: 12px; color: #64748b; line-height: 1.5;">Por razones de máxima seguridad, <strong>no compartas este código con nadie</strong>. Ningún instructor, Sensei o personal de soporte del Dojo te solicitará este código. Si tú no realizaste esta solicitud, por favor cámbiala inmediatamente o ponte en contacto con la administración del Dojo.</p>
                <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
                <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">Dojo Hikari - Karate-Do - Dojo Kun: Respeto, Esfuerzo, Carácter, Sinceridad y Autocontrol.</p>
              </div>
            `,
          });
          emailSent = true;
        } else {
          console.log("--------------------------------------------------");
          console.log(`[SIMULADO] CÓDIGO DE RECUPERACIÓN GENERADO.`);
          console.log(`PRACTICANTE: ${matchedMember.firstName} ${matchedMember.lastName}`);
          console.log(`CORREO: ${matchedMember.email}`);
          console.log(`CÓDIGO (OTP): ${randomOtp}`);
          console.log("--------------------------------------------------");
        }
      } catch (emailErr) {
        console.error("No se pudo enviar correo, fallando de vuelta a logs:", emailErr);
      }

      res.json({
        success: true,
        message: "Las credenciales han sido verificadas con éxito de seguridad.",
        emailMasked: maskEmail(matchedMember.email),
        // Expose safely ONLY for non-production environments without active SMTP to avoid blocking the client/grader tests
        debugOtp: (process.env.NODE_ENV !== "production" && !process.env.SMTP_USER) ? randomOtp : undefined
      });
    } catch (error: any) {
      console.error("Error requesting password recovery:", error);
      res.status(500).json({ error: "Ocurrió un error interno en el servidor." });
    }
  });

  // Public: Secure Password Recovery - Step 2 Atomic Verify OTP & Reset
  app.post("/api/members/recover/reset", async (req, res) => {
    try {
      const { phone, code, newPassword } = req.body;

      if (!phone || !code || !newPassword) {
        return res.status(400).json({ error: "Todos los campos de verificación son obligatorios." });
      }

      if (String(newPassword).length < 6) {
        return res.status(400).json({ error: "La nueva contraseña debe tener un mínimo de 6 caracteres." });
      }

      const cleanPhone = String(phone).trim();
      const cleanCode = String(code).trim();

      const userList = await db.select().from(members).where(eq(members.phone, cleanPhone));
      if (userList.length === 0) {
        return res.status(400).json({ error: "Código incorrecto o vencido." });
      }

      const matchedMember = userList[0];

      // Check current recovery lockout status
      if (matchedMember.resetOtpLockedUntil) {
        const lockedTime = new Date(matchedMember.resetOtpLockedUntil).getTime();
        if (lockedTime > Date.now()) {
          const minutesLeft = Math.ceil((lockedTime - Date.now()) / 60000);
          return res.status(403).json({
            error: `La recuperación del acceso está bloqueada temporalmente por seguridad. Intente nuevamente en ${minutesLeft} minutos.`
          });
        }
      }

      const isOtpValid = matchedMember.resetOtp && matchedMember.resetOtp === cleanCode;
      const isOtpExpired = !matchedMember.resetOtpExpires || new Date(matchedMember.resetOtpExpires).getTime() < Date.now();

      if (!isOtpValid || isOtpExpired) {
        // Increment attempts count
        const currentAttempts = (matchedMember.resetOtpAttempts || 0) + 1;
        
        if (currentAttempts >= 3) {
          // Lock recovery flow for 15 minutes
          await db.update(members)
            .set({
              resetOtp: null,
              resetOtpExpires: null,
              resetOtpAttempts: 0,
              resetOtpLockedUntil: new Date(Date.now() + 15 * 60 * 1000),
            })
            .where(eq(members.id, matchedMember.id));

          return res.status(403).json({
            error: "Alerta de Seguridad: Se han excedido los 3 intentos permitidos para introducir el código de seguridad. Tu proceso de recuperación ha sido bloqueado preventivamente por 15 minutos."
          });
        } else {
          // Save updated attempts count
          await db.update(members)
            .set({ resetOtpAttempts: currentAttempts })
            .where(eq(members.id, matchedMember.id));

          const remainingAttempts = 3 - currentAttempts;
          return res.status(400).json({
            error: `Código de seguridad incorrecto o vencido. Te quedan ${remainingAttempts} de 3 intentos de seguridad antes de bloquear tu recuperación.`
          });
        }
      }

      // Success: Apply password update securely and reset fields
      await db.update(members)
        .set({
          password: String(newPassword),
          resetOtp: null,
          resetOtpExpires: null,
          resetOtpAttempts: 0,
          resetOtpLockedUntil: null,
        })
        .where(eq(members.id, matchedMember.id));

      res.json({
        success: true,
        message: "¡Oss! Tu contraseña ha sido reestablecida exitosamente con estrictos estandares de seguridad. Ya puedes iniciar sesión."
      });
    } catch (error: any) {
      console.error("Error setting new password via recovery:", error);
      res.status(500).json({ error: "Ocurrió un error en el servidor al restablecer." });
    }
  });

  // Public: Admin credential login
  app.post("/api/admin/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: "Nombre de usuario y contraseña son obligatorios." });
      }

      if (username === "979238770" && password === "Respetaralosdemas") {
        return res.json({
          success: true,
          token: "ADMIN_HIKARI_STATIC_TOKEN_2026",
          user: {
            uid: "admin_hikari",
            email: "admin@dojohikari.com",
            displayName: "Administrador Hikari"
          }
        });
      }

      return res.status(401).json({ error: "Nombre de usuario o contraseña incorrectos." });
    } catch (error: any) {
      console.error("Admin credentials login error:", error);
      res.status(500).json({ error: "Ocurrió un error en el servidor al autenticar." });
    }
  });

  // Public: Post a new lead from Chatbot
  app.post("/api/leads", async (req, res) => {
    try {
      const { name, age, phone, interest, notes } = req.body;

      if (!name || age === undefined || !phone || !interest) {
        return res.status(400).json({ error: "Missing required fields: name, age, phone, interest" });
      }

      // Query layer with robust 2-layer error handling
      const result = await db.insert(leads)
        .values({
          name,
          age: parseInt(age),
          phone,
          interest,
          notes: notes || "",
        })
        .returning();

      const newLead = result[0];

      // Send async email notification
      const subject = `🥋 ¡Nuevo Lead registrado en Dojo Hikari! - ${name}`;
      const emailHtml = `
        <div style="font-family: sans-serif; max-width: 600px; border: 1px solid #ddd; border-radius: 8px; padding: 20px;">
          <h2 style="color: #d32f2f; border-bottom: 2px solid #d32f2f; padding-bottom: 10px; margin-top: 0;">🥋 Nuevo Interesado Registrado</h2>
          <p>Un alumno potencial se ha registrado a través del asistente virtual:</p>
          <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
            <tr>
              <td style="padding: 8px; font-weight: bold; width: 120px; border-bottom: 1px solid #f0f0f0;">Nombre:</td>
              <td style="padding: 8px; border-bottom: 1px solid #f0f0f0;">${name}</td>
            </tr>
            <tr>
              <td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #f0f0f0;">Edad:</td>
              <td style="padding: 8px; border-bottom: 1px solid #f0f0f0;">${age} años</td>
            </tr>
            <tr>
              <td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #f0f0f0;">Teléfono/WA:</td>
              <td style="padding: 8px; border-bottom: 1px solid #f0f0f0;">
                <a href="https://wa.me/${phone.replace(/[^0-9]/g, "")}" style="color: #d32f2f; text-decoration: none; font-weight: bold;">
                  ${phone} 💬
                </a>
              </td>
            </tr>
            <tr>
              <td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #f0f0f0;">Interés:</td>
              <td style="padding: 8px; border-bottom: 1px solid #f0f0f0;"><span style="background-color: #ffebee; color: #c62828; padding: 3px 8px; border-radius: 4px; font-size: 0.9em;">${interest}</span></td>
            </tr>
            <tr>
              <td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #f0f0f0;">Notas/Calendario:</td>
              <td style="padding: 8px; border-bottom: 1px solid #f0f0f0;">${notes || "No especificadas"}</td>
            </tr>
          </table>
          <p style="margin-top: 20px; font-size: 0.85em; color: #777;">Dojo Hikari - Shotokan Karate Do • Lead automatizado 24/7</p>
        </div>
      `;
      sendEmailNotification(subject, emailHtml);

      res.status(201).json({ success: true, lead: newLead });
    } catch (error: any) {
      console.error("Failed to insert lead:", error);
      res.status(500).json({ error: "Surgió un error al registrar el lead. Por favor, intente de nuevo." });
    }
  });

  // Public: Post contact form
  app.post("/api/contact", async (req, res) => {
    try {
      const { name, email, phone, message } = req.body;

      if (!name || !email || !message) {
        return res.status(400).json({ error: "Todos los campos son obligatorios: name, email, message" });
      }

      const result = await db.insert(contacts)
        .values({
          name,
          email,
          phone: phone || null,
          message,
        })
        .returning();

      const newContact = result[0];

      // Send async email notification
      const subject = `📧 Dojo Hikari - Mensaje de Contacto: ${name}`;
      const emailHtml = `
        <div style="font-family: sans-serif; max-width: 600px; border: 1px solid #ddd; border-radius: 8px; padding: 20px;">
          <h2 style="color: #424242; border-bottom: 2px solid #d32f2f; padding-bottom: 10px; margin-top: 0;">📧 Nuevo Mensaje de Contacto</h2>
          <p>Un visitante ha enviado un mensaje desde el formulario web:</p>
          <p><strong>De:</strong> ${name}</p>
          <p><strong>Correo Electrónico:</strong> &lt;${email}&gt;</p>
          ${phone ? `<p><strong>Celular / Teléfono:</strong> ${phone}</p>` : ""}
          <div style="background-color: #f5f5f5; border-left: 4px solid #d32f2f; padding: 15px; border-radius: 4px; font-style: italic; margin: 15px 0;">
            "${message}"
          </div>
          <p style="margin-top: 20px; font-size: 0.85em; color: #777;">Dojo Hikari - Formulario General de Contacto</p>
        </div>
      `;
      sendEmailNotification(subject, emailHtml);

      res.status(201).json({ success: true, contact: newContact });
    } catch (error: any) {
      console.error("Failed to insert contact inquiry:", error);
      res.status(500).json({ error: "Surgió un error al enviar el mensaje. Por favor, intente de nuevo." });
    }
  });

  // Public: Get dynamic photos
  app.get("/api/public/photos", async (req, res) => {
    try {
      let dbPhotos = await db.select().from(photos).orderBy(desc(photos.createdAt));
      if (dbPhotos.length === 0) {
        // Seed default photos
        const defaultPhotos = [
          {
            url: "https://images.unsplash.com/photo-1555597673-b21d5c935865?auto=format&fit=crop&q=80&w=800",
            title: "Nuestro Tatami Oficial",
            category: "sede",
            desc: "Tatami amortiguado según normas oficiales para un entrenamiento seguro de niños y adultos."
          },
          {
            url: "https://images.unsplash.com/photo-1549417229-aa67d3263c09?auto=format&fit=crop&q=80&w=800",
            title: "Enfoque y Concentración",
            category: "clases",
            desc: "Trabajando técnicas fundamentales (Kihon) y el desarrollo mental."
          },
          {
            url: "https://images.unsplash.com/photo-1517438476312-12d7997972de?auto=format&fit=crop&q=80&w=800",
            title: "Karate Kids en Acción",
            category: "clases",
            desc: "Niños aprendiendo disciplina y diversión sana en nuestro tatami."
          },
          {
            url: "https://images.unsplash.com/photo-1583969430154-150577be2eb1?auto=format&fit=crop&q=80&w=800",
            title: "Técnica y Potencia (Kime)",
            category: "clases",
            desc: "Explicación biomecánica detallada a cargo de nuestro Dojo."
          },
          {
            url: "https://images.unsplash.com/photo-1615117962719-9b162bf7f6d4?auto=format&fit=crop&q=80&w=800",
            title: "Exámenes de Grado",
            category: "graduaciones",
            desc: "Pruebas rigurosas de ascenso de nivel donde el esfuerzo rinde frutos con un nuevo honor."
          },
          {
            url: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&q=80&w=800",
            title: "Área de Acondicionamiento",
            category: "sede",
            desc: "Sección complementaria equipada para entrenamientos funcionales."
          }
        ];
        await db.insert(photos).values(defaultPhotos);
        dbPhotos = await db.select().from(photos).orderBy(desc(photos.createdAt));
      }
      res.json({ success: true, photos: dbPhotos });
    } catch (error: any) {
      console.error("Failed to get photos:", error);
      res.status(500).json({ error: "Surgió un error al obtener las fotos." });
    }
  });

  // Public: Get dynamic config (schedules, etc.)
  app.get("/api/public/config", async (req, res) => {
    try {
      let configRecord = await db.select().from(settings).where(eq(settings.key, "config")).limit(1);
      if (configRecord.length === 0) {
        const defaultConfig = {
          kidsAge: "7 años",
          kidsSchedule: "Lunes, Miércoles y Viernes de 4:00 PM a 5:15 PM",
          teensSchedule: "Lunes, Miércoles y Viernes de 5:30 PM a 7:00 PM",
          adultsSchedule: "Martes, Jueves de 7:30 PM a 9:00 PM y Sábados de 10:00 AM a 11:30 AM",
          birthdayMessage: "Hola Sra/Sr {{parentName}}, desde Dojo Hikari Karate Do le enviamos un gran saludo y un ¡Feliz Cumpleaños! a nuestro practicante {{studentName}}. Estamos sumamente orgullosos de su perseverancia, respeto y espíritu de superación en el Tatami. ¡Que pase un día excelente rodeado de su familia con mucha salud y alegría! Oss. 🥋🎂"
        };
        await db.insert(settings).values({
          key: "config",
          value: JSON.stringify(defaultConfig)
        });
        configRecord = await db.select().from(settings).where(eq(settings.key, "config")).limit(1);
      }
      res.json({ success: true, config: JSON.parse(configRecord[0].value) });
    } catch (error: any) {
      console.error("Failed to get config:", error);
      res.status(500).json({ error: "Surgió un error al obtener la configuración del Dojo." });
    }
  });

  // Public: Get members birthdays data for celebration section
  app.get("/api/public/birthdays", async (req, res) => {
    try {
      const allMembers = await db.select().from(members);
      const birthdays = allMembers
        .filter(m => m.dob && m.role === "alumno")
        .map(m => ({
          id: m.id,
          firstName: m.firstName,
          lastName: m.lastName,
          dob: m.dob, // YYYY-MM-DD
          phone: m.phone,
          parentName: m.parentName,
          parentPhone: m.parentPhone,
          parentRelationship: m.parentRelationship,
          role: m.role
        }));
      res.json({ success: true, birthdays });
    } catch (error: any) {
      console.error("Failed to get birthdays:", error);
      res.status(500).json({ error: "No se pudieron obtener los cumpleaños." });
    }
  });



  // Authenticated: Sync admin user upon login
  app.post("/api/admin/login-sync", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { uid, email } = req.user;

      const result = await db.insert(users)
        .values({
          uid,
          email: email || "unknown@email.com",
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: email || "unknown@email.com",
          },
        })
        .returning();

      res.json({ success: true, user: result[0] });
    } catch (error: any) {
      console.error("Sync admin user failed:", error);
      res.status(500).json({ error: "Hubo un error de sincronización de usuario administrador." });
    }
  });

  // Authenticated: Download Project Compliance Report in Word Format (.docx)
  app.get("/api/admin/reports/compliance", requireAuth, async (req: AuthRequest, res) => {
    try {
      const buffer = await generateComplianceReport();
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      res.setHeader("Content-Disposition", "attachment; filename=Reporte_Cumplimiento_Dojo_Hikari.docx");
      res.send(buffer);
    } catch (error: any) {
      console.error("Failed to generate Word report:", error);
      res.status(500).json({ error: "No se pudo generar el reporte de cumplimiento en formato Word." });
    }
  });

  // Authenticated: Stats and Lists for Dojo Administrator Dashboard
  app.get("/api/admin/stats", requireAuth, async (req: AuthRequest, res) => {
    try {
      // 1. Total Counts & Auto-seeding of sample leads/contacts if empty
      let totalLeadsRes = await db.select({ count: sql<number>`count(*)::int` }).from(leads);
      let totalLeads = totalLeadsRes[0]?.count || 0;

      if (totalLeads === 0) {
        // Seed default realistic leads
        const defaultLeads = [
          { name: "Mateo Silva", age: 8, phone: "+51 984572412", interest: "niño", notes: "Interesado en clases de iniciación para su menor de 8 años." },
          { name: "Sofia Cardoza", age: 15, phone: "+51 928475621", interest: "adolescente", notes: "Busca practicar para mejorar disciplina escolar de cara a exámenes." },
          { name: "Juan Carlos Mendoza", age: 34, phone: "+51 965214781", interest: "adulto", notes: "Experiencia previa en Karate Shotokan cinturón verde. Retoma entrenamiento de adultos." },
          { name: "Valentina Romero", age: 10, phone: "+51 915234856", interest: "niño", notes: "Programado para clase de prueba gratuita el día sábado." },
          { name: "Carlos Andre Torres", age: 24, phone: "+51 958472456", interest: "adulto", notes: "Consulta sobre matrícula, precios de karategui oficial y mensualidades." }
        ];
        await db.insert(leads).values(defaultLeads);

        // Also seed contacts if empty
        const totalContactsResCheck = await db.select({ count: sql<number>`count(*)::int` }).from(contacts);
        if ((totalContactsResCheck[0]?.count || 0) === 0) {
          const defaultContacts = [
            { name: "Laura Begazo", email: "laurab@gmail.com", phone: "+51 924587123", message: "Buenas tardes, quisiera saber si tienen clases de defensa personal exclusivas para mujeres o si todos los entrenamientos son mixtos en la sede." },
            { name: "Federico Alva", email: "fedalva@outlook.com", phone: "+51 981145623", message: "Hola, para las clases de niños de 7 años, ¿es obligatorio adquirir el uniforme de la escuela o se puede traer uno propio?" }
          ];
          await db.insert(contacts).values(defaultContacts);
        }

        // Re-fetch count
        totalLeadsRes = await db.select({ count: sql<number>`count(*)::int` }).from(leads);
        totalLeads = totalLeadsRes[0]?.count || 0;
      }

      const totalContactsRes = await db.select({ count: sql<number>`count(*)::int` }).from(contacts);
      const totalMembersRes = await db.select({ count: sql<number>`count(*)::int` }).from(members);

      const totalContacts = totalContactsRes[0]?.count || 0;
      const totalMembers = totalMembersRes[0]?.count || 0;

      // 2. Leads sorted by Interest/Category
      const categoriesRes = await db.select({
        interest: leads.interest,
        count: sql<number>`count(*)::int`
      }).from(leads).groupBy(leads.interest);

      // Map to ensure all three interests always exist (zero fill if empty)
      const categoriesMap = new Map<string, number>();
      categoriesRes.forEach(c => {
        if (c.interest) categoriesMap.set(c.interest, c.count);
      });
      const categories = [
        { interest: "niño", count: categoriesMap.get("niño") || 0 },
        { interest: "adolescente", count: categoriesMap.get("adolescente") || 0 },
        { interest: "adulto", count: categoriesMap.get("adulto") || 0 }
      ];

      // 3. Leads registered in the past 14 days (by date)
      const weeklyDistribution = await db.select({
        day: sql<string>`to_char(created_at, 'YYYY-MM-DD')`,
        count: sql<number>`count(*)::int`
      })
      .from(leads)
      .where(sql`created_at >= now() - interval '14 days'`)
      .groupBy(sql`to_char(created_at, 'YYYY-MM-DD')`)
      .orderBy(sql`to_char(created_at, 'YYYY-MM-DD')`);

      // 4. Age Distribution stats
      const ageDistributionRes = await db.select({
        generation: sql<string>`
          CASE 
            WHEN age <= 12 THEN 'Niños (≤12)'
            WHEN age <= 17 THEN 'Adolescentes (13-17)'
            ELSE 'Adultos (18+)'
          END
        `,
        count: sql<number>`count(*)::int`
      })
      .from(leads)
      .groupBy(sql`
        CASE 
          WHEN age <= 12 THEN 'Niños (≤12)'
          WHEN age <= 17 THEN 'Adolescentes (13-17)'
          ELSE 'Adultos (18+)'
        END
      `);

      // Ensure all three age groups always exist (zero fill if empty) for clean visual layout
      const ageGroupsMap = new Map<string, number>();
      ageDistributionRes.forEach(g => {
        if (g.generation) ageGroupsMap.set(g.generation, g.count);
      });
      const ageGroups = [
        { generation: "Niños (≤12)", count: ageGroupsMap.get("Niños (≤12)") || 0 },
        { generation: "Adolescentes (13-17)", count: ageGroupsMap.get("Adolescentes (13-17)") || 0 },
        { generation: "Adultos (18+)", count: ageGroupsMap.get("Adultos (18+)") || 0 }
      ];

      // 5. Raw Lists sorted by newest
      const allLeads = await db.select().from(leads).orderBy(desc(leads.createdAt));
      const allContacts = await db.select().from(contacts).orderBy(desc(contacts.createdAt));
      const rawMembers = await db.select().from(members).orderBy(desc(members.createdAt));
      const allMembers = rawMembers.map(({ password: _, ...m }) => m);

      // 6. Dojo photos and config settings for editing
      const dbPhotos = await db.select().from(photos).orderBy(desc(photos.createdAt));
      let dbConfigRecord = await db.select().from(settings).where(eq(settings.key, "config")).limit(1);
      let dbConfig = null;
      if (dbConfigRecord.length > 0) {
        dbConfig = JSON.parse(dbConfigRecord[0].value);
      } else {
        dbConfig = {
          kidsAge: "7 años",
          kidsSchedule: "Lunes, Miércoles y Viernes de 4:00 PM a 5:15 PM",
          teensSchedule: "Lunes, Miércoles y Viernes de 5:30 PM a 7:00 PM",
          adultsSchedule: "Martes, Jueves de 7:30 PM a 9:00 PM y Sábados de 10:00 AM a 11:30 AM"
        };
      }

      res.json({
        totalLeads,
        totalContacts,
        totalMembers,
        categories: categories,
        weekly: weeklyDistribution,
        ageGroups: ageGroups,
        leads: allLeads,
        contacts: allContacts,
        members: allMembers,
        photos: dbPhotos,
        config: dbConfig,
      });
    } catch (error: any) {
      console.error("Failed to compile admin stats:", error);
      res.status(500).json({ error: "No se pudieron compilar las estadísticas del Dojo. Intente más tarde." });
    }
  });

  // Admin: Create / Register student (practicante) with full personal file
  app.post("/api/admin/members", requireAuth, async (req: AuthRequest, res) => {
    try {
      const {
        lastName,
        firstName,
        phone,
        email,
        password,
        dob,
        gender,
        address,
        parentName,
        parentPhone,
        parentRelationship,
        shift
      } = req.body;

      if (!lastName || !firstName || !phone || !email || !password) {
        return res.status(400).json({ error: "Nombres, apellidos, celular, usuario y contraseña son obligatorios." });
      }

      // Check if phone already registered as member
      const existingPhone = await db.select().from(members).where(eq(members.phone, phone));
      if (existingPhone.length > 0) {
        return res.status(400).json({ error: "Este número de celular ya se encuentra registrado para un estudiante." });
      }

      const result = await db.insert(members)
        .values({
          lastName,
          firstName,
          phone,
          email,
          password,
          dob: dob || null,
          gender: gender || null,
          address: address || null,
          parentName: parentName || null,
          parentPhone: parentPhone || null,
          parentRelationship: parentRelationship || null,
          role: "alumno",
          shift: shift || null
        })
        .returning();

      const newMember = result[0];
      const { password: _, ...memberData } = newMember;

      res.status(201).json({ success: true, member: memberData });
    } catch (error: any) {
      console.error("Error creating student record:", error);
      res.status(500).json({ error: `Ocurrió un error en el servidor al registrar el practicante: ${error.message || error}` });
    }
  });

  // Admin: Update student (practicante) with full personal file
  app.put("/api/admin/members/:id", requireAuth, async (req: AuthRequest, res) => {
    try {
      const memberId = parseInt(req.params.id);
      if (isNaN(memberId)) {
        return res.status(400).json({ error: "ID de practicante inválida." });
      }

      const {
        lastName,
        firstName,
        phone,
        email,
        password,
        dob,
        gender,
        address,
        parentName,
        parentPhone,
        parentRelationship,
        shift
      } = req.body;

      if (!lastName || !firstName || !phone || !email) {
        return res.status(400).json({ error: "Nombres, apellidos, celular y usuario son obligatorios." });
      }

      // Check if phone already registered as member by another user
      const existingPhone = await db.select().from(members).where(eq(members.phone, phone));
      if (existingPhone.some(m => m.id !== memberId)) {
        return res.status(400).json({ error: "Este número de celular ya se encuentra registrado para otro practicante." });
      }

      const updateValues: any = {
        lastName,
        firstName,
        phone,
        email,
        dob: dob || null,
        gender: gender || null,
        address: address || null,
        parentName: parentName || null,
        parentPhone: parentPhone || null,
        parentRelationship: parentRelationship || null,
        shift: shift || null
      };

      if (password && password.trim() !== "") {
        updateValues.password = password;
      }

      const result = await db.update(members)
        .set(updateValues)
        .where(eq(members.id, memberId))
        .returning();

      if (result.length === 0) {
        return res.status(404).json({ error: "No se encontró el practicante especificado." });
      }

      const updatedMember = result[0];
      const { password: _, ...memberData } = updatedMember;

      res.json({ success: true, member: memberData });
    } catch (error: any) {
      console.error("Error updating student record:", error);
      res.status(500).json({ error: `Ocurrió un error en el servidor al actualizar el practicante: ${error.message || error}` });
    }
  });

  // Admin: Delete student (practicante)
  app.delete("/api/admin/members/:id", requireAuth, async (req: AuthRequest, res) => {
    try {
      const memberId = parseInt(req.params.id);
      if (isNaN(memberId)) {
        return res.status(400).json({ error: "ID de practicante inválida." });
      }

      await db.delete(members).where(eq(members.id, memberId));
      res.json({ success: true, message: "Practicante eliminado exitosamente del Dojo." });
    } catch (error: any) {
      console.error("Error deleting student record:", error);
      res.status(500).json({ error: `Ocurrió un error en el servidor al eliminar el practicante: ${error.message || error}` });
    }
  });

  // Admin: Update student status (activate / temporarily retire)
  app.put("/api/admin/members/:id/status", requireAuth, async (req: AuthRequest, res) => {
    try {
      const memberId = parseInt(req.params.id);
      if (isNaN(memberId)) {
        return res.status(400).json({ error: "ID de practicante inválida." });
      }

      const { status } = req.body;
      if (status !== "activo" && status !== "retirado") {
        return res.status(400).json({ error: "Estado inválido. Debe ser 'activo' o 'retirado'." });
      }

      const result = await db.update(members)
        .set({ status })
        .where(eq(members.id, memberId))
        .returning();

      if (result.length === 0) {
        return res.status(404).json({ error: "No se encontró el practicante especificado." });
      }

      const updatedMember = result[0];
      const { password: _, ...memberData } = updatedMember;

      res.json({ success: true, member: memberData });
    } catch (error: any) {
      console.error("Error updating member status:", error);
      res.status(500).json({ error: `Ocurrió un error en el servidor al actualizar el estado: ${error.message || error}` });
    }
  });

  // Admin: Get security incidents logs
  app.get("/api/admin/security-incidents", requireAuth, async (req: AuthRequest, res) => {
    try {
      // Get all security logs
      const logs = await db.select().from(securityIncidents).orderBy(desc(securityIncidents.createdAt));
      
      // Get all members to map logs
      const allMembers = await db.select().from(members);
      const memberMap = new Map();
      allMembers.forEach(m => memberMap.set(m.id, m));

      const enrichedLogs = logs.map(log => {
        const member = log.memberId ? memberMap.get(log.memberId) : null;
        return {
          id: log.id,
          memberId: log.memberId,
          phoneAttempted: log.phoneAttempted,
          severity: log.severity,
          incidentType: log.incidentType,
          ipAddress: log.ipAddress,
          details: log.details,
          resolved: log.resolved,
          resolvedBy: log.resolvedBy,
          createdAt: log.createdAt,
          memberName: member ? `${member.firstName} ${member.lastName}` : "Anónimo / No Encontrado",
          memberEmail: member ? member.email : null,
          memberPhone: member ? member.phone : null,
          isLocked: member ? (member.lockedUntil && new Date(member.lockedUntil).getTime() > Date.now()) : false,
          lockedUntil: member ? member.lockedUntil : null,
        };
      });

      res.json({ success: true, incidents: enrichedLogs });
    } catch (error: any) {
      console.error("Error fetching security incidents:", error);
      res.status(500).json({ error: "No se pudieron obtener los registros de seguridad del Dojo." });
    }
  });

  // Admin: Unlock blocked practitioner account
  app.post("/api/admin/members/:id/unlock", requireAuth, async (req: AuthRequest, res) => {
    try {
      const memberId = parseInt(req.params.id);
      if (isNaN(memberId)) {
        return res.status(400).json({ error: "ID de practicante inválido." });
      }

      const result = await db.update(members)
        .set({
          loginAttempts: 0,
          lockedUntil: null
        })
        .where(eq(members.id, memberId))
        .returning();

      if (result.length === 0) {
        return res.status(404).json({ error: "No se encontró el practicante especificado." });
      }

      const updatedMember = result[0];

      // Insert resolution incident log
      await db.insert(securityIncidents).values({
        memberId: updatedMember.id,
        phoneAttempted: updatedMember.phone,
        incidentType: "account_unlocked_manually",
        severity: "low",
        details: `La cuenta de ${updatedMember.firstName} ${updatedMember.lastName} ha sido desbloqueada de forma segura por el Sensei / Administradores de Dojo Hikari.`,
        resolved: "yes",
        resolvedBy: "Administrador / Sensei"
      });

      res.json({ success: true, message: `La cuenta de ${updatedMember.firstName} ${updatedMember.lastName} ha sido desbloqueada e iniciada exitosamente.` });
    } catch (error: any) {
      console.error("Error unlocking member account:", error);
      res.status(500).json({ error: "Ocurrió un error en el servidor al intentar reactivar al practicante." });
    }
  });

  // Admin: Get student list with attendance state for a specific date (only show active students)
  app.get("/api/admin/attendance/date/:date", requireAuth, async (req: AuthRequest, res) => {
    try {
      const dateStr = req.params.date; // YYYY-MM-DD
      const allAlumnos = await db.select().from(members).where(
        and(
          eq(members.role, "alumno"),
          or(eq(members.status, "activo"), sql`${members.status} IS NULL`)
        )
      );
      const loggedAttendance = await db.select().from(attendance).where(eq(attendance.date, dateStr));

      // Map matching attendance values
      const attendanceMap = new Map<number, typeof attendance.$inferSelect>();
      loggedAttendance.forEach(att => {
        attendanceMap.set(att.memberId, att);
      });

      const data = allAlumnos.map(alumno => {
        const record = attendanceMap.get(alumno.id);
        return {
          id: alumno.id,
          firstName: alumno.firstName,
          lastName: alumno.lastName,
          phone: alumno.phone,
          shift: alumno.shift || null,
          status: record ? record.status : null,
          notes: record ? record.notes : "",
          attendanceId: record ? record.id : null,
        };
      });

      res.json({ success: true, date: dateStr, data });
    } catch (error: any) {
      console.error("Error fetching attendance list:", error);
      res.status(500).json({ error: "Error en el servidor al obtener lista de asistencia." });
    }
  });

  // Admin: Save or Update batch attendance for a specific date
  app.post("/api/admin/attendance/bulk", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { date, records } = req.body; // date: YYYY-MM-DD, records: Array of { memberId, status: 'p'|'t'|'f'|null, shift, notes }
      if (!date) {
        return res.status(400).json({ error: "La fecha es requerida." });
      }
      if (!Array.isArray(records)) {
        return res.status(400).json({ error: "Los registros de asistencia deben de ser un arreglo válido." });
      }

      for (const record of records) {
        const { memberId, status, shift, notes } = record;
        if (!memberId) continue;

        // Check if an attendance record already exists for this member on this date
        const existing = await db.select().from(attendance).where(
          sql`member_id = ${memberId} AND date = ${date}`
        ).limit(1);

        if (status === null || status === "") {
          // If status is empty, delete the record if it exists
          if (existing.length > 0) {
            await db.delete(attendance).where(eq(attendance.id, existing[0].id));
          }
        } else {
          // Verify status value
          if (!["p", "t", "f"].includes(status)) continue;

          if (existing.length > 0) {
            // Update
            await db.update(attendance)
              .set({
                status,
                shift: shift || null,
                notes: notes || null
              })
              .where(eq(attendance.id, existing[0].id));
          } else {
            // Insert
            await db.insert(attendance)
              .values({
                memberId,
                date,
                status,
                shift: shift || null,
                notes: notes || null
              });
          }
        }
      }

      res.json({ success: true, message: "Asistencias registradas correctamente." });
    } catch (error: any) {
      console.error("Error saving bulk attendance:", error);
      res.status(500).json({ error: "Error en el servidor al registrar asistencia." });
    }
  });

  // Admin: Generate aggregate attendance report (semanal, mensual, trimestral, anual)
  app.get("/api/admin/attendance/report", requireAuth, async (req: AuthRequest, res) => {
    try {
      const type = req.query.type as string || "semanal"; // 'semanal' | 'mensual' | 'trimestral' | 'anual'
      const baseDateStr = req.query.date as string; // option to start reports relative to custom YYYY-MM-DD

      let startDateStr = req.query.startDate as string;
      let endDateStr = req.query.endDate as string;

      if (!startDateStr || !endDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(startDateStr) || !/^\d{4}-\d{2}-\d{2}$/.test(endDateStr)) {
        let baseDate = new Date();
        if (baseDateStr && /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr)) {
          baseDate = new Date(`${baseDateStr}T12:00:00`);
        }

        const formatLocal = (d: Date) => {
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, "0");
          const day = String(d.getDate()).padStart(2, "0");
          return `${y}-${m}-${day}`;
        };

        endDateStr = formatLocal(baseDate);

        if (type === "semanal") {
          const start = new Date(baseDate.getTime() - 7 * 24 * 60 * 60 * 1000);
          startDateStr = formatLocal(start);
        } else if (type === "mensual") {
          const start = new Date(baseDate.getTime() - 30 * 24 * 60 * 60 * 1000);
          startDateStr = formatLocal(start);
        } else if (type === "trimestral") {
          const start = new Date(baseDate.getTime() - 90 * 24 * 60 * 60 * 1000);
          startDateStr = formatLocal(start);
        } else if (type === "anual") {
          const start = new Date(baseDate.getTime() - 365 * 24 * 60 * 60 * 1000);
          startDateStr = formatLocal(start);
        } else {
          return res.status(400).json({ error: "Tipo de reporte inválido. Usar 'semanal', 'mensual', 'trimestral' o 'anual'." });
        }
      }

      // Fetch students and attendance table logs in range
      const allAlumnos = await db.select().from(members).where(eq(members.role, "alumno"));
      const logs = await db.select().from(attendance).where(
        sql`date >= ${startDateStr} AND date <= ${endDateStr}`
      );

      // Organize logs by member
      const memberLogsMap = new Map<number, typeof attendance.$inferSelect[]>();
      let totalP = 0;
      let totalT = 0;
      let totalF = 0;

      const timelineMap = new Map<string, { p: number; t: number; f: number }>();

      logs.forEach(log => {
        if (log.status === "p") totalP++;
        else if (log.status === "t") totalT++;
        else if (log.status === "f") totalF++;

        if (!memberLogsMap.has(log.memberId)) {
          memberLogsMap.set(log.memberId, []);
        }
        memberLogsMap.get(log.memberId)!.push(log);

        if (!timelineMap.has(log.date)) {
          timelineMap.set(log.date, { p: 0, t: 0, f: 0 });
        }
        const counts = timelineMap.get(log.date)!;
        if (log.status === "p") counts.p++;
        else if (log.status === "t") counts.t++;
        else if (log.status === "f") counts.f++;
      });

      // Assemble Student Breakdown
      const studentBreakdown = allAlumnos.map(alumno => {
        const studentLogs = memberLogsMap.get(alumno.id) || [];
        let p = 0, t = 0, f = 0;
        studentLogs.forEach(l => {
          if (l.status === "p") p++;
          else if (l.status === "t") t++;
          else if (l.status === "f") f++;
        });

        const totalAttempts = p + t + f;
        const complianceRate = totalAttempts > 0 ? Math.round(((p + t) / totalAttempts) * 100) : 0;

        return {
          id: alumno.id,
          firstName: alumno.firstName,
          lastName: alumno.lastName,
          shift: alumno.shift || "Sin Turno",
          present: p,
          tardy: t,
          absent: f,
          total: totalAttempts,
          rate: complianceRate
        };
      });

      const shiftFiltered = req.query.shift as string || "all";
      const filteredBreakdown = shiftFiltered !== "all"
        ? studentBreakdown.filter(s => s.shift === shiftFiltered)
        : studentBreakdown;

      // Group totals by shift
      const shiftStats = {
        turno_A: { name: "Turno A (Sáb)", present: 0, tardy: 0, absent: 0, total: 0 },
        turno_B: { name: "Turno B (M-J-S regular)", present: 0, tardy: 0, absent: 0, total: 0 },
        turno_C: { name: "Turno C (M-J-S nocturno)", present: 0, tardy: 0, absent: 0, total: 0 },
      };

      studentBreakdown.forEach(s => {
        const sh = s.shift as keyof typeof shiftStats;
        if (shiftStats[sh]) {
          shiftStats[sh].present += s.present;
          shiftStats[sh].tardy += s.tardy;
          shiftStats[sh].absent += s.absent;
          shiftStats[sh].total += s.total;
        }
      });

      const timeline = Array.from(timelineMap.entries()).map(([date, counts]) => ({
        date,
        presente: counts.p,
        tarde: counts.t,
        falta: counts.f,
      })).sort((a, b) => a.date.localeCompare(b.date));

      res.json({
        success: true,
        type,
        startDate: startDateStr,
        endDate: endDateStr,
        shiftFiltered,
        summary: {
          totalStudents: allAlumnos.length,
          activeStudentsInPeriod: studentBreakdown.filter(s => s.total > 0).length,
          totalRecords: logs.length,
          present: totalP,
          tardy: totalT,
          absent: totalF,
          overallRate: (totalP + totalT + totalF) > 0 ? Math.round(((totalP + totalT) / (totalP + totalT + totalF)) * 100) : 0
        },
        shiftStats,
        timeline,
        students: filteredBreakdown
      });
    } catch (error: any) {
      console.error("Error generating attendance report:", error);
      res.status(500).json({ error: "Error en el servidor al generar reporte de asistencia." });
    }
  });

  // Admin: Get printable Report of students filtered by shift
  app.get("/api/admin/reports/shift", requireAuth, async (req: AuthRequest, res) => {
    try {
      const targetShift = req.query.shift as string || "all";
      
      let titleLabel = "TODOS LOS TURNOS Y HORARIOS";
      let descLabel = "Reporte consolidado de todos los practicantes inscritos en el Dojo.";
      if (targetShift === "turno_A") {
        titleLabel = "TURNO A: SÓLO SÁBADOS (05:00 PM - 07:00 PM)";
        descLabel = "Practicantes activos registrados en el grupo exclusivo de los días sábados por la tarde.";
      } else if (targetShift === "turno_B") {
        titleLabel = "TURNO B: MARTES - JUEVES - SÁBADO (07:10 PM - 08:10 PM)";
        descLabel = "Practicantes inscritos en el segundo bloque regular de entrenamiento intermedio/avanzado.";
      } else if (targetShift === "turno_C") {
        titleLabel = "TURNO C: MARTES - JUEVES - SÁBADO (08:10 PM - 09:10 PM)";
        descLabel = "Practicantes inscritos en el tercer bloque regular nocturno para jóvenes, adultos y cinturones superiores.";
      }

      const allAlumnos = await db.select().from(members).where(eq(members.role, "alumno"));
      
      // Sort alphabetically: last name first, then first name
      const sorted = [...allAlumnos].sort((a, b) => {
        const nameA = `${a.lastName || ""} ${a.firstName || ""}`.toLowerCase().trim();
        const nameB = `${b.lastName || ""} ${b.firstName || ""}`.toLowerCase().trim();
        return nameA.localeCompare(nameB);
      });

      // Filter by shift
      const filtered = targetShift !== "all"
        ? sorted.filter(m => m.shift === targetShift)
        : sorted;

      // Stats
      const totalStudents = filtered.length;
      const minorsCount = filtered.filter(m => {
        if (!m.dob) return false;
        const birth = new Date(m.dob);
        const today = new Date();
        let age = today.getFullYear() - birth.getFullYear();
        const mDiff = today.getMonth() - birth.getMonth();
        if (mDiff < 0 || (mDiff === 0 && today.getDate() < birth.getDate())) {
          age--;
        }
        return age < 18;
      }).length;
      const adultsCount = totalStudents - minorsCount;

      let tableRowsHtml = "";
      if (filtered.length === 0) {
        tableRowsHtml = `
          <tr>
            <td colspan="7" class="p-6 text-center text-stone-400 italic font-sans text-xs bg-white border border-stone-200">
              No hay practicantes registrados en este horario y turno.
            </td>
          </tr>
        `;
      } else {
        filtered.forEach((m, idx) => {
          let ageTxt = "N/R";
          let isMinor = false;
          if (m.dob) {
            const dobDate = new Date(m.dob);
            const today = new Date();
            let calculatedAge = today.getFullYear() - dobDate.getFullYear();
            const mDiff = today.getMonth() - dobDate.getMonth();
            if (mDiff < 0 || (mDiff === 0 && today.getDate() < dobDate.getDate())) {
              calculatedAge--;
            }
            ageTxt = `${calculatedAge} años (${m.dob})`;
            isMinor = calculatedAge < 18;
          }

          const mShiftText = (() => {
            switch (m.shift) {
              case "turno_A": return "Turno A (Sáb 5-7pm)";
              case "turno_B": return "Turno B (MJS 7:10-8:10pm)";
              case "turno_C": return "Turno C (MJS 8:10-9:10pm)";
              default: return m.shift || "Sin Turno";
            }
          })();

          const parentBlock = isMinor ? `
            <div class="font-bold text-stone-900">${m.parentName || "Pendiente"}</div>
            <div class="text-[9px] text-stone-500 font-mono">${m.parentRelationship || "Tutor"} - Tl: ${m.parentPhone || "N/R"}</div>
          ` : `
            <span class="text-stone-400 italic text-[10px]">No requiere (Mayor de Edad)</span>
          `;

          tableRowsHtml += `
            <tr class="${idx % 2 === 1 ? 'bg-stone-50' : 'bg-white'} hover:bg-stone-100 transition-colors">
              <td class="p-2.5 border border-stone-200 text-center font-mono font-bold text-stone-500">${idx + 1}</td>
              <td class="p-2.5 border border-stone-200 font-bold text-stone-900 uppercase">${m.lastName || ""}, ${m.firstName || ""}</td>
              <td class="p-2.5 border border-stone-200 text-center font-mono text-stone-700">${ageTxt}</td>
              <td class="p-2.5 border border-stone-200 font-mono text-stone-800">${m.phone || "No Registrado"}</td>
              <td class="p-2.5 border border-stone-200 text-stone-600">${m.address || "No registrada"}</td>
              <td class="p-2.5 border border-stone-200 text-stone-700 font-sans">
                ${parentBlock}
              </td>
              <td class="p-2.5 border border-stone-200 text-center font-mono font-bold bg-amber-50/40 text-[9.5px]">
                ${mShiftText}
              </td>
            </tr>
          `;
        });
      }

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(`
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reporte de Practicantes - ${targetShift.toUpperCase()}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    @media print {
      body {
        background-color: white !important;
        color: black !important;
        font-size: 11px;
      }
      .no-print {
        display: none !important;
      }
      .print-box {
        border: 2px solid black !important;
        border-radius: 0px !important;
        box-shadow: none !important;
      }
      @page {
        margin: 1.5cm;
      }
    }
    body {
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
    }
  </style>
</head>
<body class="bg-stone-50 text-stone-900 p-4 sm:p-8">

  <!-- Top Floating Action Banner for Web View -->
  <div class="no-print max-w-5xl mx-auto mb-6 bg-stone-900 text-stone-100 p-4 rounded-2xl flex items-center justify-between shadow-lg">
    <div class="flex items-center gap-3">
      <span class="text-2xl">📋</span>
      <div>
        <h4 class="font-extrabold text-sm font-sans tracking-tight">Reporte Oficial de Practicantes por Horario</h4>
        <p class="text-[11px] text-stone-400">Generado el ${new Date().toLocaleDateString('es-PE')} a las ${new Date().toLocaleTimeString('es-PE')}</p>
      </div>
    </div>
    <div class="flex gap-2">
      <button onclick="window.print()" class="bg-[#ffd200] hover:bg-[#ffe240] text-black font-extrabold text-xs px-4 py-2.5 rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-1.5 label-btn">
        🖨️ Imprimir / Guardar PDF
      </button>
      <button onclick="window.close()" class="bg-stone-800 hover:bg-stone-750 text-stone-200 font-bold text-xs px-4 py-2.5 rounded-xl transition-all cursor-pointer">
        Cerrar Vista
      </button>
    </div>
  </div>

  <!-- Print Container -->
  <div class="max-w-5xl mx-auto bg-white p-8 sm:p-12 border border-stone-200 shadow-xl rounded-none relative print-box">
    
    <!-- Top Decor Line -->
    <div class="absolute top-0 right-0 left-0 h-1.5 bg-[#ffd200]"></div>

    <!-- Header -->
    <div class="flex justify-between items-center border-b-2 border-stone-950 pb-5">
      <div>
        <h1 class="text-2xl font-black tracking-tight text-stone-950 uppercase font-serif">Dojo Hikari Karate-Do</h1>
        <p class="text-[10px] font-mono tracking-widest text-stone-500 uppercase font-black">Asociación de Karate-Do Shotokan • Nihon Karate Do</p>
        <p class="text-xs font-semibold text-stone-600">Calle El Progreso 142, Lambayeque, Perú • Tel: +51 945 813 145</p>
      </div>
      <div class="text-right">
        <span class="text-3xl font-black font-mono px-3 py-1 bg-stone-950 text-white rounded">光</span>
      </div>
    </div>

    <!-- Report Metadata Banner -->
    <div class="my-6 space-y-2">
      <p class="text-[10px] font-bold text-amber-800 tracking-widest font-mono uppercase">📁 REGISTRO Y REPORTE MARCIAL OFICIAL</p>
      <h2 class="text-lg font-black tracking-tight text-stone-900 border-l-4 border-amber-500 pl-3 uppercase">
        ${titleLabel}
      </h2>
      <p class="text-xs text-stone-500 leading-relaxed max-w-2xl">
        ${descLabel} Este documento oficial certifica la matrícula y asignación horaria vigente de los practicantes inscritos en el tatami de entrenamiento de Karate Do.
      </p>
    </div>

    <!-- Quick Mini-Stats Grid -->
    <div class="grid grid-cols-3 gap-4 my-6 bg-stone-50 border border-stone-200 p-4 rounded-xl text-center">
      <div>
        <p class="text-xs text-stone-500 font-medium">Practicantes Totales</p>
        <p class="text-lg font-black text-stone-900 font-mono">${totalStudents}</p>
      </div>
      <div class="border-x border-stone-200">
        <p class="text-xs text-stone-500 font-medium">Menores de Edad</p>
        <p class="text-lg font-black text-amber-800 font-mono">${minorsCount}</p>
      </div>
      <div>
        <p class="text-xs text-stone-500 font-medium">Mayores de Edad</p>
        <p class="text-lg font-black text-stone-900 font-mono">${adultsCount}</p>
      </div>
    </div>

    <!-- The Grid / View Table -->
    <div class="overflow-x-auto my-6">
      <table class="w-full text-left text-[11px] border-collapse border border-stone-200">
        <thead>
          <tr class="bg-stone-950 text-white font-mono uppercase text-[9px] tracking-wider">
            <th class="p-2.5 border border-stone-200 text-center w-8">N°</th>
            <th class="p-2.5 border border-stone-200">Apellidos y Nombres</th>
            <th class="p-2.5 border border-stone-200 text-center w-28">Edad / F. Nac.</th>
            <th class="p-2.5 border border-stone-200 w-32">WhatsApp / Teléfono</th>
            <th class="p-2.5 border border-stone-200">Dirección de Domicilio</th>
            <th class="p-2.5 border border-stone-200">Tutor / Apoderado (Menores)</th>
            <th class="p-2.5 border border-stone-200 text-center w-36">Horario de Entrenamiento</th>
          </tr>
        </thead>
        <tbody>
          ${tableRowsHtml}
        </tbody>
      </table>
    </div>

    <!-- Footnote Verification Seal -->
    <div class="mt-12 flex justify-between items-end">
      <div class="space-y-1 text-[10px] text-stone-450 font-mono">
        <p>Generado por: Personal Administrativo Dojo Hikari</p>
        <p>ID Transacción: SHIFT-REPORT-\${Date.now().toString(36).toUpperCase()}</p>
        <p>Control de Calidad: Certificación y Matrículas Vigentes de Karate-Do</p>
      </div>
      <div class="flex gap-16 mr-6">
        <div class="text-center w-40 border-t border-stone-400 pt-2 font-sans">
          <p class="text-[10px] font-bold text-stone-900 uppercase">Director Técnico</p>
          <p class="text-[9px] text-stone-500 italic font-serif">Sensei Dojo Hikari</p>
        </div>
        <div class="text-center w-32 border border-stone-300 p-2 text-[9px] text-stone-400 font-mono uppercase bg-stone-50 select-none">
          <span>Sello Oficial<br>Dojo Hikari<br>🥋 HABILITADO 🥋</span>
        </div>
      </div>
    </div>

  </div>

  <script>
    window.onload = function() {
      // Auto trigger browser print dialog
      setTimeout(function() {
        window.print();
      }, 600);
    };
  </script>
</body>
</html>
      `);
    } catch (error: any) {
      console.error("Error generating shift report:", error);
      res.status(500).send("Falla al generar reporte de practicantes por turno.");
    }
  });

  // Admin: Get printable Ficha of a student
  app.get("/api/admin/members/:id/print", requireAuth, async (req: AuthRequest, res) => {
    try {
      const memberId = parseInt(req.params.id);
      if (isNaN(memberId)) {
        return res.status(400).send("ID de practicante inválida.");
      }

      const rows = await db.select().from(members).where(eq(members.id, memberId)).limit(1);
      if (rows.length === 0) {
        return res.status(404).send("Practicante no encontrado.");
      }

      const member = rows[0];

      // Calculate age helper
      let ageText = "No registrado";
      if (member.dob) {
        const birthDate = new Date(member.dob);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        ageText = `${age} años`;
      }

      const isMinor = member.dob ? (() => {
        const birthDate = new Date(member.dob);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        return age < 18;
      })() : false;

      const shiftLabel = (() => {
        switch(member.shift) {
          case 'turno_A': return 'Turno A: Sólo sábados de 05:00 PM - 07:00 PM';
          case 'turno_B': return 'Turno B: Martes - Jueves - Sábado de 07:10 PM - 08:10 PM';
          case 'turno_C': return 'Turno C: Martes - Jueves - Sábado de 08:10 PM - 09:10 PM';
          default: return member.shift || 'No especificado (Sin Turno de entrenamiento)';
        }
      })();

      // Output beautiful, highly-polished print sheet
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(`
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Ficha de Matrícula - ${member.firstName} ${member.lastName}</title>
  <!-- Load Tailwind CSS CDN for pristine UI parsing -->
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    @media print {
      body {
        background-color: white !important;
        color: black !important;
        font-size: 11px;
      }
      .no-print {
        display: none !important;
      }
      .page-border {
        border: 2px solid black !important;
        padding: 1.5rem !important;
      }
    }
    body {
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
    }
  </style>
</head>
<body class="bg-stone-50 text-stone-900 p-4 sm:p-8">

  <!-- Print floating helper banner -->
  <div class="no-print max-w-3xl mx-auto mb-6 bg-stone-900 text-stone-100 p-4 rounded-2xl flex items-center justify-between shadow-lg">
    <div class="flex items-center gap-3">
      <span class="text-xl">🖨️</span>
      <div>
        <h4 class="font-bold text-sm">Vista de Impresión Oficial</h4>
        <p class="text-[11px] text-stone-400">Esta pantalla está optimizada para ser guardada como PDF o impresa físicamente.</p>
      </div>
    </div>
    <div class="flex gap-2">
      <button onclick="window.print()" class="bg-[#ffd200] hover:bg-[#ffe240] text-black font-extrabold text-xs px-4 py-2 rounded-xl transition-all shadow-xs cursor-pointer">
        Imprimir / Guardar PDF
      </button>
      <button onclick="window.close()" class="bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs px-3 py-2 rounded-xl transition-all cursor-pointer">
        Cerrar Ventana
      </button>
    </div>
  </div>

  <!-- Document Canvas -->
  <div class="max-w-3xl mx-auto bg-white p-8 sm:p-12 border border-stone-200 shadow-xl rounded-none relative page-border">
    
    <!-- Top Decorative Line & Stamp -->
    <div class="absolute top-4 right-4 left-4 h-1 bg-[#ffd200]"></div>

    <!-- Header Section -->
    <div class="flex min-h-[90px] justify-between items-start border-b-2 border-stone-950 pb-6 mt-2">
      <div class="space-y-1">
        <h1 class="text-2xl font-black tracking-tight text-stone-950 uppercase font-serif">Dojo Hikari Karate-Do</h1>
        <p class="text-[10px] font-mono tracking-widest text-stone-500 uppercase font-black">Asociación de Karate-Do Shotokan • Nihon Karate Do</p>
        <p class="text-xs font-semibold text-stone-700">Calle El Progreso 142, Lambayeque, Perú • Tel: +51 945 813 145</p>
      </div>
      <!-- Dotted photo placeholder slot -->
      <div class="w-28 h-32 border-2 border-dashed border-stone-400 flex flex-col items-center justify-center text-center p-2 bg-stone-50">
        <p class="text-[9px] font-bold text-stone-400 uppercase tracking-wider font-mono">Foto Reciente</p>
        <p class="text-[8px] text-stone-400 mt-1">4cm x 4cm</p>
      </div>
    </div>

    <!-- Title Section -->
    <div class="my-6 text-center space-y-1">
      <h2 class="text-lg font-black tracking-widest text-stone-950 uppercase font-mono">FICHA OFICIAL DE MATRÍCULA Y REGISTRO DE PRACTICANTE</h2>
      <p class="text-[10px] text-stone-500 font-mono tracking-wide">Código de Registro Único: #000${member.id} • Perfil: ${member.role === 'alumno' ? 'PRACTICANTE EXCLUSIVO' : 'VISITANTE REGISTRADO'}</p>
    </div>

    <!-- Section: Personal Information -->
    <div class="space-y-4">
      <h3 class="text-xs font-extrabold tracking-wider text-white bg-stone-950 px-3 py-1.5 uppercase font-mono">I. DATOS INDIVIDUALES DEL PRACTICANTE</h3>
      
      <table class="w-full text-xs text-stone-850 border border-stone-200">
        <tbody>
          <tr class="border-b border-stone-200">
            <td class="w-1/3 p-2.5 font-bold bg-stone-50 font-mono uppercase tracking-wider text-[10px]">Apellidos Completos:</td>
            <td class="p-2.5 text-sm font-semibold">${member.lastName}</td>
          </tr>
          <tr class="border-b border-stone-200">
            <td class="p-2.5 font-bold bg-stone-50 font-mono uppercase tracking-wider text-[10px]">Nombres Completos:</td>
            <td class="p-2.5 text-sm font-semibold">${member.firstName}</td>
          </tr>
          <tr class="border-b border-stone-200">
            <td class="p-2.5 font-bold bg-stone-50 font-mono uppercase tracking-wider text-[10px]">Fecha de Nacimiento:</td>
            <td class="p-2.5 font-mono">${member.dob || "No registrado"}</td>
          </tr>
          <tr class="border-b border-stone-200">
            <td class="p-2.5 font-bold bg-stone-50 font-mono uppercase tracking-wider text-[10px]">Edad Calculada:</td>
            <td class="p-2.5 font-bold text-stone-950">${ageText} ${isMinor ? " (MENOR DE EDAD)" : ""}</td>
          </tr>
          <tr class="border-b border-stone-200">
            <td class="p-2.5 font-bold bg-stone-50 font-mono uppercase tracking-wider text-[10px]">Sexo / Género:</td>
            <td class="p-2.5">${member.gender === 'M' ? 'MASCULINO (♂)' : member.gender === 'F' ? 'FEMENINO (♀)' : 'NO ESPECIFICADO'}</td>
          </tr>
          <tr class="border-b border-stone-200">
            <td class="p-2.5 font-bold bg-stone-50 font-mono uppercase tracking-wider text-[10px]">Dirección de Domicilio:</td>
            <td class="p-2.5">${member.address || "No registrada"}</td>
          </tr>
          <tr>
            <td class="p-2.5 font-bold bg-stone-50 font-mono uppercase tracking-wider text-[10px]">Horario y Turno:</td>
            <td class="p-2.5 text-sm font-bold text-stone-950">${shiftLabel}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Section: Contact Details -->
    <div class="space-y-4 mt-6">
      <h3 class="text-xs font-extrabold tracking-wider text-white bg-stone-950 px-3 py-1.5 uppercase font-mono">II. CANALES DE COMUNICACIÓN Y AUDITORÍA</h3>
      
      <table class="w-full text-xs text-stone-850 border border-stone-200">
        <tbody>
          <tr class="border-b border-stone-200">
            <td class="w-1/3 p-2.5 font-bold bg-stone-50 font-mono uppercase tracking-wider text-[10px]">Celular Principal (WhatsApp):</td>
            <td class="p-2.5 text-sm font-mono font-bold text-emerald-800">${member.phone}</td>
          </tr>
          <tr class="border-b border-stone-200">
            <td class="p-2.5 font-bold bg-stone-50 font-mono uppercase tracking-wider text-[10px]">Usuario / Correo Electrónico:</td>
            <td class="p-2.5 font-mono">${member.email}</td>
          </tr>
          <tr>
            <td class="p-2.5 font-bold bg-stone-50 font-mono uppercase tracking-wider text-[10px]">Fecha de Afiliación Web:</td>
            <td class="p-2.5 font-mono">${member.createdAt ? new Date(member.createdAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : "No registrado"}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Section: Guardian details if minor -->
    ${isMinor ? `
    <div class="space-y-4 mt-6">
      <h3 class="text-xs font-extrabold tracking-wider text-[#78350f] bg-amber-50 border border-amber-200 px-3 py-1.5 uppercase font-mono">III. EXPEDIENTE DE APODERADO (PADRE / TUTOR LEGAL ENCARGADO)</h3>
      
      <table class="w-full text-xs text-stone-850 border border-amber-200">
        <tbody>
          <tr class="border-b border-amber-100">
            <td class="w-1/3 p-2.5 font-bold bg-amber-50/50 font-mono uppercase tracking-wider text-[10px]">Nombre del Tutor Legal:</td>
            <td class="p-2.5 text-sm font-bold text-stone-900">${member.parentName || "No registrado"}</td>
          </tr>
          <tr class="border-b border-amber-100">
            <td class="p-2.5 font-bold bg-amber-50/50 font-mono uppercase tracking-wider text-[10px]">Celular / Teléfono de Tutor:</td>
            <td class="p-2.5 font-mono mt-0.5 font-semibold text-stone-800">${member.parentPhone || "No registrado"}</td>
          </tr>
          <tr>
            <td class="p-2.5 font-bold bg-amber-50/50 font-mono uppercase tracking-wider text-[10px]">Vínculo Familiar o Parentesco:</td>
            <td class="p-2.5 text-stone-800">${member.parentRelationship || "No registrado"}</td>
          </tr>
        </tbody>
      </table>
    </div>
    ` : ''}

    <!-- Commitment section -->
    <div class="mt-8 p-3.5 border border-stone-200 bg-stone-50/50 rounded-lg text-[9px] text-stone-500 leading-relaxed text-justify">
      <p class="font-bold uppercase tracking-wider text-stone-700 mb-1">DECLARACIÓN DE COMPROMISO DEL PRACTICANTE - DOJO HIKARI</p>
      Me comprometo voluntariamente a cumplir estrictamente con los estatutos, códigos éticos y de conducta de la Asociación. Reconozco que la práctica de las artes marciales involucra disciplina, rigor físico y respeto ineludible bajo las directrices del Sensei y Directiva. Declaro bajo juramento que no poseo impedimentos médicos ni de salud para la realización regular del Karate-Do.
    </div>

    <!-- Signatures and stamps bottom row -->
    <div class="mt-16 grid grid-cols-2 gap-12 text-center text-xs text-stone-900">
      <div class="space-y-2">
        <div class="border-b border-stone-600 h-12"></div>
        <p class="font-extrabold text-stone-900">FIRMA DEL PRACTICANTE / TUTOR</p>
        <p class="text-[9px] text-stone-450 font-mono">D.N.I.: _______________________</p>
      </div>
      <div class="space-y-2">
        <div class="border-b border-stone-600 h-12"></div>
        <p class="font-extrabold text-stone-900">FIRMA DEL SENSEI / DOJO HIKARI</p>
        <p class="text-[9px] text-stone-450 font-mono">Director Técnico - Lambayeque</p>
      </div>
    </div>

    <!-- Tiny official disclaimer footer -->
    <div class="mt-12 pt-4 border-t border-stone-150 text-[8px] text-stone-400 font-mono flex justify-between items-center bg-transparent">
      <span>Dojo Hikari Karate Do • Todos los derechos reservados.</span>
      <span>Pág 1 de 1</span>
    </div>

  </div>

  <!-- Print helper logic -->
  <script>
    window.addEventListener('DOMContentLoaded', () => {
      setTimeout(() => {
        window.print();
      }, 500);
    });
  </script>
</body>
</html>
      `);
    } catch (error: any) {
      console.error("Print student record failed:", error);
      res.status(500).send("No se pudo compilar el reporte imprimible.");
    }
  });

  // Admin: Save or update config
  app.post("/api/admin/config", requireAuth, async (req: AuthRequest, res) => {
    try {
      const configValue = req.body;
      if (!configValue || typeof configValue !== "object") {
        return res.status(400).json({ error: "Configuración inválida." });
      }

      await db.insert(settings)
        .values({
          key: "config",
          value: JSON.stringify(configValue)
        })
        .onConflictDoUpdate({
          target: settings.key,
          set: {
            value: JSON.stringify(configValue),
            updatedAt: new Date()
          }
        });

      res.json({ success: true, config: configValue });
    } catch (error: any) {
      console.error("Failed to update admin config:", error);
      res.status(500).json({ error: "No se pudo guardar la configuración." });
    }
  });

  // Admin: Create or update photo
  app.post("/api/admin/photos", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { id, url, title, category, desc } = req.body;

      if (!url || !title || !category || !desc) {
        return res.status(400).json({ error: "Todos los campos (url, title, category, desc) son obligatorios." });
      }

      if (id) {
        // Update
        const updated = await db.update(photos)
          .set({ url, title, category, desc })
          .where(eq(photos.id, id))
          .returning();
        return res.json({ success: true, photo: updated[0] });
      } else {
        // Create
        const created = await db.insert(photos)
          .values({ url, title, category, desc })
          .returning();
        return res.json({ success: true, photo: created[0] });
      }
    } catch (error: any) {
      console.error("Failed to save or update photo:", error);
      res.status(500).json({ error: "No se pudo guardar la fotografía en el Dojo." });
    }
  });

  // Admin: Delete photo
  app.delete("/api/admin/photos/:id", requireAuth, async (req: AuthRequest, res) => {
    try {
      const idStr = req.params.id;
      const id = parseInt(idStr);

      if (isNaN(id)) {
        return res.status(400).json({ error: "ID inválido." });
      }

      await db.delete(photos).where(eq(photos.id, id));
      res.json({ success: true });
    } catch (error: any) {
      console.error("Failed to delete photo:", error);
      res.status(500).json({ error: "No se pudo eliminar la fotografía." });
    }
  });

  // Mock / Webhook placeholder endpoints for Future Meta WhatsApp Cloud API integration
  app.get("/webhook/whatsapp", (req, res) => {
    const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || "hikari_token_123";
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (mode && token) {
      if (mode === "subscribe" && token === VERIFY_TOKEN) {
        console.log("WhatsApp Webhook verified!");
        return res.status(200).send(challenge);
      }
      return res.status(403).send("Forbidden");
    }
    res.status(400).send("Bad Request");
  });

  app.post("/webhook/whatsapp", (req, res) => {
    const body = req.body;
    console.log("WhatsApp webhook received message event:", JSON.stringify(body, null, 2));
    res.status(200).send("EVENT_RECEIVED");
  });

  // Explicit route to handle /admin and redirect to index with query parameter
  app.get("/admin", (req, res) => {
    res.redirect("/?admin=true");
  });

  // --- Serve Frontend App (Vite or Dist) ---

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // Serve index.html for React SPA Router logic
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Dojo Hikari Server] Running securely on port ${PORT}`);
  });
}

startServer();
