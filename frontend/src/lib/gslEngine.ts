/**
 * Carevia Ghanaian Sign Language (GSL / ISO 639-3: gse) Gloss & Articulation Engine.
 *
 * NOTE ON GSL:
 * No commercial web sign-language plugin (Hand Talk, Signapse, sign.mt, SignSpeak)
 * currently supports Ghanaian Sign Language (GSL / gse). Carevia implements a native
 * GSL gloss & signing-avatar pipeline with an extensible video-lexicon adapter ready
 * for GNAD / KNUST SignTalk-GH / Leiden HANDS! Lab GSL video clips.
 */

export type HandShape = "open" | "fist" | "flat-o" | "point" | "ok" | "thumb" | "v" | "c";
export type SignMotion = "tap" | "circle" | "push" | "pull" | "wave" | "nod" | "lift" | "hold";

export interface GslPose {
  /** Left hand (viewer's right) target coordinates in 240x220 stage */
  lx: number;
  ly: number;
  /** Right hand (viewer's left) target coordinates in 240x220 stage */
  rx: number;
  ry: number;
  leftShape: HandShape;
  rightShape: HandShape;
  motion: SignMotion;
  expression: "neutral" | "warm" | "question" | "affirm";
}

export interface GslSignToken {
  gloss: string;
  sourceWord: string;
  category: "finance" | "trust" | "action" | "number" | "fingerspell";
  cue: string;
  pose: GslPose;
  durationMs: number;
}

interface LexiconEntry {
  gloss: string;
  category: "finance" | "trust" | "action" | "number";
  cue: string;
  pose: GslPose;
}

