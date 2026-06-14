import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ShieldAlert,
  Calendar,
  MessageSquare,
  Award,
  BookOpen,
  MapPin,
  Clock,
  Phone,
  Mail,
  Send,
  Sparkles,
  ArrowRight,
  Menu,
  X,
  Lock,
  Compass,
  CheckCircle,
  HelpCircle,
  RotateCw,
  LogOut,
  Camera,
  Maximize2
} from "lucide-react";
import Chatbot from "./components/Chatbot.tsx";
import Dashboard from "./components/Dashboard.tsx";
import MemberAuth from "./components/MemberAuth.tsx";
import chatbotConfig from "./chatbot-config.json";

// Realistic photography showcase representing a traditional martial arts dojo
const dojoPhotos = [
  {
    id: 1,
    url: "https://images.unsplash.com/photo-1555597673-b21d5c935865?auto=format&fit=crop&q=80&w=800",
    title: "Nuestro Tatami Oficial",
    category: "sede",
    desc: "Tatami amortiguado según normas oficiales para un entrenamiento seguro de niños y adultos."
  },
  {
    id: 2,
    url: "https://images.unsplash.com/photo-1549417229-aa67d3263c09?auto=format&fit=crop&q=80&w=800",
    title: "Enfoque y Concentración",
    category: "clases",
    desc: "Trabajando técnicas fundamentales (Kihon) y el desarrollo mental."
  },
  {
    id: 3,
    url: "https://images.unsplash.com/photo-1517438476312-12d7997972de?auto=format&fit=crop&q=80&w=800",
    title: "Karate Kids en Acción",
    category: "clases",
    desc: "Niños aprendiendo disciplina y diversión sana en nuestro tatami."
  },
  {
    id: 4,
    url: "https://images.unsplash.com/photo-1583969430154-150577be2eb1?auto=format&fit=crop&q=80&w=800",
    title: "Técnica y Potencia (Kime)",
    category: "clases",
    desc: "Explicación biomecánica detallada a cargo de nuestro Dojo."
  },
  {
    id: 5,
    url: "https://images.unsplash.com/photo-1615117962719-9b162bf7f6d4?auto=format&fit=crop&q=80&w=800",
    title: "Exámenes de Grado",
    category: "graduaciones",
    desc: "Pruebas rigurosas de ascenso de nivel donde el esfuerzo rinde frutos con un nuevo honor."
  },
  {
    id: 6,
    url: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&q=80&w=800",
    title: "Área de Acondicionamiento",
    category: "sede",
    desc: "Sección complementaria equipada para entrenamientos funcionales."
  }
];

