import React, { useState, useEffect } from "react";
import { signInWithPopup, signOut, onAuthStateChanged, User } from "firebase/auth";
import { auth, googleAuthProvider } from "../lib/firebase.ts";
import { DojoStats, Lead, Contact, Member, Photo, DojoConfig } from "../types.ts";
import {
  Users,
  MessageSquare,
  ShieldAlert,
  LogOut,
  Calendar,
  Phone,
  Mail,
  UserCheck,
  TrendingUp,
  RotateCw,
  Clock,
  ArrowUpRight,
  Plus,
  Trash2,
  Edit,
  Save,
  Settings,
  Camera,
  Printer,
  FileDown
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
  Legend
} from "recharts";

interface AdminUser {
  uid: string;
  email: string;
  displayName: string;
  token: string;
}

export default function Dashboard({
  onConfigChange,
  onPhotosChange,
}: {
  onConfigChange?: (config: any) => void;
  onPhotosChange?: (photos: any[]) => void;
} = {}) {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(() => {
    const saved = localStorage.getItem("dojo_admin_session");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return null;
  });
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [stats, setStats] = useState<DojoStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [activeTab, setActiveTab] = useState<"leads" | "alumnos" | "usuarios" | "contacts" | "gestionar" | "reportes" | "asistencias" | "security">("leads");

  // Manage Dojo info edit states
  const [kidsAge, setKidsAge] = useState("7 años");
  const [kidsSchedule, setKidsSchedule] = useState("");
  const [teensSchedule, setTeensSchedule] = useState("");
  const [adultsSchedule, setAdultsSchedule] = useState("");
  const [birthdayMessage, setBirthdayMessage] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSuccess, setConfigSuccess] = useState("");

  // Manage Photos edit states
  const [photoId, setPhotoId] = useState<number | null>(null); // null means create, number means edit
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoTitle, setPhotoTitle] = useState("");
  const [photoCategory, setPhotoCategory] = useState<"todos" | "clases" | "graduaciones" | "sede">("clases");
  const [photoDesc, setPhotoDesc] = useState("");
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [photoSuccess, setPhotoSuccess] = useState("");
  const [photoError, setPhotoError] = useState("");

  // Manage Student/Practicante register states
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [regFirstName, setRegFirstName] = useState("");
  const [regLastName, setRegLastName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regDob, setRegDob] = useState("");
  const [regGender, setRegGender] = useState<"M" | "F">("M");
  const [regAddress, setRegAddress] = useState("");
  const [regShift, setRegShift] = useState("turno_A");
  const [regIsMinor, setRegIsMinor] = useState(false);
  const [regParentName, setRegParentName] = useState("");
  const [regParentPhone, setRegParentPhone] = useState("");
  const [regParentRelationship, setRegParentRelationship] = useState("");
  const [registeringStudent, setRegisteringStudent] = useState(false);
  const [registerSuccess, setRegisterSuccess] = useState("");
  const [registerError, setRegisterError] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<Member | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<number | null>(null);

  // Security incidents, block lockouts, and manual unlock states
  const [incidents, setIncidents] = useState<any[]>([]);
  const [loadingIncidents, setLoadingIncidents] = useState(false);
  const [securitySuccess, setSecuritySuccess] = useState("");
  const [securityError, setSecurityError] = useState("");
  const [securitySearchQuery, setSecuritySearchQuery] = useState("");
  const [securityFilterSeverity, setSecurityFilterSeverity] = useState<string>("all");

  const fetchSecurityIncidents = async (token: string) => {
    setLoadingIncidents(true);
    setSecurityError("");
    try {
      const response = await fetch("/api/admin/security-incidents", {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setIncidents(data.incidents || []);
      } else {
        setSecurityError(data.error || "No se pudieron obtener registros de seguridad.");
      }
    } catch (err: any) {
      console.error(err);
      setSecurityError("Error de sincronización con el servidor de seguridad.");
    } finally {
      setLoadingIncidents(false);
    }
  };

  const handleUnlockAccount = async (memberId: number, name: string) => {
    if (!adminUser) return;
    if (!confirm(`¿Está completamente seguro de que desea desbloquear y reactivar de forma segura la cuenta del practicante ${name}?`)) return;

    setLoadingIncidents(true);
    try {
      const response = await fetch(`/api/admin/members/${memberId}/unlock`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminUser.token}`
        }
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Error al desbloquear.");
      }
      setSecuritySuccess(`¡Oss! ${data.message || "La cuenta ha sido reactivada."}`);
      setTimeout(() => setSecuritySuccess(""), 4000);
      // Refresh
      fetchSecurityIncidents(adminUser.token);
      fetchDojoStats(adminUser.token);
    } catch (err: any) {
      setSecurityError(err.message || "Error al intentar desbloquear.");
      setTimeout(() => setSecurityError(""), 4000);
    } finally {
      setLoadingIncidents(false);
    }
  };

  // Karate Attendance React States
  const getTodayString = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };
  const [attendanceDate, setAttendanceDate] = useState(getTodayString());
  const [attendanceShiftFilter, setAttendanceShiftFilter] = useState<"all" | "turno_A" | "turno_B" | "turno_C">("all");
  const [attendanceList, setAttendanceList] = useState<any[]>([]);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [attendanceSuccessMsg, setAttendanceSuccessMsg] = useState("");
  const [attendanceErrorMsg, setAttendanceErrorMsg] = useState("");

  const [reportType, setReportType] = useState<"semanal" | "mensual" | "trimestral" | "anual">("semanal");
  const [reportWeekRef, setReportWeekRef] = useState(getTodayString());
  const [reportMonth, setReportMonth] = useState(new Date().getMonth() + 1); // 1-12
  const [reportYear, setReportYear] = useState(new Date().getFullYear());
  const [reportQuarter, setReportQuarter] = useState(Math.floor(new Date().getMonth() / 3) + 1); // 1-4
  const [reportShiftFilter, setReportShiftFilter] = useState<"all" | "turno_A" | "turno_B" | "turno_C">("all");
  const [reportData, setReportData] = useState<any>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportErrorMsg, setReportErrorMsg] = useState("");
  const [attendanceReportSearchQuery, setAttendanceReportSearchQuery] = useState("");
  const [sortByColumn, setSortByColumn] = useState<"name" | "rate" | "present" | "tardy" | "absent" | "total">("name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  const [downloadingReport, setDownloadingReport] = useState(false);
  const [reportShift, setReportShift] = useState<"all" | "turno_A" | "turno_B" | "turno_C">("all");
  const [reportSearchQuery, setReportSearchQuery] = useState("");
  const [alumnosFilter, setAlumnosFilter] = useState<"activos" | "retirados">("activos");

  const calculateAge = (birthdate: string) => {
    if (!birthdate) return 0;
    const today = new Date();
    const birthDate = new Date(birthdate);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  // Watch dob changes to auto-toggle regIsMinor
  useEffect(() => {
    if (regDob) {
      const computedAge = calculateAge(regDob);
      setRegIsMinor(computedAge < 18);
    } else {
      setRegIsMinor(false);
    }
  }, [regDob]);

  // Populate config from database settings when stats load
  useEffect(() => {
    if (stats && stats.config) {
      setKidsAge(stats.config.kidsAge || "7 años");
      setKidsSchedule(stats.config.kidsSchedule || "");
      setTeensSchedule(stats.config.teensSchedule || "");
      setAdultsSchedule(stats.config.adultsSchedule || "");
      setBirthdayMessage(stats.config.birthdayMessage || "Hola Sra/Sr {{parentName}}, desde Dojo Hikari Karate Do le enviamos un gran saludo y un ¡Feliz Cumpleaños! a nuestro practicante {{studentName}}. Estamos sumamente orgullosos de su perseverancia, respeto y espíritu de superación en el Tatami. ¡Que pase un día excelente rodeado de su familia con mucha salud y alegría! Oss. 🥋🎂");
    }
  }, [stats]);

  // Load security records when activeTab changes to safety security
  useEffect(() => {
    if (activeTab === "security" && adminUser?.token) {
      fetchSecurityIncidents(adminUser.token);
    }
  }, [activeTab, adminUser]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser) return;
    setSavingConfig(true);
    setConfigSuccess("");
    setErrorMsg("");

    try {
      const response = await fetch("/api/admin/config", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminUser.token}`
        },
        body: JSON.stringify({
          kidsAge,
          kidsSchedule,
          teensSchedule,
          adultsSchedule,
          birthdayMessage
        })
      });

      if (!response.ok) {
        throw new Error("Error al guardar la configuración.");
      }

      setConfigSuccess("¡Configuración de horarios actualizada de forma segura!");
      fetchDojoStats(adminUser.token);
    } catch (err: any) {
      setErrorMsg(err.message || "Ocurrió un error al guardar los horarios.");
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser) return;

    if (!photoUrl || !photoTitle || !photoDesc) {
      setPhotoError("Todos los campos de la fotografía son obligatorios.");
      return;
    }

    setSavingPhoto(true);
    setPhotoSuccess("");
    setPhotoError("");
    setErrorMsg("");

    try {
      const payload: any = {
        url: photoUrl,
        title: photoTitle,
        category: photoCategory,
        desc: photoDesc
      };
      if (photoId) {
        payload.id = photoId;
      }

      const response = await fetch("/api/admin/photos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminUser.token}`
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error("No se pudo guardar la foto.");
      }

      setPhotoSuccess(photoId ? "Fotografía editada exitosamente." : "Fotografía agregada a la galería del Dojo.");
      // Reset form
      setPhotoId(null);
      setPhotoUrl("");
      setPhotoTitle("");
      setPhotoCategory("clases");
      setPhotoDesc("");

      fetchDojoStats(adminUser.token);
    } catch (err: any) {
      setPhotoError(err.message || "Ocurrió un error al guardar la foto.");
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleDeletePhoto = async (id: number) => {
    if (!adminUser) return;
    if (!confirm("¿Está seguro de que desea eliminar esta fotografía?")) return;

    setErrorMsg("");
    setPhotoSuccess("");
    setPhotoError("");

    try {
      const response = await fetch(`/api/admin/photos/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${adminUser.token}`
        }
      });

      if (!response.ok) {
        throw new Error("No se pudo eliminar la foto.");
      }

      setPhotoSuccess("Fotografía eliminada exitosamente del Dojo.");
      fetchDojoStats(adminUser.token);
    } catch (err: any) {
      setPhotoError(err.message || "Ocurrió un error al eliminar la foto.");
    }
  };

  const handleEditStudentClick = (student: Member) => {
    setRegFirstName(student.firstName || "");
    setRegLastName(student.lastName || "");
    setRegEmail(student.email || "");
    setRegPassword(""); // empty to preserve or change
    setRegPhone(student.phone || "");
    setRegDob(student.dob || "");
    setRegGender((student.gender as any) || "M");
    setRegAddress(student.address || "");
    setRegShift(student.shift || "turno_A");

    const age = student.dob ? calculateAge(student.dob) : 0;
    const isMinor = age < 18;
    setRegIsMinor(isMinor);
    setRegParentName(isMinor ? student.parentName || "" : "");
    setRegParentPhone(isMinor ? student.parentPhone || "" : "");
    setRegParentRelationship(isMinor ? student.parentRelationship || "" : "");

    setIsEditing(true);
    setEditingStudentId(student.id);
    setRegisterSuccess("");
    setRegisterError("");
    setShowRegisterForm(true);
    setSelectedStudent(null); // Close display modal if open
  };

  const handleCancelRegisterOrEdit = () => {
    setRegFirstName("");
    setRegLastName("");
    setRegEmail("");
    setRegPassword("");
    setRegPhone("");
    setRegDob("");
    setRegGender("M");
    setRegAddress("");
    setRegShift("turno_A");
    setRegIsMinor(false);
    setRegParentName("");
    setRegParentPhone("");
    setRegParentRelationship("");

    setIsEditing(false);
    setEditingStudentId(null);
    setRegisterError("");
    setRegisterSuccess("");
    setShowRegisterForm(false);
  };

  const handleRegisterStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser) return;

    setRegisteringStudent(true);
    setRegisterSuccess("");
    setRegisterError("");

    try {
      const studentAge = regDob ? calculateAge(regDob) : 0;
      const isMinor = regDob ? studentAge < 18 : false;

      const payload: any = {
        firstName: regFirstName,
        lastName: regLastName,
        email: regEmail,
        phone: regPhone,
        dob: regDob || null,
        gender: regGender,
        address: regAddress || null,
        parentName: isMinor ? regParentName : null,
        parentPhone: isMinor ? regParentPhone : null,
        parentRelationship: isMinor ? regParentRelationship : null,
        shift: regShift,
      };

      if (isEditing) {
        if (regPassword.trim() !== "") {
          payload.password = regPassword;
        }
      } else {
        payload.password = regPassword;
      }

      const url = isEditing ? `/api/admin/members/${editingStudentId}` : "/api/admin/members";
      const method = isEditing ? "PUT" : "POST";

      const response = await fetch(url, {
        method: method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminUser.token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Ocurrió un error al ${isEditing ? "actualizar" : "registrar"} al practicante.`);
      }

      setRegisterSuccess(
        isEditing
          ? `¡Ficha de datos de ${regFirstName} ${regLastName} actualizada con éxito!`
          : `¡Ficha de datos creada con éxito! El usuario del practicante es '${regEmail}' con la clave proporcionada.`
      );

      // Clear fields
      setRegFirstName("");
      setRegLastName("");
      setRegEmail("");
      setRegPassword("");
      setRegPhone("");
      setRegDob("");
      setRegGender("M");
      setRegAddress("");
      setRegShift("turno_A");
      setRegParentName("");
      setRegParentPhone("");
      setRegParentRelationship("");

      setIsEditing(false);
      setEditingStudentId(null);
      setShowRegisterForm(false);

      // Refresh list
      fetchDojoStats(adminUser.token);
    } catch (err: any) {
      setRegisterError(err.message || "Error al registrar al practicante.");
    } finally {
      setRegisteringStudent(false);
    }
  };

  const handleDeleteStudent = async (id: number) => {
    if (!adminUser) return;
    if (!confirm("¿Está seguro de que desea eliminar permanentemente la ficha de este practicante? El acceso de su usuario también será revocado.")) return;

    try {
      const response = await fetch(`/api/admin/members/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${adminUser.token}`
        }
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Error al eliminar");
      }
      fetchDojoStats(adminUser.token);
    } catch (err: any) {
      alert(err.message || "Ocurrió un error.");
    }
  };

  const handleToggleStudentStatus = async (memberId: number, currentStatus: string) => {
    if (!adminUser) return;
    const newStatus = currentStatus === "retirado" ? "activo" : "retirado";
    const confirmMessage = newStatus === "retirado"
      ? "¿Está seguro de que desea retirar temporalmente a este practicante? Su acceso a la aplicación será suspendido y no figurará en las listas de asistencia diaria."
      : "¿Desea reactivar el acceso de este practicante?";

    if (!confirm(confirmMessage)) return;

    try {
      const response = await fetch(`/api/admin/members/${memberId}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminUser.token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Error al actualizar estado");
      }
      setRegisterSuccess(
        newStatus === "retirado"
          ? "El practicante has sido retirado temporalmente. Acceso revocado."
          : "¡Oss! El practicante ha sido reactivado con éxito."
      );
      setTimeout(() => setRegisterSuccess(""), 4000);
      fetchDojoStats(adminUser.token);
    } catch (err: any) {
      alert(err.message || "Ocurrió un error.");
    }
  };

  const handlePrintFicha = (memberId: number) => {
    if (!adminUser) return;
    const token = encodeURIComponent(adminUser.token);
    window.open(`/api/admin/members/${memberId}/print?token=${token}`, "_blank");
  };

  const handleEditPhoto = (photo: Photo) => {
    setPhotoId(photo.id);
    setPhotoUrl(photo.url);
    setPhotoTitle(photo.title);
    setPhotoCategory(photo.category);
    setPhotoDesc(photo.desc);
    // Scroll to form or message
    setPhotoError("");
    setPhotoSuccess("");
  };

  const handleCancelPhotoEdit = () => {
    setPhotoId(null);
    setPhotoUrl("");
    setPhotoTitle("");
    setPhotoCategory("clases");
    setPhotoDesc("");
    setPhotoError("");
    setPhotoSuccess("");
  };

  // Custom credentials inputs
  const [inputUsername, setInputUsername] = useState("");
  const [inputPassword, setInputPassword] = useState("");
  const [customLoginLoading, setCustomLoginLoading] = useState(false);

  const COLORS = ["#ffd200", "#00e5ff", "#c5a880"];

  // Monitor Auth Changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setLoadingAuth(true);
        try {
          const token = await user.getIdToken();
          await syncAdminUser(user);
          const customUser: AdminUser = {
            uid: user.uid,
            email: user.email || "unknown@email.com",
            displayName: user.displayName || user.email || "Sensei Google",
            token: token
          };
          localStorage.setItem("dojo_admin_session", JSON.stringify(customUser));
          setAdminUser(customUser);
          fetchDojoStats(token);
        } catch (err) {
          console.error("Error setting custom user:", err);
        } finally {
          setLoadingAuth(false);
        }
      } else {
        const currentStored = localStorage.getItem("dojo_admin_session");
        if (currentStored) {
          try {
            const parsed = JSON.parse(currentStored);
            if (parsed.uid !== "admin_hikari") {
              setAdminUser(null);
              localStorage.removeItem("dojo_admin_session");
              setStats(null);
            }
          } catch (e) {}
        }
        setLoadingAuth(false);
      }
    });

    if (adminUser) {
      fetchDojoStats(adminUser.token);
    }

    return unsubscribe;
  }, []);

  // Sync user profiles in Postgres
  const syncAdminUser = async (user: User) => {
    try {
      const token = await user.getIdToken();
      await fetch("/api/admin/login-sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (err) {
      console.warn("User synchronization on backend failed:", err);
    }
  };

  // Download project compliance report in Word format (.docx)
  const handleDownloadReport = async () => {
    if (!adminUser) return;
    setDownloadingReport(true);
    try {
      const response = await fetch("/api/admin/reports/compliance", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${adminUser.token}`
        }
      });
      if (!response.ok) {
        throw new Error("No se pudo generar ni descargar el reporte de cumplimiento.");
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Reporte_Cumplimiento_Dojo_Hikari.docx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error(err);
      setErrorMsg("Error al descargar reporte técnico: " + (err.message || err));
    } finally {
      setDownloadingReport(false);
    }
  };

  // Fetch Stats from secure Express API
  const fetchDojoStats = async (token: string) => {
    setLoadingStats(true);
    setErrorMsg("");
    try {
      const response = await fetch("/api/admin/stats", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        throw new Error("HTTP Error syncing dashboard statistics: " + response.status);
      }
      const data = await response.json();
      setStats(data);
      if (onConfigChange && data.config) {
        onConfigChange(data.config);
      }
      if (onPhotosChange && data.photos) {
        onPhotosChange(data.photos);
      }
    } catch (error: any) {
      console.error(error);
      setErrorMsg("No se pudieron cargar las estadísticas de Dojo Hikari. Verifica tu conexión.");
    } finally {
      setLoadingStats(false);
    }
  };

  // Karate Attendance API Helpers
  const fetchAttendanceList = async (dateStr: string, token: string) => {
    setLoadingAttendance(true);
    setAttendanceErrorMsg("");
    try {
      const res = await fetch(`/api/admin/attendance/date/${dateStr}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "No se pudo cargar la asistencia.");
      setAttendanceList(json.data || []);
    } catch (err: any) {
      setAttendanceErrorMsg(err.message || "Error al obtener lista de asistencias del día.");
    } finally {
      setLoadingAttendance(false);
    }
  };

  const saveAttendanceList = async (recordsToSave: any[], dateStr: string, token: string) => {
    setSavingAttendance(true);
    setAttendanceSuccessMsg("");
    setAttendanceErrorMsg("");
    try {
      const res = await fetch(`/api/admin/attendance/bulk`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ date: dateStr, records: recordsToSave })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "No se pudo registrar la asistencia.");
      setAttendanceSuccessMsg("¡El control de asistencia de Karate se guardó correctamente!");
      fetchAttendanceList(dateStr, token);
    } catch (err: any) {
      setAttendanceErrorMsg(err.message || "Ocurrió un error al guardar la asistencia.");
    } finally {
      setSavingAttendance(false);
    }
  };

  const fetchAttendanceReport = async (
    typeStr: string,
    shiftStr: string,
    token: string,
    startDateVal?: string,
    endDateVal?: string
  ) => {
    setLoadingReport(true);
    setReportErrorMsg("");
    try {
      let url = `/api/admin/attendance/report?type=${typeStr}&shift=${shiftStr}`;
      if (startDateVal && endDateVal) {
        url += `&startDate=${startDateVal}&endDate=${endDateVal}`;
      }
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "No se pudo generar el reporte consolidado.");
      setReportData(json);
    } catch (err: any) {
      setReportErrorMsg(err.message || "Error al generar reporte de asistencia de Karate.");
    } finally {
      setLoadingReport(false);
    }
  };

  // Observers for Attendance marked view & Reports dashboard
  useEffect(() => {
    if (adminUser && activeTab === "asistencias") {
      fetchAttendanceList(attendanceDate, adminUser.token);
    }
  }, [activeTab, attendanceDate, adminUser]);

  useEffect(() => {
    if (adminUser && activeTab === "asistencias") {
      let startStr = "";
      let endStr = "";

      const formatDate = (dateObj: Date) => {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, "0");
        const d = String(dateObj.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      };

      if (reportType === "semanal") {
        if (reportWeekRef) {
          const refD = new Date(reportWeekRef + "T12:00:00");
          const day = refD.getDay(); // 0 is Sunday, 1 is Monday ...
          const diffToMonday = day === 0 ? -6 : 1 - day;
          const monday = new Date(refD.getTime() + diffToMonday * 24 * 60 * 60 * 1000);
          const sunday = new Date(monday.getTime() + 6 * 24 * 60 * 60 * 1000);
          startStr = formatDate(monday);
          endStr = formatDate(sunday);
        }
      } else if (reportType === "mensual") {
        startStr = `${reportYear}-${String(reportMonth).padStart(2, '0')}-01`;
        const lastDay = new Date(reportYear, reportMonth, 0).getDate();
        endStr = `${reportYear}-${String(reportMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      } else if (reportType === "trimestral") {
        let startMonth = 1;
        let endMonth = 3;
        if (reportQuarter === 2) { startMonth = 4; endMonth = 6; }
        else if (reportQuarter === 3) { startMonth = 7; endMonth = 9; }
        else if (reportQuarter === 4) { startMonth = 10; endMonth = 12; }
        
        startStr = `${reportYear}-${String(startMonth).padStart(2, '0')}-01`;
        const lastDay = new Date(reportYear, endMonth, 0).getDate();
        endStr = `${reportYear}-${String(endMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      } else if (reportType === "anual") {
        startStr = `${reportYear}-01-01`;
        endStr = `${reportYear}-12-31`;
      }

      fetchAttendanceReport(
        reportType,
        reportShiftFilter,
        adminUser.token,
        startStr || undefined,
        endStr || undefined
      );
    }
  }, [
    activeTab,
    reportType,
    reportShiftFilter,
    reportWeekRef,
    reportMonth,
    reportQuarter,
    reportYear,
    adminUser
  ]);

  const getSortedStudents = (students: any[]) => {
    if (!students) return [];
    let result = [...students];
    if (attendanceReportSearchQuery.trim() !== "") {
      const q = attendanceReportSearchQuery.toLowerCase();
      result = result.filter(s =>
        `${s.firstName || ""} ${s.lastName || ""}`.toLowerCase().includes(q)
      );
    }

    result.sort((a, b) => {
      let valA: any = "";
      let valB: any = "";

      if (sortByColumn === "name") {
        valA = `${a.lastName || ""} ${a.firstName || ""}`.toLowerCase();
        valB = `${b.lastName || ""} ${b.firstName || ""}`.toLowerCase();
      } else if (sortByColumn === "rate") {
        valA = a.rate;
        valB = b.rate;
      } else if (sortByColumn === "present") {
        valA = a.present;
        valB = b.present;
      } else if (sortByColumn === "tardy") {
        valA = a.tardy;
        valB = b.tardy;
      } else if (sortByColumn === "absent") {
        valA = a.absent;
        valB = b.absent;
      } else if (sortByColumn === "total") {
        valA = a.total;
        valB = b.total;
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });

    return result;
  };

  const handleGoogleLogin = async () => {
    try {
      setErrorMsg("");
      setLoadingAuth(true);
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: any) {
      console.error("Login Error:", err);
      setErrorMsg("Ocurrió un error al iniciar sesión con Google. Intente nuevamente.");
      setLoadingAuth(false);
    }
  };

  const handleCustomAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputUsername || !inputPassword) {
      setErrorMsg("Por favor, ingrese usuario y contraseña.");
      return;
    }

    setCustomLoginLoading(true);
    setErrorMsg("");

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: inputUsername.trim(),
          password: inputPassword,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Error de autenticación.");
      }

      const customUser: AdminUser = {
        uid: data.user.uid,
        email: data.user.email,
        displayName: data.user.displayName,
        token: data.token,
      };

      localStorage.setItem("dojo_admin_session", JSON.stringify(customUser));
      setAdminUser(customUser);
      fetchDojoStats(data.token);
    } catch (err: any) {
      setErrorMsg(err.message || "Usuario o contraseña inválidos.");
    } finally {
      setCustomLoginLoading(false);
    }
  };

  const handleSignOut = () => {
    signOut(auth);
    setAdminUser(null);
    localStorage.removeItem("dojo_admin_session");
    setStats(null);
  };

  // Pre-process age distribution charts
  const getPieData = () => {
    if (!stats) return [];
    return stats.ageGroups.map((g) => ({
      name: g.generation,
      value: g.count,
    }));
  };

  if (loadingAuth && !adminUser) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#0d0e12] text-stone-200 p-6">
        <RotateCw className="w-8 h-8 text-[#ffd200] animate-spin mb-4" />
        <p className="font-mono text-sm">Cargando base de credenciales de Dojo Hikari...</p>
      </div>
    );
  }

  // Admin Is Not Signed In: Render unified Google / credentials login gate
  if (!adminUser) {
    return (
      <div className="min-h-screen bg-[#07080a] text-white flex items-center justify-center p-6 relative overflow-hidden">
        {/* Decorative Dojo symbols */}
        <div className="absolute top-1/4 -left-32 w-96 h-96 bg-[#ffd200]/5 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-[#00e5ff]/5 rounded-full blur-3xl pointer-events-none"></div>

        <div className="bg-[#131417] max-w-md w-full border border-stone-850 rounded-3xl p-8 backdrop-blur-md shadow-2xl relative shadow-gold-glow">
          {/* Glowing corners */}
          <div className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-[#00e5ff] rounded-tl-3xl"></div>
          <div className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-[#00e5ff] rounded-tr-3xl"></div>
          <div className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-[#00e5ff] rounded-bl-3xl"></div>
          <div className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-[#00e5ff] rounded-br-3xl"></div>

          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-[#ffd200] rounded-2xl flex items-center justify-center font-extrabold text-2xl mx-auto shadow-lg shadow-amber-950/20 text-black mb-4">
              光
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white font-sans">Dojo Hikari Administration</h2>
            <p className="text-xs text-[#00e5ff] font-mono mt-1 uppercase tracking-widest font-bold">
              Shotokan Karate-Do Admin Portal
            </p>
          </div>

          <div className="space-y-4">
            {errorMsg && (
              <div className="bg-red-950/50 border border-red-900/50 text-red-200 text-xs rounded-xl p-3 flex gap-2 items-start animate-shake">
                <ShieldAlert className="w-4 h-4 flex-shrink-0 text-red-500 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Custom Admin Login Form */}
            <form onSubmit={handleCustomAdminLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5 font-mono uppercase tracking-wide">
                  Usuario Administrador
                </label>
                <input
                  type="text"
                  value={inputUsername}
                  onChange={(e) => setInputUsername(e.target.value)}
                  placeholder="Ej: 979238770"
                  disabled={customLoginLoading}
                  required
                  className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5 font-mono uppercase tracking-wide">
                  Contraseña
                </label>
                <input
                  type="password"
                  value={inputPassword}
                  onChange={(e) => setInputPassword(e.target.value)}
                  placeholder="Ingrese contraseña de Sensei"
                  disabled={customLoginLoading}
                  required
                  className="w-full bg-[#1c1e22] border border-stone-800 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={customLoginLoading}
                className="w-full flex items-center justify-center gap-2.5 bg-[#ffd200] hover:bg-[#ffbe00] disabled:bg-[#1a1c20] disabled:text-stone-600 text-black font-extrabold text-sm rounded-xl py-3.5 px-4 shadow-lg shadow-amber-950/20 transition-all duration-300 active:scale-98 cursor-pointer"
              >
                {customLoginLoading ? (
                  <RotateCw className="w-4 h-4 text-black animate-spin" />
                ) : (
                  <Users className="w-4 h-4 text-black" />
                )}
                <span>Ingresar con Credenciales</span>
              </button>
            </form>

            <div className="flex items-center gap-3 py-2">
              <div className="h-px bg-stone-800 flex-1"></div>
              <span className="text-[10px] text-stone-500 font-bold uppercase font-mono">O también</span>
              <div className="h-px bg-stone-800 flex-1"></div>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full flex items-center justify-center gap-3 bg-stone-900 hover:bg-stone-800 border border-stone-800 hover:border-[#ffd200]/30 text-stone-200 text-sm font-semibold rounded-xl py-2.5 px-4 transition-all duration-300 active:scale-98 cursor-pointer"
            >
              <span>Ingresar con Google</span>
            </button>
          </div>

          <div className="mt-8 border-t border-stone-800/60 pt-4 text-center">
            <p className="text-[10px] text-stone-500 font-mono">
              SECURE AREA • CONTROLLED INGRESS ROUTE ONLY
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 font-sans">
      {/* Top Navbar */}
      <nav className="bg-[#0c0d10] text-white sticky top-0 z-30 px-6 py-4 shadow-md border-b border-stone-850 flex items-center justify-between font-sans">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#ffd200] rounded-xl flex items-center justify-center font-bold text-lg text-black shadow-md border border-[#ffd200]/20">
            光
          </div>
          <div>
            <h1 className="font-bold text-lg leading-tight tracking-wide">Dojo Hikari</h1>
            <p className="text-[10px] text-[#00e5ff] font-mono uppercase tracking-wider font-bold">
              Sistema de Gestión Shotokan
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex flex-col items-end text-right">
            <span className="text-xs font-semibold">{adminUser.displayName || adminUser.email}</span>
            <span className="text-[9px] text-stone-400 font-mono">Administrador Autorizado</span>
          </div>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-2 bg-stone-900 border border-stone-800 hover:bg-red-950 hover:text-red-300 hover:border-red-900/50 text-stone-300 text-xs py-2 px-3 rounded-xl transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline font-sans">Cerrar Sesión</span>
          </button>
        </div>
      </nav>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Title & Info Banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Panel Administrativo del Sensei</h2>
            <p className="text-sm text-stone-500">
              Monitoreo en tiempo real de leads provenientes de Hikari-Bot y mensajes de contacto web.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => fetchDojoStats(adminUser ? adminUser.token : "")}
              disabled={loadingStats}
              className="flex items-center gap-2 bg-white hover:bg-stone-100 border border-stone-200 hover:border-stone-300 text-stone-700 text-xs py-2 px-4 rounded-xl transition-all font-semibold cursor-pointer shadow-xs disabled:opacity-60"
            >
              <RotateCw className={`w-3.5 h-3.5 ${loadingStats ? "animate-spin text-red-500" : ""}`} />
              Sincronizar Datos
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-2xl p-4 flex gap-3 shadow-md">
            <ShieldAlert className="w-5 h-5 flex-shrink-0 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Highlight Stats Row */}
        {(() => {
          const totalAlumnos = stats?.members?.filter(m => m.role === "alumno" && m.status !== "retirado").length ?? 0;
          const totalUsuarios = stats?.members?.filter(m => m.role !== "alumno").length ?? 0;
          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
              <div className="bg-white border border-stone-150 p-5 rounded-3xl shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-stone-400 font-mono uppercase tracking-wider">Leads Totales (Bot)</p>
                  <h3 className="text-3xl font-extrabold tracking-tight mt-1">
                    {stats?.totalLeads ?? <span className="inline-block w-8 h-6 bg-stone-100 animate-pulse rounded"></span>}
                  </h3>
                  <p className="text-xs text-emerald-600 flex items-center gap-1 mt-2 font-medium">
                    <TrendingUp className="w-3 h-3" />
                    Registros activos
                  </p>
                </div>
                <div className="w-11 h-11 bg-[#ffd200]/10 rounded-2xl flex items-center justify-center text-[#ffd200] shadow-xs">
                  <Users className="w-5.5 h-5.5" />
                </div>
              </div>

              <div className="bg-white border border-stone-150 p-5 rounded-3xl shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-stone-400 font-mono uppercase tracking-wider">Alumnos Activos 🥋</p>
                  <h3 className="text-3xl font-extrabold tracking-tight mt-1">
                    {stats ? totalAlumnos : <span className="inline-block w-8 h-6 bg-stone-100 animate-pulse rounded"></span>}
                  </h3>
                  <p className="text-xs text-emerald-600 flex items-center gap-1 mt-2 font-medium">
                    <UserCheck className="w-3 h-3" />
                    Practicantes Dojo
                  </p>
                </div>
                <div className="w-11 h-11 bg-cyan-50 rounded-2xl flex items-center justify-center text-[#00e5ff] shadow-xs">
                  <UserCheck className="w-5.5 h-5.5" />
                </div>
              </div>

              <div className="bg-white border border-stone-150 p-5 rounded-3xl shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-stone-400 font-mono uppercase tracking-wider">Usuarios Web 🌐</p>
                  <h3 className="text-2xl font-extrabold tracking-tight mt-1">
                    {stats ? totalUsuarios : <span className="inline-block w-8 h-6 bg-stone-100 animate-pulse rounded"></span>}
                  </h3>
                  <p className="text-xs text-stone-500 flex items-center gap-1 mt-2">
                    <Users className="w-3 h-3" />
                    Cuentas de Visitantes
                  </p>
                </div>
                <div className="w-11 h-11 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-500 shadow-xs">
                  <Users className="w-5.5 h-5.5" />
                </div>
              </div>

              <div className="bg-white border border-stone-150 p-5 rounded-3xl shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-stone-400 font-mono uppercase tracking-wider">Mensajes Recibidos</p>
                  <h3 className="text-2xl font-extrabold tracking-tight mt-1">
                    {stats?.totalContacts ?? <span className="inline-block w-8 h-6 bg-stone-100 animate-pulse rounded"></span>}
                  </h3>
                  <p className="text-xs text-stone-550 mt-2">Inquietudes recibidas</p>
                </div>
                <div className="w-11 h-11 bg-stone-100 rounded-2xl flex items-center justify-center text-stone-600 shadow-xs">
                  <MessageSquare className="w-5.5 h-5.5" />
                </div>
              </div>

              <div className="bg-white border border-stone-150 p-5 rounded-3xl shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-stone-400 font-mono uppercase tracking-wider">Estado de Conexión</p>
                  <h3 className="text-sm font-bold tracking-tight mt-1.5 flex items-center gap-1 text-emerald-700">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                    Ready (Cloud SQL)
                  </h3>
                  <p className="text-[9px] text-stone-450 font-mono mt-1">Drizzle ORM</p>
                </div>
                <div className="w-11 h-11 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 shadow-xs">
                  <ShieldAlert className="w-5.5 h-5.5" />
                </div>
              </div>
            </div>
          );
        })()}

        {/* Charts & Graphics Section */}
        {stats && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Age distribution */}
            <div className="bg-white border border-stone-150 p-6 rounded-3xl shadow-xs lg:col-span-5 flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-gray-900 text-sm tracking-tight">Distribución por Edades</h3>
                <p className="text-xs text-gray-500 mb-6">Mapeo de registros según el grupo etario en el Dojo</p>
              </div>

              <div className="h-64 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={getPieData()}
                      cx="50%"
                      cy="45%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {getPieData().map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }} />
                    <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: "11px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Interest categories */}
            <div className="bg-white border border-stone-150 p-6 rounded-3xl shadow-xs lg:col-span-7 flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-gray-900 text-sm tracking-tight font-sans">Leads por Tipo de Interés</h3>
                <p className="text-xs text-stone-500 mb-6 font-sans">Desglose de inscriptos según la categoría de clase consultada</p>
              </div>

              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.categories} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                    <XAxis dataKey="interest" tickFormatter={(v) => v === "niño" ? "Niños" : v === "adolescente" ? "Adolescentes" : "Adultos"} tickLine={false} style={{ fontSize: "11px" }} />
                    <YAxis allowDecimals={false} tickLine={false} style={{ fontSize: "11px" }} />
                    <Tooltip cursor={{ fill: "rgba(0,0,0,0.02)" }} contentStyle={{ borderRadius: "8px" }} />
                    <Bar dataKey="count" fill="#ffd200" radius={[4, 4, 0, 0]}>
                      {stats.categories.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.interest === "niño" ? "#ffd200" : entry.interest === "adolescente" ? "#00e5ff" : "#c5a880"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Tabs Grid View (Leads & Contacts tables) */}
        <div className="bg-white border border-stone-150 rounded-3xl shadow-xs overflow-hidden">
          {/* Tabs header */}
          <div className="flex border-b border-gray-100 bg-stone-50/50 p-4 justify-between items-center flex-wrap gap-3">
            <div className="flex gap-2 bg-gray-100 p-1 rounded-xl">
              <button
                onClick={() => setActiveTab("leads")}
                className={`text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer transition-all ${
                  activeTab === "leads" ? "bg-white text-stone-900 shadow-xs" : "text-stone-500 hover:text-stone-900"
                }`}
              >
                Inscriptos Chatbot (Leads)
              </button>
              <button
                onClick={() => setActiveTab("alumnos")}
                className={`text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer transition-all ${
                  activeTab === "alumnos" ? "bg-white text-stone-900 shadow-xs" : "text-stone-500 hover:text-stone-900"
                }`}
              >
                Alumnos Registrados 🥋
              </button>
              <button
                onClick={() => setActiveTab("usuarios")}
                className={`text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer transition-all ${
                  activeTab === "usuarios" ? "bg-white text-stone-900 shadow-xs" : "text-stone-500 hover:text-stone-900"
                }`}
              >
                Usuarios (Web) 🌐
              </button>
              <button
                onClick={() => setActiveTab("contacts")}
                className={`text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer transition-all ${
                  activeTab === "contacts" ? "bg-white text-stone-900 shadow-xs" : "text-stone-500 hover:text-stone-900"
                }`}
              >
                Mensajes Web (Contacto)
              </button>
              <button
                onClick={() => setActiveTab("gestionar")}
                className={`text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer transition-all flex items-center gap-1 ${
                  activeTab === "gestionar" ? "bg-[#ffd200] text-black shadow-xs font-bold" : "text-stone-500 hover:text-stone-900"
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                Gestionar Dojo (Horarios/Fotos)
              </button>
              <button
                onClick={() => setActiveTab("reportes")}
                className={`text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer transition-all flex items-center gap-1 ${
                  activeTab === "reportes" ? "bg-amber-600 text-white shadow-xs font-bold font-mono" : "text-stone-500 hover:text-stone-900"
                }`}
              >
                <FileDown className="w-3.5 h-3.5" />
                Reporte de Turnos 📊
              </button>
              <button
                onClick={() => setActiveTab("asistencias")}
                className={`text-xs font-bold px-4 py-2 rounded-lg cursor-pointer transition-all flex items-center gap-1.5 ${
                  activeTab === "asistencias" ? "bg-emerald-600 text-white shadow-xs" : "text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100"
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                Control de Asistencias 📅
              </button>
              <button
                onClick={() => setActiveTab("security")}
                className={`text-xs font-bold px-4 py-2 rounded-lg cursor-pointer transition-all flex items-center gap-1.5 ${
                  activeTab === "security" ? "bg-red-650 text-white shadow-xs font-black" : "text-red-600 bg-red-50 hover:bg-red-100 border border-red-200"
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Seguridad y Bloqueos 🔒
              </button>
            </div>

            <p className="text-xs text-stone-450 font-mono flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Última actualización: {new Date().toLocaleTimeString()}
            </p>
          </div>

          <div className="p-6">
            {activeTab === "leads" && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-stone-100 text-stone-400 font-mono text-[11px] uppercase tracking-wider">
                      <th className="pb-3 pl-4 font-medium">Nombre</th>
                      <th className="pb-3 font-medium">Edad</th>
                      <th className="pb-3 font-medium">Teléfono / WhatsApp</th>
                      <th className="pb-3 font-medium">Interés</th>
                      <th className="pb-3 font-medium">Fecha</th>
                      <th className="pb-3 font-medium">Notas de Agenda</th>
                      <th className="pb-3 text-right pr-4 font-medium">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!stats?.leads.length ? (
                      <tr>
                        <td colSpan={7} className="text-center py-10 text-stone-400 text-xs font-mono">
                          No se han recopilado interesados a la fecha.
                        </td>
                      </tr>
                    ) : (
                      stats.leads.map((lead) => (
                        <tr key={lead.id} className="border-b border-stone-100 hover:bg-stone-50/50 transition-colors">
                          <td className="py-4 pl-4 font-semibold text-stone-900">{lead.name}</td>
                          <td className="py-4 text-stone-500">{lead.age} años</td>
                          <td className="py-4 font-mono font-medium text-stone-600">
                            <a
                              href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, "")}`}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-emerald-600 flex items-center gap-1.5 transition-colors"
                            >
                              <Phone className="w-3.5 h-3.5 text-emerald-500" />
                              {lead.phone}
                            </a>
                           </td>
                          <td className="py-4">
                            <span className={`inline-block text-[10px] uppercase font-bold py-1 px-2.5 rounded-full ${
                              lead.interest === "niño" ? "bg-amber-50 text-amber-700 border border-amber-100" :
                              lead.interest === "adolescente" ? "bg-cyan-50 text-cyan-700 border border-cyan-100" :
                              "bg-stone-100 text-stone-800 border border-stone-200"
                            }`}>
                              {lead.interest === "niño" ? "Niños" : lead.interest === "adolescente" ? "Adolescentes" : "Adultos"}
                            </span>
                          </td>
                          <td className="py-4 text-stone-400 text-xs">
                            {new Date(lead.createdAt).toLocaleDateString("es-ES", {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-4 text-xs text-stone-500 italic max-w-xs truncate" title={lead.notes}>
                            {lead.notes || "-"}
                          </td>
                          <td className="py-4 text-right pr-4">
                            <a
                              href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(`Hola ${lead.name}, te saludo de Dojo Hikari. Vi tu interés en las clases de Karate para ${lead.interest === "niño" ? "Niños" : lead.interest === "adolescente" ? "Jóvenes" : "Adultos"}...`)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs py-1.5 px-3 rounded-lg transition-colors cursor-pointer"
                            >
                              Contactar
                              <ArrowUpRight className="w-3 h-3" />
                            </a>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === "alumnos" && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-stone-50 p-5 rounded-2xl border border-stone-150">
                  <div>
                    <h3 className="font-extrabold text-stone-900 text-sm tracking-tight">Registro General de Alumnos y Practicantes</h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Crea fichas de datos personales oficiales y genera de forma automática sus usuarios web y contraseñas.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setShowRegisterForm(!showRegisterForm);
                      setRegisterError("");
                      setRegisterSuccess("");
                    }}
                    className="flex items-center gap-2 bg-[#ffd200] hover:bg-[#ffbe00] text-black text-xs font-black px-4.5 py-2.5 rounded-xl transition-all cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{showRegisterForm ? "Cerrar Formulario" : "Registrar Practicante 🥋"}</span>
                  </button>
                </div>

                {/* STUDENT REGISTRATION FORM */}
                {showRegisterForm && (
                  <form onSubmit={handleRegisterStudent} className="bg-white border border-stone-205 rounded-3xl p-6 sm:p-8 shadow-md space-y-6 animate-fade-in text-stone-900">
                    <div className="border-b border-stone-100 pb-4">
                      <h4 className="font-extrabold text-stone-900 text-md tracking-tight">
                        {isEditing ? "Editar Ficha Única del Practicante" : "Ficha Única de Registro Marcial"}
                      </h4>
                      <p className="text-xs text-stone-500 mt-1">
                        {isEditing
                          ? "Actualice los datos oficiales del practicante. Si es menor de edad, se habilitarán automáticamente los campos de tutor."
                          : "Ingrese todos los datos oficiales del practicante. Si se calcula que es menor de edad, el sistema habilitará los campos correspondientes para su tutor/apoderado automáticamente."}
                      </p>
                    </div>

                    {registerError && (
                      <div className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl p-3.5">
                        {registerError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {/* Personal Info fields */}
                      <div className="md:col-span-2 space-y-4">
                        <h4 className="text-xs font-bold text-stone-400 font-mono uppercase tracking-widest border-b border-stone-100 pb-1">1. Datos Personales del Practicante</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Nombres completos *</label>
                            <input
                              type="text"
                              value={regFirstName}
                              onChange={(e) => setRegFirstName(e.target.value)}
                              placeholder="Ej: Juan Alejandro"
                              required
                              className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2 text-xs text-stone-900 transition-colors"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Apellidos completos *</label>
                            <input
                              type="text"
                              value={regLastName}
                              onChange={(e) => setRegLastName(e.target.value)}
                              placeholder="Ej: Racchumi"
                              required
                              className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2 text-xs text-stone-900 transition-colors"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Fecha de Nacimiento *</label>
                            <input
                              type="date"
                              value={regDob}
                              onChange={(e) => setRegDob(e.target.value)}
                              required
                              className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2 text-xs text-stone-900 transition-colors"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Edad calculada automáticamente</label>
                            <div className="w-full bg-stone-100 border border-stone-200 rounded-xl px-3.5 py-2 text-xs text-stone-800 font-bold min-h-[34px] flex items-center">
                              {regDob ? `${calculateAge(regDob)} años` : "Ingrese fecha"}
                              {regDob && calculateAge(regDob) < 18 ? (
                                <span className="ml-1.5 text-[8.5px] bg-red-100 text-red-800 font-bold px-1.5 py-0.5 rounded-full uppercase">
                                  Menor de Edad
                                </span>
                              ) : regDob ? (
                                <span className="ml-1.5 text-[8.5px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded-full uppercase">
                                  Mayor de Edad
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Sexo *</label>
                            <select
                              value={regGender}
                              onChange={(e) => setRegGender(e.target.value as any)}
                              className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2 text-xs text-stone-900 transition-colors"
                            >
                              <option value="M">Masculino (M)</option>
                              <option value="F">Femenino (F)</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Número de Celular / WA *</label>
                            <input
                              type="tel"
                              value={regPhone}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRegPhone(val);
                                // Automatically pre-fill the username credential with the phone number
                                if (!regEmail || regEmail === regPhone) {
                                  setRegEmail(val);
                                }
                              }}
                              placeholder="Ej: 979238770"
                              required
                              className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2 text-xs text-stone-900 transition-colors"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Dirección actual del hogar *</label>
                            <input
                              type="text"
                              value={regAddress}
                              onChange={(e) => setRegAddress(e.target.value)}
                              placeholder="Ej: Ca. Camino de la Luz 204, Chiclayo"
                              required
                              className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2 text-xs text-stone-900 transition-colors"
                            />
                          </div>
                        </div>

                        <div className="bg-amber-50/20 border border-amber-200/40 p-4 rounded-xl space-y-2 mt-2">
                          <label className="block text-[11px] font-bold text-stone-900 uppercase tracking-widest font-mono">📅 Horario y Turno de Entrenamiento *</label>
                          <select
                            value={regShift}
                            onChange={(e) => setRegShift(e.target.value)}
                            required
                            className="w-full bg-white border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2 text-xs text-stone-900 transition-colors font-semibold"
                          >
                            <option value="turno_A">Turno A: Sólo sábados de 05:00 PM - 07:00 PM</option>
                            <option value="turno_B">Turno B: Martes - Jueves - Sábado de 07:10 PM - 08:10 PM</option>
                            <option value="turno_C">Turno C: Martes - Jueves - Sábado de 08:10 PM - 09:10 PM</option>
                          </select>
                          <p className="text-[10px] text-stone-500 italic mt-1 font-sans">
                            Seleccione el horario correspondiente para el registro del practicante en sus clases.
                          </p>
                        </div>
                      </div>

                      {/* Credentials fields */}
                      <div className="bg-stone-50 p-5 rounded-2xl border border-stone-150 space-y-4">
                        <h4 className="text-xs font-bold text-stone-400 font-mono uppercase tracking-widest border-b border-stone-100 pb-1">2. Credenciales Web</h4>
                        <div>
                          <label className="block text-[11px] font-bold text-stone-700 mb-1">Usuario de Acceso *</label>
                          <input
                            type="text"
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value)}
                            placeholder="Nombre de usuario o celular (Ej: 979238770)"
                            required
                            className="w-full bg-white border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2 text-xs text-stone-900 transition-colors"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-stone-700 mb-1">Contraseña segura *</label>
                          <input
                            type="password"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            placeholder={isEditing ? "Dejar en blanco para no modificar" : "Clave para la Ficha Virtual"}
                            required={!isEditing}
                            className="w-full bg-white border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2 text-xs text-stone-900 transition-colors"
                          />
                        </div>
                      </div>
                    </div>

                    {/* GUARDIAN DATA FOR MINORS */}
                    {regIsMinor && (
                      <div className="bg-amber-50/45 border border-amber-200/50 rounded-2xl p-5 space-y-4 animate-fade-in">
                        <div>
                          <h5 className="font-extrabold text-amber-900 text-xs tracking-tight flex items-center gap-1.5 uppercase font-mono">
                            🛡️ Datos de los Padres y/o Tutor Legal (Requerido para menor de edad)
                          </h5>
                          <p className="text-[10px] text-stone-500 mt-0.5">
                            Por favor proporcione la información oficial de contacto del apoderado encargado ante cualquier emergencia médica o aviso.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Nombres y Apellidos del Tutor *</label>
                            <input
                              type="text"
                              value={regParentName}
                              onChange={(e) => setRegParentName(e.target.value)}
                              placeholder="Ej: Carlos Acchumi Torres"
                              required
                              className="w-full bg-white border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2 text-xs text-stone-900 transition-colors"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Teléfono o Celular de Tutor *</label>
                            <input
                              type="tel"
                              value={regParentPhone}
                              onChange={(e) => setRegParentPhone(e.target.value)}
                              placeholder="Ej: 998877665"
                              required
                              className="w-full bg-white border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2 text-xs text-stone-900 transition-colors"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-stone-700 mb-1">Parentesco o Relación *</label>
                            <input
                              type="text"
                              value={regParentRelationship}
                              onChange={(e) => setRegParentRelationship(e.target.value)}
                              placeholder="Ej: Padre / Madre / Apoderado"
                              required
                              className="w-full bg-white border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3.5 py-2 text-xs text-stone-900 transition-colors"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={handleCancelRegisterOrEdit}
                        className="bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-extrabold px-5 py-2.5 rounded-xl cursor-pointer transition-colors"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={registeringStudent}
                        className="bg-black hover:bg-stone-850 disabled:opacity-50 text-white text-xs font-black px-6 py-2.5 rounded-xl flex items-center gap-2 cursor-pointer transition-colors border border-stone-850"
                      >
                        {registeringStudent ? (
                          <RotateCw className="w-3.5 h-3.5 animate-spin" />
                        ) : isEditing ? (
                          <Save className="w-3.5 h-3.5" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        <span>{isEditing ? "Guardar Cambios de Practicante" : "Crear Expediente y Cuenta Única"}</span>
                      </button>
                    </div>
                  </form>
                )}

                {registerSuccess && (
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl p-4">
                    {registerSuccess}
                  </div>
                )}

                {/* SELECTOR DE ESTADO: ACTIVOS VS RETIRADOS */}
                <div className="flex border-b border-stone-200 mt-4 bg-stone-50/50 p-1.5 rounded-2xl gap-2 max-w-lg">
                  <button
                    type="button"
                    onClick={() => setAlumnosFilter("activos")}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      alumnosFilter === "activos"
                        ? "bg-white text-stone-900 shadow-xs border border-stone-200"
                        : "text-stone-500 hover:text-stone-800"
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Activos ({(stats?.members?.filter(m => m.role === "alumno" && m.status !== "retirado") || []).length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlumnosFilter("retirados")}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      alumnosFilter === "retirados"
                        ? "bg-white text-stone-900 shadow-xs border border-stone-200"
                        : "text-stone-500 hover:text-stone-800"
                    }`}
                  >
                    <div className="w-1.5 h-1.5 rounded-full bg-stone-400" />
                    <span>Retirados Temporales ({(stats?.members?.filter(m => m.role === "alumno" && m.status === "retirado") || []).length})</span>
                  </button>
                </div>

                {/* STUDENTS LISTING */}
                <div className="overflow-x-auto bg-white border border-stone-150 rounded-2xl shadow-xs">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-stone-100 text-stone-400 font-mono text-[11px] uppercase tracking-wider bg-stone-50/50">
                        <th className="py-3.5 pl-4 font-medium">Nombre Completo</th>
                        <th className="py-3.5 font-medium">Celular / WhatsApp</th>
                        <th className="py-3.5 font-medium">Correo Estudiante</th>
                        <th className="py-3.5 font-medium">Edad / Nacimiento</th>
                        <th className="py-3.5 font-medium">Turno / Horario</th>
                        <th className="py-3.5 text-right pr-4 font-medium font-mono text-[11px]">Acciones / Ficha</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const baseAlumnos = stats?.members?.filter(m => m.role === "alumno") || [];
                        const arrayAlumnos = baseAlumnos.filter(m => {
                          if (alumnosFilter === "activos") {
                            return m.status !== "retirado";
                          } else {
                            return m.status === "retirado";
                          }
                        });

                        if (!arrayAlumnos.length) {
                          return (
                            <tr>
                              <td colSpan={6} className="text-center py-10 text-stone-400 text-xs font-mono">
                                {alumnosFilter === "activos"
                                  ? "No existen alumnos con expediente activo registrados todavía."
                                  : "No existen practicantes retirados temporalmente registrados en el sistema."}
                              </td>
                            </tr>
                          );
                        }
                        return arrayAlumnos.map((member) => (
                          <tr key={member.id} className="border-b border-stone-100 hover:bg-stone-50/50 transition-colors">
                            <td className="py-4 pl-4 font-semibold text-stone-900">
                              <span className="flex items-center gap-2 flex-wrap">
                                {member.firstName} {member.lastName}
                                {member.dob && calculateAge(member.dob) < 18 && (
                                  <span className="text-[7.5px] font-mono bg-red-50 text-red-700 border border-red-200 px-1.5 py-0.2 rounded-md font-extrabold uppercase">
                                    MENOR
                                  </span>
                                )}
                                {member.status === "retirado" && (
                                  <span className="text-[7.5px] font-mono bg-stone-100 text-stone-600 border border-stone-300 px-1.5 py-0.2 rounded-md font-extrabold uppercase select-none">
                                    RETIRADO
                                  </span>
                                )}
                              </span>
                            </td>
                            <td className="py-4 font-mono font-medium text-stone-600">
                              <a
                                href={`https://wa.me/${member.phone.replace(/[^0-9]/g, "")}`}
                                target="_blank"
                                rel="noreferrer"
                                className="hover:text-[#00e5ff] flex items-center gap-1.5 transition-colors text-stone-700"
                              >
                                <Phone className="w-3.5 h-3.5 text-emerald-500" />
                                {member.phone}
                              </a>
                            </td>
                            <td className="py-4 text-stone-600 font-mono text-xs">{member.email}</td>
                            <td className="py-4 font-mono text-stone-600 text-xs">
                              {member.dob ? `${calculateAge(member.dob)} años (${member.dob})` : "No registrado"}
                            </td>
                            <td className="py-4 text-xs font-mono font-bold text-amber-800">
                              {(() => {
                                switch (member.shift) {
                                  case "turno_A": return "Turno A (Sáb: 5-7 PM)";
                                  case "turno_B": return "Turno B (M-J-S: 7:10-8:10 PM)";
                                  case "turno_C": return "Turno C (M-J-S: 8:10-9:10 PM)";
                                  default: return member.shift || "Sin Turno";
                                }
                              })()}
                            </td>
                            <td className="py-4 text-right pr-4">
                              <div className="inline-flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedStudent(member)}
                                  className="inline-flex items-center gap-1 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs py-1.5 px-3 rounded-lg transition-colors cursor-pointer border border-stone-850 shadow-xs"
                                >
                                  Ver Ficha
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleEditStudentClick(member)}
                                  className="inline-flex items-center justify-center p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg transition-colors cursor-pointer"
                                  title="Editar Practicante"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>

                                {member.status === "retirado" ? (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStudentStatus(member.id, member.status)}
                                    className="inline-flex items-center justify-center p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg transition-colors cursor-pointer"
                                    title="Reactivar Practicante"
                                  >
                                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStudentStatus(member.id, member.status)}
                                    className="inline-flex items-center justify-center p-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition-colors cursor-pointer"
                                    title="Retirar Practicante (Desactivar Temporalmente)"
                                  >
                                    <LogOut className="w-3.5 h-3.5 text-stone-500" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleDeleteStudent(member.id)}
                                  className="inline-flex items-center justify-center p-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg transition-colors cursor-pointer"
                                  title="Eliminar Practicante Permanentemente"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>

                {/* PERSONAL RECORD OVERLAY MODAL */}
                {selectedStudent && (
                  <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl border border-stone-200 w-full max-w-2xl overflow-hidden shadow-2xl relative animate-fade-in text-stone-900">
                      {/* Header bar */}
                      <div className="bg-stone-950 text-white p-6 flex justify-between items-center">
                        <div>
                          <p className="text-[9px] text-[#ffd200] font-mono uppercase tracking-widest font-black">FICHA DE DATOS PERSONALES DE PRACTICANTE</p>
                          <h4 className="font-serif font-black text-xl text-white mt-1">
                            {selectedStudent.firstName} {selectedStudent.lastName}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(null)}
                          className="bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer border border-stone-700"
                        >
                          Cerrar Ficha
                        </button>
                      </div>

                      {/* Content details */}
                      <div className="p-6 sm:p-8 space-y-6 max-h-[70vh] overflow-y-auto">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-6 border-b border-stone-150">
                          <div>
                            <p className="text-[10px] font-bold text-stone-400 font-mono uppercase tracking-wider">Nombres y Apellidos</p>
                            <p className="text-base font-extrabold text-stone-900 mt-1">
                              {selectedStudent.firstName} {selectedStudent.lastName}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-stone-400 font-mono uppercase tracking-wider">Celular / WhatsApp Oficial</p>
                            <p className="text-base font-mono font-bold mt-1 text-emerald-700 flex items-center gap-1.5">
                              <Phone className="w-4 h-4 text-emerald-500" />
                              {selectedStudent.phone}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pb-6 border-b border-stone-150">
                          <div>
                            <p className="text-[10px] font-bold text-stone-400 font-mono uppercase tracking-wider">Fecha de Nacimiento</p>
                            <p className="text-sm font-semibold text-stone-800 mt-1">{selectedStudent.dob || "No registrada"}</p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-stone-400 font-mono uppercase tracking-wider">Edad Real</p>
                            <p className="text-sm font-bold text-stone-900 mt-1 flex items-center gap-1.5">
                              {selectedStudent.dob ? `${calculateAge(selectedStudent.dob)} años` : "N/A"}
                              {selectedStudent.dob && calculateAge(selectedStudent.dob) < 18 ? (
                                <span className="text-[8px] bg-red-50 text-red-700 font-semibold px-2 py-0.5 rounded-full border border-red-150 uppercase">
                                  Menor de Edad
                                </span>
                              ) : selectedStudent.dob ? (
                                <span className="text-[8px] bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded-full border border-emerald-150 uppercase">
                                  Mayor de Edad
                                </span>
                              ) : null}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-stone-400 font-mono uppercase tracking-wider">Sexo / Género</p>
                            <p className="text-sm font-bold text-stone-850 mt-1">
                              {selectedStudent.gender === "M" ? "Masculino ♂" : selectedStudent.gender === "F" ? "Femenino ♀" : "No especificado"}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-6 border-b border-stone-150">
                          <div>
                            <p className="text-[10px] font-bold text-stone-400 font-mono uppercase tracking-wider">Dirección de Domicilio Actual</p>
                            <p className="text-xs font-medium text-stone-750 mt-1">{selectedStudent.address || "No registrada"}</p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-stone-400 font-mono uppercase tracking-wider">Usuario / Correo de Acceso</p>
                            <p className="text-xs font-mono font-medium text-stone-700 mt-1">{selectedStudent.email}</p>
                          </div>
                        </div>

                        <div className="bg-amber-50/10 border border-amber-200/40 p-5 rounded-2xl space-y-1">
                          <p className="text-[10px] font-black text-amber-800 font-mono uppercase tracking-wider">📅 Horario y Turno de Entrenamiento</p>
                          <p className="text-sm font-bold text-stone-900">
                            {(() => {
                              switch (selectedStudent.shift) {
                                case "turno_A": return "Turno A: Sólo sábados de 05:00 PM - 07:00 PM";
                                case "turno_B": return "Turno B: Martes - Jueves - Sábado de 07:10 PM - 08:10 PM";
                                case "turno_C": return "Turno C: Martes - Jueves - Sábado de 08:10 PM - 09:10 PM";
                                default: return selectedStudent.shift || "No especificado / Sin Turno asignado";
                              }
                            })()}
                          </p>
                        </div>

                        {/* Guardian details if student is minor */}
                        {selectedStudent.dob && calculateAge(selectedStudent.dob) < 18 ? (
                          <div className="bg-amber-50/40 border border-amber-200/50 p-5 rounded-2xl space-y-3">
                            <h5 className="font-extrabold text-[#78350f] text-xs uppercase tracking-wide font-mono flex items-center gap-1.5">
                              👤 Datos de los Padres / Tutor Encargado
                            </h5>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                              <div>
                                <p className="text-stone-400 font-bold uppercase text-[9px]">Nombres y Apellidos</p>
                                <p className="font-semibold text-stone-800 mt-0.5">{selectedStudent.parentName || "No registrado"}</p>
                              </div>
                              <div>
                                <p className="text-stone-400 font-bold uppercase text-[9px]">Celular de Tutor</p>
                                <p className="font-semibold text-stone-800 mt-0.5 font-mono">
                                  {selectedStudent.parentPhone ? (
                                    <a
                                      href={`https://wa.me/${selectedStudent.parentPhone.replace(/[^0-9]/g, "")}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-emerald-700 hover:underline inline-flex items-center gap-1 font-bold"
                                    >
                                      {selectedStudent.parentPhone} 💬
                                    </a>
                                  ) : "No registrado"}
                                </p>
                              </div>
                              <div>
                                <p className="text-stone-400 font-bold uppercase text-[9px]">Parentesco</p>
                                <p className="font-semibold text-stone-800 mt-0.5">{selectedStudent.parentRelationship || "No registrado"}</p>
                              </div>
                            </div>
                          </div>
                        ) : null}
                      </div>

                      {/* Footer actions overlay */}
                      <div className="bg-stone-50 border-t border-stone-150 px-6 py-4 flex flex-col sm:flex-row justify-between gap-3 items-center">
                        <span className="text-[10px] text-stone-450 font-mono">
                          Socio ID: #{selectedStudent.id} • Dojo Hikari Karate Do
                        </span>
                        <div className="flex gap-2 w-full sm:w-auto">
                          <button
                            type="button"
                            onClick={() => handlePrintFicha(selectedStudent.id)}
                            className="bg-[#ffd200] hover:bg-[#ffe240] text-stone-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs w-full sm:w-auto text-center border border-[#e0b850]"
                          >
                            <Printer className="w-4 h-4" /> Ficha PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditStudentClick(selectedStudent)}
                            className="bg-stone-900 hover:bg-stone-850 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs w-full sm:w-auto text-center border border-stone-800 animate-pulse-subtle"
                          >
                            <Edit className="w-4 h-4 text-[#ffd200]" /> Editar Ficha
                          </button>
                          <a
                            href={`https://wa.me/${selectedStudent.phone.replace(/[^0-9]/g, "")}`}
                            target="_blank"
                            rel="noreferrer"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs w-full sm:w-auto text-center"
                          >
                            <Phone className="w-4 h-4" /> Enviar Mensaje Practicante
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === "usuarios" && (
              <div className="space-y-6 animate-fade-in">
                <div className="bg-stone-50 p-5 rounded-2xl border border-stone-150">
                  <h3 className="font-extrabold text-stone-900 text-sm tracking-tight">Registro de Usuarios (Visitantes de la Página Web)</h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Estas son las cuentas de personas que se registraron autónomamente por medio del portal web público para explorar o recibir novedades. No forman parte del grupo de practicantes activos en el Dojo todavía.
                  </p>
                </div>

                <div className="overflow-x-auto bg-white border border-stone-150 rounded-2xl shadow-xs">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-stone-100 text-stone-400 font-mono text-[11px] uppercase tracking-wider bg-stone-50/50">
                        <th className="py-3.5 pl-4 font-medium">Nombre Completo</th>
                        <th className="py-3.5 font-medium">Celular / WhatsApp</th>
                        <th className="py-3.5 font-medium">Correo Electrónico</th>
                        <th className="py-3.5 font-medium">Fecha de Registro</th>
                        <th className="py-3.5 text-right pr-4 font-medium font-mono text-[11px]">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const arrayUsuarios = stats?.members?.filter(m => m.role !== "alumno") || [];
                        if (!arrayUsuarios.length) {
                          return (
                            <tr>
                              <td colSpan={5} className="text-center py-10 text-stone-400 text-xs font-mono">
                                No existen usuarios visitantes registrados en la web todavía.
                              </td>
                            </tr>
                          );
                        }
                        return arrayUsuarios.map((member) => (
                          <tr key={member.id} className="border-b border-stone-100 hover:bg-stone-50/50 transition-colors">
                            <td className="py-4 pl-4 font-semibold text-stone-900">
                              {member.firstName} {member.lastName}
                            </td>
                            <td className="py-4 font-mono font-medium text-stone-600">
                              <a
                                href={`https://wa.me/${member.phone.replace(/[^0-9]/g, "")}`}
                                target="_blank"
                                rel="noreferrer"
                                className="hover:text-[#00e5ff] flex items-center gap-1.5 transition-colors text-stone-700"
                              >
                                <Phone className="w-3.5 h-3.5 text-emerald-500" />
                                {member.phone}
                              </a>
                            </td>
                            <td className="py-4 text-stone-600 font-mono text-xs">{member.email}</td>
                            <td className="py-4 font-mono text-stone-600 text-xs">
                              {member.createdAt ? new Date(member.createdAt).toLocaleDateString("es-ES", {
                                day: "numeric",
                                month: "short",
                                year: "numeric"
                              }) : "No registrada"}
                            </td>
                            <td className="py-4 text-right pr-4">
                              <button
                                type="button"
                                onClick={() => handleDeleteStudent(member.id)}
                                className="inline-flex items-center justify-center p-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg transition-colors cursor-pointer"
                                title="Eliminar cuenta de usuario"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "contacts" && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-stone-100 text-stone-400 font-mono text-[11px] uppercase tracking-wider">
                      <th className="pb-3 pl-4 font-medium">Nombre</th>
                      <th className="pb-3 font-medium">Correo Electrónico</th>
                      <th className="pb-3 font-medium">Celular</th>
                      <th className="pb-3 font-medium">Ver Mensaje</th>
                      <th className="pb-3 font-medium">Fecha de Envío</th>
                      <th className="pb-3 text-right pr-4 font-medium">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!stats?.contacts.length ? (
                      <tr>
                        <td colSpan={6} className="text-center py-10 text-stone-400 text-xs font-mono">
                          No existen mensajes de consulta general.
                        </td>
                      </tr>
                    ) : (
                      stats.contacts.map((contact) => (
                        <tr key={contact.id} className="border-b border-stone-100 hover:bg-stone-50/50 transition-colors">
                          <td className="py-4 pl-4 font-semibold text-stone-900">{contact.name}</td>
                          <td className="py-4 text-stone-600">
                            <a
                              href={`mailto:${contact.email}`}
                              className="hover:text-blue-600 flex items-center gap-1.5 transition-colors font-mono"
                            >
                              <Mail className="w-3.5 h-3.5 text-blue-500" />
                              {contact.email}
                            </a>
                          </td>
                          <td className="py-4 text-stone-600 font-mono">
                            {contact.phone ? (
                              <a
                                href={`https://wa.me/${contact.phone.replace(/[^0-9]/g, "")}`}
                                target="_blank"
                                rel="no-referrer"
                                className="hover:text-emerald-600 inline-flex items-center gap-1.5 transition-colors font-semibold"
                                title="Enviar mensaje WhatsApp"
                              >
                                <Phone className="w-3.5 h-3.5 text-emerald-500" />
                                {contact.phone}
                              </a>
                            ) : (
                              <span className="text-stone-400 italic text-xs">Sin celular</span>
                            )}
                          </td>
                          <td className="py-4 text-stone-600 max-w-sm" title={contact.message}>
                            <p className="bg-stone-50 rounded-xl p-2.5 text-xs italic border border-stone-100">
                              "{contact.message}"
                            </p>
                          </td>
                          <td className="py-4 text-stone-400 text-xs">
                            {new Date(contact.createdAt).toLocaleDateString("es-ES", {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-4 text-right pr-4">
                            <a
                              href={`mailto:${contact.email}?subject=${encodeURIComponent("Consulta Dojo Hikari Karate")}`}
                              className="inline-flex items-center gap-1 bg-[#ffd200] hover:bg-[#ffbe00] text-black font-extrabold text-xs py-1.5 px-3 rounded-lg border border-[#ffd200]/30 transition-all cursor-pointer shadow-xs"
                            >
                              Responder
                              <ArrowUpRight className="w-3 h-3 text-black" />
                            </a>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === "gestionar" && (
              <div className="space-y-10">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* CONFIG/SCHEDULE EDITS PANEL */}
                  <div className="bg-white border border-stone-150 p-6 rounded-2xl shadow-xs space-y-6">
                    <div>
                      <h3 className="font-bold text-gray-900 text-sm tracking-tight flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#ffd200]" />
                        Modificar Edades y Horarios de Entrenamiento
                      </h3>
                      <p className="text-xs text-stone-500 mt-1">
                        Actualiza la edad mínima y los horarios que se muestran en el sitio web para cada nivel de entrenamiento.
                      </p>
                    </div>

                    {configSuccess && (
                      <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl p-3">
                        {configSuccess}
                      </div>
                    )}

                    <form onSubmit={handleSaveConfig} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1 font-mono uppercase tracking-wide">
                          Rango de Edad (Karate Kids)
                        </label>
                        <input
                          type="text"
                          value={kidsAge}
                          onChange={(e) => setKidsAge(e.target.value)}
                          placeholder="Ej: 7 años"
                          required
                          className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3 py-2 text-xs text-stone-900 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1 font-mono uppercase tracking-wide">
                          Horarios Karate Kids
                        </label>
                        <input
                          type="text"
                          value={kidsSchedule}
                          onChange={(e) => setKidsSchedule(e.target.value)}
                          placeholder="Ej: Lunes, Miércoles y Viernes de 5:00 a 6:05 pm"
                          required
                          className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3 py-2 text-xs text-stone-900 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1 font-mono uppercase tracking-wide">
                          Horarios Jóvenes Guerreros (Teens)
                        </label>
                        <input
                          type="text"
                          value={teensSchedule}
                          onChange={(e) => setTeensSchedule(e.target.value)}
                          placeholder="Ej: Lunes, Miércoles y Viernes de 6:05 a 7:35 pm"
                          required
                          className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3 py-2 text-xs text-stone-900 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1 font-mono uppercase tracking-wide">
                          Horarios Adultos y Avanzados
                        </label>
                        <input
                          type="text"
                          value={adultsSchedule}
                          onChange={(e) => setAdultsSchedule(e.target.value)}
                          placeholder="Ej: Lunes, Miércoles y Viernes de 7:35 a 9:00 pm"
                          required
                          className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3 py-2 text-xs text-stone-900 transition-colors"
                        />
                      </div>

                      <div className="pt-2 border-t border-stone-100">
                        <label className="block text-xs font-semibold text-stone-700 mb-1 font-mono uppercase tracking-wide">
                          Plantilla de Mensaje de Cumpleaños para Apoderados
                        </label>
                        <textarea
                          rows={3}
                          value={birthdayMessage}
                          onChange={(e) => setBirthdayMessage(e.target.value)}
                          placeholder="Escribe el mensaje de felicitación..."
                          required
                          className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3 py-2 text-xs text-stone-900 transition-colors font-sans leading-relaxed"
                        />
                        <p className="text-[10px] text-stone-400 mt-1">
                          Soporta <code className="font-mono bg-stone-100 px-1 py-0.5 rounded text-stone-600">{"{{parentName}}"}</code> y <code className="font-mono bg-stone-100 px-1 py-0.5 rounded text-stone-600">{"{{studentName}}"}</code> para autocompletarse al hacer clic en el botón de WhatsApp del portal.
                        </p>
                      </div>

                      <button
                        type="submit"
                        disabled={savingConfig}
                        className="w-full flex items-center justify-center gap-2 bg-[#ffd200] hover:bg-[#ffbe00] disabled:opacity-50 text-black font-extrabold text-xs rounded-xl py-2.5 transition-colors cursor-pointer shadow-xs"
                      >
                        {savingConfig ? (
                          <RotateCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span>Guardar Información de Horarios y Mensajería</span>
                      </button>
                    </form>
                  </div>

                  {/* PHOTOS MANAGEMENT FORM */}
                  <div className="bg-white border border-stone-150 p-6 rounded-2xl shadow-xs space-y-6">
                    <div>
                      <h3 className="font-bold text-gray-900 text-sm tracking-tight flex items-center gap-2">
                        <Camera className="w-4 h-4 text-[#ffd200]" />
                        {photoId ? "Editar Fotografía en la Galería" : "Subir/Agregar Nueva Fotografía"}
                      </h3>
                      <p className="text-xs text-stone-500 mt-1">
                        Llena el formulario para agregar enlaces de imágenes externas o actualizar metadatos para la galería del dojo.
                      </p>
                    </div>

                    {photoSuccess && (
                      <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl p-3">
                        {photoSuccess}
                      </div>
                    )}

                    {photoError && (
                      <div className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl p-3">
                        {photoError}
                      </div>
                    )}

                    <form onSubmit={handleSavePhoto} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1 font-mono uppercase tracking-wide">
                            Título
                          </label>
                          <input
                            type="text"
                            value={photoTitle}
                            onChange={(e) => setPhotoTitle(e.target.value)}
                            placeholder="Ej: Graduación Cinturón Azul"
                            required
                            className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3 py-2 text-xs text-stone-900 transition-colors"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1 font-mono uppercase tracking-wide">
                            Categoría
                          </label>
                          <select
                            value={photoCategory}
                            onChange={(e) => setPhotoCategory(e.target.value as any)}
                            className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3 py-1.5 text-xs text-stone-900 transition-colors"
                          >
                            <option value="clases">Entrenamientos / Clases</option>
                            <option value="sede">Sede / Dojo</option>
                            <option value="graduaciones">Graduaciones</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1 font-mono uppercase tracking-wide">
                          Enlace / URL de la Imagen (Segura HTTPS)
                        </label>
                        <input
                          type="url"
                          value={photoUrl}
                          onChange={(e) => setPhotoUrl(e.target.value)}
                          placeholder="https://images.unsplash.com/photo-..."
                          required
                          className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3 py-2 text-xs text-stone-900 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1 font-mono uppercase tracking-wide">
                          Descripción Corta
                        </label>
                        <textarea
                          value={photoDesc}
                          onChange={(e) => setPhotoDesc(e.target.value)}
                          placeholder="Describe brevemente el momento capturado..."
                          required
                          rows={2}
                          className="w-full bg-stone-50 border border-stone-200 focus:border-[#ffd200]/50 focus:outline-none rounded-xl px-3 py-2 text-xs text-stone-900 transition-colors"
                        />
                      </div>

                      <div className="flex gap-2">
                        {photoId && (
                          <button
                            type="button"
                            onClick={handleCancelPhotoEdit}
                            className="flex-1 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl py-2.5 transition-colors cursor-pointer"
                          >
                            Cancelar Edición
                          </button>
                        )}
                        <button
                          type="submit"
                          disabled={savingPhoto}
                          className="flex-1 flex items-center justify-center gap-2 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl py-2.5 transition-colors cursor-pointer border border-stone-800"
                        >
                          {savingPhoto ? (
                            <RotateCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                          <span>{photoId ? "Actualizar Fotografía" : "Subir Foto a la Galería"}</span>
                        </button>
                      </div>
                    </form>
                  </div>
                </div>

                {/* DB PHOTOS LIST AND ACCORDION/GRID FOR MANAGEMENT */}
                <div className="bg-white border border-stone-150 p-6 rounded-2xl shadow-xs space-y-4">
                  <div>
                    <h3 className="font-bold text-gray-900 text-sm tracking-tight flex items-center gap-2">
                      <Camera className="w-4 h-4 text-[#ffd200]" />
                      Galería de fotos actual ({stats?.photos?.length || 0} fotos)
                    </h3>
                    <p className="text-xs text-stone-500 mt-1">
                      Gestiona, edita o elimina las fotos cargadas en la base de datos de Dojo Hikari.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {!stats?.photos?.length ? (
                      <div className="col-span-full text-center py-8 text-stone-400 text-xs font-mono">
                        No hay fotos cargadas en el dojo o están vacías.
                      </div>
                    ) : (
                      stats.photos.map((photo) => (
                        <div key={photo.id} className="border border-stone-150 rounded-xl overflow-hidden bg-stone-50 flex flex-col justify-between">
                          <div className="relative aspect-video overflow-hidden bg-stone-900/50">
                            <img
                              src={photo.url}
                              alt={photo.title}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute top-2 left-2 text-[8px] bg-black/75 text-[#00e5ff] font-bold font-mono px-2 py-0.5 rounded-full uppercase">
                              {photo.category === "sede" ? "Sede / Dojo" : photo.category === "clases" ? "Clases / Kihon" : "Graduación"}
                            </span>
                          </div>

                          <div className="p-3.5 flex-grow flex flex-col justify-between space-y-3">
                            <div className="space-y-1">
                              <h4 className="font-bold text-stone-900 text-xs tracking-tight line-clamp-1">{photo.title}</h4>
                              <p className="text-[11px] text-stone-500 font-sans leading-normal line-clamp-2">{photo.desc}</p>
                            </div>

                            <div className="flex gap-2 pt-2 border-t border-stone-200/60">
                              <button
                                onClick={() => handleEditPhoto(photo)}
                                className="flex-1 flex items-center justify-center gap-1 bg-stone-100 hover:bg-stone-200 text-stone-700 text-[10px] font-bold py-1.5 rounded-lg transition-colors cursor-pointer"
                              >
                                <Edit className="w-3 h-3" />
                                Editar
                              </button>
                              <button
                                onClick={() => handleDeletePhoto(photo.id)}
                                className="flex-1 flex items-center justify-center gap-1 bg-red-50 hover:bg-red-100 text-red-700 text-[10px] font-bold py-1.5 rounded-lg transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3 text-red-500" />
                                Eliminar
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "reportes" && (
              <div className="space-y-6">
                {/* Header & Main Info Cards */}
                <div className="bg-gradient-to-r from-amber-500/10 via-amber-600/5 to-transparent border border-amber-200/40 p-6 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-extrabold text-stone-950 text-base tracking-tight flex items-center gap-2">
                       <FileDown className="w-5 h-5 text-amber-600 animate-pulse" />
                       Reportes Oficiales de Alumnos por Turnos y Horarios
                    </h3>
                    <p className="text-xs text-stone-600 leading-relaxed font-sans">
                      Filtre visualmente los expedientes de matrícula de los practicantes de nuestro dojo. Descargue o imprima reportes consolidados oficiales en formato PDF con sellos reglamentarios.
                    </p>
                  </div>
                  
                  {/* PDF Trigger Button */}
                  <button
                    onClick={() => {
                      if (!adminUser) return;
                      window.open(`/api/admin/reports/shift?shift=${reportShift}&token=${adminUser.token}`, "_blank");
                    }}
                    className="inline-flex self-start md:self-center items-center justify-center gap-2 bg-stone-900 border border-stone-800 hover:bg-stone-800 text-[#ffd200] px-5 py-3 rounded-lg font-bold text-xs tracking-wide transition-all shadow-md active:scale-95 cursor-pointer shrink-0"
                  >
                    <Printer className="w-4 h-4" />
                    <span>IMPRIMIR / EXPORTAR PDF</span>
                  </button>
                </div>

                {/* Filters Row */}
                <div className="bg-stone-50 border border-stone-150 p-5 rounded-2xl flex flex-col md:flex-row gap-4 items-center justify-between">
                  {/* Select filter pills or select element */}
                  <div className="w-full md:w-auto flex flex-col sm:flex-row gap-2 items-center">
                    <span className="text-[11px] font-bold text-stone-500 font-mono uppercase tracking-wider shrink-0 mr-1">Filtrar Turno:</span>
                    <div className="grid grid-cols-2 sm:flex gap-1.5 w-full sm:w-auto">
                      <button
                        onClick={() => setReportShift("all")}
                        className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer text-center ${
                          reportShift === "all" ? "bg-amber-600 text-white font-bold" : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
                        }`}
                      >
                         Consolidado (Todos)
                      </button>
                      <button
                        onClick={() => setReportShift("turno_A")}
                        className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer text-center ${
                          reportShift === "turno_A" ? "bg-amber-600 text-white font-bold" : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
                        }`}
                      >
                         Turno A (Sáb)
                      </button>
                      <button
                        onClick={() => setReportShift("turno_B")}
                        className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer text-center ${
                          reportShift === "turno_B" ? "bg-amber-600 text-white font-bold" : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
                        }`}
                      >
                         Turno B (MJS 7pm)
                      </button>
                      <button
                        onClick={() => setReportShift("turno_C")}
                        className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer text-center ${
                          reportShift === "turno_C" ? "bg-amber-600 text-white font-bold" : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
                        }`}
                      >
                         Turno C (MJS 8pm)
                      </button>
                    </div>
                  </div>

                  {/* Keyboard Search Inside report */}
                  <div className="w-full md:w-80 relative">
                    <input
                      type="text"
                      placeholder="Buscar por nombre, apellidos, dirección..."
                      value={reportSearchQuery}
                      onChange={(e) => setReportSearchQuery(e.target.value)}
                      className="w-full bg-white border border-stone-200 focus:border-amber-500/50 focus:outline-none rounded-xl pl-3.5 pr-8 py-2 text-xs text-stone-900 transition-colors font-medium hover:border-stone-300"
                    />
                    {reportSearchQuery && (
                      <button
                        onClick={() => setReportSearchQuery("")}
                        className="absolute right-2.5 top-2.5 text-stone-450 hover:text-stone-600 text-xs font-bold font-mono"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>

                {/* Statistics banner about current selection */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white border border-stone-150 p-4 rounded-xl flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest font-mono">Practicantes Filtrados</p>
                      <p className="text-xl font-black text-stone-900 mt-1">
                        {(() => {
                          const allAlumnos = stats?.members?.filter(m => m.role === "alumno") || [];
                          const filteredByShift = reportShift === "all" ? allAlumnos : allAlumnos.filter(m => m.shift === reportShift);
                          return reportSearchQuery.trim() === ""
                            ? filteredByShift.length
                            : filteredByShift.filter(m => `${m.firstName || ""} ${m.lastName || ""}`.toLowerCase().includes(reportSearchQuery.toLowerCase())).length;
                        })()}
                      </p>
                    </div>
                    <Users className="w-8 h-8 text-stone-400/60" />
                  </div>
                  
                  <div className="bg-white border border-stone-150 p-4 rounded-xl flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest font-mono">Menores de Edad (Tutores)</p>
                      <p className="text-xl font-black text-amber-800 mt-1">
                        {(() => {
                          const allAlumnos = stats?.members?.filter(m => m.role === "alumno") || [];
                          const filteredByShift = reportShift === "all" ? allAlumnos : allAlumnos.filter(m => m.shift === reportShift);
                          const searchFiltered = reportSearchQuery.trim() === ""
                            ? filteredByShift
                            : filteredByShift.filter(m => `${m.firstName || ""} ${m.lastName || ""}`.toLowerCase().includes(reportSearchQuery.toLowerCase()));
                          return searchFiltered.filter(m => m.dob && calculateAge(m.dob) < 18).length;
                        })()}
                      </p>
                    </div>
                    <UserCheck className="w-8 h-8 text-amber-500/40" />
                  </div>

                  <div className="bg-white border border-stone-150 p-4 rounded-xl flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest font-mono">Mayores de Edad</p>
                      <p className="text-xl font-black text-stone-900 mt-1">
                        {(() => {
                          const allAlumnos = stats?.members?.filter(m => m.role === "alumno") || [];
                          const filteredByShift = reportShift === "all" ? allAlumnos : allAlumnos.filter(m => m.shift === reportShift);
                          const searchFiltered = reportSearchQuery.trim() === ""
                            ? filteredByShift
                            : filteredByShift.filter(m => `${m.firstName || ""} ${m.lastName || ""}`.toLowerCase().includes(reportSearchQuery.toLowerCase()));
                          return searchFiltered.filter(m => !m.dob || calculateAge(m.dob) >= 18).length;
                        })()}
                      </p>
                    </div>
                    <Users className="w-8 h-8 text-stone-300" />
                  </div>
                </div>

                {/* THE VIEW GRID (Cuadro Vista) */}
                <div className="bg-white border border-stone-150 rounded-2xl overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-stone-50 border-b border-stone-150 text-stone-500 font-mono uppercase text-[9px] tracking-wider">
                          <th className="py-3 px-4 font-semibold text-center w-12">N°</th>
                          <th className="py-3 px-4 font-semibold">Apellidos y Nombres</th>
                          <th className="py-3 px-4 font-semibold">Edad / Nacimiento</th>
                          <th className="py-3 px-4 font-semibold">Contacto Directo</th>
                          <th className="py-3 px-4 font-semibold">Ubicación / Domicilio</th>
                          <th className="py-3 px-4 font-semibold">Apoderado (Menores)</th>
                          <th className="py-3 px-4 font-semibold">Turno de Clase</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-150">
                        {(() => {
                          const allAlumnos = stats?.members?.filter(m => m.role === "alumno") || [];
                          const sortedAlumnos = [...allAlumnos].sort((a, b) => {
                            const nameA = `${a.lastName || ""} ${a.firstName || ""}`.toLowerCase().trim();
                            const nameB = `${b.lastName || ""} ${b.firstName || ""}`.toLowerCase().trim();
                            return nameA.localeCompare(nameB);
                          });
                          const filteredByShift = reportShift === "all" ? sortedAlumnos : sortedAlumnos.filter(m => m.shift === reportShift);
                          const finalReportAlumnos = reportSearchQuery.trim() === ""
                            ? filteredByShift
                            : filteredByShift.filter(m => 
                                `${m.firstName || ""} ${m.lastName || ""}`.toLowerCase().includes(reportSearchQuery.toLowerCase()) ||
                                (m.phone || "").includes(reportSearchQuery) ||
                                (m.email || "").toLowerCase().includes(reportSearchQuery.toLowerCase()) ||
                                (m.address || "").toLowerCase().includes(reportSearchQuery.toLowerCase())
                              );

                          if (finalReportAlumnos.length === 0) {
                            return (
                              <tr>
                                <td colSpan={7} className="text-center py-12 text-stone-400 italic text-xs font-mono">
                                  No se encontraron records de practicantes bajo el filtro configurado o no existen alumnos registrados.
                                </td>
                              </tr>
                            );
                          }

                          return finalReportAlumnos.map((m, idx) => {
                            const isMinor = m.dob ? calculateAge(m.dob) < 18 : false;
                            return (
                              <tr key={m.id} className="hover:bg-amber-50/10 transition-colors">
                                <td className="py-4 px-4 font-mono font-bold text-stone-500 text-center">{idx + 1}</td>
                                <td className="py-4 px-4">
                                  <div className="font-bold text-stone-900 uppercase">
                                    {m.lastName || ""}, {m.firstName || ""}
                                  </div>
                                  <div className="text-[10px] text-stone-450 font-mono">ID Alumno: #{m.id}</div>
                                </td>
                                <td className="py-4 px-4 font-mono">
                                  <span className="font-semibold text-stone-800">
                                    {m.dob ? `${calculateAge(m.dob)} años` : "N/R"}
                                  </span>
                                  {m.dob && <span className="text-stone-400 block text-[10px]">({m.dob})</span>}
                                </td>
                                <td className="py-4 px-4 font-mono">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-stone-700 font-semibold">{m.phone || "No registrado"}</span>
                                    {m.phone && (
                                      <a
                                        href={`https://wa.me/${m.phone.replace(/[^0-9]/g, "")}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-emerald-600 hover:text-emerald-700 font-bold transition-all text-[11px]"
                                        title="Enviar WhatsApp"
                                      >
                                        💬
                                      </a>
                                    )}
                                  </div>
                                  <span className="text-stone-400 text-[10px] block truncate max-w-44">{m.email}</span>
                                </td>
                                <td className="py-4 px-4 max-w-xs truncate text-stone-600 font-medium font-sans" title={m.address || ""}>
                                  {m.address || <span className="text-stone-350 italic">No registrada</span>}
                                </td>
                                <td className="py-4 px-4 font-sans">
                                  {isMinor ? (
                                    <div className="bg-amber-50/40 border border-amber-200/50 p-2 rounded-xl text-[11px] space-y-0.5">
                                      <p className="font-bold text-stone-800 leading-tight uppercase">{m.parentName || "Pendiente"}</p>
                                      <p className="text-[10px] text-stone-500 font-mono">
                                        <span className="capitalize">{m.parentRelationship || "Tutor"}:</span> {m.parentPhone}
                                      </p>
                                    </div>
                                  ) : (
                                    <span className="text-stone-400 italic text-[10px]">No requiere (Mayor)</span>
                                  )}
                                </td>
                                <td className="py-4 px-4 font-sans font-bold">
                                  {(() => {
                                    switch (m.shift) {
                                      case "turno_A":
                                        return (
                                          <span className="bg-amber-100 text-amber-900 border border-amber-200 text-[10px] px-2.5 py-1 rounded-full uppercase tracking-wider leading-none">
                                            Turno A (Sá: 5-7pm)
                                          </span>
                                        );
                                      case "turno_B":
                                        return (
                                          <span className="bg-blue-100 text-blue-900 border border-blue-200 text-[10px] px-2.5 py-1 rounded-full uppercase tracking-wider leading-none">
                                            Turno B (MJS: 7-8pm)
                                          </span>
                                        );
                                      case "turno_C":
                                        return (
                                          <span className="bg-stone-900 text-amber-400 border border-stone-800 text-[10px] px-2.5 py-1 rounded-full uppercase tracking-wider leading-none">
                                            Turno C (MJS: 8-9pm)
                                          </span>
                                        );
                                      default:
                                        return (
                                          <span className="bg-stone-150 text-stone-600 border border-stone-200 text-[10px] px-2.5 py-1 rounded-full uppercase tracking-wider leading-none">
                                            {m.shift || "Sin Turno"}
                                          </span>
                                        );
                                    }
                                  })()}
                                </td>
                              </tr>
                            );
                          });
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "asistencias" && (
              <div className="space-y-8 font-sans">
                {/* Title & Section Selector */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-stone-900 text-white p-6 rounded-3xl border border-stone-800 shadow-xl">
                  <div>
                    <h3 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                      <span className="text-emerald-400">📅</span> Control de Asistencias Karate-Do
                    </h3>
                    <p className="text-xs text-stone-400 mt-1">
                      Gestiona la puntualidad de tus alumnos y analiza su rendimiento con reportes consolidados.
                    </p>
                  </div>
                  <div className="flex bg-stone-800 p-1 rounded-xl border border-stone-700">
                    <button
                      type="button"
                      onClick={() => setReportType("semanal")} // acts as sub-tab trigger or default trigger
                      className="text-[10px] font-bold uppercase tracking-wider px-3.5 py-2 rounded-lg cursor-pointer text-stone-300 hover:text-white"
                    >
                      Dojo Hikari
                    </button>
                  </div>
                </div>

                {/* TWO COLUMN GRID: Left for marking, Right for reports dashboard */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
                  {/* LEFT PANE: Today's Marker (7 cols) */}
                  <div className="xl:col-span-7 space-y-6">
                    <div className="bg-white border border-stone-200/80 p-6 rounded-3xl shadow-sm space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
                        <div>
                          <h4 className="font-bold text-stone-900 text-sm">Registrar Asistencia del Día</h4>
                          <p className="text-[11px] text-stone-550 mt-0.5">Control individual por practicantes y turnos asignados</p>
                        </div>
                        <input
                          type="date"
                          value={attendanceDate}
                          onChange={(e) => setAttendanceDate(e.target.value)}
                          className="bg-stone-50 border border-stone-200 focus:border-emerald-500 focus:outline-none rounded-xl text-xs px-3 py-2 font-semibold text-stone-800 cursor-pointer hover:bg-stone-100/50"
                        />
                      </div>

                      {/* Filters & Quick actions */}
                      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-stone-500 font-medium">Filtrar Turno:</span>
                          <select
                            value={attendanceShiftFilter}
                            onChange={(e: any) => setAttendanceShiftFilter(e.target.value)}
                            className="bg-white border border-stone-200 rounded-lg text-xs py-1 px-2 font-medium focus:outline-none focus:border-emerald-500"
                          >
                            <option value="all">Todos los Turnos</option>
                            <option value="turno_A">Turno A (Sáb: 5-7 PM)</option>
                            <option value="turno_B">Turno B (MJS: 7:10-8:10 PM)</option>
                            <option value="turno_C">Turno C (MJS: 8:10-9:10 PM)</option>
                          </select>
                        </div>

                        {/* Quick state buttons */}
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const updated = attendanceList.map(item => {
                                if (attendanceShiftFilter === "all" || item.shift === attendanceShiftFilter) {
                                  return { ...item, status: "p" };
                                }
                                return item;
                              });
                              setAttendanceList(updated);
                            }}
                            className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-md transition-colors"
                          >
                            Asistencia General (P)
                          </button>
                        </div>
                      </div>

                      {attendanceSuccessMsg && (
                        <div className="p-3 bg-emerald-50 border border-emerald-250 text-emerald-800 text-xs font-semibold rounded-xl">
                          {attendanceSuccessMsg}
                        </div>
                      )}

                      {attendanceErrorMsg && (
                        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl">
                          {attendanceErrorMsg}
                        </div>
                      )}

                      {/* Students selection checklist */}
                      <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                        {loadingAttendance ? (
                          <div className="py-12 flex flex-col items-center justify-center text-stone-450 gap-2">
                            <RotateCw className="w-6 h-6 animate-spin text-emerald-500" />
                            <p className="text-xs font-mono">Cargando alumnado del Dojo Hikari...</p>
                          </div>
                        ) : (() => {
                          const filtered = attendanceShiftFilter === "all"
                            ? attendanceList
                            : attendanceList.filter(item => item.shift === attendanceShiftFilter);

                          if (filtered.length === 0) {
                            return (
                              <div className="py-10 text-center text-stone-500 border border-dashed border-stone-200 rounded-2xl">
                                <p className="text-xs">No hay practicantes registrados en este turno.</p>
                              </div>
                            );
                          }

                          return filtered.map((member: any) => {
                            return (
                              <div
                                key={member.id}
                                className="p-3 border border-stone-150 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-stone-50/50 transition-colors"
                              >
                                <div>
                                  <div className="font-bold text-stone-900 text-xs flex items-center gap-2">
                                    {member.lastName}, {member.firstName}
                                    {member.shift && (
                                      <span className="bg-stone-100 text-stone-600 px-2 py-0.5 rounded-md text-[9px] font-bold uppercase">
                                        {member.shift === "turno_A" ? "Turno A" : member.shift === "turno_B" ? "Turno B" : "Turno C"}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-stone-450 mt-0.5 font-mono">{member.phone || "Sin teléfono"}</div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  {/* Status buttons group */}
                                  <div className="inline-flex bg-stone-100 p-0.5 rounded-lg border border-stone-200">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAttendanceList(prev => prev.map(item => item.id === member.id ? { ...item, status: "p" } : item));
                                      }}
                                      className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                                        member.status === "p"
                                          ? "bg-emerald-600 text-white shadow-xs font-bold"
                                          : "text-stone-500 hover:text-stone-850"
                                      }`}
                                    >
                                      Presente (P)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAttendanceList(prev => prev.map(item => item.id === member.id ? { ...item, status: "t" } : item));
                                      }}
                                      className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                                        member.status === "t"
                                          ? "bg-amber-500 text-white shadow-xs font-bold"
                                          : "text-stone-500 hover:text-stone-850"
                                      }`}
                                    >
                                      Tarde (T)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAttendanceList(prev => prev.map(item => item.id === member.id ? { ...item, status: "f" } : item));
                                      }}
                                      className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                                        member.status === "f"
                                          ? "bg-red-600 text-white shadow-xs font-bold"
                                          : "text-stone-500 hover:text-stone-850"
                                      }`}
                                    >
                                      Falta (F)
                                    </button>
                                    {member.status !== null && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAttendanceList(prev => prev.map(item => item.id === member.id ? { ...item, status: null } : item));
                                        }}
                                        className="text-[11px] text-stone-400 hover:text-red-500 px-1.5"
                                        title="Limpiar"
                                      >
                                        ×
                                      </button>
                                    )}
                                  </div>

                                  {/* Notes input */}
                                  <input
                                    type="text"
                                    value={member.notes || ""}
                                    placeholder="Nota / Justificación..."
                                    onChange={(e) => {
                                      const textVal = e.target.value;
                                      setAttendanceList(prev => prev.map(item => item.id === member.id ? { ...item, notes: textVal } : item));
                                    }}
                                    className="bg-stone-50 border border-stone-200 rounded-lg text-[10px] py-1 px-2 w-full sm:w-28 focus:outline-none focus:border-stone-400 text-stone-800"
                                  />
                                </div>
                              </div>
                            );
                          });
                        })()}
                      </div>

                      {/* Save panel and bulk indicator */}
                      <div className="pt-4 border-t border-stone-100 flex items-center justify-between">
                        <div className="text-[11px] text-stone-450 font-mono">
                          Asistencias marcadas: {attendanceList.filter(i => i.status !== null).length} / {attendanceList.length}
                        </div>
                        <button
                          type="button"
                          disabled={savingAttendance || attendanceList.length === 0}
                          onClick={() => {
                            const payload = attendanceList.map((m: any) => ({
                              memberId: m.id,
                              status: m.status,
                              shift: m.shift,
                              notes: m.notes
                            }));
                            if (adminUser) {
                              saveAttendanceList(payload, attendanceDate, adminUser.token);
                            }
                          }}
                          className="bg-stone-950 hover:bg-stone-850 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl transition-all flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                        >
                          {savingAttendance ? (
                            <RotateCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5 text-[#ffd200]" />
                          )}
                          <span>Guardar Control de Asistencia</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* RIGHT PANE: Attendance Reports (5 cols) */}
                  <div className="xl:col-span-5 space-y-6">
                    <div className="bg-white border border-stone-200/80 p-6 rounded-3xl shadow-sm space-y-6">
                      {/* Interval switcher */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-stone-900 text-sm">Reportes Consolidados</h4>
                          <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md font-mono text-[9px] font-bold uppercase">Oss</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5 p-1 bg-stone-100 rounded-xl border border-stone-200">
                          {(["semanal", "mensual", "trimestral", "anual"] as const).map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setReportType(t)}
                              className={`text-[10px] uppercase font-black py-2 rounded-lg cursor-pointer tracking-wider text-center transition-all ${
                                reportType === t
                                  ? "bg-white text-stone-950 shadow-xs animate-none font-bold scale-[1.01]"
                                  : "text-stone-500 hover:text-stone-800"
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>

                        {/* RANGOS DINÁMICOS DE TIEMPO */}
                        <div className="bg-stone-50 border border-stone-150 p-4 rounded-2xl space-y-3 mt-3">
                          {reportType === "semanal" && (
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider font-mono flex items-center gap-1">
                                📅 Seleccionar Rango de la Semana:
                              </label>
                              <div className="flex flex-col gap-2">
                                <input
                                  type="date"
                                  value={reportWeekRef}
                                  onChange={(e) => setReportWeekRef(e.target.value)}
                                  className="w-full bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs font-semibold text-stone-800 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-200 transition-all cursor-pointer"
                                />
                                {(() => {
                                  if (!reportWeekRef) return null;
                                  const d = new Date(reportWeekRef + "T12:00:00");
                                  const day = d.getDay();
                                  const diff = day === 0 ? -6 : 1 - day;
                                  const mon = new Date(d.getTime() + diff * 24 * 60 * 60 * 1000);
                                  const sun = new Date(mon.getTime() + 6 * 24 * 60 * 60 * 1000);
                                  const formatReadable = (dateObj: Date) => {
                                    const months = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
                                    return `${dateObj.getDate()} de ${months[dateObj.getMonth()]}`;
                                  };
                                  return (
                                    <div className="text-[11px] text-emerald-800 font-mono font-bold mt-1 text-center bg-emerald-50 rounded-xl py-2 border border-emerald-150/80">
                                      ✨ Semana: {formatReadable(mon)} al {formatReadable(sun)} del {sun.getFullYear()}
                                    </div>
                                  );
                                })()}
                              </div>
                            </div>
                          )}

                          {reportType === "mensual" && (
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1.5 col-span-1">
                                <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider font-mono">
                                  📆 Seleccionar Mes:
                                </label>
                                <select
                                  value={reportMonth}
                                  onChange={(e: any) => setReportMonth(Number(e.target.value))}
                                  className="w-full bg-white border border-stone-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-stone-800 focus:outline-none focus:border-stone-400 cursor-pointer"
                                >
                                  {["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"].map((m, idx) => (
                                    <option key={idx} value={idx + 1}>{m}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="space-y-1.5 col-span-1">
                                <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider font-mono">
                                  Año:
                                </label>
                                <select
                                  value={reportYear}
                                  onChange={(e: any) => setReportYear(Number(e.target.value))}
                                  className="w-full bg-white border border-stone-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-stone-800 focus:outline-none focus:border-stone-400 cursor-pointer"
                                >
                                  {[2024, 2025, 2026, 2027, 2028].map((y) => (
                                    <option key={y} value={y}>{y}</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          )}

                          {reportType === "trimestral" && (
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1.5 col-span-1">
                                <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider font-mono">
                                  📊 Seleccionar Trimestre:
                                </label>
                                <select
                                  value={reportQuarter}
                                  onChange={(e: any) => setReportQuarter(Number(e.target.value))}
                                  className="w-full bg-white border border-stone-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-stone-800 focus:outline-none focus:border-stone-400 cursor-pointer"
                                >
                                  <option value={1}>1° Trimestre (Ene-Mar)</option>
                                  <option value={2}>2° Trimestre (Abr-Jun)</option>
                                  <option value={3}>3° Trimestre (Jul-Sep)</option>
                                  <option value={4}>4° Trimestre (Oct-Dic)</option>
                                </select>
                              </div>
                              <div className="space-y-1.5 col-span-1">
                                <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider font-mono">
                                  Año:
                                </label>
                                <select
                                  value={reportYear}
                                  onChange={(e: any) => setReportYear(Number(e.target.value))}
                                  className="w-full bg-white border border-stone-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-stone-800 focus:outline-none focus:border-stone-400 cursor-pointer"
                                >
                                  {[2024, 2025, 2026, 2027, 2028].map((y) => (
                                    <option key={y} value={y}>{y}</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          )}

                          {reportType === "anual" && (
                            <div className="space-y-1.5">
                              <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider font-mono">
                                🗓️ Seleccionar Año:
                              </label>
                              <select
                                value={reportYear}
                                onChange={(e: any) => setReportYear(Number(e.target.value))}
                                className="w-full bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs font-semibold text-stone-800 focus:outline-none focus:border-stone-400 cursor-pointer"
                              >
                                {[2024, 2025, 2026, 2027, 2028].map((y) => (
                                  <option key={y} value={y}>{y}</option>
                                ))}
                              </select>
                            </div>
                          )}

                          {reportData && (
                            <div className="text-[10px] text-stone-500 font-mono text-center pt-2 border-t border-stone-200/80 flex items-center justify-center gap-1 flex-wrap">
                              <span>Periodo activo:</span>
                              <strong className="text-stone-800 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200">{reportData.startDate}</strong>
                              <span>al</span>
                              <strong className="text-stone-800 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200">{reportData.endDate}</strong>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Shift Filter for Report */}
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-stone-50">
                        <span className="text-stone-500 font-medium">Filtrar Reporte por Turno:</span>
                        <select
                          value={reportShiftFilter}
                          onChange={(e: any) => setReportShiftFilter(e.target.value)}
                          className="bg-white border border-stone-200 rounded-md py-1 px-2 font-medium focus:outline-none focus:border-stone-400"
                        >
                          <option value="all">Todos los Turnos</option>
                          <option value="turno_A">Turno A (Sábado)</option>
                          <option value="turno_B">Turno B (Semanal Regular)</option>
                          <option value="turno_C">Turno C (Semanal Nocturno)</option>
                        </select>
                      </div>

                      {reportErrorMsg && (
                        <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl">
                          {reportErrorMsg}
                        </div>
                      )}

                      {loadingReport ? (
                        <div className="py-20 flex flex-col items-center justify-center text-stone-450 gap-2">
                          <RotateCw className="w-5 h-5 animate-spin text-amber-500" />
                          <p className="text-[11px] font-mono">Calculando reportes y asistencia de Karate...</p>
                        </div>
                      ) : reportData ? (
                        <div className="space-y-6">
                          {/* KPI grid badges */}
                          <div className="grid grid-cols-2 gap-3">
                            <div className="bg-stone-50 border border-stone-150 p-3 rounded-2xl">
                              <p className="text-[9px] font-bold text-stone-400 uppercase tracking-wider font-mono">Tasa de Asistencia</p>
                              <div className="flex items-baseline gap-1 mt-1">
                                <p className="text-xl font-black text-emerald-600">
                                  {reportData.summary?.overallRate}%
                                </p>
                                <span className="text-[9px] text-stone-500 font-medium lowercase">promedio</span>
                              </div>
                            </div>
                            <div className="bg-stone-50 border border-stone-150 p-3 rounded-2xl">
                              <p className="text-[9px] font-bold text-stone-400 uppercase tracking-wider font-mono">Clases Marcadas</p>
                              <div className="flex items-baseline gap-1 mt-1">
                                <p className="text-xl font-black text-stone-900">
                                  {reportData.summary?.totalRecords}
                                </p>
                                <span className="text-[9px] text-stone-500 font-medium">unidades</span>
                              </div>
                            </div>
                            <div className="bg-stone-50 border border-stone-150 p-3 rounded-2xl">
                              <p className="text-[9px] font-bold text-green-700 uppercase tracking-wider font-mono">Presentes / Tardes</p>
                              <div className="flex items-baseline gap-1 mt-1">
                                <p className="text-base font-bold text-stone-800">
                                  {reportData.summary?.present}
                                </p>
                                <span className="text-[9px] text-stone-400 font-mono">/</span>
                                <p className="text-base font-bold text-amber-600">
                                  {reportData.summary?.tardy}
                                </p>
                              </div>
                            </div>
                            <div className="bg-stone-50 border border-stone-150 p-3 rounded-2xl">
                              <p className="text-[9px] font-bold text-red-700 uppercase tracking-wider font-mono">Faltas (Inasistencias)</p>
                              <div className="mt-1">
                                <p className="text-base font-bold text-red-655 font-mono">
                                  {reportData.summary?.absent} Faltas
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Graphical Timeline */}
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider font-mono">Tendencia de Asistencia Diaria</p>
                              <span className="text-[9px] text-stone-450 font-medium uppercase font-mono">Fórmula (P+T / Total)</span>
                            </div>
                            <div className="h-40 bg-stone-50 rounded-2xl border border-stone-150 p-2 overflow-hidden">
                              {reportData.timeline?.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart data={reportData.timeline} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                                    <XAxis dataKey="date" tick={{ fontSize: 9 }} tickLine={false} axisLine={false} />
                                    <Tooltip contentStyle={{ fontSize: "10px", borderRadius: "10px" }} />
                                    <Bar dataKey="presente" stackId="a" fill="#10b981" name="P" />
                                    <Bar dataKey="tarde" stackId="a" fill="#f59e0b" name="T" />
                                    <Bar dataKey="falta" stackId="a" fill="#ef4444" name="F" />
                                  </BarChart>
                                </ResponsiveContainer>
                              ) : (
                                <div className="h-full flex items-center justify-center text-center text-stone-400">
                                  <p className="text-[11px]">No hay suficientes datos en el periodo para graficar.</p>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Shift Comparison Summary progress bars */}
                          <div className="space-y-2">
                            <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider font-mono">Participación de Alumnos por Turnos</p>
                            
                            <div className="space-y-1.5 text-xs">
                              {Object.entries(reportData.shiftStats || {}).map(([key, item]: any) => {
                                const rate = item.total > 0 ? Math.round(((item.present + item.tardy) / item.total) * 100) : 0;
                                return (
                                  <div key={key} className="bg-stone-50 border border-stone-150 p-2 rounded-xl">
                                    <div className="flex justify-between font-mono text-[10px] text-stone-700 font-bold">
                                      <span>{item.name || key}</span>
                                      <span>Tasa: {rate}% ({item.present + item.tardy} / {item.total})</span>
                                    </div>
                                    <div className="w-full bg-stone-250 h-1.5 rounded-full mt-1 overflow-hidden">
                                      <div
                                        className="h-full bg-emerald-500 rounded-full transition-all"
                                        style={{ width: `${rate}%` }}
                                      ></div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="py-20 text-center text-stone-450">
                          <p className="text-xs">No hay datos disponibles. Marca asistencia para generar métricas.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* HISTORICAL BREAKDOWN AND INDIVIDUAL SEARCHABLE PERFORMANCE (FULL WIDTH) */}
                {reportData && reportData.students && (
                  <div className="bg-white border border-stone-150 rounded-3xl overflow-hidden shadow-xs space-y-4 p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-150">
                      <div>
                        <h4 className="font-bold text-stone-900 text-sm">Fichas de Rendimiento de Practicante</h4>
                        <p className="text-[11px] text-stone-500 mt-0.5">Analiza el récord general del periodo y envía reportes por WhatsApp en un clic</p>
                      </div>

                      {/* Search box */}
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="relative">
                          <input
                            type="text"
                            placeholder="Buscar karateka..."
                            value={attendanceReportSearchQuery}
                            onChange={(e) => setAttendanceReportSearchQuery(e.target.value)}
                            className="bg-stone-50 border border-stone-200 focus:border-stone-400 focus:outline-none rounded-xl pl-3.5 pr-8 py-2 text-xs text-stone-900 transition-colors font-medium w-full sm:w-48"
                          />
                          {attendanceReportSearchQuery && (
                            <button
                              onClick={() => setAttendanceReportSearchQuery("")}
                              className="absolute right-2.5 top-2 text-stone-400 hover:text-stone-700 font-semibold text-xs text-center"
                            >
                              ×
                            </button>
                          )}
                        </div>

                        {/* Sort Order switches */}
                        <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-xl border border-stone-200">
                          <button
                            type="button"
                            onClick={() => {
                              setSortByColumn("rate");
                              setSortOrder(prev => prev === "asc" ? "desc" : "asc");
                            }}
                            className={`text-[9px] uppercase font-bold px-2.5 py-1 rounded-lg ${
                              sortByColumn === "rate" ? "bg-white text-stone-900 shadow-xs" : "text-stone-500"
                            }`}
                          >
                            % Rendimiento {sortByColumn === "rate" && (sortOrder === "asc" ? "▲" : "▼")}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Table of students */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-stone-150 text-stone-450 font-mono text-[10px] uppercase tracking-wider">
                            <th className="pb-3 font-bold pl-2 cursor-pointer" onClick={() => { setSortByColumn("name"); setSortOrder(p => p === "asc" ? "desc" : "asc"); }}>
                              Practicante {sortByColumn === "name" && (sortOrder === "asc" ? "▲" : "▼")}
                            </th>
                            <th className="pb-3 text-center font-bold">Turno</th>
                            <th className="pb-3 text-center font-bold cursor-pointer" onClick={() => { setSortByColumn("present"); setSortOrder(p => p === "asc" ? "desc" : "asc"); }}>
                              Asistencias (P) {sortByColumn === "present" && (sortOrder === "asc" ? "▲" : "▼")}
                            </th>
                            <th className="pb-3 text-center font-bold cursor-pointer" onClick={() => { setSortByColumn("tardy"); setSortOrder(p => p === "asc" ? "desc" : "asc"); }}>
                              Tardanzas (T) {sortByColumn === "tardy" && (sortOrder === "asc" ? "▲" : "▼")}
                            </th>
                            <th className="pb-3 text-center font-bold cursor-pointer" onClick={() => { setSortByColumn("absent"); setSortOrder(p => p === "asc" ? "desc" : "asc"); }}>
                              Inasistencias (F) {sortByColumn === "absent" && (sortOrder === "asc" ? "▲" : "▼")}
                            </th>
                            <th className="pb-3 text-center font-bold cursor-pointer" onClick={() => { setSortByColumn("total"); setSortOrder(p => p === "asc" ? "desc" : "asc"); }}>
                              Clases Totales {sortByColumn === "total" && (sortOrder === "asc" ? "▲" : "▼")}
                            </th>
                            <th className="pb-3 text-right pr-4 font-bold cursor-pointer" onClick={() => { setSortByColumn("rate"); setSortOrder(p => p === "asc" ? "desc" : "asc"); }}>
                              Tasa de Cumplimiento {sortByColumn === "rate" && (sortOrder === "asc" ? "▲" : "▼")}
                            </th>
                            <th className="pb-3 text-right pr-4 font-bold">Notificar Tutor</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                          {(() => {
                            const sortedList = getSortedStudents(reportData.students);
                            if (sortedList.length === 0) {
                              return (
                                <tr>
                                  <td colSpan={8} className="py-8 text-center text-stone-400 font-mono">
                                    No se encontraron practicantes para la búsqueda especificada.
                                  </td>
                                </tr>
                              );
                            }

                            return sortedList.map((st: any) => {
                              // Define beautiful progress badgework
                              let badgeColor = "bg-red-100 text-red-900 border border-red-200";
                              if (st.rate >= 80) badgeColor = "bg-emerald-100 text-emerald-900 border border-emerald-250";
                              else if (st.rate >= 50) badgeColor = "bg-amber-100 text-amber-900 border border-amber-200";

                              // WhatsApp messaging link helper
                              const parentPhoneClean = st.phone ? st.phone.replace(/[^0-9]/g, "") : "";
                              const customTextStr = encodeURIComponent(
                                `Hola Sensei, te compartimos el balance de asistencia para *${st.firstName} ${st.lastName}* en Dojo Hikari del periodo *${reportType}*:\n\n` +
                                `🥋 *Tasa de Asistencia:* ${st.rate}%\n` +
                                `🟢 *Presente (P):* ${st.present} clases\n` +
                                `🟡 *Tardanzas (T):* ${st.tardy} clases\n` +
                                `🔴 *Faltas (F):* ${st.absent} inasistencias\n` +
                                `📅 *Total Evaluado:* ${st.total} sesiones.\n\n` +
                                `¡Sigue entrenando duro para tu próximo examen de grado! Oss.`
                              );

                              return (
                                <tr key={st.id} className="hover:bg-stone-50/50 transition-colors">
                                  <td className="py-3 font-semibold text-stone-900 pl-2">
                                    {st.lastName}, {st.firstName}
                                  </td>
                                  <td className="py-3 text-center font-mono">
                                    {st.shift === "turno_A" ? "Turno A (Sáb)" : st.shift === "turno_B" ? "Turno B (Reg)" : "Turno C (Noct)"}
                                  </td>
                                  <td className="py-3 text-center text-stone-800 font-bold">{st.present}</td>
                                  <td className="py-3 text-center text-amber-700 font-mono">{st.tardy}</td>
                                  <td className="py-3 text-center text-red-700 font-mono">{st.absent}</td>
                                  <td className="py-3 text-center font-mono text-stone-500">{st.total}</td>
                                  <td className="py-3 text-right pr-4">
                                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${badgeColor}`}>
                                      {st.rate}%
                                    </span>
                                  </td>
                                  <td className="py-3 text-right pr-4">
                                    <a
                                      href={`https://wa.me/${parentPhoneClean}?text=${customTextStr}`}
                                      target="_blank"
                                      rel="referrer"
                                      className="inline-flex items-center justify-center p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg transition-all cursor-pointer"
                                      title="Enviar Balance por Whatsapp"
                                    >
                                      <Phone className="w-3.5 h-3.5" />
                                    </a>
                                  </td>
                                </tr>
                              );
                            });
                          })()}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === "security" && (
              <div className="space-y-6">
                {/* Security Headers Panel */}
                <div className="bg-stone-50 p-6 rounded-2xl border border-stone-200">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <h3 className="text-base font-black text-stone-900 uppercase flex items-center gap-2">
                        <ShieldAlert className="w-5 h-5 text-red-600 animate-pulse" />
                        <span>Resguardo de Seguridad & Control de Accesos</span>
                      </h3>
                      <p className="text-xs text-stone-500 mt-1">
                        Monitoreo inmediato de ingresos no autorizados y cuentas bloqueadas preventivamente por 3 intentos incorrectos.
                      </p>
                    </div>
                    <button
                      onClick={() => adminUser?.token && fetchSecurityIncidents(adminUser.token)}
                      disabled={loadingIncidents}
                      className="text-xs font-bold bg-[#ffd200] hover:bg-[#ffbe00] text-black px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer"
                    >
                      {loadingIncidents ? (
                        <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <span>Sincronizar Bitácora</span>
                      )}
                    </button>
                  </div>

                  {/* Summary metric cells */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
                    <div className="bg-red-50 border border-red-105 p-4 rounded-xl flex items-center gap-3">
                      <div className="p-2.5 bg-red-100 rounded-lg text-red-700">
                        <ShieldAlert className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-red-800 uppercase block tracking-wider">Cuentas Bloqueadas (24h)</span>
                        <span className="text-lg font-black text-red-900 block font-mono">
                          {incidents.filter(i => i.isLocked && i.incidentType === "blocked_attempts_exceeded").length}
                        </span>
                      </div>
                    </div>

                    <div className="bg-amber-50 border border-amber-105 p-4 rounded-xl flex items-center gap-3">
                      <div className="p-2.5 bg-amber-100 rounded-lg text-amber-700">
                        <Clock className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-amber-800 uppercase block tracking-wider">Intentos Fallidos Clave</span>
                        <span className="text-lg font-black text-amber-900 block font-mono">
                          {incidents.filter(i => i.incidentType === "unauthorized_login_failure").length}
                        </span>
                      </div>
                    </div>

                    <div className="bg-emerald-50 border border-emerald-105 p-4 rounded-xl flex items-center gap-3">
                      <div className="p-2.5 bg-emerald-100 rounded-lg text-emerald-700">
                        <UserCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-emerald-800 uppercase block tracking-wider">Reactivaciones / Desbloqueos</span>
                        <span className="text-lg font-black text-emerald-955 block font-mono">
                          {incidents.filter(i => i.resolved === "yes" || i.incidentType === "account_unlocked_manually").length}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Notifications feedback alerts */}
                {securitySuccess && (
                  <div className="bg-emerald-100 border border-emerald-300 text-emerald-900 px-4 py-3 rounded-xl text-xs font-bold animate-fade-in flex items-center gap-2">
                    <span className="text-lg">✅</span> <span>{securitySuccess}</span>
                  </div>
                )}
                {securityError && (
                  <div className="bg-red-100 border border-red-300 text-red-900 px-4 py-3 rounded-xl text-xs font-bold animate-fade-in flex items-center gap-2">
                    <span className="text-lg">⚠️</span> <span>{securityError}</span>
                  </div>
                )}

                {/* Filters Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2 border-b border-stone-100">
                  <div className="relative w-full sm:w-64">
                    <input
                      type="text"
                      placeholder="Buscar por nombre o celular..."
                      value={securitySearchQuery}
                      onChange={(e) => setSecuritySearchQuery(e.target.value)}
                      className="bg-stone-50 border border-stone-200 focus:border-stone-450 focus:outline-none rounded-xl pl-3.5 pr-8 py-2.5 text-xs text-stone-900 transition-colors font-medium w-full"
                    />
                    {securitySearchQuery && (
                      <button
                        onClick={() => setSecuritySearchQuery("")}
                        className="absolute right-2.5 top-2.5 text-stone-450 hover:text-stone-700 font-semibold text-sm"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-[11px] font-mono font-medium text-stone-450 uppercase">Severidad:</label>
                    <select
                      value={securityFilterSeverity}
                      onChange={(e) => setSecurityFilterSeverity(e.target.value)}
                      className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs font-medium text-stone-700 outline-none focus:border-stone-400"
                    >
                      <option value="all">Todas las Severidades</option>
                      <option value="critical">Crítica (Lockout / Bloqueo)</option>
                      <option value="medium">Media (Ingreso Incorrecto)</option>
                      <option value="low">Baja / Informativa</option>
                      <option value="unlocked">Reactivaciones / Desbloqueos 🔓</option>
                    </select>
                  </div>
                </div>

                {/* Table Layout */}
                <div className="overflow-x-auto border border-stone-100 rounded-2xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-stone-150 bg-stone-50 text-stone-500 font-mono text-[10px] uppercase tracking-wider">
                        <th className="py-3 px-4 font-semibold">Fecha y Hora</th>
                        <th className="py-3 px-4 font-semibold">Practicante Afectado</th>
                        <th className="py-3 px-4 font-semibold">Dato de Origen</th>
                        <th className="py-3 px-4 font-semibold text-center">Severidad</th>
                        <th className="py-3 px-4 font-semibold">Mensaje de Incidente</th>
                        <th className="py-3 px-4 font-semibold text-center">Acción / Comprobar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {(() => {
                        const filtered = incidents.filter(log => {
                          // Search query filter
                          const nameMatch = log.memberName?.toLowerCase().includes(securitySearchQuery.toLowerCase());
                          const phoneMatch = log.phoneAttempted?.includes(securitySearchQuery);
                          const queryOk = !securitySearchQuery || nameMatch || phoneMatch;

                          // Severity / Unlocked filter
                          let severityOk = false;
                          if (securityFilterSeverity === "all") {
                            severityOk = true;
                          } else if (securityFilterSeverity === "unlocked") {
                            severityOk = log.resolved === "yes" || log.incidentType === "account_unlocked_manually";
                          } else {
                            severityOk = log.severity === securityFilterSeverity;
                          }

                          return queryOk && severityOk;
                        });

                        if (filtered.length === 0) {
                          return (
                            <tr>
                              <td colSpan={6} className="py-12 text-center text-stone-400 font-mono">
                                ¡Oss, excelente! No se registran incidentes de accesos no autorizados con los filtros seleccionados.
                              </td>
                            </tr>
                          );
                        }

                        return filtered.map((log: any) => {
                          const dateObj = new Date(log.createdAt);
                          const formattedDate = dateObj.toLocaleDateString("es-PE", { year: "numeric", month: "long", day: "numeric" });
                          const formattedTime = dateObj.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

                          let severityBadge = "bg-blue-50 text-blue-800 border-blue-100";
                          if (log.severity === "critical") severityBadge = "bg-red-100 text-red-900 border border-red-200 animate-pulse";
                          else if (log.severity === "medium") severityBadge = "bg-amber-100 text-amber-900 border border-amber-200";

                          // Determine if this log entry is the most recent (newest) record in the list for this specific member
                          const isLatestLog = log.memberId
                            ? incidents.find(i => i.memberId === log.memberId)?.id === log.id
                            : true;

                          return (
                            <tr key={log.id} className="hover:bg-stone-50/50 transition-colors">
                              <td className="py-3.5 px-4 font-mono text-stone-500">
                                <span className="font-bold text-stone-800 block text-xs">{formattedDate}</span>
                                <span className="text-[10px] text-stone-400">{formattedTime}</span>
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="font-bold text-stone-900 block uppercase text-xs">{log.memberName}</span>
                                {log.memberEmail && (
                                  <span className="text-[10px] text-stone-400 block">{log.memberEmail}</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 font-mono text-stone-600 text-xs">
                                <div>Tel/User: {log.phoneAttempted}</div>
                                {log.ipAddress && <div className="text-[9px] text-stone-300">IP: {log.ipAddress}</div>}
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase border ${severityBadge}`}>
                                  {log.severity}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-xs font-medium text-stone-700 max-w-xs whitespace-normal break-words leading-relaxed">
                                {log.details}
                                {log.isLocked && isLatestLog && (
                                  <span className="inline-block bg-red-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded ml-2 uppercase tracking-wide">
                                    Bloqueado 🚫
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                {log.isLocked && isLatestLog && log.memberId ? (
                                  <div className="flex flex-col items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleUnlockAccount(log.memberId, log.memberName)}
                                      className="bg-red-50 hover:bg-red-100 text-red-700 hover:text-red-800 border border-red-200 font-extrabold text-[10px] px-3 py-1.5 rounded-xl cursor-pointer transition-colors shadow-2xs uppercase w-full max-w-[130px] text-center"
                                    >
                                      🔓 Desbloquear
                                    </button>
                                    {log.memberPhone && (
                                      <a
                                        href={`https://wa.me/${log.memberPhone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                                          `Hola estimado practicante de Dojo Hikari, nos comunicamos contigo preventivamente para verificar un incidente de contraseña bloqueada en tu cuenta de acceso hoy. ¿Fuiste tú quien generó este incidente? Quedamos a tu disposición para reactivar tu cuenta de forma segura. ¡Oss!`
                                        )}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center justify-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-1 rounded-lg border border-emerald-150 cursor-pointer transition-all uppercase w-full max-w-[130px]"
                                      >
                                        💬 Consultar
                                      </a>
                                    )}
                                  </div>
                                ) : log.incidentType === "account_unlocked_manually" ? (
                                  <span className="text-[10px] text-emerald-600 font-bold font-mono">✓ Reactivado</span>
                                ) : (
                                  <span className="text-[10px] text-stone-400 font-mono">No requiere acción</span>
                                )}
                              </td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>

                {/* Dojo Kun Footer Note */}
                <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl text-center">
                  <p className="text-[10px] text-stone-400 font-mono">
                    « Dojo Kun Hikari: Rectitud, Esfuerzo, Carácter, Sinceridad y Autocontrol »
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
