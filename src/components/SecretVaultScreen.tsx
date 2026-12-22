import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlarmClock,
  Bell,
  BellOff,
  BellRing,
  BookHeart,
  CalendarDays,
  Check,
  Clock,
  Copy,
  Delete,
  KeyRound,
  Loader2,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { getTranslations } from "../i18n";
import { PREMIUM_PRODUCTS, VaultCategoryId, VaultEntry } from "../types";
import {
  cancelAppointmentNotification,
  checkAndTriggerDueAppointments,
  clearAllAppointments,
  combineDateAndTime,
  deleteAppointmentRecord,
  fireImmediateAppointmentNotification,
  formatAppointmentCountdown,
  formatAppointmentDateTime,
  getNotificationPermissionState,
  loadAppointments,
  NotificationPermissionState,
  requestNotificationPermission,
  saveAppointment,
  scheduleAppointmentNotification,
  VaultAppointment,
} from "../utils/appointmentReminders";
import {
  changeVaultPin,
  deleteNote,
  hasVaultSetup,
  isVaultStorageSupported,
  loadAllNotes,
  saveNote,
  setupVaultPin,
  unlockVaultWithPin,
  wipeVaultDb,
} from "../utils/secretVaultStorage";
import { LockedToolGate } from "./LockedToolGate";

interface SecretVaultScreenProps {
  hasAccess: boolean;
  selectedLanguage: string;
  onOpenPaywall: () => void;
}

type VaultMainTab = "notes" | "appointments";

