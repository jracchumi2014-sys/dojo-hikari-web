import React, { useState } from "react";
import { User, Phone, Mail, Lock, UserPlus, LogIn, RotateCw } from "lucide-react";

interface MemberAuthProps {
  onAuthSuccess: (member: {
    id: number;
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
  }) => void;
}

export default function MemberAuth({ onAuthSuccess }: MemberAuthProps) {
  const [authMode, setAuthMode] = useState<"login" | "register" | "recover">("login");
  const [recoveryPhase, setRecoveryPhase] = useState<1 | 2>(1);

  // Recovery Phase 1 states
  const [recoverPhone, setRecoverPhone] = useState("");
  const [recoverEmail, setRecoverEmail] = useState("");
  const [recoverDob, setRecoverDob] = useState("");
  const [recoverParentPhone, setRecoverParentPhone] = useState("");
  const [dynamicIsMinor, setDynamicIsMinor] = useState(false);

  // Recovery Phase 2 states
  const [recoverCode, setRecoverCode] = useState("");
  const [recoverNewPassword, setRecoverNewPassword] = useState("");
  const [recoverConfirmPassword, setRecoverConfirmPassword] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [debugOtp, setDebugOtp] = useState<string | undefined>(undefined);

  // Login form states
  const [loginPhone, setLoginPhone] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register form states
  const [regLastName, setRegLastName] = useState("");
  const [regFirstName, setRegFirstName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");

  // UI state
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleDobChange = (dobStr: string) => {
    setRecoverDob(dobStr);
    if (!dobStr) {
      setDynamicIsMinor(false);
      return;
    }
    const birthDate = new Date(dobStr);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    setDynamicIsMinor(age < 18);
  };

  const handleRecoverStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoverPhone || !recoverEmail || !recoverDob) {
      setErrorMessage("Por favor, rellene todos los campos obligatorios.");
      return;
    }
    if (dynamicIsMinor && !recoverParentPhone) {
      setErrorMessage("Por razones de máxima seguridad para menores de edad, es obligatorio validar el celular del apoderado.");
      return;
    }

    setLoading(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const response = await fetch("/api/members/recover/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: recoverPhone.trim(),
          email: recoverEmail.trim(),
          dob: recoverDob.trim(),
          parentPhone: recoverParentPhone.trim() || undefined,
        }),
      });

      let data: any = {};
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        try {
          data = await response.json();
        } catch (jsonErr) {
          console.error("JSON parse error:", jsonErr);
          throw new Error("El sistema de accesos del Dojo está iniciando o experimenta dificultades de conexión. Por favor, intente de nuevo en unos segundos. ¡Oss!");
        }
      } else {
        throw new Error("El sistema de accesos del Dojo está iniciando o experimenta dificultades de conexión. Por favor, intente de nuevo en unos segundos. ¡Oss!");
      }

      if (!response.ok) {
        throw new Error(data.error || "Los datos de verificación son incorrectos.");
      }

      setMaskedEmail(data.emailMasked || "");
      setDebugOtp(data.debugOtp);
      setSuccessMessage("Verificación exitosa. Código de seguridad solicitado de forma segura.");
      setRecoveryPhase(2);
    } catch (err: any) {
      setErrorMessage(err.message || "Error al solicitar el código de recuperación.");
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverStep2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoverCode || !recoverNewPassword || !recoverConfirmPassword) {
      setErrorMessage("Por favor, complete todos los campos de seguridad.");
      return;
    }
    if (recoverNewPassword.length < 6) {
      setErrorMessage("La nueva contraseña debe tener un mínimo de 6 caracteres.");
      return;
    }
    if (recoverNewPassword !== recoverConfirmPassword) {
      setErrorMessage("Las contraseñas ingresadas no coinciden.");
      return;
    }

    setLoading(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const response = await fetch("/api/members/recover/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: recoverPhone.trim(),
          code: recoverCode.trim(),
          newPassword: recoverNewPassword,
        }),
      });

      let data: any = {};
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        try {
          data = await response.json();
        } catch (jsonErr) {
          console.error("JSON parse error:", jsonErr);
          throw new Error("El sistema de accesos del Dojo está iniciando o experimenta dificultades de conexión. Por favor, intente de nuevo en unos segundos. ¡Oss!");
        }
      } else {
        throw new Error("El sistema de accesos del Dojo está iniciando o experimenta dificultades de conexión. Por favor, intente de nuevo en unos segundos. ¡Oss!");
      }

      if (!response.ok) {
        throw new Error(data.error || "No se pudo restablecer la contraseña.");
      }

      setSuccessMessage(data.message || "¡Contraseña restablecida exitosamente!");
      setTimeout(() => {
        setAuthMode("login");
        setRecoveryPhase(1);
        setRecoverPhone("");
        setRecoverEmail("");
        setRecoverDob("");
        setRecoverParentPhone("");
        setRecoverCode("");
        setRecoverNewPassword("");
        setRecoverConfirmPassword("");
        setErrorMessage("");
        setSuccessMessage("");
      }, 3000);
    } catch (err: any) {
      setErrorMessage(err.message || "Error al intentar restablecer la contraseña.");
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginPhone || !loginPassword) {
      setErrorMessage("Por favor, rellene todos los campos.");
      return;
    }

    setLoading(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const response = await fetch("/api/members/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: loginPhone.trim(),
          password: loginPassword,
        }),
      });

      let data: any = {};
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        try {
          data = await response.json();
        } catch (jsonErr) {
          console.error("JSON parse error:", jsonErr);
          throw new Error("El sistema de accesos del Dojo está iniciando o experimenta dificultades de conexión. Por favor, intente de nuevo en unos segundos. ¡Oss!");
        }
      } else {
        const text = await response.text();
        console.warn("Non-JSON login response received:", text.substring(0, 150));
        throw new Error("El sistema de accesos del Dojo está iniciando o experimenta dificultades de conexión. Por favor, intente de nuevo en unos segundos. ¡Oss!");
      }

      if (!response.ok) {
        throw new Error(data.error || "Error al iniciar sesión.");
      }

      setSuccessMessage("¡Bienvenido al Dojo Hikari!");
      setTimeout(() => {
        onAuthSuccess(data.member);
      }, 800);
    } catch (err: any) {
      setErrorMessage(err.message || "Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regLastName || !regFirstName || !regPhone || !regEmail || !regPassword) {
      setErrorMessage("Por favor, rellene todos los campos obligatorios.");
      return;
    }

    if (regPassword.length < 6) {
      setErrorMessage("La contraseña debe tener un mínimo de 6 caracteres.");
      return;
    }

    setLoading(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const response = await fetch("/api/members/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lastName: regLastName.trim(),
          firstName: regFirstName.trim(),
          phone: regPhone.trim(),
          email: regEmail.trim(),
          password: regPassword,
        }),
      });

      let data: any = {};
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        try {
          data = await response.json();
        } catch (jsonErr) {
          console.error("JSON parse error:", jsonErr);
          throw new Error("El sistema de accesos del Dojo está iniciando o experimenta dificultades de conexión. Por favor, intente de nuevo en unos segundos. ¡Oss!");
        }
      } else {
        const text = await response.text();
        console.warn("Non-JSON register response received:", text.substring(0, 150));
        throw new Error("El sistema de accesos del Dojo está iniciando o experimenta dificultades de conexión. Por favor, intente de nuevo en unos segundos. ¡Oss!");
      }

      if (!response.ok) {
        throw new Error(data.error || "Error al registrarse.");
      }

      setSuccessMessage("¡Registro exitoso! Iniciando sesión automáticamente...");
      setTimeout(() => {
        onAuthSuccess(data.member);
      }, 1000);
    } catch (err: any) {
      setErrorMessage(err.message || "Ocurrió un error al intentar crear la cuenta.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07080a] text-white flex items-center justify-center p-6 relative overflow-hidden">
      {/* Dynamic ambient blur background */}
      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-[#ffd200]/5 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-[#00e5ff]/5 rounded-full blur-3xl pointer-events-none"></div>

      {/* Main card box with custom yellow/gold outline and cyan corners */}
      <div className="bg-[#131417]/95 max-w-md w-full border border-[#ffd200]/80 rounded-3xl p-8 backdrop-blur-md shadow-[0_0_30px_rgba(255,210,0,0.15)] relative m-4 transition-all duration-300">
        
        {/* Neon Cyan bright corners */}
        <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-[#00e5ff] rounded-tl-3xl"></div>
        <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-[#00e5ff] rounded-tr-3xl"></div>
        <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-[#00e5ff] rounded-bl-3xl"></div>
        <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-[#00e5ff] rounded-br-3xl"></div>

        {/* Kanji Logo & Brand Header */}
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-[#ffd200]/10 border-2 border-[#ffd200] rounded-2xl flex items-center justify-center font-black text-3xl mx-auto text-[#ffd200] shadow-[0_0_20px_rgba(255,210,0,0.4)] mb-4 animate-pulse">
            光
          </div>
          <h2 className="text-2xl font-black tracking-tight text-white uppercase select-none">
            Karate Do Hikari
          </h2>
          <p className="text-sm font-semibold tracking-wide text-[#00e5ff] mt-1 italic">
            {authMode === "login" ? "Bienvenido" : "El camino de la mano vacía"}
          </p>
        </div>

        {/* Dynamic Alerts */}
        {errorMessage && (
          <div className="mb-5 p-3 rounded-xl bg-red-950/40 border border-red-900/60 text-red-200 text-xs font-semibold text-center leading-relaxed">
            {errorMessage}
          </div>
        )}
        {successMessage && (
          <div className="mb-5 p-3 rounded-xl bg-emerald-950/40 border border-emerald-900/60 text-emerald-200 text-xs font-semibold text-center leading-relaxed">
            {successMessage}
          </div>
        )}

        {/* MODE: LOGIN FORM */}
        {authMode === "login" ? (
          <form onSubmit={handleLoginSubmit} className="space-y-5">
            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-2 font-mono uppercase tracking-wide">
                <User className="w-4 h-4 text-[#ffd200]" />
                <span>Celular o Usuario de Acceso *</span>
              </label>
              <input
                type="text"
                value={loginPhone}
                onChange={(e) => setLoginPhone(e.target.value)}
                placeholder="Ej: 987654321 o usuario123"
                required
                disabled={loading}
                className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-4 py-3 text-sm text-white placeholder:text-stone-500 transition-colors"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-2 font-mono uppercase tracking-wide">
                <Lock className="w-4 h-4 text-[#ffd200]" />
                <span>Contraseña *</span>
              </label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Ingrese su contraseña"
                required
                disabled={loading}
                className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-4 py-3 text-sm text-white placeholder:text-stone-500 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2.5 bg-[#ffd200] hover:bg-[#ffbe00] disabled:bg-[#1a1c20] disabled:text-stone-600 text-black font-black text-sm uppercase py-3.5 px-6 rounded-xl transition-all duration-300 shadow-md shadow-amber-950/20 active:scale-98 cursor-pointer hover:shadow-[0_0_15px_rgba(255,210,0,0.35)] mt-6"
            >
              {loading ? (
                <RotateCw className="w-4 h-4 text-black animate-spin" />
              ) : (
                <LogIn className="w-4 h-4 text-black" />
              )}
              <span>Iniciar Sesión</span>
            </button>

            <div className="flex flex-col gap-3.5 text-center mt-6">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setAuthMode("recover");
                  setRecoveryPhase(1);
                  setErrorMessage("");
                  setSuccessMessage("");
                }}
                className="text-xs font-bold text-amber-400 hover:text-amber-300 hover:underline cursor-pointer focus:outline-none transition-colors"
              >
                ¿Olvidaste tu contraseña? Recupérala con Seguridad Máxima 🔒
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setAuthMode("register");
                  setErrorMessage("");
                  setSuccessMessage("");
                }}
                className="text-xs sm:text-sm font-semibold text-[#00e5ff] hover:underline cursor-pointer focus:outline-none"
              >
                ¿No tienes cuenta? Regístrate aquí
              </button>
            </div>
          </form>
        ) : authMode === "register" ? (
          /* MODE: REGISTER FORM */
          <form onSubmit={handleRegisterSubmit} className="space-y-4">
            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-1.5 font-mono uppercase tracking-wide">
                <User className="w-3.5 h-3.5 text-[#ffd200]" />
                <span>Apellidos *</span>
              </label>
              <input
                type="text"
                value={regLastName}
                onChange={(e) => setRegLastName(e.target.value)}
                placeholder="Ingrese sus apellidos"
                required
                disabled={loading}
                className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 transition-colors"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-1.5 font-mono uppercase tracking-wide">
                <User className="w-3.5 h-3.5 text-[#ffd200]" />
                <span>Nombres *</span>
              </label>
              <input
                type="text"
                value={regFirstName}
                onChange={(e) => setRegFirstName(e.target.value)}
                placeholder="Ingrese sus nombres"
                required
                disabled={loading}
                className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 transition-colors"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-1.5 font-mono uppercase tracking-wide">
                <Phone className="w-3.5 h-3.5 text-[#ffd200]" />
                <span>Número de Celular *</span>
              </label>
              <input
                type="tel"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="Ej: 987654321"
                required
                disabled={loading}
                className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 transition-colors"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-1.5 font-mono uppercase tracking-wide">
                <Mail className="w-3.5 h-3.5 text-[#ffd200]" />
                <span>Correo Electrónico *</span>
              </label>
              <input
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="ejemplo@correo.com"
                required
                disabled={loading}
                className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 transition-colors"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-1.5 font-mono uppercase tracking-wide">
                <Lock className="w-3.5 h-3.5 text-[#ffd200]" />
                <span>Contraseña *</span>
              </label>
              <input
                type="password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                required
                disabled={loading}
                className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2.5 bg-[#ffd200] hover:bg-[#ffbe00] disabled:bg-[#1a1c20] disabled:text-stone-600 text-black font-black text-sm uppercase py-3.5 px-6 rounded-xl transition-all duration-300 shadow-md shadow-amber-950/20 active:scale-98 cursor-pointer hover:shadow-[0_0_15px_rgba(255,210,0,0.35)] mt-5"
            >
              {loading ? (
                <RotateCw className="w-4 h-4 text-black animate-spin" />
              ) : (
                <UserPlus className="w-4 h-4 text-black" />
              )}
              <span>Registrarse</span>
            </button>

            <div className="text-center mt-5">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setAuthMode("login");
                  setErrorMessage("");
                  setSuccessMessage("");
                }}
                className="text-xs sm:text-sm font-semibold text-[#00e5ff] hover:underline cursor-pointer focus:outline-none"
              >
                ¿Ya tienes cuenta? Inicia sesión
              </button>
            </div>
          </form>
        ) : (
          /* MODE: RECOVER / FORGOT PASSWORD */
          <div className="space-y-4">
            <div className="bg-amber-500/10 border border-amber-500/30 p-3 rounded-2xl mb-4 text-center">
              <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider flex items-center justify-center gap-1.5">
                🔒 Control de Seguridad Máxima
              </span>
              <p className="text-[11px] text-stone-300 mt-1 leading-relaxed">
                El sistema Hikari valida de forma cruzada tus coordenadas de identidad para proteger tu ficha de entrenamiento contra suplantación o accesos no autorizados.
              </p>
            </div>

            {recoveryPhase === 1 ? (
              <form onSubmit={handleRecoverStep1Submit} className="space-y-4">
                <div className="text-sm font-extrabold text-stone-200 border-b border-stone-800 pb-2 mb-2 flex items-center justify-between">
                  <span>Fase 1: Validación de Ficha</span>
                  <span className="text-[10px] font-mono font-bold bg-[#ffd200]/20 text-[#ffd200] px-2.5 py-0.5 rounded-full border border-[#ffd200]/30 animate-pulse">Paso 1 de 2</span>
                </div>

                <div>
                  <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-1.5 font-mono uppercase tracking-wide">
                    <Phone className="w-3.5 h-3.5 text-[#ffd200]" />
                    <span>Celular o Usuario Registrado *</span>
                  </label>
                  <input
                    type="text"
                    value={recoverPhone}
                    onChange={(e) => setRecoverPhone(e.target.value)}
                    placeholder="Ej: 987654321"
                    required
                    disabled={loading}
                    className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-1.5 font-mono uppercase tracking-wide">
                    <Mail className="w-3.5 h-3.5 text-[#ffd200]" />
                    <span>Correo Electrónico Registrado *</span>
                  </label>
                  <input
                    type="email"
                    value={recoverEmail}
                    onChange={(e) => setRecoverEmail(e.target.value)}
                    placeholder="ejemplo@correo.com"
                    required
                    disabled={loading}
                    className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-1.5 font-mono uppercase tracking-wide">
                    <span>📅 Fecha de Nacimiento del Practicante *</span>
                  </label>
                  <input
                    type="date"
                    value={recoverDob}
                    onChange={(e) => handleDobChange(e.target.value)}
                    required
                    disabled={loading}
                    className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white transition-colors"
                  />
                </div>

                {dynamicIsMinor && (
                  <div className="p-3 bg-red-950/20 border border-red-900/40 rounded-xl space-y-3">
                    <span className="text-[10px] font-black uppercase text-red-400 tracking-wider block">
                      ⚠️ Validación Obligatoria de Apoderado
                    </span>
                    <p className="text-[11px] text-stone-300 leading-normal">
                      Hemos detectado que esta cuenta pertenece a un practicante menor de edad. Para continuar, es mandatorio validar el celular registrado de su padre, madre o tutor.
                    </p>
                    <div>
                      <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-1.5 font-mono uppercase tracking-wide">
                        <Phone className="w-3.5 h-3.5 text-[#ffd200]" />
                        <span>Celular del Apoderado *</span>
                      </label>
                      <input
                        type="tel"
                        value={recoverParentPhone}
                        onChange={(e) => setRecoverParentPhone(e.target.value)}
                        placeholder="Ej: 999888777"
                        required={dynamicIsMinor}
                        disabled={loading}
                        className="w-full bg-[#131417] border border-red-900/60 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-600 transition-colors"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2.5 bg-[#ffd200] hover:bg-[#ffbe00] disabled:bg-[#1a1c20] disabled:text-stone-600 text-black font-black text-sm uppercase py-3.5 px-6 rounded-xl transition-all duration-300 shadow-md cursor-pointer mt-5"
                >
                  {loading ? (
                    <RotateCw className="w-4 h-4 text-black animate-spin" />
                  ) : (
                    <span>Solicitar Código de Desafío</span>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRecoverStep2Submit} className="space-y-4">
                <div className="text-sm font-extrabold text-stone-200 border-b border-stone-800 pb-2 mb-2 flex items-center justify-between">
                  <span>Fase 2: Reto de Seguridad</span>
                  <span className="text-[10px] font-mono font-bold bg-[#00e5ff]/20 text-[#00e5ff] px-2.5 py-0.5 rounded-full border border-[#00e5ff]/30 animate-pulse">Paso 2 de 2</span>
                </div>

                <div className="p-3 bg-[#00e5ff]/5 border border-[#00e5ff]/25 rounded-xl">
                  <p className="text-[11px] text-stone-300 leading-normal">
                    Se ha generado tu código de seguridad del Dojo. Por favor revisa el correo: <strong className="text-[#00e5ff]">{maskedEmail}</strong>.
                  </p>
                  
                  {debugOtp && (
                    <div className="mt-2.5 p-2 bg-[#ffd200]/10 border border-[#ffd200]/30 rounded-lg text-center animate-bounce">
                      <span className="text-[9px] font-mono text-stone-400 block uppercase">Código de desarrollo (Simulación)</span>
                      <strong className="text-sm font-black text-[#ffd200] tracking-widest">{debugOtp}</strong>
                    </div>
                  )}
                </div>

                <div>
                  <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-1.5 font-mono uppercase tracking-wide">
                    <span>🔒 Ingrese Código de Seguridad (6 Dígitos) *</span>
                  </label>
                  <input
                    type="text"
                    value={recoverCode}
                    onChange={(e) => setRecoverCode(e.target.value)}
                    placeholder="Ej: 123456"
                    required
                    maxLength={6}
                    disabled={loading}
                    className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-center text-lg font-black tracking-widest text-[#00e5ff] placeholder:text-stone-600 transition-colors"
                  />
                  <p className="text-[10px] text-stone-500 mt-1">El código vencerá en 10 minutos. Límite: 3 intentos antes de bloqueo.</p>
                </div>

                <div>
                  <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-1.5 font-mono uppercase tracking-wide">
                    <Lock className="w-3.5 h-3.5 text-[#ffd200]" />
                    <span>Nueva Contraseña *</span>
                  </label>
                  <input
                    type="password"
                    value={recoverNewPassword}
                    onChange={(e) => setRecoverNewPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    required
                    disabled={loading}
                    className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-xs font-bold text-stone-200 mb-1.5 font-mono uppercase tracking-wide">
                    <Lock className="w-3.5 h-3.5 text-[#ffd200]" />
                    <span>Confirmar Nueva Contraseña *</span>
                  </label>
                  <input
                    type="password"
                    value={recoverConfirmPassword}
                    onChange={(e) => setRecoverConfirmPassword(e.target.value)}
                    placeholder="Repita la nueva contraseña"
                    required
                    disabled={loading}
                    className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2.5 bg-[#ffd200] hover:bg-[#ffbe00] disabled:bg-[#1a1c20] disabled:text-stone-600 text-black font-black text-sm uppercase py-3.5 px-6 rounded-xl transition-all duration-300 shadow-md cursor-pointer mt-5"
                >
                  {loading ? (
                    <RotateCw className="w-4 h-4 text-black animate-spin" />
                  ) : (
                    <span>Reestablecer Contraseña de Acceso</span>
                  )}
                </button>
              </form>
            )}

            <div className="text-center mt-5">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setAuthMode("login");
                  setRecoveryPhase(1);
                  setErrorMessage("");
                  setSuccessMessage("");
                }}
                className="text-xs sm:text-sm font-semibold text-[#00e5ff] hover:underline cursor-pointer focus:outline-none"
              >
                Volver al Inicio de Sesión
              </button>
            </div>
          </div>
        )}

        <div className="text-center text-[10px] text-stone-400 mt-6 font-mono">
          * Todos los campos son obligatorios
        </div>
      </div>
    </div>
  );
}