const GSL_LEXICON: Record<string, LexiconEntry> = {
  // Financial core
  money: {
    gloss: "MONEY",
    category: "finance",
    cue: "Right Flat-O hand taps upward-facing left open palm twice (GSL: MONEY)",
    pose: { lx: 102, ly: 148, rx: 126, ry: 132, leftShape: "open", rightShape: "flat-o", motion: "tap", expression: "neutral" },
  },
  ghs: {
    gloss: "GHANA-CEDI",
    category: "finance",
    cue: "C-handshape sweeps forward from palm indicating Ghana Cedis (GSL: CEDI)",
    pose: { lx: 96, ly: 146, rx: 148, ry: 118, leftShape: "open", rightShape: "c", motion: "push", expression: "warm" },
  },
  cedis: {
    gloss: "GHANA-CEDI",
    category: "finance",
    cue: "C-handshape sweeps forward from palm indicating Ghana Cedis (GSL: CEDI)",
    pose: { lx: 96, ly: 146, rx: 148, ry: 118, leftShape: "open", rightShape: "c", motion: "push", expression: "warm" },
  },
  save: {
    gloss: "SAVE",
    category: "finance",
    cue: "V-hand taps wrist twice and closes safely toward chest (GSL: SAVE / KEEP)",
    pose: { lx: 104, ly: 138, rx: 132, ry: 124, leftShape: "fist", rightShape: "v", motion: "pull", expression: "warm" },
  },
  savings: {
    gloss: "SAVINGS",
    category: "finance",
    cue: "V-hand taps wrist and gathers inward to build savings reserve (GSL: SAVINGS)",
    pose: { lx: 104, ly: 138, rx: 132, ry: 124, leftShape: "fist", rightShape: "v", motion: "pull", expression: "warm" },
  },
  deposit: {
    gloss: "DEPOSIT",
    category: "finance",
    cue: "Flat-O hand places funds downward into cupped left palm (GSL: PUT-IN)",
    pose: { lx: 98, ly: 150, rx: 128, ry: 128, leftShape: "c", rightShape: "flat-o", motion: "tap", expression: "affirm" },
  },
  withdraw: {
    gloss: "WITHDRAW",
    category: "finance",
    cue: "Right hand lifts out of open left palm toward signer (GSL: TAKE-OUT)",
    pose: { lx: 96, ly: 152, rx: 144, ry: 106, leftShape: "open", rightShape: "flat-o", motion: "lift", expression: "neutral" },
  },
  momo: {
    gloss: "MOBILE-MONEY",
    category: "finance",
    cue: "C-hand held near ear/cheek then taps palm for Mobile Money (GSL: PHONE + MONEY)",
    pose: { lx: 102, ly: 144, rx: 158, ry: 88, leftShape: "open", rightShape: "c", motion: "tap", expression: "warm" },
  },
  wallet: {
    gloss: "WALLET",
    category: "finance",
    cue: "Both flat hands open & close like a secure wallet fold (GSL: WALLET)",
    pose: { lx: 94, ly: 134, rx: 146, ry: 134, leftShape: "open", rightShape: "open", motion: "tap", expression: "neutral" },
  },
  susu: {
    gloss: "SUSU-GROUP",
    category: "finance",
    cue: "Dual C-hands trace a community circle meeting in front (GSL: GROUP + SAVE)",
    pose: { lx: 84, ly: 130, rx: 156, ry: 130, leftShape: "c", rightShape: "c", motion: "circle", expression: "warm" },
  },
  group: {
    gloss: "GROUP",
    category: "finance",
    cue: "Both C-hands arc outward and meet in a circle (GSL: GROUP)",
    pose: { lx: 84, ly: 130, rx: 156, ry: 130, leftShape: "c", rightShape: "c", motion: "circle", expression: "warm" },
  },
  loan: {
    gloss: "LOAN",
    category: "finance",
    cue: "Crossed-V hands move smoothly forward and back showing borrowing & return (GSL: BORROW/LOAN)",
    pose: { lx: 100, ly: 132, rx: 140, ry: 120, leftShape: "v", rightShape: "v", motion: "push", expression: "neutral" },
  },
  credit: {
    gloss: "FAIR-CREDIT",
    category: "finance",
    cue: "Open palm slides across supporting hand with affirmative nod (GSL: CREDIT)",
    pose: { lx: 98, ly: 140, rx: 146, ry: 126, leftShape: "open", rightShape: "open", motion: "push", expression: "affirm" },
  },
  bank: {
    gloss: "BANK",
    category: "finance",
    cue: "Stacked palms form solid institution base (GSL: BANK)",
    pose: { lx: 96, ly: 146, rx: 144, ry: 124, leftShape: "open", rightShape: "open", motion: "hold", expression: "neutral" },
  },
  insurance: {
    gloss: "INSURANCE",
    category: "finance",
    cue: "Forearms cross gently forward like a protective shield (GSL: PROTECT / COVER)",
    pose: { lx: 106, ly: 126, rx: 134, ry: 126, leftShape: "fist", rightShape: "fist", motion: "push", expression: "affirm" },
  },
  cover: {
    gloss: "PROTECT-COVER",
    category: "finance",
    cue: "Upper open palm arches over lower hand as shelter (GSL: COVER)",
    pose: { lx: 100, ly: 144, rx: 138, ry: 120, leftShape: "fist", rightShape: "open", motion: "hold", expression: "warm" },
  },
  sale: {
    gloss: "SALE",
    category: "finance",
    cue: "Both Flat-O hands pivot outward twice (GSL: SELL)",
    pose: { lx: 90, ly: 132, rx: 150, ry: 132, leftShape: "flat-o", rightShape: "flat-o", motion: "push", expression: "warm" },
  },
  sales: {
    gloss: "SALE",
    category: "finance",
    cue: "Both Flat-O hands pivot outward twice (GSL: SELL)",
    pose: { lx: 90, ly: 132, rx: 150, ry: 132, leftShape: "flat-o", rightShape: "flat-o", motion: "push", expression: "warm" },
  },
  expense: {
    gloss: "EXPENSE",
    category: "finance",
    cue: "Flat-O hand lifts off palm and moves outward (GSL: SPEND / PAY)",
    pose: { lx: 96, ly: 146, rx: 156, ry: 122, leftShape: "open", rightShape: "flat-o", motion: "push", expression: "neutral" },
  },
  repay: {
    gloss: "REPAY",
    category: "finance",
    cue: "Index finger sweeps forward from open palm cleanly (GSL: PAY-BACK)",
    pose: { lx: 96, ly: 142, rx: 150, ry: 126, leftShape: "open", rightShape: "point", motion: "push", expression: "affirm" },
  },
  bookkeeping: {
    gloss: "RECORDS",
    category: "finance",
    cue: "Right pinch writes cleanly across open left palm (GSL: WRITE-RECORD)",
    pose: { lx: 96, ly: 144, rx: 132, ry: 134, leftShape: "open", rightShape: "flat-o", motion: "wave", expression: "neutral" },
  },
  records: {
    gloss: "RECORDS",
    category: "finance",
    cue: "Right pinch writes cleanly across open left palm (GSL: WRITE-RECORD)",
    pose: { lx: 96, ly: 144, rx: 132, ry: 134, leftShape: "open", rightShape: "flat-o", motion: "wave", expression: "neutral" },
  },
  // Trust, fairness & privacy
  trust: {
    gloss: "TRUST",
    category: "trust",
    cue: "Right hand moves from forehead down into firm grasp (GSL: TRUST / CONFIDENCE)",
    pose: { lx: 104, ly: 136, rx: 138, ry: 96, leftShape: "fist", rightShape: "fist", motion: "nod", expression: "affirm" },
  },
  passport: {
    gloss: "PASSPORT",
    category: "trust",
    cue: "Both open palms unfold together like a verified booklet (GSL: BOOK / PASSPORT)",
    pose: { lx: 94, ly: 136, rx: 146, ry: 136, leftShape: "open", rightShape: "open", motion: "lift", expression: "warm" },
  },
  score: {
    gloss: "SCORE",
    category: "trust",
    cue: "Right index points upward along rising scale (GSL: LEVEL / SCORE)",
    pose: { lx: 94, ly: 148, rx: 148, ry: 102, leftShape: "open", rightShape: "point", motion: "lift", expression: "affirm" },
  },
  fair: {
    gloss: "FAIR-EQUAL",
    category: "trust",
    cue: "Both flat hands tap evenly at same height (GSL: EQUAL / FAIR)",
    pose: { lx: 96, ly: 130, rx: 144, ry: 130, leftShape: "open", rightShape: "open", motion: "tap", expression: "affirm" },
  },
  private: {
    gloss: "PRIVATE-LOCK",
    category: "trust",
    cue: "Closed fist turns firmly over supporting hand like a lock (GSL: LOCK / PRIVATE)",
    pose: { lx: 102, ly: 140, rx: 134, ry: 126, leftShape: "fist", rightShape: "fist", motion: "tap", expression: "affirm" },
  },
  privacy: {
    gloss: "PRIVATE-LOCK",
    category: "trust",
    cue: "Closed fist turns firmly over supporting hand like a lock (GSL: LOCK / PRIVATE)",
    pose: { lx: 102, ly: 140, rx: 134, ry: 126, leftShape: "fist", rightShape: "fist", motion: "tap", expression: "affirm" },
  },
  disability: {
    gloss: "ACCESS-PRIVATE",
    category: "trust",
    cue: "Hands shield cleanly to chest signifying private & zero bias (GSL: PRIVATE)",
    pose: { lx: 102, ly: 134, rx: 138, ry: 134, leftShape: "open", rightShape: "open", motion: "hold", expression: "affirm" },
  },
  consent: {
    gloss: "CONSENT-AGREE",
    category: "trust",
    cue: "Index moves from temple into both hands meeting (GSL: AGREE / CONSENT)",
    pose: { lx: 100, ly: 134, rx: 142, ry: 112, leftShape: "point", rightShape: "point", motion: "nod", expression: "affirm" },
  },
  // Actions & accessibility
  approve: {
    gloss: "APPROVE",
    category: "action",
    cue: "Thumbs-up presses decisively onto open left palm (GSL: APPROVE / VERIFIED)",
    pose: { lx: 98, ly: 146, rx: 136, ry: 120, leftShape: "open", rightShape: "thumb", motion: "tap", expression: "warm" },
  },
  approved: {
    gloss: "APPROVED",
    category: "action",
    cue: "Thumbs-up presses decisively onto open left palm (GSL: APPROVED)",
    pose: { lx: 98, ly: 146, rx: 136, ry: 120, leftShape: "open", rightShape: "thumb", motion: "tap", expression: "warm" },
  },
  sms: {
    gloss: "SMS-TEXT",
    category: "action",
    cue: "Thumbs type on palm then point up — SMS only, no voice call (GSL: TEXT MESSAGE)",
    pose: { lx: 98, ly: 144, rx: 136, ry: 136, leftShape: "open", rightShape: "thumb", motion: "tap", expression: "warm" },
  },
  sign: {
    gloss: "SIGN-LANGUAGE",
    category: "action",
    cue: "Both index fingers rotate alternately in smooth forward circles (GSL: SIGN)",
    pose: { lx: 90, ly: 122, rx: 150, ry: 122, leftShape: "point", rightShape: "point", motion: "circle", expression: "warm" },
  },
  gsl: {
    gloss: "GHANA-SIGN-LANGUAGE",
    category: "action",
    cue: "Alternating forward signing circles for Ghanaian Sign Language (GSL)",
    pose: { lx: 90, ly: 122, rx: 150, ry: 122, leftShape: "point", rightShape: "point", motion: "circle", expression: "warm" },
  },
  welcome: {
    gloss: "WELCOME",
    category: "action",
    cue: "Open right hand sweeps warmly inward toward torso (GSL: WELCOME)",
    pose: { lx: 92, ly: 152, rx: 152, ry: 122, leftShape: "open", rightShape: "open", motion: "pull", expression: "warm" },
  },
  help: {
    gloss: "HELP-SUPPORT",
    category: "action",
    cue: "Closed fist rests on open palm and lifts upward together (GSL: HELP)",
    pose: { lx: 100, ly: 144, rx: 132, ry: 126, leftShape: "open", rightShape: "thumb", motion: "lift", expression: "warm" },
  },
  grant: {
    gloss: "DACF-GRANT",
    category: "finance",
    cue: "Both Flat-O hands extend forward generously (GSL: GRANT / SUPPORT)",
    pose: { lx: 94, ly: 132, rx: 146, ry: 132, leftShape: "flat-o", rightShape: "flat-o", motion: "push", expression: "warm" },
  },
  submit: {
    gloss: "SEND-SUBMIT",
    category: "action",
    cue: "Right hand glides smoothly forward off left palm (GSL: SEND)",
    pose: { lx: 96, ly: 142, rx: 154, ry: 118, leftShape: "open", rightShape: "open", motion: "push", expression: "affirm" },
  },
  apply: {
    gloss: "APPLY",
    category: "action",
    cue: "Open hand extends forward with nod (GSL: REQUEST / APPLY)",
    pose: { lx: 96, ly: 142, rx: 152, ry: 118, leftShape: "open", rightShape: "open", motion: "push", expression: "affirm" },
  },
  zero: {
    gloss: "ZERO",
    category: "number",
    cue: "Thumb and fingertips meet cleanly in an O shape (GSL: 0)",
    pose: { lx: 88, ly: 156, rx: 152, ry: 110, leftShape: "open", rightShape: "flat-o", motion: "hold", expression: "affirm" },
  },
};