function getDefaultDateTime(): { date: string; time: string } {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

export const SecretVaultScreen: React.FC<SecretVaultScreenProps> = ({
  hasAccess,
  selectedLanguage,
  onOpenPaywall,
}) => {
  const t = getTranslations(selectedLanguage);
  const isAr = t.isRtl;

  const txt = useMemo(
    () => ({
      encryptedBadge: isAr ? "مشفّرة محلياً على جهازك فقط" : "Encrypted locally on your device",
      storageUnsupported: isAr
        ? "المتصفح الحالي لا يدعم التخزين المحلي الآمن (IndexedDB)."
        : "This browser does not support secure local storage (IndexedDB).",
      loadingVault: isAr ? "جارٍ فتح الخزنة..." : "Opening vault...",
      checkingVault: isAr ? "جارٍ تجهيز الخزنة..." : "Preparing vault...",
      changePinNotice: isAr
        ? "اختر رمز PIN جديداً لإعادة تشفير ملاحظاتك وحفظها بأمان."
        : "Choose a new PIN to re-encrypt and preserve your saved notes.",
      cancelChangePin: isAr ? "العودة للخزنة" : "Back to vault",
      pinChangeSuccess: isAr
        ? "تم تغيير الرمز وإعادة تشفير الملاحظات بنجاح."
        : "PIN changed and notes re-encrypted successfully.",
      operationError: isAr
        ? "حدث خطأ أثناء الحفظ. يرجى المحاولة مجدداً."
        : "An error occurred while saving. Please try again.",
      tabs: {
        notes: isAr ? "المذكرات والعناوين" : "Notes & Addresses",
        appointments: isAr ? "تذكير بالمواعيد" : "Appointments",
      },
      appt: {
        formAddTitle: isAr ? "إضافة موعد مهم جديد" : "Add Important Appointment",
        formEditTitle: isAr ? "تعديل الموعد" : "Edit Appointment",
        nameLabel: isAr ? "اسم الموعد" : "Appointment Title",
        namePh: isAr
          ? "مثال: موعد طبيب، اجتماع عمل، تجديد جواز السفر"
          : "e.g., Doctor visit, work meeting, passport renewal",
        locationLabel: isAr ? "عند مَن / المكان" : "With Whom / Location",
        locationPh: isAr
          ? "مثال: عند الدكتور بن علي، في البلدية"
          : "e.g., Dr. Benali, City Hall",
        dateLabel: isAr ? "التاريخ (يوم/شهر/سنة)" : "Date",
        timeLabel: isAr ? "الوقت (ساعة:دقيقة)" : "Time",
        saveBtn: isAr ? "حفظ الموعد وتفعيل التذكير" : "Save & Schedule Reminder",
        updateBtn: isAr ? "تحديث الموعد" : "Update Appointment",
        cancelBtn: isAr ? "إلغاء" : "Cancel",
        invalidDateTime: isAr
          ? "يرجى اختيار تاريخ ووقت صحيحين."
          : "Please choose a valid date and time.",
        emptyList: isAr
          ? "لا توجد مواعيد مجدولة بعد. أضف أول موعد ليصلك إشعار في وقته."
          : "No appointments scheduled yet.",
        upcoming: isAr ? "قادم" : "Upcoming",
        reminded: isAr ? "تم التذكير" : "Reminded",
        atPrefix: isAr ? "عند / في:" : "At / With:",
        confirmDelete: isAr ? "تأكيد الحذف؟" : "Delete?",
        yesDelete: isAr ? "حذف" : "Delete",
        notifReady: isAr
          ? "الإشعارات مفعّلة — سيصلك تنبيه بصوت واهتزاز عند حلول الموعد."
          : "Notifications enabled — alerts with sound & vibration are active.",
        notifPromptDesc: isAr
          ? "فعّل إذن الإشعارات ليصلك تنبيه خارجي عند حلول الموعد حتى والتطبيق مغلق (على المتصفحات الداعمة)."
          : "Enable notifications to receive appointment alerts even when the app is closed (on supported browsers).",
        enableNotifBtn: isAr ? "تفعيل الإشعارات" : "Enable Notifications",
        notifDeniedDesc: isAr
          ? "تم رفض إذن الإشعارات في المتصفح. يمكنك تفعيله من إعدادات الموقع/المتصفح لتصلك التنبيهات."
          : "Notifications are blocked. Enable them in browser settings to receive alerts.",
        notifUnsupportedDesc: isAr
          ? "المتصفح الحالي لا يدعم إشعارات النظام؛ ستظهر التنبيهات داخل التطبيق عند فتحه."
          : "System notifications are unavailable in this browser; alerts will show when the app is open.",
        testBtn: isAr ? "اختبار الإشعار" : "Test Alert",
        testSent: isAr
          ? "تم إرسال إشعار تجريبي بصوت واهتزاز."
          : "Test notification sent with alert sound.",
        savedScheduled: isAr
          ? "تم حفظ الموعد وجدولة الإشعار على جهازك."
          : "Appointment saved and scheduled.",
        savedWithPermissionPrompt: isAr
          ? "تم حفظ الموعد. إذا لم تمنح إذن الإشعارات بعد، فعّله من الزر أعلاه."
          : "Appointment saved. Enable notifications above to receive alerts.",
      },
      confirmDelete: isAr ? "تأكيد الحذف؟" : "Delete?",
      yesDelete: isAr ? "حذف" : "Delete",
      cancel: isAr ? "إلغاء" : "Cancel",
      updateLabel: isAr ? "تحديث" : "Update",
    }),
    [isAr]
  );

  // Storage & key lifecycle state (key held strictly in memory while unlocked)
  const vaultKeyRef = useRef<CryptoKey | null>(null);
  const pendingChangeOldKeyRef = useRef<CryptoKey | null>(null);

  const [storageSupported] = useState<boolean>(() => isVaultStorageSupported());
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [hasConfiguredPin, setHasConfiguredPin] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);

  const [pinStep, setPinStep] = useState<"create" | "confirm" | "enter">("create");
  const [isChangingPin, setIsChangingPin] = useState(false);
  const [draftPin, setDraftPin] = useState("");
  const [firstNewPin, setFirstNewPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  // Tabs & UI state
  const [activeTab, setActiveTab] = useState<VaultMainTab>("notes");
  const [banner, setBanner] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Original Notes / Addresses / Diaries state
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<"all" | VaultCategoryId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [formCategory, setFormCategory] = useState<VaultCategoryId>("note");
  const [formTitle, setFormTitle] = useState("");
  const [formContent, setFormContent] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  // Appointments state
  const defaultDt = useMemo(() => getDefaultDateTime(), []);
  const [appointments, setAppointments] = useState<VaultAppointment[]>([]);
  const [apptTitle, setApptTitle] = useState("");
  const [apptLocation, setApptLocation] = useState("");
  const [apptDate, setApptDate] = useState(defaultDt.date);
  const [apptTime, setApptTime] = useState(defaultDt.time);
  const [editingApptId, setEditingApptId] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermissionState>(() =>
    getNotificationPermissionState()
  );
  const [nowTs, setNowTs] = useState(() => Date.now());

  const showBanner = useCallback((type: "error" | "success", text: string) => {
    setBanner({ type, text });
    if (type === "success") {
      window.setTimeout(() => {
        setBanner((curr) => (curr?.text === text ? null : curr));
      }, 3600);
    }
  }, []);

  // Check if PIN is configured in IndexedDB (or legacy localStorage)
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!storageSupported) {
        if (mounted) setCheckingSetup(false);
        return;
      }
      const exists = await hasVaultSetup();
      if (mounted) {
        setHasConfiguredPin(exists);
        setPinStep(exists ? "enter" : "create");
        setCheckingSetup(false);
      }
    })();
    return () => {
      mounted = false;
      vaultKeyRef.current = null;
      pendingChangeOldKeyRef.current = null;
    };
  }, [storageSupported]);

  // Live 1-second countdown ticker while vault is open on the appointments tab
  useEffect(() => {
    if (!vaultOpen || activeTab !== "appointments") return;
    setNowTs(Date.now());
    const id = window.setInterval(() => {
      setNowTs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [vaultOpen, activeTab]);

  // Listen for appointment reminders triggered by global watcher
  useEffect(() => {
    if (!vaultOpen) return;
    const onTriggered = () => {
      void loadAppointments().then(setAppointments);
    };
    window.addEventListener("aura-appointments-updated", onTriggered);
    return () => window.removeEventListener("aura-appointments-updated", onTriggered);
  }, [vaultOpen]);

  const hydrateVaultContents = useCallback(
    async (key: CryptoKey) => {
      setIsBusy(true);
      setBusyMessage(txt.loadingVault);
      try {
        const [loadedNotes, loadedAppts] = await Promise.all([
          loadAllNotes(key),
          loadAppointments(),
        ]);
        setEntries(loadedNotes);
        setAppointments(loadedAppts);
        setNotifPermission(getNotificationPermissionState());
      } catch {
        showBanner("error", txt.operationError);
      } finally {
        setIsBusy(false);
        setBusyMessage(null);
      }
    },
    [showBanner, txt.loadingVault, txt.operationError]
  );

  const evaluatePinInput = useCallback(
    async (nextPin: string) => {
      if (nextPin.length < 4 || isBusy) return;

      if (pinStep === "create") {
        setFirstNewPin(nextPin);
        setDraftPin("");
        setPinError(null);
        setPinStep("confirm");
        return;
      }

      if (pinStep === "confirm") {
        if (nextPin !== firstNewPin) {
          setDraftPin("");
          setFirstNewPin("");
          setPinStep("create");
          setPinError(t.vault.pinMismatch);
          return;
        }

        setIsBusy(true);
        setBusyMessage(txt.checkingVault);
        try {
          if (isChangingPin && pendingChangeOldKeyRef.current) {
            const newKey = await changeVaultPin(pendingChangeOldKeyRef.current, nextPin);
            vaultKeyRef.current = newKey;
            pendingChangeOldKeyRef.current = null;
            setIsChangingPin(false);
            setHasConfiguredPin(true);
            setDraftPin("");
            setFirstNewPin("");
            setPinError(null);
            setVaultOpen(true);
            await hydrateVaultContents(newKey);
            showBanner("success", txt.pinChangeSuccess);
          } else {
            const key = await setupVaultPin(nextPin);
            vaultKeyRef.current = key;
            setHasConfiguredPin(true);
            setDraftPin("");
            setFirstNewPin("");
            setPinError(null);
            setVaultOpen(true);
            await hydrateVaultContents(key);
          }
        } catch {
          setDraftPin("");
          setFirstNewPin("");
          setPinStep("create");
          setPinError(txt.operationError);
        } finally {
          setIsBusy(false);
          setBusyMessage(null);
        }
        return;
      }

      if (pinStep === "enter") {
        setIsBusy(true);
        setBusyMessage(txt.loadingVault);
        try {
          const key = await unlockVaultWithPin(nextPin);
          if (!key) {
            setDraftPin("");
            setPinError(t.vault.wrongPin);
            return;
          }
          vaultKeyRef.current = key;
          setHasConfiguredPin(true);
          setDraftPin("");
          setPinError(null);
          setVaultOpen(true);
          await hydrateVaultContents(key);
        } catch {
          setDraftPin("");
          setPinError(txt.operationError);
        } finally {
          setIsBusy(false);
          setBusyMessage(null);
        }
      }
    },
    [
      firstNewPin,
      hydrateVaultContents,
      isBusy,
      isChangingPin,
      pinStep,
      showBanner,
      t.vault.pinMismatch,
      t.vault.wrongPin,
      txt.checkingVault,
      txt.loadingVault,
      txt.operationError,
      txt.pinChangeSuccess,
    ]
  );

  const handleDigitPress = useCallback(
    (digit: string) => {
      if (isBusy || draftPin.length >= 4) return;
      setPinError(null);
      const next = draftPin + digit;
      setDraftPin(next);
      if (next.length === 4) {
        window.setTimeout(() => {
          void evaluatePinInput(next);
        }, 100);
      }
    },
    [draftPin, evaluatePinInput, isBusy]
  );

  const handleBackspace = useCallback(() => {
    if (isBusy) return;
    setDraftPin((prev) => prev.slice(0, -1));
  }, [isBusy]);

  // Allow keyboard numeric entry on the PIN screen
  useEffect(() => {
    if (!hasAccess || vaultOpen || checkingSetup || !storageSupported) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        handleDigitPress(e.key);
      } else if (e.key === "Backspace") {
        handleBackspace();
      } else if (e.key === "Escape") {
        setDraftPin("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hasAccess, vaultOpen, checkingSetup, storageSupported, handleDigitPress, handleBackspace]);

  const handleLockVault = () => {
    vaultKeyRef.current = null;
    pendingChangeOldKeyRef.current = null;
    setIsChangingPin(false);
    setEntries([]);
    setAppointments([]);
    setConfirmDeleteId(null);
    setVaultOpen(false);
    setDraftPin("");
    setFirstNewPin("");
    setPinError(null);
    setBanner(null);
    setPinStep(hasConfiguredPin ? "enter" : "create");
  };

  const handleStartChangePin = () => {
    if (!vaultKeyRef.current) return;
    pendingChangeOldKeyRef.current = vaultKeyRef.current;
    setIsChangingPin(true);
    setVaultOpen(false);
    setDraftPin("");
    setFirstNewPin("");
    setPinError(null);
    setPinStep("create");
  };

  const handleCancelChangePin = () => {
    if (pendingChangeOldKeyRef.current) {
      vaultKeyRef.current = pendingChangeOldKeyRef.current;
      pendingChangeOldKeyRef.current = null;
      setIsChangingPin(false);
      setDraftPin("");
      setFirstNewPin("");
      setPinError(null);
      setVaultOpen(true);
    }
  };

  const handleResetVault = async () => {
    setIsBusy(true);
    try {
      await Promise.all([wipeVaultDb(), clearAllAppointments()]);
      vaultKeyRef.current = null;
      pendingChangeOldKeyRef.current = null;
      setEntries([]);
      setAppointments([]);
      setHasConfiguredPin(false);
      setIsChangingPin(false);
      setVaultOpen(false);
      setDraftPin("");
      setFirstNewPin("");
      setPinError(null);
      setConfirmingReset(false);
      setPinStep("create");
    } catch {
      setPinError(txt.operationError);
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  // --- Original Notes / Addresses / Diaries CRUD ---
  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = vaultKeyRef.current;
    if (!key || !formTitle.trim() || !formContent.trim()) return;

    const nowLabel = new Date().toLocaleDateString([], {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    try {
      if (editingNoteId) {
        const updated: VaultEntry = {
          id: editingNoteId,
          category: formCategory,
          title: formTitle.trim(),
          content: formContent.trim(),
          updatedAt: nowLabel,
        };
        await saveNote(key, updated, Date.now());
        setEntries((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        setEditingNoteId(null);
      } else {
        const newItem: VaultEntry = {
          id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          category: formCategory,
          title: formTitle.trim(),
          content: formContent.trim(),
          updatedAt: nowLabel,
        };
        await saveNote(key, newItem, Date.now());
        setEntries((prev) => [newItem, ...prev]);
      }
      setFormTitle("");
      setFormContent("");
    } catch {
      showBanner("error", txt.operationError);
    }
  };

  const handleStartEditNote = (entry: VaultEntry) => {
    setEditingNoteId(entry.id);
    setFormCategory(entry.category);
    setFormTitle(entry.title);
    setFormContent(entry.content);
  };

  const handleDeleteNoteItem = async (id: string) => {
    try {
      await deleteNote(id);
      setEntries((prev) => prev.filter((item) => item.id !== id));
      if (editingNoteId === id) {
        setEditingNoteId(null);
        setFormTitle("");
        setFormContent("");
      }
      setConfirmDeleteId(null);
    } catch {
      showBanner("error", txt.operationError);
    }
  };

  // --- Appointments Reminder CRUD & Notification Flow ---
  const handleEnableNotifications = async () => {
    const nextPerm = await requestNotificationPermission();
    setNotifPermission(nextPerm);
    if (nextPerm === "granted") {
      // Re-sync existing upcoming appointments now that permission is granted
      for (const a of appointments) {
        if (!a.reminded && a.dueAt > Date.now()) {
          await scheduleAppointmentNotification(a);
        }
      }
      showBanner("success", txt.appt.notifReady);
    }
  };

  const handleTestNotification = async () => {
    const sample: VaultAppointment = {
      id: `test-${Date.now()}`,
      title: isAr ? "موعد طبيب" : "Doctor appointment",
      location: isAr ? "الدكتور بن علي" : "Dr. Benali",
      date: apptDate,
      time: apptTime,
      dueAt: Date.now(),
      reminded: true,
      createdAt: Date.now(),
    };
    const ok = await fireImmediateAppointmentNotification(sample, true);
    if (ok) {
      showBanner("success", txt.appt.testSent);
    } else {
      showBanner("error", txt.appt.notifDeniedDesc);
    }
  };

  const handleSaveAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = apptTitle.trim();
    const location = apptLocation.trim();
    const dueAt = combineDateAndTime(apptDate, apptTime);
    if (!title || !dueAt) {
      showBanner("error", txt.appt.invalidDateTime);
      return;
    }

    // Request Notification permission right on saving the first appointment (user gesture)
    let perm = getNotificationPermissionState();
    if (perm === "default") {
      perm = await requestNotificationPermission();
      setNotifPermission(perm);
    }

    try {
      const isDueNow = dueAt <= Date.now();
      const appt: VaultAppointment = editingApptId
        ? {
            id: editingApptId,
            title,
            location,
            date: apptDate,
            time: apptTime,
            dueAt,
            reminded: false,
            createdAt:
              appointments.find((a) => a.id === editingApptId)?.createdAt ?? Date.now(),
          }
        : {
            id: `appt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title,
            location,
            date: apptDate,
            time: apptTime,
            dueAt,
            reminded: false,
            createdAt: Date.now(),
          };

      await saveAppointment(appt);

      if (editingApptId) {
        setAppointments((prev) => prev.map((a) => (a.id === appt.id ? appt : a)));
        setEditingApptId(null);
      } else {
        setAppointments((prev) => [appt, ...prev]);
      }

      if (isDueNow) {
        await checkAndTriggerDueAppointments((triggered) => {
          setAppointments((prev) =>
            prev.map((a) => triggered.find((tItem) => tItem.id === a.id) ?? a)
          );
        });
      } else {
        const res = await scheduleAppointmentNotification(appt);
        if (res === "denied") {
          showBanner("success", txt.appt.savedWithPermissionPrompt);
        } else {
          showBanner("success", txt.appt.savedScheduled);
        }
      }

      const nextDefault = getDefaultDateTime();
      setApptTitle("");
      setApptLocation("");
      setApptDate(nextDefault.date);
      setApptTime(nextDefault.time);
    } catch {
      showBanner("error", txt.operationError);
    }
  };

  const handleEditAppointment = (appt: VaultAppointment) => {
    setEditingApptId(appt.id);
    setApptTitle(appt.title);
    setApptLocation(appt.location);
    setApptDate(appt.date);
    setApptTime(appt.time);
    setBanner(null);
  };

  const handleDeleteAppointment = async (id: string) => {
    try {
      await cancelAppointmentNotification(id);
      await deleteAppointmentRecord(id);
      setAppointments((prev) => prev.filter((a) => a.id !== id));
      if (editingApptId === id) {
        setEditingApptId(null);
        setApptTitle("");
        setApptLocation("");
      }
      setConfirmDeleteId(null);
    } catch {
      showBanner("error", txt.operationError);
    }
  };

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      const catMatch = categoryFilter === "all" || item.category === categoryFilter;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q)
      );
    });
  }, [entries, categoryFilter, searchQuery]);

  const sortedAppointments = useMemo(() => {
    return [...appointments].sort((a, b) => {
      if (a.reminded !== b.reminded) return a.reminded ? 1 : -1;
      if (!a.reminded) return a.dueAt - b.dueAt; // soonest upcoming first
      return b.dueAt - a.dueAt; // most recently reminded first
    });
  }, [appointments]);

  const upcomingCount = useMemo(
    () => appointments.filter((a) => !a.reminded).length,
    [appointments]
  );

  if (!hasAccess) {
    return (
      <LockedToolGate
        selectedLanguage={selectedLanguage}
        toolTitle={t.vault.title}
        toolDescription={t.vault.lockedDesc}
        imagePath={PREMIUM_PRODUCTS.vault.imagePath}
        onOpenPaywall={onOpenPaywall}
      />
    );
  }

  if (!storageSupported) {
    return (
      <div className="max-w-md mx-auto aura-glass-elevated rounded-3xl p-6 text-center space-y-3">
        <ShieldCheck className="w-10 h-10 mx-auto text-amber-500" />
        <p className="text-sm aura-text leading-relaxed">{txt.storageUnsupported}</p>
      </div>
    );
  }

  if (checkingSetup) {
    return (
      <div className="max-w-md mx-auto aura-glass-elevated rounded-3xl p-8 text-center space-y-3">
        <Loader2 className="w-7 h-7 mx-auto animate-spin text-[var(--aura-accent)]" />
        <p className="text-xs aura-text-muted">{txt.checkingVault}</p>
      </div>
    );
  }

  // PIN Pad Screen (Create / Confirm / Unlock / Change PIN)
  if (!vaultOpen) {
    const title = isChangingPin
      ? pinStep === "confirm"
        ? t.vault.confirmPinTitle
        : t.vault.changePinBtn
      : pinStep === "create"
      ? t.vault.createPinTitle
      : pinStep === "confirm"
      ? t.vault.confirmPinTitle
      : t.vault.enterPinTitle;

    const desc = isChangingPin
      ? txt.changePinNotice
      : pinStep === "create"
      ? t.vault.createPinDesc
      : pinStep === "confirm"
      ? t.vault.confirmPinDesc
      : t.vault.enterPinDesc;

    return (
      <div className="max-w-md mx-auto aura-glass-elevated rounded-3xl p-6 sm:p-8 space-y-5 text-center animate-aura-enter">
        <div className="w-14 h-14 mx-auto rounded-2xl aura-accent-pill flex items-center justify-center">
          {isBusy ? (
            <Loader2 className="w-7 h-7 animate-spin" />
          ) : (
            <ShieldCheck className="w-7 h-7" />
          )}
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl sm:text-2xl font-semibold aura-text font-display">
            {title}
          </h1>
          <p className="text-xs sm:text-sm aura-text-muted">{desc}</p>
          <p className="text-[11px] aura-text-muted inline-flex items-center gap-1 pt-0.5 opacity-80">
            <Lock className="w-3 h-3" />
            <span>{txt.encryptedBadge}</span>
          </p>
        </div>

        <div className="flex items-center justify-center gap-4 py-2" dir="ltr">
          {[0, 1, 2, 3].map((slot) => {
            const filled = slot < draftPin.length;
            return (
              <div
                key={slot}
                style={
                  filled
                    ? {
                        backgroundColor: "var(--aura-accent)",
                        borderColor: "var(--aura-accent)",
                        boxShadow: "0 0 12px var(--aura-accent-glow)",
                      }
                    : undefined
                }
                className={`w-4 h-4 rounded-full border transition-all duration-150 ${
                  filled ? "scale-110" : "aura-subcard"
                }`}
              />
            );
          })}
        </div>

        {busyMessage && (
          <p className="text-xs aura-text-muted flex items-center justify-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{busyMessage}</span>
          </p>
        )}

        {pinError && (
          <p
            role="alert"
            className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2"
          >
            {pinError}
          </p>
        )}

        <div className="grid grid-cols-3 gap-3 max-w-[280px] mx-auto" dir="ltr">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={isBusy}
              onClick={() => handleDigitPress(digit)}
              className="min-h-[54px] rounded-2xl aura-subcard hover:border-[var(--aura-border-accent)] active:scale-95 text-xl font-semibold aura-text font-mono tabular-nums transition-all disabled:opacity-50"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              setDraftPin("");
              setPinError(null);
            }}
            className="min-h-[54px] rounded-2xl aura-subcard hover:border-[var(--aura-border-accent)] text-xs font-medium aura-text-muted transition-colors disabled:opacity-50"
          >
            {t.vault.clearPinBtn}
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleDigitPress("0")}
            className="min-h-[54px] rounded-2xl aura-subcard hover:border-[var(--aura-border-accent)] active:scale-95 text-xl font-semibold aura-text font-mono tabular-nums transition-all disabled:opacity-50"
          >
            0
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={handleBackspace}
            aria-label={t.vault.backspaceBtn}
            className="min-h-[54px] rounded-2xl aura-subcard hover:border-[var(--aura-border-accent)] flex items-center justify-center aura-text-muted transition-colors disabled:opacity-50"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        {isChangingPin && (
          <button
            type="button"
            onClick={handleCancelChangePin}
            className="text-xs font-medium aura-text-muted hover:text-[var(--aura-accent)] transition-colors"
          >
            {txt.cancelChangePin}
          </button>
        )}

        {hasConfiguredPin && !isChangingPin && (
          <div className="pt-2 border-t border-[var(--aura-border)]">
            {confirmingReset ? (
              <div className="flex flex-col items-center gap-2">
                <p className="text-xs text-rose-500">{t.vault.resetConfirmText}</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleResetVault()}
                    className="min-h-[38px] px-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-semibold text-rose-500 hover:bg-rose-500/25"
                  >
                    {t.vault.resetVaultBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="min-h-[38px] px-3.5 rounded-xl aura-btn-secondary text-xs"
                  >
                    {t.vault.cancelEditBtn}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="text-xs aura-text-muted hover:text-rose-500 transition-colors"
              >
                {t.vault.resetVaultBtn}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  const categories: Array<{
    id: VaultCategoryId;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: "note", label: t.vault.categories.note, icon: StickyNote },
    { id: "address", label: t.vault.categories.address, icon: MapPin },
    { id: "diary", label: t.vault.categories.diary, icon: BookHeart },
  ];

  return (
    <div className="space-y-4 animate-aura-enter pb-4">
      {/* Header Toolbar */}
      <div className="aura-glass-elevated rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl aura-accent-pill flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-semibold aura-text font-display">
                {t.vault.title}
              </h1>
              <p className="text-xs aura-text-muted mt-0.5">{t.vault.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <button
              type="button"
              onClick={handleStartChangePin}
              className="min-h-[38px] px-3 rounded-xl aura-btn-secondary inline-flex items-center gap-1.5 text-xs font-medium"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{t.vault.changePinBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleLockVault}
              className="min-h-[38px] px-3.5 rounded-xl aura-accent-pill hover:opacity-90 inline-flex items-center gap-1.5 text-xs font-semibold"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{t.vault.lockNowBtn}</span>
            </button>
          </div>
        </div>

        {/* Clean 2-Tab Switcher: Original Notes/Addresses/Diaries + Appointment Reminders */}
        <div role="tablist" className="grid grid-cols-2 gap-2">
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === "notes"}
            onClick={() => {
              setActiveTab("notes");
              setConfirmDeleteId(null);
              setBanner(null);
            }}
            className={`min-h-[42px] px-3 rounded-xl inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition-all border ${
              activeTab === "notes"
                ? "aura-accent-pill shadow-sm"
                : "aura-subcard aura-text-muted hover:text-[var(--aura-text)]"
            }`}
          >
            <StickyNote className="w-4 h-4 shrink-0" />
            <span className="truncate">{txt.tabs.notes}</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums leading-none ${
                activeTab === "notes" ? "bg-white/20" : "bg-black/10 dark:bg-white/10"
              }`}
            >
              {entries.length}
            </span>
          </button>

          <button
            role="tab"
            type="button"
            aria-selected={activeTab === "appointments"}
            onClick={() => {
              setActiveTab("appointments");
              setConfirmDeleteId(null);
              setBanner(null);
              setNotifPermission(getNotificationPermissionState());
            }}
            className={`min-h-[42px] px-3 rounded-xl inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition-all border ${
              activeTab === "appointments"
                ? "aura-accent-pill shadow-sm"
                : "aura-subcard aura-text-muted hover:text-[var(--aura-text)]"
            }`}
          >
            <AlarmClock className="w-4 h-4 shrink-0" />
            <span className="truncate">{txt.tabs.appointments}</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums leading-none ${
                activeTab === "appointments"
                  ? "bg-white/20"
                  : upcomingCount > 0
                  ? "bg-amber-500/20 text-amber-500"
                  : "bg-black/10 dark:bg-white/10"
              }`}
            >
              {appointments.length}
            </span>
          </button>
        </div>
      </div>

      {/* Inline Status Banner */}
      {banner && (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={`flex items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs border ${
            banner.type === "error"
              ? "bg-rose-500/10 border-rose-500/30 text-rose-500"
              : "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: Original Notes, Addresses & Diaries */}
      {activeTab === "notes" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={(e) => void handleSaveNote(e)}
            className="lg:col-span-5 aura-glass-elevated rounded-3xl p-4 sm:p-5 space-y-3 h-fit"
          >
            <h2 className="text-sm sm:text-base font-semibold aura-text">
              {editingNoteId ? t.vault.editEntryTitle : t.vault.addEntryTitle}
            </h2>

            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => {
                const Icon = cat.icon;
                const active = formCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFormCategory(cat.id)}
                    className={`min-h-[36px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium border transition-all ${
                      active
                        ? "aura-accent-pill"
                        : "aura-subcard aura-text-muted hover:text-[var(--aura-text)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder={t.vault.titlePlaceholder}
              required
              className="w-full min-h-[44px] px-3.5 rounded-xl aura-input text-sm"
            />
            <textarea
              rows={4}
              value={formContent}
              onChange={(e) => setFormContent(e.target.value)}
              placeholder={t.vault.contentPlaceholder}
              required
              className="w-full p-3.5 rounded-xl aura-input text-sm resize-y"
            />

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 min-h-[42px] px-4 rounded-xl aura-btn-primary text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{editingNoteId ? txt.updateLabel : t.vault.saveBtn}</span>
              </button>
              {editingNoteId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingNoteId(null);
                    setFormTitle("");
                    setFormContent("");
                  }}
                  className="min-h-[42px] px-3.5 rounded-xl aura-btn-secondary text-xs font-medium"
                >
                  {t.vault.cancelEditBtn}
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 aura-glass-elevated rounded-3xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 aura-text-muted absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.vault.searchPlaceholder}
                  className="w-full min-h-[42px] ps-10 pe-3.5 rounded-xl aura-input text-xs sm:text-sm"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto">
                {(["all", "note", "address", "diary"] as const).map((cat) => {
                  const active = categoryFilter === cat;
                  const label =
                    cat === "all"
                      ? t.vault.categoryAll
                      : t.vault.categories[cat];
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-medium whitespace-nowrap border transition-all ${
                        active ? "aura-accent-pill" : "aura-subcard aura-text-muted"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredEntries.length === 0 ? (
              <div className="aura-subcard rounded-2xl p-8 text-center space-y-2 border-dashed">
                <StickyNote className="w-7 h-7 mx-auto aura-text-muted opacity-60" />
                <p className="text-xs aura-text-muted">{t.vault.emptyVault}</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredEntries.map((entry) => {
                  const catObj =
                    categories.find((c) => c.id === entry.category) ?? categories[0];
                  const CatIcon = catObj.icon;
                  const isCopied = copiedId === entry.id;
                  const isConfirming = confirmDeleteId === entry.id;

                  return (
                    <div
                      key={entry.id}
                      className="aura-subcard rounded-2xl p-3.5 space-y-2 border border-[var(--aura-border)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full aura-accent-pill text-[10px] font-medium">
                              <CatIcon className="w-3 h-3" />
                              <span>{catObj.label}</span>
                            </span>
                            <span className="text-[10px] aura-text-muted">
                              {entry.updatedAt}
                            </span>
                          </div>
                          <h3 className="text-sm font-semibold aura-text mt-1.5 break-words">
                            {entry.title}
                          </h3>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyText(
                                entry.id,
                                `${entry.title}\n${entry.content}`
                              )
                            }
                            className="w-8 h-8 rounded-lg aura-btn-secondary inline-flex items-center justify-center"
                          >
                            {isCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEditNote(entry)}
                            className="w-8 h-8 rounded-lg aura-btn-secondary inline-flex items-center justify-center"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.id)}
                            className="w-8 h-8 rounded-lg aura-btn-secondary hover:text-rose-500 inline-flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-xs sm:text-sm aura-text-muted whitespace-pre-wrap break-words leading-relaxed">
                        {entry.content}
                      </p>

                      {isConfirming && (
                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--aura-border)]">
                          <span className="text-xs text-rose-500">{txt.confirmDelete}</span>
                          <button
                            type="button"
                            onClick={() => void handleDeleteNoteItem(entry.id)}
                            className="min-h-[30px] px-3 rounded-lg bg-rose-500/20 text-rose-500 text-xs font-semibold"
                          >
                            {txt.yesDelete}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[30px] px-3 rounded-lg aura-btn-secondary text-xs"
                          >
                            {txt.cancel}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Appointment Reminders */}
      {activeTab === "appointments" && (
        <div className="space-y-4">
          {/* Notification Permission Bar */}
          <div className="aura-glass-elevated rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  notifPermission === "granted"
                    ? "bg-emerald-500/15 text-emerald-500"
                    : notifPermission === "denied"
                    ? "bg-rose-500/15 text-rose-500"
                    : "aura-accent-pill"
                }`}
              >
                {notifPermission === "granted" ? (
                  <BellRing className="w-4 h-4" />
                ) : notifPermission === "denied" ? (
                  <BellOff className="w-4 h-4" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
              </div>
              <p className="text-xs aura-text-muted leading-relaxed pt-1">
                {notifPermission === "granted"
                  ? txt.appt.notifReady
                  : notifPermission === "denied"
                  ? txt.appt.notifDeniedDesc
                  : notifPermission === "unsupported"
                  ? txt.appt.notifUnsupportedDesc
                  : txt.appt.notifPromptDesc}
              </p>
            </div>

            {notifPermission === "default" && (
              <button
                type="button"
                onClick={() => void handleEnableNotifications()}
                className="min-h-[38px] px-4 rounded-xl aura-btn-primary text-xs font-semibold whitespace-nowrap shrink-0"
              >
                {txt.appt.enableNotifBtn}
              </button>
            )}
            {notifPermission === "granted" && (
              <button
                type="button"
                onClick={() => void handleTestNotification()}
                className="min-h-[36px] px-3.5 rounded-xl aura-btn-secondary text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>{txt.appt.testBtn}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Add / Edit Appointment Form */}
            <form
              onSubmit={(e) => void handleSaveAppointment(e)}
              className="lg:col-span-5 aura-glass-elevated rounded-3xl p-4 sm:p-5 space-y-3.5 h-fit"
            >
              <h2 className="text-sm sm:text-base font-semibold aura-text flex items-center gap-2">
                <AlarmClock className="w-4 h-4 text-[var(--aura-accent)]" />
                <span>
                  {editingApptId ? txt.appt.formEditTitle : txt.appt.formAddTitle}
                </span>
              </h2>

              <div className="space-y-1">
                <label className="text-xs font-medium aura-text-muted block">
                  {txt.appt.nameLabel}
                </label>
                <input
                  type="text"
                  value={apptTitle}
                  onChange={(e) => setApptTitle(e.target.value)}
                  placeholder={txt.appt.namePh}
                  maxLength={120}
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl aura-input text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium aura-text-muted block">
                  {txt.appt.locationLabel}
                </label>
                <input
                  type="text"
                  value={apptLocation}
                  onChange={(e) => setApptLocation(e.target.value)}
                  placeholder={txt.appt.locationPh}
                  maxLength={120}
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl aura-input text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium aura-text-muted flex items-center gap-1">
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>{txt.appt.dateLabel}</span>
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    value={apptDate}
                    onChange={(e) => setApptDate(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3 rounded-xl aura-input text-sm font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium aura-text-muted flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{txt.appt.timeLabel}</span>
                  </label>
                  <input
                    type="time"
                    dir="ltr"
                    value={apptTime}
                    onChange={(e) => setApptTime(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3 rounded-xl aura-input text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] px-4 rounded-xl aura-btn-primary text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {editingApptId ? txt.appt.updateBtn : txt.appt.saveBtn}
                  </span>
                </button>
                {editingApptId && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextDt = getDefaultDateTime();
                      setEditingApptId(null);
                      setApptTitle("");
                      setApptLocation("");
                      setApptDate(nextDt.date);
                      setApptTime(nextDt.time);
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl aura-btn-secondary text-xs font-medium"
                  >
                    {txt.appt.cancelBtn}
                  </button>
                )}
              </div>
            </form>

            {/* Scheduled Appointments List */}
            <div className="lg:col-span-7 aura-glass-elevated rounded-3xl p-4 sm:p-5 space-y-3">
              {sortedAppointments.length === 0 ? (
                <div className="aura-subcard rounded-2xl p-8 text-center space-y-2 border-dashed">
                  <AlarmClock className="w-8 h-8 mx-auto aura-text-muted opacity-60" />
                  <p className="text-xs aura-text-muted">{txt.appt.emptyList}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedAppointments.map((appt) => {
                    const isConfirming = confirmDeleteId === appt.id;
                    const countdown = appt.reminded
                      ? null
                      : formatAppointmentCountdown(appt.dueAt, nowTs, isAr);
                    const formattedWhen = formatAppointmentDateTime(
                      appt.date,
                      appt.time,
                      isAr
                    );

                    return (
                      <div
                        key={appt.id}
                        className={`aura-subcard rounded-2xl p-3.5 sm:p-4 space-y-2.5 border transition-colors ${
                          appt.reminded
                            ? "border-emerald-500/25 opacity-85"
                            : "border-[var(--aura-border-accent)]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                  appt.reminded
                                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                    : "aura-accent-pill"
                                }`}
                              >
                                {appt.reminded ? (
                                  <Check className="w-3 h-3" />
                                ) : (
                                  <AlarmClock className="w-3 h-3" />
                                )}
                                <span>
                                  {appt.reminded
                                    ? txt.appt.reminded
                                    : txt.appt.upcoming}
                                </span>
                              </span>
                              {countdown && (
                                <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400 tabular-nums">
                                  {countdown}
                                </span>
                              )}
                            </div>

                            <h3 className="text-sm sm:text-base font-semibold aura-text break-words">
                              {appt.title}
                            </h3>
                            <p className="text-xs aura-text-muted flex items-center gap-1.5 break-words">
                              <MapPin className="w-3.5 h-3.5 shrink-0 text-[var(--aura-accent)]" />
                              <span>
                                {txt.appt.atPrefix} {appt.location}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label="Edit"
                              onClick={() => handleEditAppointment(appt)}
                              className="w-8 h-8 rounded-lg aura-btn-secondary inline-flex items-center justify-center"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={txt.yesDelete}
                              onClick={() => setConfirmDeleteId(appt.id)}
                              className="w-8 h-8 rounded-lg aura-btn-secondary hover:text-rose-500 inline-flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-[var(--aura-border)] text-xs aura-text-muted tabular-nums">
                          <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                          <span>{formattedWhen}</span>
                        </div>

                        {isConfirming && (
                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--aura-border)]">
                            <span className="text-xs text-rose-500">
                              {txt.appt.confirmDelete}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleDeleteAppointment(appt.id)}
                              className="min-h-[30px] px-3 rounded-lg bg-rose-500/20 text-rose-500 text-xs font-semibold"
                            >
                              {txt.appt.yesDelete}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[30px] px-3 rounded-lg aura-btn-secondary text-xs"
                            >
                              {txt.appt.cancelBtn}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
