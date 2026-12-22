import React, { useEffect, useState } from "react";
import { BriefcaseBusiness, Check, Copy, Eraser } from "lucide-react";
import { containsRtlScript, isRtlLanguage } from "../data/worldLanguages";
import { getTranslations } from "../i18n";
import { CV_TARGET_LANGUAGES, PREMIUM_PRODUCTS } from "../types";
import { getMonetizationCopy } from "../utils/monetizationTranslations";
import { cleanText } from "../utils/cleanText";
import { streamSsePost } from "../utils/streamApi";
import { LockedToolGate } from "./LockedToolGate";
import { TypingIndicator } from "./TypingIndicator";

const CV_STORAGE_KEY = "aura_cv_draft_v1";

interface CvBuilderScreenProps {
  hasAccess: boolean;
  selectedLanguage: string;
  onOpenPaywall: () => void;
}

export const CvBuilderScreen: React.FC<CvBuilderScreenProps> = ({
  hasAccess,
  selectedLanguage,
  onOpenPaywall,
}) => {
  const t = getTranslations(selectedLanguage);
  const monoCopy = getMonetizationCopy(selectedLanguage);

  const loadDraft = () => {
    try {
      const raw = localStorage.getItem(CV_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed as {
            fullName?: string;
            jobTitle?: string;
            skills?: string;
            experience?: string;
            cvOutput?: string;
          };
        }
      }
    } catch {
      // ignore
    }
    return {};
  };

  const [initialDraft] = useState(loadDraft);
  const [fullName, setFullName] = useState(() => initialDraft.fullName || "");
  const [jobTitle, setJobTitle] = useState(() => initialDraft.jobTitle || "");
  const [skills, setSkills] = useState(() => initialDraft.skills || "");
  const [experience, setExperience] = useState(() => initialDraft.experience || "");
  const [targetLanguage, setTargetLanguage] = useState<string>(() =>
    selectedLanguage || "auto"
  );
  const [customTargetLang, setCustomTargetLang] = useState("");
  const [cvOutput, setCvOutput] = useState(() => cleanText(initialDraft.cvOutput || ""));
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        CV_STORAGE_KEY,
        JSON.stringify({ fullName, jobTitle, skills, experience, cvOutput })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [fullName, jobTitle, skills, experience, cvOutput]);

  useEffect(() => {
    if (selectedLanguage && selectedLanguage !== "auto") {
      setTargetLanguage(selectedLanguage);
    }
  }, [selectedLanguage]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !jobTitle.trim() || loading) return;

    setErrorMsg(null);
    setCopied(false);
    setCvOutput("");
    setLoading(true);

    const effectiveTargetLang =
      targetLanguage === "__custom__"
        ? customTargetLang.trim() || "auto"
        : targetLanguage;

    try {
      const fullText = await streamSsePost(
        "/api/cv-builder",
        {
          fullName: fullName.trim(),
          jobTitle: jobTitle.trim(),
          skills: skills.trim(),
          experience: experience.trim(),
          targetLanguage: effectiveTargetLang,
        },
        {
          timeoutMs: 60000,
          onToken: (accumulated) => {
            setCvOutput(cleanText(accumulated));
          },
        }
      );
      setCvOutput(cleanText(fullText));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to build CV.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    const cleaned = cleanText(cvOutput);
    if (!cleaned.trim()) return;
    try {
      await navigator.clipboard.writeText(cleaned);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const fillSample = () => {
    setFullName(t.cv.sampleProfile.fullName);
    setJobTitle(t.cv.sampleProfile.jobTitle);
    setSkills(t.cv.sampleProfile.skills);
    setExperience(t.cv.sampleProfile.experience);
  };

  if (!hasAccess) {
    return (
      <LockedToolGate
        selectedLanguage={selectedLanguage}
        toolTitle={t.cv.title}
        toolDescription={t.cv.lockedDesc}
        imagePath={PREMIUM_PRODUCTS.cv.imagePath}
        onOpenPaywall={onOpenPaywall}
      />
    );
  }

  const effectiveLangForDir =
    targetLanguage === "__custom__"
      ? customTargetLang.trim() || "auto"
      : targetLanguage;
  const outputIsRtl =
    cvOutput.trim().length > 0
      ? containsRtlScript(cvOutput)
      : effectiveLangForDir === "auto"
      ? t.isRtl
      : isRtlLanguage(effectiveLangForDir);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-aura-enter">
      {/* Left: Candidate Details Form */}
      <form
        onSubmit={handleGenerate}
        className="lg:col-span-5 aura-glass rounded-3xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold aura-text font-display">
              {t.cv.title}
            </h1>
            <p className="text-xs aura-text-muted mt-0.5">{t.cv.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={fillSample}
            className="min-h-[38px] px-3 rounded-xl aura-btn-secondary hover:border-[var(--aura-border-accent)] text-xs font-medium aura-accent-text whitespace-nowrap shrink-0 transition-colors"
          >
            {t.cv.sampleBtnLabel}
          </button>
        </div>

        <div>
          <label className="block text-xs aura-text-muted mb-1.5" htmlFor="cv-name">
            {t.cv.nameLabel}
          </label>
          <input
            id="cv-name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={t.cv.namePlaceholder}
            dir="auto"
            className="w-full min-h-[44px] px-3.5 rounded-xl aura-input text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)]"
          />
        </div>

        <div>
          <label className="block text-xs aura-text-muted mb-1.5" htmlFor="cv-job-title">
            {t.cv.jobTitleLabel}
          </label>
          <input
            id="cv-job-title"
            type="text"
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            placeholder={t.cv.jobTitlePlaceholder}
            dir="auto"
            className="w-full min-h-[44px] px-3.5 rounded-xl aura-input text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)]"
          />
        </div>

        <div>
          <label className="block text-xs aura-text-muted mb-1.5" htmlFor="cv-skills">
            {t.cv.skillsLabel}
          </label>
          <input
            id="cv-skills"
            type="text"
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder={t.cv.skillsPlaceholder}
            dir="auto"
            className="w-full min-h-[44px] px-3.5 rounded-xl aura-input text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)]"
          />
        </div>

        <div>
          <label className="block text-xs aura-text-muted mb-1.5" htmlFor="cv-experience">
            {t.cv.experienceLabel}
          </label>
          <textarea
            id="cv-experience"
            rows={4}
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            placeholder={t.cv.experiencePlaceholder}
            dir="auto"
            className="w-full p-3.5 rounded-2xl aura-input text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)]"
          />
        </div>

        <div>
          <label className="block text-xs aura-text-muted mb-1.5" htmlFor="cv-target-lang">
            {t.cv.targetLangLabel}
          </label>
          <select
            id="cv-target-lang"
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl aura-input text-sm"
          >
            {CV_TARGET_LANGUAGES.map((lang) => (
              <option
                key={lang.id}
                value={lang.id}
                style={{
                  backgroundColor: "var(--aura-surface)",
                  color: "var(--aura-text)",
                }}
              >
                {lang.nativeLabel}
              </option>
            ))}
            <option
              value="__custom__"
              style={{
                backgroundColor: "var(--aura-surface)",
                color: "var(--aura-text)",
              }}
            >
              Other language · لغة أخرى...
            </option>
          </select>
          {targetLanguage === "__custom__" && (
            <input
              type="text"
              dir="auto"
              value={customTargetLang}
              onChange={(e) => setCustomTargetLang(e.target.value)}
              placeholder="e.g. Kabyle, Swahili, Kurdish, Polish..."
              className="mt-2 w-full min-h-[40px] px-3 rounded-xl aura-input text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-accent)]"
            />
          )}
        </div>

        {errorMsg && (
          <p className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
            {errorMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={!fullName.trim() || !jobTitle.trim() || loading}
          className="w-full min-h-[48px] rounded-2xl aura-btn-primary font-semibold text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          <BriefcaseBusiness className="w-4 h-4" />
          <span>{loading ? t.cv.generatingBtn : t.cv.generateBtn}</span>
        </button>

        <p className="text-[11px] aura-text-muted text-center">
          {monoCopy.localPrivacyBadge}
        </p>
      </form>

      {/* Right: Formatted Streaming CV Output + One-Tap Copy */}
      <section className="lg:col-span-7 aura-glass rounded-3xl p-5 sm:p-6 space-y-4 min-h-[480px] flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--aura-border)]">
          <div>
            <h2 className="text-lg font-semibold aura-text font-display">
              {t.cv.outputTitle}
            </h2>
            <p className="text-xs aura-accent-text">
              {CV_TARGET_LANGUAGES.find((l) => l.id === targetLanguage)?.nativeLabel || targetLanguage}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {cvOutput && (
              <button
                type="button"
                onClick={() => setCvOutput("")}
                className="min-h-[42px] px-3 rounded-xl aura-btn-secondary hover:border-[var(--aura-border-accent)] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>{t.cv.clearBtn}</span>
              </button>
            )}
            <button
              type="button"
              disabled={!cvOutput.trim()}
              onClick={handleCopy}
              className="min-h-[42px] px-4 rounded-xl aura-accent-pill text-xs font-semibold flex items-center gap-1.5 transition-all disabled:opacity-40 whitespace-nowrap hover:brightness-110"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? t.cv.copiedBtn : t.cv.copyBtn}</span>
            </button>
          </div>
        </div>

        {cvOutput ? (
          <div
            dir={outputIsRtl ? "rtl" : "ltr"}
            className="flex-1 rounded-2xl aura-subcard p-5 text-[15px] aura-text leading-relaxed whitespace-pre-wrap animate-aura-enter"
          >
            {cleanText(cvOutput)}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center py-14 text-center space-y-4">
            <BriefcaseBusiness className="w-10 h-10 aura-accent-text opacity-80" />
            {loading ? (
              <TypingIndicator label={t.cv.typingLabel} />
            ) : (
              <p className="text-sm aura-text-muted max-w-sm">{t.cv.emptyResult}</p>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