const STOP_WORDS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "be", "to", "of", "for", "in", "on", "at",
  "with", "and", "or", "your", "my", "our", "this", "that", "it", "from", "by", "as", "into",
]);

/**
 * Translates English UI text or spoken sentences into a clean sequence of
 * Ghanaian Sign Language (GSL) glosses with kinematic poses & articulation cues.
 */
export function translateToGsl(input: string): GslSignToken[] {
  const cleaned = input
    .replace(/GHS/gi, " ghs ")
    .replace(/%/g, " percent ")
    .replace(/[^\w\s.,-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return [];

  const rawWords = cleaned.split(" ").slice(0, 14);
  const tokens: GslSignToken[] = [];

  for (const raw of rawWords) {
    const lower = raw.toLowerCase().replace(/[.,]+$/g, "");
    if (!lower || STOP_WORDS.has(lower)) continue;

    // Exact lexicon match
    if (GSL_LEXICON[lower]) {
      const entry = GSL_LEXICON[lower];
      tokens.push({
        gloss: entry.gloss,
        sourceWord: raw,
        category: entry.category,
        cue: entry.cue,
        pose: entry.pose,
        durationMs: 1250,
      });
      continue;
    }

    // Numeric value (e.g., 180, 3,000, 57)
    if (/^\d[\d,.]*$/.test(lower)) {
      const numClean = lower.replace(/\.00$/, "");
      if (numClean === "0") {
        const z = GSL_LEXICON.zero;
        tokens.push({
          gloss: "0 (ZERO)",
          sourceWord: raw,
          category: "number",
          cue: z.cue,
          pose: z.pose,
          durationMs: 1100,
        });
      } else {
        tokens.push({
          gloss: `#${numClean}`,
          sourceWord: raw,
          category: "number",
          cue: `Right hand signs GSL digits "${numClean}" clearly at shoulder height`,
          pose: {
            lx: 88,
            ly: 158,
            rx: 154,
            ry: 106,
            leftShape: "open",
            rightShape: "v",
            motion: "tap",
            expression: "neutral",
          },
          durationMs: 1150,
        });
      }
      continue;
    }

    // Stem/prefix matching for common financial & UI verbs
    const stemMatch = Object.keys(GSL_LEXICON).find(
      (k) => k.length >= 4 && (lower.startsWith(k) || k.startsWith(lower))
    );
    if (stemMatch) {
      const entry = GSL_LEXICON[stemMatch];
      tokens.push({
        gloss: entry.gloss,
        sourceWord: raw,
        category: entry.category,
        cue: entry.cue,
        pose: entry.pose,
        durationMs: 1200,
      });
      continue;
    }

    // Fallback: GSL one-handed manual fingerspelling (up to 6 tokens total so signing stays crisp)
    if (tokens.length < 7 && lower.length >= 2) {
      const spelled = lower.toUpperCase().slice(0, 8).split("").join("-");
      tokens.push({
        gloss: `FS:${spelled}`,
        sourceWord: raw,
        category: "fingerspell",
        cue: `GSL one-handed manual alphabet fingerspelling: ${spelled}`,
        pose: {
          lx: 88,
          ly: 158,
          rx: 158,
          ry: 108,
          leftShape: "open",
          rightShape: "ok",
          motion: "wave",
          expression: "neutral",
        },
        durationMs: 1150,
      });
    }
  }

  // Always ensure at least one helpful sign
  if (tokens.length === 0) {
    const w = GSL_LEXICON.gsl;
    tokens.push({
      gloss: w.gloss,
      sourceWord: input,
      category: "action",
      cue: w.cue,
      pose: w.pose,
      durationMs: 1300,
    });
  }

  return tokens.slice(0, 9);
}
