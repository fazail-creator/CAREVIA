import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Hand,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Send,
  Video,
  X,
} from "lucide-react";
import { useAccessibility } from "../context/AccessibilityContext";
import { translateToGsl, type HandShape } from "../lib/gslEngine";

function renderHandSvg(shape: HandShape, isRight: boolean) {
  const flip = isRight ? 1 : -1;
  switch (shape) {
    case "fist":
      return (
        <g transform={`scale(${flip}, 1)`}>
          <rect x="-11" y="-11" width="22" height="20" rx="8" fill="#8C5230" stroke="#5E341C" strokeWidth="1.5" />
          <path d="M-8 -2 H8 M-7 3 H7" stroke="#5E341C" strokeWidth="1.4" strokeLinecap="round" />
          <rect x="-13" y="-3" width="8" height="10" rx="4" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.3" />
        </g>
      );
    case "point":
      return (
        <g transform={`scale(${flip}, 1)`}>
          <rect x="-10" y="-4" width="20" height="16" rx="7" fill="#8C5230" stroke="#5E341C" strokeWidth="1.5" />
          <rect x="-4" y="-24" width="7" height="22" rx="3.5" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.4" />
          <rect x="-12" y="0" width="7" height="9" rx="3.5" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.3" />
        </g>
      );
    case "v":
      return (
        <g transform={`scale(${flip}, 1)`}>
          <rect x="-10" y="-3" width="20" height="15" rx="7" fill="#8C5230" stroke="#5E341C" strokeWidth="1.5" />
          <rect x="-8" y="-23" width="6.5" height="21" rx="3.2" transform="rotate(-10 -5 -3)" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.3" />
          <rect x="1" y="-23" width="6.5" height="21" rx="3.2" transform="rotate(10 4 -3)" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.3" />
        </g>
      );
    case "thumb":
      return (
        <g transform={`scale(${flip}, 1)`}>
          <rect x="-10" y="-4" width="20" height="18" rx="7" fill="#8C5230" stroke="#5E341C" strokeWidth="1.5" />
          <rect x="-15" y="-20" width="8" height="18" rx="4" transform="rotate(-14 -11 -4)" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.4" />
        </g>
      );
    case "c":
      return (
        <g transform={`scale(${flip}, 1)`}>
          <path
            d="M8 -14 C-10 -16, -15 0, -10 12 C-6 18, 6 18, 10 12"
            fill="none"
            stroke="#9E5E38"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M8 -14 C-10 -16, -15 0, -10 12 C-6 18, 6 18, 10 12"
            fill="none"
            stroke="#5E341C"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>
      );
    case "flat-o":
    case "ok":
      return (
        <g transform={`scale(${flip}, 1)`}>
          <ellipse cx="0" cy="-2" rx="11" ry="13" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.5" />
          <circle cx="-1" cy="-5" r="4" fill="#0B131E" opacity="0.55" />
        </g>
      );
    case "open":
    default:
      return (
        <g transform={`scale(${flip}, 1)`}>
          <rect x="-10" y="-4" width="20" height="16" rx="7" fill="#8C5230" stroke="#5E341C" strokeWidth="1.5" />
          <rect x="-9" y="-20" width="4.5" height="18" rx="2.2" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.1" />
          <rect x="-3.5" y="-22" width="4.5" height="20" rx="2.2" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.1" />
          <rect x="2" y="-21" width="4.5" height="19" rx="2.2" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.1" />
          <rect x="7" y="-17" width="4" height="15" rx="2" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.1" />
          <rect x="-14" y="-5" width="5" height="12" rx="2.5" transform="rotate(-24 -12 0)" fill="#9E5E38" stroke="#5E341C" strokeWidth="1.1" />
        </g>
      );
  }
}

