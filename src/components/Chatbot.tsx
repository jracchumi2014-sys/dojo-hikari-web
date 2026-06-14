import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { MessageSquare, X, Send, Mic, MicOff, Volume2, VolumeX, Calendar, MessageCircle, HelpCircle } from "lucide-react";
import { ChatbotState, ChatMessage } from "../types.ts";
import chatbotConfig from "../chatbot-config.json";

// Initialize SpeechRecognition safely
const SpeechRecognitionAPI =
  typeof window !== "undefined"
    ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    : null;

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [currentState, setCurrentState] = useState<ChatbotState>("IDLE");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isMuted, setIsMuted] = useState(true); // Default muted for accessibility compliance

  // Lead collection temporary state
  const [leadData, setLeadData] = useState({
    name: "",
    age: "",
    phone: "",
    interest: "",
  });

  const chatEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Load chat session from localStorage on mount
  useEffect(() => {
    const savedLog = localStorage.getItem("hikari_chat_log");
    const savedState = localStorage.getItem("hikari_chat_state");
    const savedLead = localStorage.getItem("hikari_chat_lead");

    if (savedLog) {
      setMessages(JSON.parse(savedLog));
    } else {
      // Set initial greeting
      const initialMessage: ChatMessage = {
        id: "init-1",
        sender: "bot",
        text: "¡Oss! Bienvenido a Dojo Hikari 🥋. Soy Hikari-Bot, tu asistente de entrenamiento virtual. ¿Te gustaría agendar una clase de prueba gratuita o resolver algunas preguntas?",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        quickReplies: ["Reservar Clase Gratis 🥋", "Preguntas Frecuentes ❓", "Ver Horarios y Precios 📅"]
      };
      setMessages([initialMessage]);
      speakText(initialMessage.text);
    }

    if (savedState) {
      setCurrentState(savedState as ChatbotState);
    }
    if (savedLead) {
      setLeadData(JSON.parse(savedLead));
    }
  }, []);

  // Save chat session to localStorage whenever state logs change
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem("hikari_chat_log", JSON.stringify(messages));
      localStorage.setItem("hikari_chat_state", currentState);
      localStorage.setItem("hikari_chat_lead", JSON.stringify(leadData));
    }
  }, [messages, currentState, leadData]);

  // Scroll to bottom on updates
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  // Setup speech recognition
  useEffect(() => {
    if (SpeechRecognitionAPI) {
      const rec = new SpeechRecognitionAPI();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "es-ES";

      rec.onresult = (event: any) => {
        const text = event.results[0][0].transcript;
        setInputValue(text);
        setIsListening(false);
      };

      rec.onerror = (e: any) => {
        console.error("Speech recognition error:", e);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    }
  }, []);

  // Speak bot text using SpeechSynthesis
  const speakText = (text: string) => {
    if (isMuted || typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel(); // Cancel any current utterances
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "es-ES";
    utterance.rate = 1.0;
    utterance.pitch = 1.05; // Slightly youthful/helpful pitch
    window.speechSynthesis.speak(utterance);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
    if (isMuted && messages.length > 0) {
      // Speak the last bot message if unmuting
      const lastBotMsg = [...messages].reverse().find(m => m.sender === "bot");
      if (lastBotMsg) {
        setTimeout(() => speakText(lastBotMsg.text), 100);
      }
    }
  };

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert("La entrada de voz no está soportada o no está permitida en este navegador.");
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      setIsListening(true);
      recognitionRef.current.start();
    }
  };

  // Reset chat session
  const resetChat = () => {
    localStorage.removeItem("hikari_chat_log");
    localStorage.removeItem("hikari_chat_state");
    localStorage.removeItem("hikari_chat_lead");
    setCurrentState("IDLE");
    setLeadData({ name: "", age: "", phone: "", interest: "" });
    const initialMessage: ChatMessage = {
      id: "reset-1",
      sender: "bot",
      text: "Entendido, reiniciemos nuestro chat. ¡Oss! ¿Cómo te gustaría continuar en Dojo Hikari?",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      quickReplies: ["Reservar Clase Gratis 🥋", "Preguntas Frecuentes ❓", "Ver Horarios y Precios 📅"]
    };
    setMessages([initialMessage]);
    speakText(initialMessage.text);
  };

  // Main state-machine dialog process
  const processUserResponse = async (userText: string) => {
    // 1. Add user message
    const userMsg: ChatMessage = {
      id: Math.random().toString(),
      sender: "user",
      text: userText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);

    // Handle universal back-to-menu command
    const cleanedText = userText.trim().toLowerCase();
    if (cleanedText === "volver" || cleanedText === "inicio" || cleanedText === "menu") {
      setCurrentState("IDLE");
      const botMsgText = "De vuelta al inicio. ¿En qué te puedo asesorar ahora?";
      const botReply: ChatMessage = {
        id: Math.random().toString(),
        sender: "bot",
        text: botMsgText,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        quickReplies: ["Reservar Clase Gratis 🥋", "Preguntas Frecuentes ❓", "Ver Horarios y Precios 📅"],
      };
      setMessages((prev) => [...prev, botReply]);
      speakText(botMsgText);
      return;
    }

    // Temporary values to state machine
    let nextState: ChatbotState = currentState;
    let botResponseText = "";
    let quickReplies: string[] = [];

    switch (currentState) {
      case "IDLE":
        if (userText.includes("Clase Gratis") || userText.includes("Reservar") || userText.includes("clase")) {
          nextState = "COLLECT_NAME";
          botResponseText = "¡Excelente elección! El karate forja carácter, disciplina y confianza. Para iniciar con tu inscripción de cortesía, ¿cuál es tu nombre completo?";
        } else if (userText.includes("Preguntas") || userText.includes("FAQ")) {
          nextState = "FAQ_MENU";
          botResponseText = "Aquí tienes las dudas más comunes de nuestros ingresantes. Selecciona una pregunta para responderte de inmediato:";
          quickReplies = [...chatbotConfig.faqs.map(f => f.question), "Volver al Inicio 🥋"];
        } else if (userText.includes("Horarios") || userText.includes("Precios") || userText.includes("Horarios y Precios")) {
          botResponseText = `Nuestros horarios por categoría son:\n\n• Niños: ${chatbotConfig.schedules.kids}\n• Jóvenes: ${chatbotConfig.schedules.teens}\n• Adultos: ${chatbotConfig.schedules.adults}\n\nLos costos de inversión son:\n\n• Niños: ${chatbotConfig.prices.kids}\n• Jóvenes: ${chatbotConfig.prices.teens}\n• Adultos: ${chatbotConfig.prices.adults}\n\n¿Quieres agendar una clase de prueba gratuita?`;
          quickReplies = ["Reservar Clase Gratis 🥋", "Hacer otra pregunta ❓"];
        } else {
          // Semi-intelligent fallback keyword check
          const foundFaq = chatbotConfig.faqs.find(f =>
            cleanedText.includes(f.question.toLowerCase().replace(/¿|\?/g, "")) ||
            cleanedText.includes("inicio") ||
            cleanedText.includes("enseña") ||
            cleanedText.includes("precio") ||
            cleanedText.includes("edad") ||
            cleanedText.includes("ropa")
          );

          if (cleanedText.includes("edad")) {
            botResponseText = `Enseñamos desde los 7 años. Categorías: Niños (${chatbotConfig.prices.kids}), Jóvenes (${chatbotConfig.prices.teens}) y Adultos (${chatbotConfig.prices.adults}).`;
            quickReplies = ["Reservar Clase Gratis 🥋", "Preguntas Frecuentes ❓"];
          } else if (cleanedText.includes("precio") || cleanedText.includes("costo") || cleanedText.includes("cuanto")) {
            botResponseText = `Mensualidades: Niños (${chatbotConfig.prices.kids}), Jóvenes (${chatbotConfig.prices.teens}), Adultos (${chatbotConfig.prices.adults}). Matrícula gratuita.`;
            quickReplies = ["Reservar Clase Gratis 🥋", "Preguntas Frecuentes ❓"];
          } else if (foundFaq) {
            botResponseText = foundFaq.answer;
            quickReplies = ["Reservar Clase Gratis 🥋", "Preguntas Frecuentes ❓"];
          } else {
            botResponseText = "Disculpa, no logré comprender del todo esa frase. ¿Te gustaría matricularte en una clase gratuita o consultar sobre nuestros costos y horarios?";
            quickReplies = ["Reservar Clase Gratis 🥋", "Ver Horarios y Precios 📅", "Preguntas Frecuentes ❓"];
          }
        }
        break;

      case "FAQ_MENU":
        const faqMatch = chatbotConfig.faqs.find((f) => f.question === userText);
        if (faqMatch) {
          botResponseText = faqMatch.answer;
          quickReplies = ["Ver otras preguntas ❓", "Reservar Clase Gratis 🥋", "Volver al Inicio 🥋"];
        } else if (userText.includes("otras preguntas") || userText === "Ver otras preguntas ❓") {
          botResponseText = "Por favor selecciona otra pregunta frecuente de la lista:";
          quickReplies = [...chatbotConfig.faqs.map(f => f.question), "Volver al Inicio 🥋"];
        } else {
          // Volver
          nextState = "IDLE";
          botResponseText = "¿Cómo te gustaría continuar en Dojo Hikari?";
          quickReplies = ["Reservar Clase Gratis 🥋", "Preguntas Frecuentes ❓", "Ver Horarios y Precios 📅"];
        }
        break;

      case "COLLECT_NAME":
        setLeadData((prev) => ({ ...prev, name: userText }));
        nextState = "COLLECT_AGE";
        botResponseText = `Mucho gusto, ${userText}. ¿Qué edad tienes? Esto nos ayuda a derivar tu entrenamiento al nivel ideal.`;
        break;

      case "COLLECT_AGE":
        const parsedAge = parseInt(userText.replace(/[^0-9]/g, ""));
        if (isNaN(parsedAge) || parsedAge <= 0 || parsedAge > 120) {
          botResponseText = "Por favor, ingresa una edad numérica válida para poder clasificar la categoría.";
          quickReplies = ["Tengo 8 años", "Tengo 15 años", "Tengo 25 años"];
        } else {
          let category = "Adultos (18+)";
          let interestKey = "adultos";
          if (parsedAge <= 12) {
            category = "Niños (4-12 años)";
            interestKey = "niño";
          } else if (parsedAge <= 17) {
            category = "Adolescentes (13-17 años)";
            interestKey = "adolescente";
          } else {
            interestKey = "adulto";
          }

          setLeadData((prev) => ({ ...prev, age: parsedAge.toString(), interest: interestKey }));
          nextState = "COLLECT_PHONE";
          botResponseText = `¡Estupendo! Te corresponde el grupo de de ${category}. ¿A qué número telefónico de WhatsApp nos podemos comunicar para coordinar tu clase?`;
        }
        break;

      case "COLLECT_PHONE":
        const cleanedPhone = userText.replace(/[^0-9+]/g, "");
        if (cleanedPhone.length < 7) {
          botResponseText = "Por favor, proporciona un teléfono o celular válido para ponernos en contacto contigo.";
        } else {
          setLeadData((prev) => ({ ...prev, phone: cleanedPhone }));
          nextState = "COLLECT_CONFIRM_TRIAL";
          botResponseText = `¡Gracias! Hemos preparado todo en la agenda. ¿Confirmas agendar tu membresía de cortesía para el próximo horario del grupo de ${leadData.interest === "niño" ? "Niños" : leadData.interest === "adolescente" ? "Jóvenes/Adolescentes" : "Adultos"}?`;
          quickReplies = ["Sí, confirmo clase gratis ✅", "Quiero modificar un dato ✏️", "No, cancelar ❌"];
        }
        break;

      case "COLLECT_CONFIRM_TRIAL":
        if (userText.includes("Sí") || userText.includes("confirmo") || userText === "Sí, confirmo clase gratis ✅") {
          // POST Lead payload securely to Express database API
          try {
            nextState = "COMPLETED";
            botResponseText = "⏳ Procesando tu reservación en la base de datos de Dojo Hikari...";

            const loadingBotMsg: ChatMessage = {
              id: Math.random().toString(),
              sender: "bot",
              text: botResponseText,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            };
            setMessages((prev) => [...prev, loadingBotMsg]);

            const finalNotes = `Cupo de prueba gratuita confirmado. Estudiante: ${leadData.name}, Edad: ${leadData.age}`;
            const response = await fetch("/api/leads", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: leadData.name,
                age: leadData.age,
                phone: leadData.phone,
                interest: leadData.interest,
                notes: finalNotes,
              })
            });

            if (!response.ok) {
              throw new Error("HTTP error: " + response.status);
            }

            // Remove loading message
            setMessages((prev) => prev.filter(m => m.text !== botResponseText));

            // Completed final welcome message
            const calendarUrl = `${chatbotConfig.freeClassCalendarLink}`;
            const waMessage = encodeURIComponent(`Hola Sensei, acabo de registrar mi clase de prueba gratis en Dojo Hikari.\nNombre: ${leadData.name}\nCategoría: ${leadData.interest === "niño" ? "Niños" : leadData.interest === "adolescente" ? "Adolescentes" : "Adultos"}`);
            const waUrl = `https://wa.me/${chatbotConfig.whatsappNumber.replace(/[^0-9]/g, "")}?text=${waMessage}`;

            botResponseText = `¡Oss, ${leadData.name}! 🎉 Tu matrícula gratuita ha sido agendada con éxito en la base de datos de Dojo Hikari. El Sensei ha sido notificado por correo electrónico.\n\nPara facilitar tu asistencia, selecciona un botón abajo para agregarlo a tu Google Calendar o escribirnos directamente al WhatsApp oficial:`;

            const finalBotMsg: ChatMessage = {
              id: Math.random().toString(),
              sender: "bot",
              text: botResponseText,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              quickReplies: ["WhatsApp Directo 💬", "Agregar a Google Calendar 📅", "Volver al Inicio 🥋"]
            };

            // Custom handle links in component UI
            setMessages((prev) => [...prev, finalBotMsg]);
            speakText("¡Felicidades! Tu clase de prueba gratuita ha sido registrada con éxito en Dojo Hikari. Te esperamos descalzos en el tatami.");
            setCurrentState("COMPLETED");

            // Store URLs helper
            (window as any)._waUrl = waUrl;
            (window as any)._calendarUrl = calendarUrl;

            return;

          } catch (error) {
            console.error("Error submitting lead:", error);

            // Removing loader
            setMessages((prev) => prev.filter(m => m.text !== botResponseText));

            botResponseText = "¡Oh! Surgió un contratiempo de conexión con el Dojo. No te preocupes, el sistema guardó tus datos localmente en tu terminal. ¿Podrías intentar confirmar nuevamente?";
            quickReplies = ["Sí, retransmitir confirmación 🔄", "Volver al Inicio 🥋"];
          }
        } else if (userText.includes("modificar") || userText === "Quiero modificar un dato ✏️") {
          nextState = "COLLECT_NAME";
          botResponseText = "Entendido. Volvamos a empezar. ¿Cuál es tu nombre completo?";
        } else {
          nextState = "IDLE";
          botResponseText = "Clase de prueba cancelada. ¿Hay algo más que te gustaría hacer en el Dojo Hikari?";
          quickReplies = ["Ver Horarios y Precios 📅", "Preguntas Frecuentes ❓"];
        }
        break;

      case "COMPLETED":
        if (userText === "WhatsApp Directo 💬") {
          const wa = (window as any)._waUrl || `https://wa.me/${chatbotConfig.whatsappNumber}`;
          window.open(wa, "_blank");
          botResponseText = "Abriendo chat oficial del Dojo. ¡Oss!";
          quickReplies = ["Volver al Inicio 🥋"];
        } else if (userText === "Agregar a Google Calendar 📅") {
          const cal = (window as any)._calendarUrl || chatbotConfig.freeClassCalendarLink;
          window.open(cal, "_blank");
          botResponseText = "Agregando evento a tu calendario. ¡Nos vemos en el tatami! 🥋";
          quickReplies = ["Volver al Inicio 🥋"];
        } else {
          nextState = "IDLE";
          botResponseText = "¿Cómo te puedo atender en el Dojo Hikari ahora?";
          quickReplies = ["Reservar Clase Gratis 🥋", "Preguntas Frecuentes ❓", "Ver Horarios y Precios 📅"];
        }
        break;
    }

    // Set new states
    setCurrentState(nextState);

    const botMessage: ChatMessage = {
      id: Math.random().toString(),
      sender: "bot",
      text: botResponseText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      quickReplies: quickReplies.length > 0 ? quickReplies : undefined,
    };

    // Stagger speech a little for realism
    setTimeout(() => {
      setMessages((prev) => [...prev, botMessage]);
      speakText(botResponseText);
    }, 450);
  };

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputValue.trim()) return;

    const textToSend = inputValue;
    setInputValue("");
    processUserResponse(textToSend);
  };

  const handleQuickReply = (text: string) => {
    processUserResponse(text);
  };

  return (
    <>
      {/* Floating Action Button */}
      <div className="fixed bottom-6 right-6 z-40">
        <button
          id="btn-chatbot-float"
          onClick={() => setIsOpen(!isOpen)}
          className="relative bg-[#ffd200] hover:bg-[#ffbe00] text-black p-4 rounded-full shadow-2xl transition-transform hover:scale-105 duration-300 flex items-center justify-center cursor-pointer focus:outline-none shadow-gold-glow"
        >
          <span className="absolute inline-flex h-full w-full rounded-full bg-[#ffd200] opacity-40 animate-ping -z-10"></span>
          {isOpen ? <X className="w-6 h-6 text-black animate-spin-once" /> : <MessageSquare className="w-6 h-6 text-black" />}
        </button>
      </div>

      {/* Chatbot Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="chatbot-window-container"
            initial={{ opacity: 0, scale: 0.95, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 30 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="fixed bottom-24 right-6 w-96 max-w-[calc(100vw-2rem)] h-[540px] bg-[#0d0e12] rounded-2xl shadow-3xl overflow-hidden flex flex-col border border-stone-850 z-50 text-stone-200"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-[#0c0d10] to-[#15171c] text-white px-4 py-3.5 flex items-center justify-between border-b border-stone-850 shadow-md">
              <div className="flex items-center gap-3">
                <div className="relative w-9 h-9 bg-[#ffd200] rounded-full flex items-center justify-center font-bold text-sm tracking-wide text-black border-2 border-stone-850">
                  光
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border border-stone-900"></span>
                </div>
                <div>
                  <h4 className="font-bold text-sm leading-tight tracking-wide text-white">Hikari-Bot 🥋</h4>
                  <p className="text-[10px] text-gray-400 flex items-center gap-1 font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00e5ff] inline-block animate-pulse"></span>
                    Asistente Inteligente
                  </p>
                </div>
              </div>

              {/* Header Controls */}
              <div className="flex items-center gap-2">
                <button
                  id="btn-chatbot-mute"
                  onClick={toggleMute}
                  className="p-1 px-1.5 rounded hover:bg-white/10 text-[#00e5ff] hover:text-white transition-colors cursor-pointer"
                  title={isMuted ? "Activar Voz" : "Silenciar Voz"}
                >
                  {isMuted ? <VolumeX className="w-4 h-4 text-stone-400" /> : <Volume2 className="w-4 h-4 text-[#ffd200] animate-pulse" />}
                </button>
                <button
                  id="btn-chatbot-reset"
                  onClick={resetChat}
                  className="text-xs text-stone-400 hover:text-[#ffd200] p-1 rounded hover:bg-white/10"
                  title="Reiniciar chat"
                >
                  Reiniciar
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded hover:bg-white/10 text-stone-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Conversation area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#07080a]">
              {messages.map((msg, index) => (
                <div key={msg.id || index} className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                      msg.sender === "user"
                        ? "bg-[#00e5ff] text-black font-semibold rounded-br-none"
                        : "bg-[#131417] text-stone-200 border border-stone-850 rounded-bl-none whitespace-pre-wrap"
                    }`}
                  >
                    <p className="leading-relaxed">{msg.text}</p>
                    <span className={`block text-[9px] mt-1 text-right leading-none ${msg.sender === "user" ? "text-stone-800" : "text-stone-400"}`}>
                      {msg.timestamp}
                    </span>
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Quick replies */}
            {messages.length > 0 && messages[messages.length - 1].sender === "bot" && messages[messages.length - 1].quickReplies && (
              <div className="px-4 py-2 bg-[#0c0d10] border-t border-stone-850 overflow-x-auto flex gap-2 no-scrollbar">
                {messages[messages.length - 1].quickReplies?.map((reply, i) => (
                  <button
                    key={i}
                    onClick={() => handleQuickReply(reply)}
                    className="flex-shrink-0 bg-[#131417] border border-stone-800 hover:border-[#ffd200] hover:text-[#ffd200] text-stone-300 text-xs py-1.5 px-3 rounded-full transition-colors cursor-pointer shadow-xs font-medium"
                  >
                    {reply}
                  </button>
                ))}
              </div>
            )}

            {/* Input Form */}
            <form onSubmit={handleSendMessage} className="p-3 bg-[#131417] border-t border-stone-850 flex items-center gap-2">
              <button
                type="button"
                id="btn-chatbot-dictate"
                onClick={toggleListening}
                className={`p-2 rounded-xl transition-colors cursor-pointer border ${
                  isListening
                    ? "bg-[#ffd200]/10 border-[#ffd200]/45 text-[#ffd200] animate-pulse"
                    : "bg-[#1c1e22] border-stone-800 text-stone-400 hover:bg-[#131417] hover:text-stone-200"
                }`}
                title={isListening ? "Escuchando..." : "Dictar por voz"}
              >
                {isListening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              </button>

              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={isListening ? "Escuchando tu voz..." : "Pregúntale a Hikari-Bot..."}
                disabled={isListening}
                className="flex-1 bg-[#1a1c20] border border-stone-800 hover:border-stone-700 focus:border-[#ffd200]/40 focus:outline-none rounded-xl px-3 py-2 text-sm text-white placeholder:text-stone-500"
              />

              <button
                type="submit"
                id="btn-chatbot-send"
                disabled={!inputValue.trim()}
                className="p-2 bg-[#ffd200] disabled:bg-[#1a1c20] disabled:text-stone-600 text-black font-extrabold rounded-xl hover:bg-[#ffbe00] transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
