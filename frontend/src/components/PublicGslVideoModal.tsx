import { useEffect, useMemo, useState } from "react";
import {
  Hand,
  Pause,
  Play,
  RotateCcw,
  Subtitles,
  Video,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useAccessibility } from "../context/AccessibilityContext";
import { translateToGsl, type HandShape } from "../lib/gslEngine";

interface PublicGslVideoModalProps {
  onClose: () => void;
}

interface ExplainerChapter {
  id: string;
  startSec: number;
  endSec: number;
  title: string;
  pageArea: string;
  gslSource: string;
  captionEn: string;
  captionDag: string;
  highlights: string[];
}

const TOTAL_DURATION_SEC = 44;

const CHAPTERS: ExplainerChapter[] = [
  {
    id: "welcome",
    startSec: 0,
    endSec: 11,
    title: "1. Welcome to Carevia",
    pageArea: "Hero & Platform Overview",
    gslSource: "Welcome Carevia Fair Trust Passport Northern Ghana Savings Credit Insurance",
    captionEn:
      "Welcome to Carevia — Northern Ghana's Verified Financial Passport. Turn everyday Mobile Money and savings activity into fair access to savings, working-capital credit, and micro-insurance.",
    captionDag:
      "Desba n-ti Carevia — Northern Ghana liɣiri yɛlimaŋli gbaŋ. A MoMo mini liɣiri gbibu yɛn yooi adalichi paŋbu ni gubu soya.",
    highlights: ["Verified Financial Passport", "Savings · Credit · Micro-Insurance", "English & Dagbani"],
  },
  {
    id: "signin",
    startSec: 11,
    endSec: 22,
    title: "2. Sign In or Create Account",
    pageArea: "Left Panel · Sign-In & SMS OTP",
    gslSource: "Sign Account Phone PIN SMS Text Zero Voice Help Welcome",
    captionEn:
      "Enter your phone number and 4-digit Carevia PIN to sign in — or tap 'Create accessible account'. Verification is 100% SMS and visual; Carevia NEVER requires voice-call verification.",
    captionDag:
      "Sabimi a telefɔŋ namba ni a Carevia PIN, bee yooi akaunti palli. SMS koodu ko ka ti tiri — boligu ka ni.",
    highlights: ["Phone + 4-Digit Carevia PIN", "SMS-Only OTP (Zero Voice Calls)", "Quick Demo Accounts"],
  },
  {
    id: "trackrecord",
    startSec: 22,
    endSec: 33,
    title: "3. Your 3-Layer Trust Score",
    pageArea: "Metrics Strip · Linked MoMo & Susu",
    gslSource: "Mobile Money Wallet Savings Susu Group Records Sale Trust Score",
    captionEn:
      "Link your MTN MoMo, Telecel Cash, or AT Money wallet with read-only consent (we never ask for your MoMo PIN). Verified MoMo inflows, Digital Susu, and 2-tap daily records build your 0–100 score live.",
    captionDag:
      "Lɔmi a MTN MoMo, Telecel Cash bee AT Money (ti bi bɔri a MoMo PIN). MoMo liɣiri, Susu ni kɔhibu sabbu kpaŋsiri a yɛlimaŋli kalinli.",
    highlights: ["MTN MoMo · Telecel · AT Money", "Digital Susu Social Proof", "2-Tap Daily Sales Log"],
  },
  {
    id: "privacy",
    startSec: 33,
    endSec: 44,
    title: "4. 0% Disability Bias & Privacy",
    pageArea: "Privacy Guarantee · Blind-to-Disability API",
    gslSource: "Disability Private Lock Fair Equal Zero Bank Approve SMS",
    captionEn:
      "Your optional disability profile stays locked private with 0% scoring weight. Our Blind-to-Disability Bias Firewall strips all disability data before partner banks review your application.",
    captionDag:
      "A barina lahabali nyɛla a ashili (0% kalinli). Banki nim ku nya a barina lahabali saha shɛli bɛ ni lihiri a paŋbu gbaŋ.",
    highlights: ["0% Disability Score Weight", "Bias Firewall Strips Bank Data", "Mandatory Written Reason Codes"],
  },
];

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? "0" : ""}${rem}`;
}

function renderStudioHand(shape: HandShape, isRight: boolean) {
  const flip = isRight ? 1 : -1;
  switch (shape) {
    case "fist":
      return (
        <g transform={`scale(${flip}, 1)`}>
          <rect x="-12" y="-12" width="24" height="22" rx="9" fill="#8C5230" stroke="#5E341C" strokeWidth="1.6" />
          <path d="M-8 -2 H8 M-7 4 H7" stroke="#5E341C" strokeWidth="1.5" strokeLinecap="round" />
          <rect x="-14" y="-3" width="9" height="11" rx="4.5" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.4" />
        </g>
      );
    case "point":
      return (
        <g transform={`scale(${flip}, 1)`}>
          <rect x="-11" y="-4" width="22" height="17" rx="8" fill="#8C5230" stroke="#5E341C" strokeWidth="1.6" />
          <rect x="-4" y="-26" width="8" height="24" rx="4" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.5" />
          <rect x="-13" y="0" width="8" height="10" rx="4" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.4" />
        </g>
      );
    case "v":
      return (
        <g transform={`scale(${flip}, 1)`}>
          <rect x="-11" y="-3" width="22" height="16" rx="8" fill="#8C5230" stroke="#5E341C" strokeWidth="1.6" />
          <rect x="-9" y="-25" width="7" height="23" rx="3.5" transform="rotate(-10 -5 -3)" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.4" />
          <rect x="1" y="-25" width="7" height="23" rx="3.5" transform="rotate(10 4 -3)" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.4" />
        </g>
      );
    case "thumb":
      return (
        <g transform={`scale(${flip}, 1)`}>
          <rect x="-11" y="-4" width="22" height="19" rx="8" fill="#8C5230" stroke="#5E341C" strokeWidth="1.6" />
          <rect x="-16" y="-22" width="9" height="19" rx="4.5" transform="rotate(-14 -11 -4)" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.5" />
        </g>
      );
    case "c":
      return (
        <g transform={`scale(${flip}, 1)`}>
          <path d="M9 -15 C-11 -17, -16 0, -11 13 C-6 19, 7 19, 11 13" fill="none" stroke="#9E5E38" strokeWidth="9" strokeLinecap="round" />
          <path d="M9 -15 C-11 -17, -16 0, -11 13 C-6 19, 7 19, 11 13" fill="none" stroke="#5E341C" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );
    case "flat-o":
    case "ok":
      return (
        <g transform={`scale(${flip}, 1)`}>
          <ellipse cx="0" cy="-2" rx="12" ry="14" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.6" />
          <circle cx="-1" cy="-5" r="4.5" fill="#0B131E" opacity="0.55" />
        </g>
      );
    default:
      return (
        <g transform={`scale(${flip}, 1)`}>
          <rect x="-11" y="-4" width="22" height="17" rx="8" fill="#8C5230" stroke="#5E341C" strokeWidth="1.6" />
          <rect x="-10" y="-22" width="5" height="19" rx="2.5" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.2" />
          <rect x="-4" y="-24" width="5" height="21" rx="2.5" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.2" />
          <rect x="2" y="-23" width="5" height="20" rx="2.5" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.2" />
          <rect x="8" y="-19" width="4.5" height="16" rx="2.2" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.2" />
          <rect x="-15" y="-5" width="5.5" height="13" rx="2.7" transform="rotate(-24 -12 0)" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.2" />
        </g>
      );
  }
}

export function PublicGslVideoModal({ onClose }: PublicGslVideoModalProps) {
  const { settings, speak, stopSpeaking } = useAccessibility();

  const [tab, setTab] = useState<"explainer" | "human">("explainer");
  const [elapsed, setElapsed] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.75 | 1.0 | 1.25>(1.0);
  const [captionMode, setCaptionMode] = useState<"en" | "dag" | "off">(
    settings.language === "dag" ? "dag" : "en"
  );
  const [voiceTrackOn, setVoiceTrackOn] = useState(false);

  // Stop speech cleanly on close
  useEffect(() => {
    return () => stopSpeaking();
  }, [stopSpeaking]);

  // Smooth 100ms video playback clock
  useEffect(() => {
    if (tab !== "explainer" || !isPlaying) return;
    const id = window.setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 0.1 * speed;
        if (next >= TOTAL_DURATION_SEC) {
          setIsPlaying(false);
          return TOTAL_DURATION_SEC;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [tab, isPlaying, speed]);

  const activeChapterIdx = useMemo(() => {
    const idx = CHAPTERS.findIndex((c) => elapsed >= c.startSec && elapsed < c.endSec);
    return idx === -1 ? CHAPTERS.length - 1 : idx;
  }, [elapsed]);

  const chapter = CHAPTERS[activeChapterIdx];

  // Optional synchronized voiceover when hearing viewers enable Audio
  useEffect(() => {
    if (!voiceTrackOn || !isPlaying || tab !== "explainer") {
      stopSpeaking();
      return;
    }
    speak(chapter.captionEn, true);
  }, [activeChapterIdx, chapter.captionEn, isPlaying, speak, stopSpeaking, tab, voiceTrackOn]);

  const chapterTokens = useMemo(() => translateToGsl(chapter.gslSource), [chapter.gslSource]);
  const chapterProgress = Math.max(
    0,
    Math.min(0.999, (elapsed - chapter.startSec) / Math.max(1, chapter.endSec - chapter.startSec))
  );
  const activeTokenIdx = Math.min(
    chapterTokens.length - 1,
    Math.floor(chapterProgress * chapterTokens.length)
  );
  const activeToken = chapterTokens[activeTokenIdx] || chapterTokens[0];
  const pose = activeToken?.pose ?? {
    lx: 92,
    ly: 146,
    rx: 148,
    ry: 132,
    leftShape: "open" as HandShape,
    rightShape: "open" as HandShape,
    motion: "hold" as const,
    expression: "warm" as const,
  };

  const lElbowX = (76 + pose.lx) / 2 - 14;
  const lElbowY = (118 + pose.ly) / 2 + 20;
  const rElbowX = (164 + pose.rx) / 2 + 14;
  const rElbowY = (118 + pose.ry) / 2 + 20;

  const jumpToChapter = (startSec: number) => {
    setTab("explainer");
    setElapsed(startSec);
    setIsPlaying(true);
  };

  const togglePlay = () => {
    if (elapsed >= TOTAL_DURATION_SEC) {
      setElapsed(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="public-gsl-video-title"
      data-gsl-widget="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet public-gsl-modal">
        <div className="panel-header" style={{ marginBottom: 14 }}>
          <div>
            <span className="label-overline">Ghanaian Sign Language (GSL · ISO 639-3: gse)</span>
            <h2 id="public-gsl-video-title" className="panel-title" style={{ fontSize: "1.12rem", marginTop: 4 }}>
              Carevia Public Page Walkthrough in GSL
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close GSL video player">
            <X size={18} />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="segmented" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={tab === "explainer" ? "active" : ""}
            onClick={() => setTab("explainer")}
          >
            <Hand size={14} aria-hidden="true" /> Public Page GSL Walkthrough (0:44)
          </button>
          <button
            type="button"
            className={tab === "human" ? "active" : ""}
            onClick={() => {
              setTab("human");
              setIsPlaying(false);
            }}
          >
            <Video size={14} aria-hidden="true" /> Real Ghanaian Signer Reference Video
          </button>
        </div>

        {tab === "explainer" ? (
          <>
            {/* Studio Video Frame (16:9 Split: Signing Interpreter + Visual Topic Callouts) */}
            <div className="gsl-studio-player">
              <div className="gsl-studio-grid">
                {/* Left: Articulated GSL Signer */}
                <div className="gsl-studio-signer">
                  <div className="gsl-gloss-overlay">
                    <span className="gsl-gloss-pill">{activeToken?.gloss || "GSL"}</span>
                    <span className="gsl-step-counter">GSL · gse</span>
                  </div>

                  <svg
                    viewBox="0 0 240 208"
                    className="gsl-avatar-svg"
                    role="img"
                    aria-label={`Ghanaian Sign Language interpreter signing ${activeToken?.gloss}: ${activeToken?.cue}`}
                  >
                    <defs>
                      <radialGradient id="pubGslGlow" cx="50%" cy="35%" r="60%">
                        <stop offset="0%" stopColor="#1E293B" />
                        <stop offset="100%" stopColor="#080E16" />
                      </radialGradient>
                    </defs>
                    <rect width="240" height="208" fill="url(#pubGslGlow)" />
                    <path
                      d="M60 208 L66 122 C68 106, 86 98, 120 98 C154 98, 172 106, 174 122 L180 208 Z"
                      fill="#16263A"
                      stroke="#2B405B"
                      strokeWidth="1.5"
                    />
                    <path d="M104 98 L120 116 L136 98" fill="none" stroke="#F59E0B" strokeWidth="2.4" />
                    <rect x="110" y="80" width="20" height="22" rx="8" fill="#7D492A" />
                    <g className={isPlaying && pose.motion === "nod" ? "gsl-head-nod" : ""}>
                      <ellipse cx="120" cy="58" rx="25" ry="29" fill="#8C5230" />
                      <path
                        d="M95 54 C95 34, 108 26, 120 26 C132 26, 145 34, 145 54 C143 42, 134 36, 120 36 C106 36, 97 42, 95 54 Z"
                        fill="#181210"
                      />
                      <circle cx="111" cy="56" r="2.6" fill="#181210" />
                      <circle cx="129" cy="56" r="2.6" fill="#181210" />
                      <path d="M105 50 Q111 48 116 50" stroke="#181210" strokeWidth="2" fill="none" strokeLinecap="round" />
                      <path d="M124 50 Q129 48 135 50" stroke="#181210" strokeWidth="2" fill="none" strokeLinecap="round" />
                      <path d="M111 71 Q120 77 129 71" stroke="#3E1E10" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                    </g>
                    <path
                      d={`M76 118 Q${lElbowX} ${lElbowY} ${pose.lx} ${pose.ly}`}
                      fill="none"
                      stroke="#1E334D"
                      strokeWidth="14"
                      strokeLinecap="round"
                      className="gsl-limb"
                    />
                    <path
                      d={`M164 118 Q${rElbowX} ${rElbowY} ${pose.rx} ${pose.ry}`}
                      fill="none"
                      stroke="#1E334D"
                      strokeWidth="14"
                      strokeLinecap="round"
                      className="gsl-limb"
                    />
                    {isPlaying && (
                      <circle
                        cx={pose.rx}
                        cy={pose.ry}
                        r="20"
                        fill="none"
                        stroke="#F59E0B"
                        strokeOpacity="0.45"
                        strokeWidth="1.5"
                        strokeDasharray="4 4"
                        className="gsl-motion-ring"
                      />
                    )}
                    <g
                      className={`gsl-hand-group ${isPlaying ? `gsl-motion-${pose.motion}` : ""}`}
                      style={{ transform: `translate(${pose.lx}px, ${pose.ly}px)` }}
                    >
                      {renderStudioHand(pose.leftShape, false)}
                    </g>
                    <g
                      className={`gsl-hand-group ${isPlaying ? `gsl-motion-${pose.motion}` : ""}`}
                      style={{ transform: `translate(${pose.rx}px, ${pose.ry}px)` }}
                    >
                      {renderStudioHand(pose.rightShape, true)}
                    </g>
                  </svg>
                </div>

                {/* Right: Synchronized Public-Page Visual Storyboard */}
                <div className="gsl-studio-storyboard">
                  <span className="gsl-chapter-eyebrow">{chapter.pageArea}</span>
                  <h3 className="gsl-chapter-title">{chapter.title}</h3>
                  <ul className="gsl-highlight-list">
                    {chapter.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                  <div className="gsl-studio-cue-box">
                    <span className="gsl-studio-cue-label">Active GSL Articulation</span>
                    <p>{activeToken?.cue}</p>
                  </div>
                </div>
              </div>

              {/* Closed Caption Overlay Bar */}
              {captionMode !== "off" && (
                <div className="gsl-cc-bar" aria-live="polite">
                  <span className="gsl-cc-lang">{captionMode === "dag" ? "DAGBANI" : "ENGLISH"}</span>
                  <p>{captionMode === "dag" ? chapter.captionDag : chapter.captionEn}</p>
                </div>
              )}

              {/* Video Scrubber & Controls */}
              <div className="gsl-video-controls">
                <input
                  type="range"
                  min={0}
                  max={TOTAL_DURATION_SEC}
                  step={0.2}
                  value={elapsed}
                  aria-label="Seek GSL walkthrough video"
                  className="gsl-scrubber"
                  onChange={(e) => setElapsed(Number(e.target.value))}
                />

                <div className="gsl-ctrl-row">
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <button type="button" className="gsl-ctrl-pill" onClick={togglePlay}>
                      {isPlaying ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                      <span>{isPlaying ? "Pause" : elapsed >= TOTAL_DURATION_SEC ? "Replay" : "Play"}</span>
                    </button>
                    <button
                      type="button"
                      className="gsl-icon-btn"
                      onClick={() => {
                        setElapsed(0);
                        setIsPlaying(true);
                      }}
                      aria-label="Restart from beginning"
                    >
                      <RotateCcw size={14} />
                    </button>
                    <span className="gsl-time-label tabular">
                      {formatTime(elapsed)} / {formatTime(TOTAL_DURATION_SEC)}
                    </span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className={`gsl-ctrl-pill ${captionMode !== "off" ? "on" : ""}`}
                      onClick={() =>
                        setCaptionMode((m) => (m === "en" ? "dag" : m === "dag" ? "off" : "en"))
                      }
                      title="Toggle English / Dagbani / Off captions"
                    >
                      <Subtitles size={14} aria-hidden="true" />
                      <span>
                        CC: {captionMode === "en" ? "EN" : captionMode === "dag" ? "Dagbani" : "Off"}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`gsl-ctrl-pill ${voiceTrackOn ? "on" : ""}`}
                      onClick={() => setVoiceTrackOn((v) => !v)}
                      title="Toggle optional English voiceover"
                    >
                      {voiceTrackOn ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
                      <span>{voiceTrackOn ? "Audio On" : "Silent"}</span>
                    </button>

                    <button
                      type="button"
                      className="gsl-ctrl-pill tabular"
                      onClick={() => setSpeed((s) => (s === 0.75 ? 1.0 : s === 1.0 ? 1.25 : 0.75))}
                    >
                      {speed}×
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Chapter Selector */}
            <div className="gsl-chapters-grid" role="list" aria-label="Video chapters">
              {CHAPTERS.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  className={`gsl-chapter-btn ${idx === activeChapterIdx ? "active" : ""}`}
                  onClick={() => jumpToChapter(c.startSec)}
                >
                  <span className="tabular gsl-chap-time">{formatTime(c.startSec)}</span>
                  <strong>{c.title}</strong>
                  <span>{c.pageArea}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div>
            <video
              controls
              playsInline
              autoPlay
              src="/gsl/gsl-alphabet.webm"
              style={{
                width: "100%",
                borderRadius: 12,
                background: "#000",
                maxHeight: 360,
              }}
            />
            <p className="panel-sub" style={{ marginTop: 10 }}>
              <strong>Real Ghanaian Sign Language (GSL) Human Signer Reference:</strong> Bundled locally
              offline (CC BY-SA 4.0, Wikimedia Ghana). To replace with a custom recording by your team&apos;s
              GSL interpreter, drop an `.mp4` or `.webm` clip into <code>frontend/public/gsl/</code>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