export function GslInterpreterWidget() {
  const { settings, gslText, gslNonce, sendToGsl, updateSetting } = useAccessibility();

  const [minimized, setMinimized] = useState(false);
  const [mode, setMode] = useState<"avatar" | "video">("avatar");
  const [signSpeed, setSignSpeed] = useState<0.75 | 1.0 | 1.25>(1.0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [tokenIdx, setTokenIdx] = useState(0);
  const [customInput, setCustomInput] = useState("");
  const [isListeningMic, setIsListeningMic] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const tokens = useMemo(() => translateToGsl(gslText), [gslText]);

  // Restart animation cleanly whenever a new phrase arrives from any click or input
  useEffect(() => {
    setTokenIdx(0);
    setIsPlaying(true);
  }, [gslText, gslNonce]);

  // Step smoothly through each GSL sign gloss
  useEffect(() => {
    if (!settings.sign_language_mode || mode !== "avatar" || !isPlaying || tokens.length === 0) {
      return;
    }
    const current = tokens[tokenIdx] || tokens[0];
    const delay = Math.max(550, Math.round(current.durationMs / signSpeed));
    const timer = window.setTimeout(() => {
      if (tokenIdx < tokens.length - 1) {
        setTokenIdx((i) => i + 1);
      } else {
        setIsPlaying(false);
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [settings.sign_language_mode, mode, isPlaying, tokenIdx, tokens, signSpeed]);

  if (!settings.sign_language_mode) {
    return null;
  }

  const activeToken = tokens[tokenIdx] || tokens[0];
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

  // Compute natural elbow midpoints for upper-arm / forearm IK look
  const lElbowX = (76 + pose.lx) / 2 - 14;
  const lElbowY = (118 + pose.ly) / 2 + 20;
  const rElbowX = (164 + pose.rx) / 2 + 14;
  const rElbowY = (118 + pose.ry) / 2 + 20;

  const handleTranslateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customInput.trim()) return;
    setMode("avatar");
    sendToGsl(customInput.trim());
    setCustomInput("");
  };

  const toggleSpeechToGsl = () => {
    if (isListeningMic && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListeningMic(false);
      return;
    }
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRec) {
      sendToGsl("Loan Approved. SMS receipt sent. Zero voice call.");
      return;
    }
    try {
      const rec = new (SpeechRec as new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
        stop: () => void;
      })();
      rec.lang = "en-GH";
      rec.interimResults = false;
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript || "";
        if (spoken.trim()) {
          setMode("avatar");
          sendToGsl(spoken.trim());
        }
      };
      rec.onend = () => setIsListeningMic(false);
      rec.onerror = () => setIsListeningMic(false);
      recognitionRef.current = rec;
      setIsListeningMic(true);
      rec.start();
    } catch {
      setIsListeningMic(false);
    }
  };

  if (minimized) {
    return (
      <button
        type="button"
        data-gsl-widget="true"
        className="gsl-floating-pill"
        onClick={() => setMinimized(false)}
        aria-label="Open Ghanaian Sign Language Interpreter Window"
      >
        <Hand size={18} aria-hidden="true" />
        <span>GSL Interpreter (gse)</span>
      </button>
    );
  }

  return (
    <aside
      data-gsl-widget="true"
      className="gsl-floating-window"
      role="region"
      aria-label="Ghanaian Sign Language Interpreter Plugin"
    >
      {/* Header */}
      <div className="gsl-win-header">
        <div className="gsl-win-title">
          <span className="gsl-badge-dot" aria-hidden="true">
            <Hand size={14} />
          </span>
          <div>
            <strong>Ghanaian Sign Language (GSL)</strong>
            <span>ISO 639-3: gse · Live Click Translator</span>
          </div>
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            className="gsl-icon-btn"
            onClick={() => setMinimized(true)}
            aria-label="Minimize GSL interpreter"
            title="Minimize"
          >
            <Minimize2 size={14} />
          </button>
          <button
            type="button"
            className="gsl-icon-btn"
            onClick={() => updateSetting("sign_language_mode", false)}
            aria-label="Turn off GSL interpreter"
            title="Close GSL Mode"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Mode Switcher: Live Avatar vs Real Ghanaian Signer Video */}
      <div className="gsl-mode-tabs">
        <button
          type="button"
          className={mode === "avatar" ? "active" : ""}
          onClick={() => setMode("avatar")}
        >
          <Hand size={13} aria-hidden="true" /> Live GSL Avatar
        </button>
        <button
          type="button"
          className={mode === "video" ? "active" : ""}
          onClick={() => setMode("video")}
        >
          <Video size={13} aria-hidden="true" /> Human GSL Video
        </button>
      </div>

      {mode === "avatar" ? (
        <>
          {/* Interpreter Stage */}
          <div className="gsl-stage-box">
            <div className="gsl-gloss-overlay">
              <span className="gsl-gloss-pill">
                {activeToken ? activeToken.gloss : "READY"}
              </span>
              <span className="gsl-step-counter tabular">
                {tokens.length > 0 ? `${tokenIdx + 1}/${tokens.length}` : "0/0"}
              </span>
            </div>

            <svg
              viewBox="0 0 240 208"
              className="gsl-avatar-svg"
              role="img"
              aria-label={`GSL Avatar signing ${activeToken?.gloss || "ready"}: ${activeToken?.cue || ""}`}
            >
              {/* Subtle studio halo */}
              <defs>
                <radialGradient id="gslStageGlow" cx="50%" cy="35%" r="60%">
                  <stop offset="0%" stopColor="#1E293B" />
                  <stop offset="100%" stopColor="#0B131E" />
                </radialGradient>
              </defs>
              <rect width="240" height="208" fill="url(#gslStageGlow)" />

              {/* Torso & Carevia Navy Shirt */}
              <path
                d="M62 208 L68 122 C70 106, 86 98, 120 98 C154 98, 170 106, 172 122 L178 208 Z"
                fill="#16263A"
                stroke="#2B405B"
                strokeWidth="1.5"
              />
              {/* Collar + Gold accent */}
              <path d="M104 98 L120 116 L136 98" fill="none" stroke="#F59E0B" strokeWidth="2.2" />

              {/* Neck & Head */}
              <rect x="110" y="80" width="20" height="22" rx="8" fill="#7D492A" />
              <g className={isPlaying && pose.motion === "nod" ? "gsl-head-nod" : ""}>
                <ellipse cx="120" cy="58" rx="25" ry="29" fill="#8C5230" />
                {/* Natural close-cropped hair */}
                <path
                  d="M95 54 C95 34, 108 26, 120 26 C132 26, 145 34, 145 54 C143 42, 134 36, 120 36 C106 36, 97 42, 95 54 Z"
                  fill="#181210"
                />
                {/* Eyes & expressive eyebrows */}
                <circle cx="111" cy="56" r="2.6" fill="#181210" />
                <circle cx="129" cy="56" r="2.6" fill="#181210" />
                <path
                  d={pose.expression === "question" ? "M105 49 Q111 45 116 49" : "M105 50 Q111 48 116 50"}
                  stroke="#181210"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d={pose.expression === "question" ? "M124 49 Q129 45 135 49" : "M124 50 Q129 48 135 50"}
                  stroke="#181210"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                />
                {/* Warm smile / affirming mouth */}
                <path
                  d={
                    pose.expression === "warm" || pose.expression === "affirm"
                      ? "M111 71 Q120 77 129 71"
                      : "M113 72 Q120 74 127 72"
                  }
                  stroke="#3E1E10"
                  strokeWidth="2.2"
                  fill="none"
                  strokeLinecap="round"
                />
              </g>

              {/* Left Arm (Shoulder -> Elbow -> Hand) */}
              <path
                d={`M76 118 Q${lElbowX} ${lElbowY} ${pose.lx} ${pose.ly}`}
                fill="none"
                stroke="#1E334D"
                strokeWidth="14"
                strokeLinecap="round"
                className="gsl-limb"
              />
              {/* Right Arm (Shoulder -> Elbow -> Hand) */}
              <path
                d={`M164 118 Q${rElbowX} ${rElbowY} ${pose.rx} ${pose.ry}`}
                fill="none"
                stroke="#1E334D"
                strokeWidth="14"
                strokeLinecap="round"
                className="gsl-limb"
              />

              {/* Motion Halo on active right signing hand */}
              {isPlaying && (
                <circle
                  cx={pose.rx}
                  cy={pose.ry}
                  r="19"
                  fill="none"
                  stroke="#F59E0B"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                  className="gsl-motion-ring"
                />
              )}

              {/* Articulated Left Hand */}
              <g
                className={`gsl-hand-group ${isPlaying ? `gsl-motion-${pose.motion}` : ""}`}
                style={{ transform: `translate(${pose.lx}px, ${pose.ly}px)` }}
              >
                {renderHandSvg(pose.leftShape, false)}
              </g>

              {/* Articulated Right Hand */}
              <g
                className={`gsl-hand-group ${isPlaying ? `gsl-motion-${pose.motion}` : ""}`}
                style={{ transform: `translate(${pose.rx}px, ${pose.ry}px)` }}
              >
                {renderHandSvg(pose.rightShape, true)}
              </g>
            </svg>
          </div>

          {/* Active GSL Articulation Cue */}
          <div className="gsl-cue-panel">
            <div className="gsl-source-line">
              Translating: <strong>&ldquo;{gslText.slice(0, 72)}{gslText.length > 72 ? "…" : ""}&rdquo;</strong>
            </div>
            <p className="gsl-cue-text">{activeToken?.cue}</p>
          </div>

          {/* Clickable Gloss Ribbon */}
          <div className="gsl-gloss-ribbon" aria-label="GSL sign sequence">
            {tokens.map((tok, i) => (
              <button
                key={`${tok.gloss}-${i}`}
                type="button"
                className={`gsl-gloss-chip ${i === tokenIdx ? "active" : ""}`}
                onClick={() => {
                  setTokenIdx(i);
                  setIsPlaying(true);
                }}
              >
                {tok.gloss}
              </button>
            ))}
          </div>

          {/* Playback & Speed Controls */}
          <div className="gsl-playback-bar">
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  if (!isPlaying && tokenIdx >= tokens.length - 1) setTokenIdx(0);
                  setIsPlaying((p) => !p);
                }}
              >
                {isPlaying ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                <span>{isPlaying ? "Pause" : "Sign"}</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setTokenIdx(0);
                  setIsPlaying(true);
                }}
                aria-label="Replay GSL sequence"
              >
                <RotateCcw size={13} aria-hidden="true" />
              </button>
            </div>

            <div className="gsl-speed-group" aria-label="Signing speed">
              {([0.75, 1.0, 1.25] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  className={signSpeed === sp ? "active" : ""}
                  onClick={() => setSignSpeed(sp)}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </div>

          {/* Live Text or Speech -> GSL Input */}
          <form onSubmit={handleTranslateSubmit} className="gsl-input-form">
            <input
              type="text"
              placeholder="Type or speak to translate into GSL…"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              aria-label="Translate text into Ghanaian Sign Language"
            />
            <button
              type="button"
              className={`gsl-mic-btn ${isListeningMic ? "listening" : ""}`}
              onClick={toggleSpeechToGsl}
              title="Speak to translate speech into GSL"
              aria-label="Speak to translate into GSL"
            >
              {isListeningMic ? <MicOff size={15} /> : <Mic size={15} />}
            </button>
            <button type="submit" className="gsl-send-btn" aria-label="Sign text in GSL">
              <Send size={14} />
            </button>
          </form>
        </>
      ) : (
        <div className="gsl-video-pane">
          <video
            controls
            playsInline
            preload="metadata"
            src="/gsl/gsl-alphabet.webm"
            className="gsl-human-video"
          />
          <p className="gsl-cue-text" style={{ marginTop: 8 }}>
            <strong>Real Ghanaian Sign Language (GSL) Reference:</strong> Manual alphabet &amp;
            signer demonstration (CC BY-SA 4.0, Wikimedia Ghana). Carevia&apos;s GSL plugin adapter
            is built to connect directly to GNAD &amp; KNUST SignTalk-GH video lexicons.
          </p>
        </div>
      )}
    </aside>
  );
}