export default function App() {
  const [currentView, setCurrentView] = useState<"landing" | "dashboard">("landing");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePhotoCategory, setActivePhotoCategory] = useState<"todos" | "clases" | "graduaciones" | "sede">("todos");
  const [lightboxPhoto, setLightboxPhoto] = useState<any | null>(null);

  const [dynamicPhotos, setDynamicPhotos] = useState<any[]>([]);
  const [birthdaysList, setBirthdaysList] = useState<any[]>([]);
  const [dynamicConfig, setDynamicConfig] = useState<{
    kidsAge: string;
    kidsSchedule: string;
    teensSchedule: string;
    adultsSchedule: string;
    birthdayMessage?: string;
  }>({
    kidsAge: "7 años",
    kidsSchedule: "Lunes, Miércoles y Viernes de 4:00 PM a 5:15 PM",
    teensSchedule: "Lunes, Miércoles y Viernes de 5:30 PM a 7:00 PM",
    adultsSchedule: "Martes, Jueves de 7:30 PM a 9:00 PM y Sábados de 10:00 AM a 11:30 AM",
    birthdayMessage: ""
  });

  // General member/visitor login state
  const [currentUserMember, setCurrentUserMember] = useState<{
    id: number;
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
    dob?: string | null;
    gender?: string | null;
    address?: string | null;
    parentName?: string | null;
    parentPhone?: string | null;
    parentRelationship?: string | null;
    role?: string | null;
  } | null>(() => {
    const saved = localStorage.getItem("dojo_member_session");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  // Handle URL parameters to access Backend administrative dashboard securely and fetch public information
  React.useEffect(() => {
    const detectView = () => {
      const path = window.location.pathname;
      const search = window.location.search;
      const hash = window.location.hash;
      if (path === "/admin" || search.includes("admin") || hash.includes("admin")) {
        setCurrentView("dashboard");
      }
    };
    detectView();
    window.addEventListener("hashchange", detectView);

    // Fetch dynamic photos
    fetch("/api/public/photos")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.photos) {
          setDynamicPhotos(data.photos);
        }
      })
      .catch((err) => console.error("Error loading photos:", err));

     // Fetch dynamic config
     fetch(`/api/public/config?t=${Date.now()}`)
       .then((res) => res.json())
       .then((data) => {
         if (data.success && data.config) {
           setDynamicConfig(data.config);
         }
       })
       .catch((err) => console.error("Error loading dynamic config:", err));

    // Fetch dynamic birthdays
    fetch("/api/public/birthdays")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.birthdays) {
          setBirthdaysList(data.birthdays);
        }
      })
      .catch((err) => console.error("Error loading birthdays:", err));

    return () => window.removeEventListener("hashchange", detectView);
  }, []);

  const handleMemberLogout = () => {
    localStorage.removeItem("dojo_member_session");
    setCurrentUserMember(null);
  };

  // General contact form state
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [submittingInquiry, setSubmittingInquiry] = useState(false);
  const [successBanner, setSuccessBanner] = useState("");
  const [errorBanner, setErrorBanner] = useState("");

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName || !contactEmail || !contactMessage) return;

    setSubmittingInquiry(true);
    setSuccessBanner("");
    setErrorBanner("");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: contactName,
          email: contactEmail,
          phone: contactPhone || null,
          message: contactMessage,
        }),
      });

      if (!response.ok) {
        throw new Error("API response error: " + response.status);
      }

      setSuccessBanner(`¡Oss, ${contactName}! Mensaje enviado con éxito. El Sensei responderá a tu correo o número de celular lo antes posible.`);
      setContactName("");
      setContactEmail("");
      setContactPhone("");
      setContactMessage("");
    } catch (err) {
      console.error(err);
      setErrorBanner("Ocurrió un contratiempo técnico al enviar tu mensaje. Por favor, intenta de nuevo o contáctanos por WhatsApp.");
    } finally {
      setSubmittingInquiry(false);
    }
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
    setMobileMenuOpen(false);
  };

  return (
    <div className="font-sans antialiased bg-[#0c0d10] text-stone-200 selection:bg-[#ffd200] selection:text-black">
      <AnimatePresence mode="wait">
        {currentView === "dashboard" ? (
          <motion.div
            key="dashboard-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="min-h-screen"
          >
            {/* Simple Floating home button inside dashboard view */}
            <div className="fixed top-24 left-6 z-40">
              <button
                onClick={() => {
                  // Clear query and hash parameters when going back
                  window.location.hash = "";
                  setCurrentView("landing");
                }}
                className="bg-[#121316] text-stone-200 border border-stone-800 hover:border-[#ffd200]/30 hover:bg-stone-800 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-black/20 cursor-pointer transition-colors"
              >
                <Compass className="w-4 h-4 text-[#ffd200]" />
                Volver al Sitio Web
              </button>
            </div>
            <Dashboard
              onConfigChange={(cfg) => setDynamicConfig(cfg)}
              onPhotosChange={(pts) => setDynamicPhotos(pts)}
            />
          </motion.div>
        ) : !currentUserMember ? (
          <motion.div
            key="member-auth-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <MemberAuth
              onAuthSuccess={(member) => {
                localStorage.setItem("dojo_member_session", JSON.stringify(member));
                setCurrentUserMember(member);
              }}
            />
          </motion.div>
        ) : (
          <motion.div
            key="landing-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative"
          >
            {/* HEADER / NAVIGATION */}
            <header className="sticky top-0 z-40 bg-[#0c0d10]/95 backdrop-blur-md border-b border-stone-800/60 shadow-md">
              <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
                {/* Brand Logo */}
                <div onClick={() => scrollToSection("hero")} className="flex items-center gap-3 cursor-pointer group">
                  <div className="w-10 h-10 bg-[#ffd200] text-black font-extrabold rounded-xl flex items-center justify-center text-lg shadow-[0_0_15px_rgba(255,210,0,0.3)] group-hover:scale-105 transition-transform duration-300">
                    光
                  </div>
                  <div>
                    <h1 className="font-extrabold text-white text-md tracking-tight leading-none group-hover:text-[#ffd200] transition-colors">
                      Dojo Hikari
                    </h1>
                    <p className="text-[9px] text-[#00e5ff] font-mono tracking-widest mt-0.5 font-bold">
                      SHOTOKAN KARATE DO
                    </p>
                  </div>
                </div>

                {/* Desktop Nav links */}
                <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-stone-300">
                  <button onClick={() => scrollToSection("hero")} className="hover:text-[#ffd200] transition-colors cursor-pointer">Inicio</button>
                  <button onClick={() => scrollToSection("philosophy")} className="hover:text-[#ffd200] transition-colors cursor-pointer">Filosofía</button>
                  <button onClick={() => scrollToSection("schedules")} className="hover:text-[#ffd200] transition-colors cursor-pointer">Programas y Horarios</button>
                  <button onClick={() => scrollToSection("birthdays")} className="hover:text-[#ffd200] transition-colors cursor-pointer text-[#ffd200]">Cumpleaños 🎂</button>
                  <button onClick={() => scrollToSection("location")} className="hover:text-[#ffd200] transition-colors cursor-pointer">Ubicación</button>
                  <button onClick={() => scrollToSection("contact")} className="hover:text-[#ffd200] transition-colors cursor-pointer">Contacto</button>
                  <button onClick={() => scrollToSection("photos")} className="hover:text-[#ffd200] transition-colors cursor-pointer">Fotos</button>
                </nav>

                {/* Call-to-action */}
                <div className="hidden md:flex items-center gap-4">
                  {currentUserMember && (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-3 text-xs font-mono text-stone-400 bg-stone-900/65 pl-3.5 pr-2.5 py-1.5 rounded-xl border border-stone-850">
                        <span>Oss, <strong className="text-white font-sans">{currentUserMember.firstName}</strong></span>
                        <button
                          onClick={handleMemberLogout}
                          title="Cerrar Sesión"
                          className="p-1 text-stone-400 hover:text-red-400 rounded-lg hover:bg-stone-800/80 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    onClick={() => {
                      // Automate clicking chatbot float button
                      const chatBtn = document.getElementById("btn-chatbot-float");
                      if (chatBtn) chatBtn.click();
                    }}
                    className="bg-[#ffd200] hover:bg-[#ffbe00] text-black font-extrabold text-xs py-2.5 px-4 rounded-xl transition-all duration-300 shadow-md shadow-amber-950/20 active:scale-98 cursor-pointer hover:shadow-[0_0_15px_rgba(255,210,0,0.35)]"
                  >
                    Clase Gratis con el Bot 🥋
                  </button>
                </div>

                {/* Mobile Menu Button */}
                <button
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className="p-2 -mr-2 bg-[#121316] border border-stone-850 rounded-xl hover:bg-stone-800 text-stone-300 md:hidden cursor-pointer"
                >
                  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </div>

              {/* Mobile overlay menu */}
              {mobileMenuOpen && (
                <div className="absolute top-full left-0 right-0 bg-[#0d0e12] border-b border-stone-800 shadow-xl p-6 space-y-4 md:hidden">
                  {currentUserMember && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between p-3 bg-[#131417] rounded-xl border border-stone-850 text-xs">
                        <span className="text-[#00e5ff] font-bold font-mono">Oss, {currentUserMember.firstName} {currentUserMember.lastName}</span>
                        <button
                          onClick={() => {
                            setMobileMenuOpen(false);
                            handleMemberLogout();
                          }}
                          className="text-stone-400 hover:text-red-400 text-xs font-mono flex items-center gap-1 hover:underline outline-none"
                        >
                          <LogOut className="w-3.5 h-3.5" /> Salir
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="flex flex-col gap-3">
                    <button onClick={() => scrollToSection("hero")} className="text-left font-semibold text-stone-300 hover:text-[#ffd200] py-2">Inicio</button>
                    <button onClick={() => scrollToSection("philosophy")} className="text-left font-semibold text-stone-300 hover:text-[#ffd200] py-2">Filosofía</button>
                    <button onClick={() => scrollToSection("schedules")} className="text-left font-semibold text-stone-300 hover:text-[#ffd200] py-2">Horarios y Precios</button>
                    <button onClick={() => scrollToSection("birthdays")} className="text-left font-semibold text-[#ffd200] py-2">Cumpleaños 🎂</button>
                    <button onClick={() => scrollToSection("location")} className="text-left font-semibold text-stone-300 hover:text-[#ffd200] py-2">Ubicación</button>
                    <button onClick={() => scrollToSection("contact")} className="text-left font-semibold text-stone-300 hover:text-[#ffd200] py-2">Contacto</button>
                    <button onClick={() => scrollToSection("photos")} className="text-left font-semibold text-stone-300 hover:text-[#ffd200] py-2">Fotos</button>
                  </div>
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      const chatBtn = document.getElementById("btn-chatbot-float");
                      if (chatBtn) chatBtn.click();
                    }}
                    className="w-full bg-[#ffd200] text-black py-3 px-4 rounded-xl font-bold text-center"
                  >
                    Clase Gratis con el Bot 🥋
                  </button>
                </div>
              )}
            </header>

            {/* HERO SECTION */}
            <section id="hero" className="relative min-h-[calc(100vh-80px)] xl:min-h-[85vh] bg-[#0c0d10] text-[#eceff4] flex items-center py-20 px-6 overflow-hidden border-b border-stone-900">
              {/* Background visual art elements */}
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,210,0,0.06),transparent_60%)]"></div>
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(0,229,255,0.05),transparent_70%)]"></div>

              {/* Traditional Red Sun replaced with Golden Sun glow */}
              <div className="absolute top-1/2 left-3/4 -translate-y-1/2 -translate-x-1/2 w-[450px] h-[450px] bg-[#ffd200]/5 rounded-full blur-3xl pointer-events-none animate-pulse-subtle"></div>

              <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-12 relative z-10">
                {/* Text Block */}
                <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
                  <div className="inline-flex items-center gap-2 bg-[#00e5ff]/10 border border-[#00e5ff]/20 text-[#00e5ff] font-mono text-[10px] uppercase font-bold px-3.5 py-1.5 rounded-full tracking-wider w-fit">
                    <Sparkles className="w-3.5 h-3.5" />
                    Asistente de Voz 24/7 Integrado
                  </div>

                  <h1 className="text-4xl md:text-5xl xl:text-6xl font-serif font-extrabold tracking-tight leading-[1.125] text-white">
                    Dojo Hikari <br />
                    <span className="text-[#ffd200] font-sans font-extrabold drop-shadow-[0_0_12px_rgba(255,210,0,0.15)]">Shotokan Karate-Do</span>
                  </h1>

                  <p className="text-stone-300 text-sm md:text-base leading-relaxed max-w-xl font-sans font-light">
                    Transforma tu mente, cuerpo y espíritu a través de la disciplina tradicional. El Karate-Do no es solo un método de defensa personal, es un camino hacia la luz ("Hikari") que guía el carácter y la fortaleza integral.
                  </p>

                  {/* Pricing brief info bar */}
                  <div className="grid grid-cols-3 gap-4 border-y border-stone-800/80 py-4 max-w-lg font-mono text-xs text-stone-400">
                    <div>
                      <p className="text-[#00e5ff] font-bold">Matrícula</p>
                      <p className="font-semibold text-white mt-1">S/. 0 (Gratis)</p>
                    </div>
                    <div>
                      <p className="text-stone-300 font-medium">Clase Gratis</p>
                      <p className="font-semibold text-[#ffd200] mt-1 font-bold">Con VoiceBot 💬</p>
                    </div>
                    <div>
                      <p className="text-stone-300 font-medium">Sensei</p>
                      <p className="font-semibold text-white mt-1">Ricardo Acchumi</p>
                    </div>
                  </div>

                  {/* Buttons */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-4">
                    <button
                      onClick={() => {
                        const chatBtn = document.getElementById("btn-chatbot-float");
                        if (chatBtn) chatBtn.click();
                      }}
                      className="bg-[#ffd200] hover:bg-[#ffbe00] text-black font-extrabold py-3.5 px-6 rounded-2xl flex items-center justify-center gap-3 transition shadow-lg shadow-amber-950/20 transform active:scale-98 cursor-pointer text-sm hover:shadow-[0_0_15px_rgba(255,210,0,0.35)]"
                    >
                      <MessageSquare className="w-5 h-5 text-black" />
                      Pedir Clase Gratis con Voz
                    </button>
                    <button
                      onClick={() => scrollToSection("schedules")}
                      className="bg-[#121316] hover:bg-stone-800 text-stone-200 hover:text-white border border-stone-800 font-semibold py-3.5 px-6 rounded-2xl flex items-center justify-center gap-1 transition cursor-pointer text-sm"
                    >
                      <span>Ver Horarios y Tarifas</span>
                      <ArrowRight className="w-4 h-4 text-[#00e5ff]" />
                    </button>
                  </div>
                </div>

                {/* Kanji Calligraphy Frame */}
                <div className="lg:col-span-5 hidden lg:flex items-center justify-center relative">
                  <div className="relative border border-[#ffd200]/35 p-8 rounded-3xl bg-[#131417]/80 backdrop-blur-sm shadow-2xl flex flex-col items-center justify-center w-72 h-96 select-none animate-float shadow-gold-glow">
                    {/* Glowing Cyan Corner Elements (matching our beautiful cyberpunk dojo corner border!) */}
                    <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-[#00e5ff] rounded-tl-3xl"></div>
                    <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-[#00e5ff] rounded-tr-3xl"></div>
                    <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-[#00e5ff] rounded-bl-3xl"></div>
                    <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-[#00e5ff] rounded-br-3xl"></div>

                    {/* Artistic glowing circle in background */}
                    <div className="absolute w-40 h-40 rounded-full border-2 border-dashed border-[#ffd200]/25 animate-pulse-subtle"></div>
                    <div className="absolute w-32 h-32 rounded-full bg-[#ffd200]/5 text-[#ffd200]/5 font-bold text-8xl flex items-center justify-center font-serif">
                      光
                    </div>
                    <div className="relative z-10 text-center space-y-4">
                      {/* Mandated change: Japanese Kanji representing "HIKARI" (Light) */}
                      <div className="text-8xl font-black font-serif select-none text-[#ffd200] glow-gold tracking-widest leading-none drop-shadow-[0_0_12px_rgba(255,210,0,0.6)]">
                        光
                      </div>
                      <div className="font-mono text-[11px] tracking-widest text-[#00e5ff] font-black uppercase pt-1.5">
                        Hi • Ka • Ri
                      </div>
                      <p className="text-[12px] text-stone-200 font-mono px-4 leading-normal font-bold uppercase tracking-wider">
                        "HIKARI (Luz): El Camino de la Sabiduría"
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* PHILOSOPHY & MISSION SECTION */}
            <section id="philosophy" className="py-24 px-6 bg-[#0d0e12] border-b border-stone-900">
              <div className="max-w-7xl mx-auto space-y-16">
                {/* Section Header */}
                <div className="text-center max-w-2xl mx-auto space-y-3">
                  <span className="text-[#00e5ff] font-mono text-[10px] uppercase font-bold tracking-widest block">
                    NUESTRA FILOSOFÍA
                  </span>
                  <h2 className="text-3xl md:text-4xl font-serif font-extrabold tracking-tight text-white">
                    Respetar a los demás
                  </h2>
                  <p className="text-sm text-stone-400 font-sans leading-relaxed">
                    "Dojo Hikari" promueve el Karate tradicional Shotokan como un método integral. No fomentamos la violencia; formamos líderes de moral intachable y disciplina impecable.
                  </p>
                </div>

                {/* Funakoshi Dojo Kun Quote Card with Golden touch and custom corners */}
                <div className="bg-[#131417] rounded-3xl border border-stone-850 p-8 md:p-12 max-w-4xl mx-auto text-center relative overflow-hidden shadow-gold-glow">
                  {/* Subtle corners */}
                  <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#00e5ff] rounded-tl-3xl"></div>
                  <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-[#00e5ff] rounded-tr-3xl"></div>
                  <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-[#00e5ff] rounded-bl-3xl"></div>
                  <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[#00e5ff] rounded-br-3xl"></div>

                  <div className="absolute -top-12 -left-12 text-[#ffd200]/5 text-9xl font-serif selects-none leading-none pointer-events-none">
                    “
                  </div>
                  <p className="text-md md:text-xl font-serif italic text-stone-200 leading-relaxed relative z-10 max-w-2xl mx-auto">
                    "El objetivo final del Karate no radica en la victoria o en la derrota, sino en la perfección del carácter de sus participantes."
                  </p>
                  <p className="text-xs text-[#ffd200] uppercase tracking-widest font-mono font-bold mt-6">
                    — GICHIN FUNAKOSHI (Fundador del Karate Shotokan)
                  </p>
                </div>

                {/* Core Pillars Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-8">
                  <div className="bg-[#131417] hover:bg-[#18191d] border border-stone-850 p-8 rounded-3xl transition duration-300">
                    <div className="w-10 h-10 bg-[#ffd200]/10 rounded-xl flex items-center justify-center text-[#ffd200] mb-6">
                      <Award className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-lg text-white tracking-tight">Disciplina Humilde (Shugyo)</h3>
                    <p className="text-xs text-stone-400 font-sans leading-relaxed mt-3">
                      En el tatami nos quitamos el ego. Cada repetición, cada gota de sudor, moldea una mente resiliente capaz de superar las dificultades de la vida cotidiana.
                    </p>
                  </div>

                  <div className="bg-[#131417] hover:bg-[#18191d] border border-stone-850 p-8 rounded-3xl transition duration-300">
                    <div className="w-10 h-10 bg-[#ffd200]/10 rounded-xl flex items-center justify-center text-[#ffd200] mb-6">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-lg text-white tracking-tight">Respeto Mutuo (Reigi)</h3>
                    <p className="text-xs text-stone-400 font-sans leading-relaxed mt-3">
                      Comenzamos con un saludo y terminamos con un saludo. La cortesía en el Karate Shotokan es indispensable para asegurar un ambiente seguro y de apoyo.
                    </p>
                  </div>

                  <div className="bg-[#131417] hover:bg-[#18191d] border border-stone-850 p-8 rounded-3xl transition duration-300">
                    <div className="w-10 h-10 bg-[#ffd200]/10 rounded-xl flex items-center justify-center text-[#ffd200] mb-6">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-lg text-white tracking-tight">Técnica Eficiente (Kime)</h3>
                    <p className="text-xs text-stone-400 font-sans leading-relaxed mt-3">
                      Enseñamos la alineación corporal y biomecánica óptima de golpes, bloqueos y patadas. El poder proviene de la técnica limpia y el autocontrol absoluto.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* PROGRAMS & SCHEDULES SECTION */}
            <section id="schedules" className="py-24 px-6 bg-[#07080a] border-b border-stone-900">
              <div className="max-w-7xl mx-auto space-y-16">
                {/* Header */}
                <div className="text-center max-w-2xl mx-auto space-y-3">
                  <span className="text-[#00e5ff] font-mono text-[10px] uppercase font-bold tracking-widest block">
                    NUESTROS HORARIOS Y TARIFAS
                  </span>
                  <h2 className="text-3xl md:text-4xl font-serif font-extrabold tracking-tight text-white">
                    Entrenamiento Adaptados a Cada Nivel
                  </h2>
                  <p className="text-sm text-stone-400 font-sans leading-relaxed">
                    Hemos segmentado nuestro dojo de entrenamiento de Karate para maximizar el desarrollo de acuerdo a la madurez física y mental de cada grupo.
                  </p>
                </div>

                {/* Category Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {/* Kids Program */}
                  <div className="bg-[#131417]/80 border border-stone-850 rounded-3xl p-8 flex flex-col justify-between shadow-xs">
                    <div className="space-y-6">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-[10px] bg-[#ffd200]/10 text-[#ffd200] font-bold uppercase px-3 py-1 rounded-full border border-[#ffd200]/20">
                            Niños
                          </span>
                          <h3 className="font-extrabold text-xl text-white mt-3 tracking-tight">
                            Karate Kids 🎯
                          </h3>
                        </div>
                        <div className="bg-[#1c1e22] p-2.5 rounded-xl font-mono text-center flex items-center justify-center min-w-[70px]">
                          <span className="text-[#00e5ff] font-bold text-xs">{dynamicConfig.kidsAge}</span>
                        </div>
                      </div>

                      <p className="text-xs text-stone-400 leading-relaxed font-sans mt-3">
                        Desarrollo de habilidades de psicomotricidad, equilibrio, coordinación corporal, estimulación temprana para la concentración y respeto a las reglas básicas.
                      </p>

                      <div className="border-t border-stone-800 pt-4 space-y-3 font-sans text-xs">
                        <div className="flex justify-between">
                          <span className="text-stone-400 font-medium">Horarios:</span>
                          <span className="text-stone-200 font-bold max-w-[180px] text-right">
                            {dynamicConfig.kidsSchedule}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        const chatBtn = document.getElementById("btn-chatbot-float");
                        if (chatBtn) chatBtn.click();
                      }}
                      className="w-full bg-[#1c1e22] hover:bg-[#ffd200] hover:text-black text-stone-200 font-bold text-xs py-3 rounded-xl mt-8 transition-all cursor-pointer text-center"
                    >
                      Reservar Clase Kids gratis
                    </button>
                  </div>

                  {/* Teens Program - CUSTOM GLOWY CARD (MATCHING LOGIN PANEL IN IMAGE) */}
                  <div className="bg-[#131417] border-2 border-[#ffd200] rounded-3xl p-8 flex flex-col justify-between shadow-2xl relative shadow-cyan-glow">
                    {/* Glowing Cyan Corners */}
                    <div className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-[#00e5ff] rounded-tl-3xl"></div>
                    <div className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-[#00e5ff] rounded-tr-3xl"></div>
                    <div className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-[#00e5ff] rounded-bl-3xl"></div>
                    <div className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-[#00e5ff] rounded-br-3xl"></div>

                    <div className="absolute top-0 right-8 -translate-y-1/2 bg-[#ffd200] text-black font-mono text-[9px] uppercase font-black tracking-widest px-3 py-1 rounded-full shadow-md">
                      Más Popular
                    </div>

                    <div className="space-y-6">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-[10px] bg-[#ffd200]/15 text-[#ffd200] font-bold uppercase px-3 py-1 rounded-full border border-[#ffd200]/30 animate-pulse">
                            Adolescentes
                          </span>
                          <h3 className="font-extrabold text-xl text-white mt-3 tracking-tight">
                            Jóvenes Guerreros ⚡
                          </h3>
                        </div>
                        <div className="bg-[#1c1e22] p-2.5 rounded-xl font-mono text-center border border-[#ffd200]/25">
                          <span className="text-[10px] block font-semibold text-stone-400">Rango</span>
                          <span className="text-[#00e5ff] font-bold text-xs">13-17 años</span>
                        </div>
                      </div>

                      <p className="text-xs text-stone-300 leading-relaxed font-sans mt-3">
                        Ideal para el desarrollo de la autoconfianza física, defensa personal práctica contra el hostigamiento escolar, y canalización de energía positiva con valores marciales clásicos.
                      </p>

                      <div className="border-t border-stone-800 pt-4 space-y-3 font-sans text-xs">
                        <div className="flex justify-between">
                          <span className="text-stone-400 font-medium">Horarios:</span>
                          <span className="text-stone-100 font-bold max-w-[180px] text-right">
                            {dynamicConfig.teensSchedule}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        const chatBtn = document.getElementById("btn-chatbot-float");
                        if (chatBtn) chatBtn.click();
                      }}
                      className="w-full bg-[#ffd200] hover:bg-[#ffbe00] text-black font-extrabold text-xs py-3 rounded-xl mt-8 transition-all cursor-pointer text-center shadow-lg hover:shadow-[0_0_12px_rgba(255,210,0,0.3)]"
                    >
                      Reservar Clase Adolescentes gratis
                    </button>
                  </div>

                  {/* Adults Program */}
                  <div className="bg-[#131417]/80 border border-stone-850 rounded-3xl p-8 flex flex-col justify-between shadow-xs">
                    <div className="space-y-6">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-[10px] bg-[#ffd200]/10 text-[#ffd200] font-bold uppercase px-3 py-1 rounded-full border border-[#ffd200]/20">
                            Adultos
                          </span>
                          <h3 className="font-extrabold text-xl text-white mt-3 tracking-tight">
                            Adultos / Cinturones Avanzados 🥋
                          </h3>
                        </div>
                        <div className="bg-[#1c1e22] p-2.5 rounded-xl font-mono text-center">
                          <span className="text-[10px] block font-semibold text-stone-400">Rango</span>
                          <span className="text-[#00e5ff] font-bold text-xs">18+ años</span>
                        </div>
                      </div>

                      <p className="text-xs text-stone-400 leading-relaxed font-sans mt-3">
                        Acondicionamiento cardiopulmonar e hipertrófico completo. Aprendizaje exhaustivo de Katas tradicionales rítmicos, técnicas de Kumite y técnicas de autodefensa, así como anti-estrés.
                      </p>

                      <div className="border-t border-stone-800 pt-4 space-y-3 font-sans text-xs">
                        <div className="flex justify-between">
                          <span className="text-stone-400 font-medium">Horarios:</span>
                          <span className="text-stone-200 font-bold max-w-[180px] text-right">
                            {dynamicConfig.adultsSchedule}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        const chatBtn = document.getElementById("btn-chatbot-float");
                        if (chatBtn) chatBtn.click();
                      }}
                      className="w-full bg-[#1c1e22] hover:bg-[#ffd200] hover:text-black text-stone-200 font-bold text-xs py-3 rounded-xl mt-8 transition-all cursor-pointer text-center"
                    >
                      Reservar Vacante
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* BIRTHDAY CELEBRATIONS SECTION */}
            <section id="birthdays" className="py-24 px-6 bg-[#0c0d10] border-b border-stone-900 relative overflow-hidden">
              {/* Background accent glow */}
              <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-96 h-96 bg-[#ffd200]/5 rounded-full blur-3xl pointer-events-none"></div>

              <div className="max-w-7xl mx-auto space-y-16 relative z-10">
                {/* Header */}
                <div className="text-center max-w-2xl mx-auto space-y-3">
                  <span className="text-[#ffd200] font-mono text-[10px] uppercase font-black tracking-widest block bg-[#ffd200]/10 border border-[#ffd200]/20 w-fit mx-auto px-3.5 py-1 rounded-full">
                    FAMILIA DOJO HIKARI 🎂
                  </span>
                  <h2 className="text-3xl md:text-4xl font-serif font-extrabold tracking-tight text-white">
                    Celebración de Cumpleaños
                  </h2>
                  <p className="text-sm text-stone-400 font-sans leading-relaxed">
                    En Dojo Hikari cultivamos la comunidad y honramos el crecimiento constante de nuestros guerreros en el Karate Do. ¡Felicitamos a los cumpleañeros de este mes!
                  </p>
                </div>

                {/* Main section content */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                  {/* Sensei's Greeting Board */}
                  <div className="lg:col-span-5 bg-[#131417] border border-stone-850 rounded-3xl p-8 flex flex-col justify-between relative">
                    <div className="space-y-6">
                      <div className="flex items-center gap-3">
                        <span className="text-3xl">🥋</span>
                        <div>
                          <h4 className="font-serif font-extrabold text-white text-md">Palabras del Sensei</h4>
                          <p className="text-[10px] text-stone-400 font-mono">DOJO HIKARI KARATE DO</p>
                        </div>
                      </div>

                      <div className="relative">
                        <span className="absolute -top-4 -left-2 text-6xl text-white/5 font-serif pointer-events-none">“</span>
                        <p className="text-sm text-stone-300 font-serif italic leading-relaxed relative z-10 pt-2">
                          El Karate Do no es solo disciplina en el tatami, es una filosofía de vida. Cada año cumplido es un escalón más en el dominio del carácter, la humildad y la constancia. Mi más sincero saludo a cada estudiante y a sus familias que nos confían su formación marcial. ¡Sigan adelante con fuerza y espíritu indomable! Oss.
                        </p>
                      </div>

                      {/* Dynamic Current Month Widget */}
                      <div className="bg-stone-900/60 rounded-2xl p-4 border border-stone-800 flex items-center justify-between text-xs font-mono">
                        <span className="text-stone-400">Mes en Curso:</span>
                        <span className="text-[#ffd200] font-black uppercase text-xs">
                          {new Date().toLocaleDateString("es-ES", { month: "long" })} {new Date().getFullYear()}
                        </span>
                      </div>
                    </div>

                    <div className="border-t border-stone-800/80 pt-6 mt-6 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-stone-800 border border-[#ffd200]/20 flex items-center justify-center font-bold text-stone-200">
                        SH
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white leading-none">Sensei Hikari</p>
                        <p className="text-[10px] text-stone-500 mt-1 font-mono">Director Técnico Principal</p>
                      </div>
                    </div>
                  </div>

                  {/* Birthdays Lists Grid */}
                  <div className="lg:col-span-7 bg-[#131417]/40 border border-stone-850 rounded-3xl p-6 sm:p-8 space-y-6 flex flex-col justify-center">
                    {currentUserMember?.role === "alumno" ? (
                      <>
                        <div className="flex justify-between items-center border-b border-stone-800 pb-4">
                          <div>
                            <h4 className="font-semibold text-white text-sm">Cumpleñeros del Mes</h4>
                            <p className="text-xs text-stone-450">Listado automático de practicantes registrados</p>
                          </div>
                          <span className="text-xs font-mono bg-[#00e5ff]/10 text-[#00e5ff] px-3 py-1 rounded-full border border-[#00e5ff]/20">
                            {birthdaysList.filter(b => {
                              if (!b.dob) return false;
                              if (b.role !== "alumno") return false;
                              const parts = b.dob.split('-');
                              if (parts.length < 2) return false;
                              const mValue = parseInt(parts[1], 10);
                              return (mValue - 1) === new Date().getMonth();
                            }).length} Activos
                          </span>
                        </div>

                        {/* Celebrants mapping */}
                        <div className="space-y-4 max-h-[380px] overflow-y-auto pr-2">
                          {birthdaysList.filter(b => {
                            if (!b.dob) return false;
                            if (b.role !== "alumno") return false;
                            const parts = b.dob.split('-');
                            if (parts.length < 2) return false;
                            const mValue = parseInt(parts[1], 10);
                            return (mValue - 1) === new Date().getMonth();
                          }).length === 0 ? (
                            <div className="text-center py-12 text-stone-500 text-xs font-mono">
                              🎂 No hay cumpleaños registrados para este mes actual. ¡Agrega practicantes desde el panel de administración!
                            </div>
                          ) : (
                            birthdaysList.filter(b => {
                              if (!b.dob) return false;
                              if (b.role !== "alumno") return false;
                              const parts = b.dob.split('-');
                              if (parts.length < 2) return false;
                              const mValue = parseInt(parts[1], 10);
                              return (mValue - 1) === new Date().getMonth();
                            }).map((celebrant) => {
                              return (
                                <div key={celebrant.id} className="bg-stone-900/50 border border-stone-800/80 rounded-2xl p-4 flex flex-col gap-2 hover:border-stone-700 transition-colors prose">
                                  <div className="flex items-center gap-2 border-b border-stone-800/40 pb-1.5">
                                    <span className="font-bold text-white text-xs">{celebrant.firstName} {celebrant.lastName}</span>
                                    <span className="text-[10px] text-[#ffd200] font-mono">
                                      🎂 {celebrant.dob ? celebrant.dob.split('-')[2] : ""} de {new Date().toLocaleDateString("es-ES", { month: "short" })}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-stone-300 italic leading-relaxed">
                                    "¡Feliz cumpleaños! Que tu disciplina y fuerza interior sigan creciendo tanto dentro como fuera del dojo. ¡Osu!"
                                  </p>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center text-center py-12 px-4 space-y-5 animate-fade-in">
                        <div className="w-16 h-16 bg-[#ffd200]/10 border border-[#ffd200]/30 rounded-2xl flex items-center justify-center text-[#ffd200] shadow-[0_0_15px_rgba(255,210,0,0.15)]">
                          <Lock className="w-8 h-8 animate-pulse" />
                        </div>
                        <div className="space-y-2">
                          <h5 className="text-white font-serif font-bold text-base">Contenido Protegido</h5>
                          <p className="text-xs text-stone-400 max-w-sm leading-relaxed font-sans">
                            Solo los alumnos y practicantes registrados oficialmente en el <strong className="text-[#ffd200]">Registro General de Alumnos y Practicantes</strong> de Dojo Hikari pueden visualizar la lista de cumpleaños del Tatami.
                          </p>
                        </div>
                        <div className="text-[10px] font-mono text-stone-500 bg-stone-900/80 px-3 py-1.5 rounded-lg border border-stone-800">
                          {currentUserMember ? `Estado: Visitante Registrado` : "Inicia sesión con tu cuenta de alumno"}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* LOCATION MAP SECTION */}
            <section id="location" className="py-24 px-6 bg-[#0d0e12] border-b border-stone-900">
              <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                {/* Location text details */}
                <div className="lg:col-span-5 space-y-6">
                  <span className="text-[#00e5ff] font-mono text-[10px] uppercase font-bold tracking-widest block">
                    NUESTRA SEDE
                  </span>
                  <h2 className="text-3xl md:text-4xl font-serif font-extrabold tracking-tight text-white">
                    El Centro de Entrenamiento HIKARI
                  </h2>
                  <p className="text-sm text-stone-400 font-sans leading-relaxed">
                    Ubicado estratégicamente para facilitar el acceso a todos los alumnos. Contamos con vestuarios limpios, duchas, área de espera para padres y un amplio tatami amortiguado cumpliendo con normas de seguridad internacional.
                  </p>

                  <div className="space-y-4 font-sans text-sm">
                    <div className="flex gap-3.5 items-start bg-[#131417]/80 p-4 rounded-2xl border border-stone-850">
                      <div className="w-9 h-9 bg-[#ffd200]/10 rounded-xl flex items-center justify-center text-[#ffd200] flex-shrink-0 shadow-sm border border-[#ffd200]/10">
                        <MapPin className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-white text-sm">Ubicación</p>
                        <p className="text-xs text-stone-300 mt-0.5">{chatbotConfig.address}</p>
                      </div>
                    </div>

                    <div className="flex gap-3.5 items-start bg-[#131417]/80 p-4 rounded-2xl border border-stone-850">
                      <div className="w-9 h-9 bg-[#00e5ff]/10 rounded-xl flex items-center justify-center text-[#00e5ff] flex-shrink-0 shadow-sm border border-[#00e5ff]/10">
                        <Phone className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-white text-sm">WhatsApp de Contacto Oficial</p>
                        <p className="text-xs text-stone-300 mt-0.5">{chatbotConfig.whatsappNumber}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Styled Mock maps visualizer */}
                <div className="lg:col-span-7">
                  <div className="h-80 bg-[#131417]/90 rounded-3xl relative overflow-hidden border border-stone-850 flex flex-col justify-between p-6 shadow-2xl shadow-cyan-glow">
                    {/* Glowing Cyan Corners */}
                    <div className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-[#00e5ff] rounded-tl-3xl"></div>
                    <div className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-[#00e5ff] rounded-tr-3xl"></div>
                    <div className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-[#00e5ff] rounded-bl-3xl"></div>
                    <div className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-[#00e5ff] rounded-br-3xl"></div>

                    {/* Background grid representation */}
                    <div className="absolute inset-0 opacity-[0.03] bg-no-repeat bg-cover" style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Cpath d='M0 0h100v1H0zm0 0v100h1V0z' fill='%23fff'/%3E%3C/svg%3E")` }}></div>

                    {/* Red marker representative changed to Glowing Golden marker */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                      <div className="bg-[#ffd200] text-black text-xs font-bold font-sans py-1.5 px-3 rounded-full flex items-center gap-1.5 shadow-[0_0_15px_rgba(255,210,0,0.4)] relative animate-bounce font-extrabold pb-2">
                        <MapPin className="w-3.5 h-3.5 text-black" />
                        Dojo Hikari 🥋
                      </div>
                      <div className="w-4 h-4 bg-[#00e5ff] opacity-50 rounded-full -mt-2 animate-ping"></div>
                    </div>

                    {/* Meta/Mock coordinates footer info for look-and-feel */}
                    <div className="absolute bottom-4 left-4 right-4 bg-[#1c1e22]/90 backdrop-blur-md rounded-2xl p-4 border border-stone-800/80 flex items-center justify-between shadow-md z-10">
                      <div>
                        <p className="font-extrabold text-white text-xs font-sans">Dojo Hikari - Shotokan</p>
                        <p className="text-[10px] text-stone-300 mt-0.5">{chatbotConfig.address}</p>
                      </div>
                      <a
                        href={`https://maps.google.com/?q=${encodeURIComponent(chatbotConfig.address)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-[#ffd200] hover:bg-[#ffbe00] text-black text-[10px] font-extrabold py-2 px-3.5 rounded-xl transition cursor-pointer shadow-md"
                      >
                        Abrir Maps
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* CONTACT WEB FORM FORM */}
            <section id="contact" className="py-24 px-6 bg-[#07080a] border-t border-stone-900">
              <div className="max-w-4xl mx-auto">
                <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
                  <span className="text-[#00e5ff] font-mono text-[10px] uppercase font-bold tracking-widest block">
                    CONTACTO DIRECTO
                  </span>
                  <h2 className="text-3xl md:text-4xl font-serif font-extrabold tracking-tight text-white animate-pulse">
                    ¿Tienes dudas? Escríbele al Dojo
                  </h2>
                  <p className="text-sm text-stone-450 font-sans leading-relaxed">
                    Si tienes dudas particulares que escapan a las preguntas frecuentes del robot, envíanos un mensaje y te responderemos por correo de inmediato.
                  </p>
                </div>

                {successBanner && (
                  <div className="bg-emerald-950/70 border border-emerald-900/50 text-emerald-200 rounded-2xl p-4 flex gap-3 shadow-md mb-6 animate-fade-in font-sans">
                    <CheckCircle className="w-5 h-5 flex-shrink-0 text-emerald-400 mt-0.5" />
                    <span className="text-sm leading-relaxed">{successBanner}</span>
                  </div>
                )}

                {errorBanner && (
                  <div className="bg-red-950/70 border border-red-900/50 text-red-250 rounded-2xl p-4 flex gap-3 shadow-md mb-6 animate-shake font-sans">
                    <ShieldAlert className="w-5 h-5 flex-shrink-0 text-red-400 mt-0.5" />
                    <span className="text-sm leading-relaxed">{errorBanner}</span>
                  </div>
                )}

                <form onSubmit={handleContactSubmit} className="bg-[#131417] border border-stone-850 rounded-3xl p-8 shadow-2xl shadow-gold-glow space-y-6 relative">
                  {/* Subtle corners */}
                  <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#00e5ff] rounded-tl-3xl"></div>
                  <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-[#00e5ff] rounded-tr-3xl"></div>
                  <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-[#00e5ff] rounded-bl-3xl"></div>
                  <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[#00e5ff] rounded-br-3xl"></div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="space-y-2">
                      <label htmlFor="input-contact-name" className="text-xs font-bold text-stone-300 tracking-wide uppercase font-mono">Nombre Completo: *</label>
                      <input
                         type="text"
                         id="input-contact-name"
                         required
                         value={contactName}
                         onChange={(e) => setContactName(e.target.value)}
                         placeholder="Ej: Eduardo Ramos"
                         className="w-full bg-[#1c1e22] border border-stone-800 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ffd200]/40 focus:ring-1 focus:ring-[#ffd200]/20 hover:border-stone-700 transition-[#1c1e22] font-sans"
                      />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="input-contact-email" className="text-xs font-bold text-stone-300 tracking-wide uppercase font-mono">Correo Electrónico: *</label>
                      <input
                         type="email"
                         id="input-contact-email"
                         required
                         value={contactEmail}
                         onChange={(e) => setContactEmail(e.target.value)}
                         placeholder="Ej: eduardo@correo.com"
                         className="w-full bg-[#1c1e22] border border-stone-800 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ffd200]/40 focus:ring-1 focus:ring-[#ffd200]/20 hover:border-stone-700 transition-[#1c1e22] font-sans"
                      />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="input-contact-phone" className="text-xs font-bold text-stone-300 tracking-wide uppercase font-mono">Celular / Teléfono:</label>
                      <input
                         type="tel"
                         id="input-contact-phone"
                         value={contactPhone}
                         onChange={(e) => setContactPhone(e.target.value)}
                         placeholder="Ej: +51 987 654 321"
                         className="w-full bg-[#1c1e22] border border-stone-800 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ffd200]/40 focus:ring-1 focus:ring-[#ffd200]/20 hover:border-stone-700 transition-[#1c1e22] font-sans"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="input-contact-message" className="text-xs font-bold text-stone-300 tracking-wide uppercase font-mono">Mensaje o Consulta: *</label>
                    <textarea
                      id="input-contact-message"
                      required
                      rows={5}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Escribe aquí tu duda en detalle sobre las clases, Karatedo, o requerimientos especiales..."
                      className="w-full bg-[#1c1e22] border border-stone-800 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ffd200]/40 focus:ring-1 focus:ring-[#ffd200]/20 hover:border-stone-700 transition-[#1c1e22] font-sans resize-none"
                    ></textarea>
                  </div>

                  <button
                    type="submit"
                    id="btn-contact-submit"
                    disabled={submittingInquiry}
                    className="w-full bg-[#ffd200] hover:bg-[#ffbe00] disabled:bg-stone-800 disabled:text-stone-500 text-black font-extrabold py-3.5 px-4 rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-amber-950/20 hover:shadow-[0_0_12px_rgba(255,210,0,0.3)] active:scale-98 transition duration-300 cursor-pointer text-sm"
                  >
                    {submittingInquiry ? (
                      <>
                        <RotateCw className="w-5 h-5 animate-spin text-black" />
                        <span>Enviando mensaje...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4 text-black" />
                        <span>Enviar Mensaje al Sensei</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            </section>

            {/* PHOTOS / GALLERY SECTION */}
            <section id="photos" className="py-24 px-6 bg-[#0c0d10] border-t border-stone-900">
              <div className="max-w-7xl mx-auto space-y-12">
                <div className="text-center max-w-2xl mx-auto space-y-3">
                  <span className="flex items-center justify-center gap-2 text-[#00e5ff] font-mono text-[10px] uppercase font-bold tracking-widest">
                    <Camera className="w-4 h-4" />
                    GALERÍA DEL DOJO
                  </span>
                  <h2 className="text-3xl md:text-4xl font-serif font-extrabold tracking-tight text-white">
                    Nuestras Fotos y Momentos
                  </h2>
                  <p className="text-sm text-stone-400 font-sans leading-relaxed">
                    Explora los momentos de disciplina, perseverancia y superación de nuestros alumnos en seminarios, entrenamientos cotidianos y graduaciones de cinturón.
                  </p>
                </div>

                {/* Filter buttons */}
                <div className="flex flex-wrap justify-center gap-2">
                  {[
                    { id: "todos", label: "Todos" },
                    { id: "clases", label: "Entrenamientos" },
                    { id: "sede", label: "Sede / Dojo" },
                    { id: "graduaciones", label: "Graduaciones" },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setActivePhotoCategory(cat.id as any)}
                      className={`text-xs px-5 py-2.5 rounded-full font-semibold transition-all cursor-pointer ${
                        activePhotoCategory === cat.id
                          ? "bg-[#ffd200] text-black shadow-md shadow-amber-950/20 font-bold"
                          : "bg-[#131417] text-stone-400 hover:text-white border border-stone-850 hover:border-stone-700"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Grid layout */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-4">
                  {dynamicPhotos
                    .filter((p) => activePhotoCategory === "todos" || p.category === activePhotoCategory)
                    .map((photo) => (
                      <div
                        key={photo.id}
                        className="group bg-[#131417] rounded-3xl border border-stone-850 overflow-hidden shadow-lg hover:border-[#ffd200]/30 transition-all duration-300 relative flex flex-col justify-between"
                      >
                        {/* Image wrapper */}
                        <div className="relative aspect-video overflow-hidden bg-stone-950">
                          <img
                            src={photo.url}
                            alt={photo.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                            <button
                              onClick={() => setLightboxPhoto(photo)}
                              className="w-10 h-10 rounded-full bg-[#ffd200] text-black flex items-center justify-center shadow-lg transform scale-90 group-hover:scale-100 transition-all duration-300 hover:bg-[#ffbe00] cursor-pointer"
                            >
                              <Maximize2 className="w-5 h-5" />
                            </button>
                          </div>
                        </div>

                        {/* Title and details */}
                        <div className="p-5 space-y-1.5 flex-grow">
                          <span className="text-[9px] uppercase font-bold tracking-wider font-mono text-[#00e5ff] block">
                            {photo.category === "sede" ? "Sede / Dojo" : photo.category === "clases" ? "Clases / Kihon" : "Graduación"}
                          </span>
                          <h4 className="font-extrabold text-sm text-white tracking-tight">{photo.title}</h4>
                          <p className="text-xs text-stone-400 leading-relaxed font-sans mt-1">{photo.desc}</p>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </section>

            {/* LANDING FOOTER */}
            <footer className="bg-[#0c0d10] text-stone-400 pt-16 pb-8 border-t border-stone-900 px-6">
              <div className="max-w-7xl mx-auto space-y-12">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border-b border-stone-900 pb-8">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-[#ffd200] rounded-lg flex items-center justify-center font-bold text-md text-black">
                      光
                    </div>
                    <div>
                      <h4 className="font-extrabold text-white text-sm leading-none">Dojo Hikari</h4>
                      <p className="text-[8px] text-[#00e5ff] font-mono tracking-widest leading-normal uppercase">
                        SHOTOKAN TRADICION
                      </p>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed max-w-sm text-stone-400">
                    Establecido en honor a los valores clásicos de la disciplina, el respeto mutuo y el autocontrol del Karate Shotokan.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-xs">
                  <p>© {new Date().getFullYear()} Dojo Hikari Karate Do. Todos los derechos reservados.</p>
                </div>
              </div>
            </footer>

            {/* LIGHTBOX MODAL */}
            {lightboxPhoto && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 animate-fade-in">
                <button
                  onClick={() => setLightboxPhoto(null)}
                  className="absolute top-6 right-6 w-12 h-12 bg-stone-900/80 hover:bg-stone-800 text-white rounded-full flex items-center justify-center transition-all cursor-pointer border border-stone-700/60"
                >
                  <X className="w-6 h-6" />
                </button>
                <div className="max-w-4xl max-h-[85vh] flex flex-col items-center gap-4">
                  <img
                    src={lightboxPhoto.url}
                    alt={lightboxPhoto.title}
                    referrerPolicy="no-referrer"
                    className="max-w-full max-h-[70vh] rounded-2xl object-contain border border-stone-800 shadow-2xl"
                  />
                  <div className="text-center max-w-xl space-y-2">
                    <span className="text-[10px] uppercase font-bold tracking-wider font-mono text-[#00e5ff]">
                      {lightboxPhoto.category === "sede" ? "Sede / Dojo" : lightboxPhoto.category === "clases" ? "Clases / Kihon" : "Graduación"}
                    </span>
                    <h3 className="text-xl font-extrabold text-white tracking-tight">{lightboxPhoto.title}</h3>
                    <p className="text-stone-300 text-sm leading-relaxed">{lightboxPhoto.desc}</p>
                  </div>
                </div>
              </div>
            )}

            {/* FLOATING CHATBOT MOUNT */}
            <Chatbot />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
