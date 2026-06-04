type Size = "sm" | "lg";

interface Props {
  muscleGroups: string[];
  size?: Size;
  className?: string;
}

const MUSCLE_MAP: Record<string, string[]> = {
  "pectoralis major":       ["fp-l", "fp-r"],
  "upper pectoralis":       ["fp-l", "fp-r"],
  "lower pectoralis":       ["fp-l", "fp-r"],
  "pectoralis minor":       ["fp-l", "fp-r"],
  "anterior deltoid":       ["fd-l", "fd-r"],
  "medial deltoid":         ["fd-l", "fd-r"],
  "lateral deltoid":        ["fd-l", "fd-r"],
  "posterior deltoid":      ["bd-l", "bd-r"],
  "rear deltoid":           ["bd-l", "bd-r"],
  "biceps brachii":         ["fb-l", "fb-r"],
  "brachialis":             ["fb-l", "fb-r"],
  "biceps":                 ["fb-l", "fb-r"],
  "brachioradialis":        ["ff-l", "ff-r"],
  "forearms":               ["ff-l", "ff-r"],
  "triceps brachii":        ["bt-l", "bt-r"],
  "triceps brachii (long head)": ["bt-l", "bt-r"],
  "triceps":                ["bt-l", "bt-r"],
  "rectus abdominis":       ["fa"],
  "core":                   ["fa"],
  "obliques":               ["fa"],
  "abdominals":             ["fa"],
  "latissimus dorsi":       ["bl-l", "bl-r"],
  "lats":                   ["bl-l", "bl-r"],
  "rhomboids":              ["btr"],
  "middle trapezius":       ["btr"],
  "lower trapezius":        ["btr"],
  "upper trapezius":        ["btr"],
  "trapezius":              ["btr"],
  "traps":                  ["btr"],
  "erector spinae":         ["ble-l", "ble-r"],
  "lower back":             ["ble-l", "ble-r"],
  "glutes":                 ["bg-l", "bg-r"],
  "gluteus maximus":        ["bg-l", "bg-r"],
  "hip flexors":            ["fq-l", "fq-r"],
  "quadriceps":             ["fq-l", "fq-r"],
  "rectus femoris":         ["fq-l", "fq-r"],
  "vastus lateralis":       ["fq-l", "fq-r"],
  "hamstrings":             ["bh-l", "bh-r"],
  "calves":                 ["fc-l", "fc-r", "bc-l", "bc-r"],
  "gastrocnemius":          ["bc-l", "bc-r"],
  "soleus":                 ["bc-l", "bc-r"],
  "tibialis anterior":      ["fc-l", "fc-r"],
};

function getActive(muscleGroups: string[]): Set<string> {
  const active = new Set<string>();
  for (const mg of muscleGroups) {
    const key = mg.toLowerCase().trim();
    for (const [mapKey, ids] of Object.entries(MUSCLE_MAP)) {
      if (key === mapKey || key.includes(mapKey) || mapKey.includes(key)) {
        ids.forEach(id => active.add(id));
      }
    }
  }
  return active;
}

const ON  = "#aaff00";
const OFF = "#1e1e2a";
const SON = "#77cc00";
const SOF = "#2a2a38";

export function MuscleDiagram({ muscleGroups, size = "lg", className = "" }: Props) {
  const active = getActive(muscleGroups);
  const f = (id: string) => active.has(id) ? ON  : OFF;
  const s = (id: string) => active.has(id) ? SON : SOF;

  const w = size === "lg" ? 280 : 108;
  const h = size === "lg" ? 210 : 81;

  return (
    <div className={`flex items-center justify-center rounded-lg bg-card ${className}`}>
      <svg viewBox="0 0 200 185" width={w} height={h} xmlns="http://www.w3.org/2000/svg">
        {/* divider */}
        <line x1="100" y1="0" x2="100" y2="185" stroke="#2a2a38" strokeWidth="0.5"/>
        {/* labels */}
        <text x="50"  y="7" textAnchor="middle" fill="#6a6a73" fontSize="5" fontFamily="sans-serif" fontWeight="bold">FRONT</text>
        <text x="150" y="7" textAnchor="middle" fill="#6a6a73" fontSize="5" fontFamily="sans-serif" fontWeight="bold">BACK</text>

        {/* ── FRONT BODY OUTLINE ── */}
        <circle cx="50" cy="17" r="11" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        <rect x="45" y="27" width="10" height="7" rx="1" fill="#16161e" stroke="#2a2a38" strokeWidth="0.5"/>
        {/* torso */}
        <path d="M34,33 Q22,38 21,53 L23,89 Q29,94 50,94 Q71,94 77,89 L79,53 Q78,38 66,33 Q58,30 50,30 Q42,30 34,33Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        {/* left upper arm */}
        <path d="M24,38 Q13,44 13,67 Q15,73 20,73 Q24,71 26,67 Q27,46 33,35Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        {/* right upper arm */}
        <path d="M76,38 Q87,44 87,67 Q85,73 80,73 Q76,71 74,67 Q73,46 67,35Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        {/* left forearm */}
        <path d="M13,67 Q10,81 11,93 Q14,96 18,96 Q22,96 22,93 Q22,81 20,73 Q17,73 13,67Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        {/* right forearm */}
        <path d="M87,67 Q90,81 89,93 Q86,96 82,96 Q78,96 78,93 Q78,81 80,73 Q83,73 87,67Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        {/* left thigh */}
        <path d="M29,91 Q25,97 26,117 L28,139 Q32,146 38,146 Q44,146 46,139 L46,117 Q47,99 45,91Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        {/* right thigh */}
        <path d="M71,91 Q75,97 74,117 L72,139 Q68,146 62,146 Q56,146 54,139 L54,117 Q53,99 55,91Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        {/* left lower leg */}
        <path d="M28,139 Q26,152 27,165 Q30,170 36,170 Q42,170 43,165 Q44,152 42,139Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        {/* right lower leg */}
        <path d="M72,139 Q74,152 73,165 Q70,170 64,170 Q58,170 57,165 Q56,152 58,139Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>

        {/* ── FRONT MUSCLES ── */}
        <ellipse cx="28" cy="41" rx="11" ry="8"  fill={f("fd-l")} stroke={s("fd-l")} strokeWidth="0.5"/>
        <ellipse cx="72" cy="41" rx="11" ry="8"  fill={f("fd-r")} stroke={s("fd-r")} strokeWidth="0.5"/>
        <ellipse cx="39" cy="52" rx="11" ry="9"  fill={f("fp-l")} stroke={s("fp-l")} strokeWidth="0.5"/>
        <ellipse cx="61" cy="52" rx="11" ry="9"  fill={f("fp-r")} stroke={s("fp-r")} strokeWidth="0.5"/>
        <ellipse cx="50" cy="74" rx="11" ry="16" fill={f("fa")}   stroke={s("fa")}   strokeWidth="0.5"/>
        <ellipse cx="18" cy="62" rx="6" ry="11" fill={f("fb-l")} stroke={s("fb-l")} strokeWidth="0.5"/>
        <ellipse cx="82" cy="62" rx="6"  ry="11" fill={f("fb-r")} stroke={s("fb-r")} strokeWidth="0.5"/>
        <ellipse cx="15" cy="82" rx="5"  ry="9"  fill={f("ff-l")} stroke={s("ff-l")} strokeWidth="0.5"/>
        <ellipse cx="85" cy="82" rx="5"  ry="9"  fill={f("ff-r")} stroke={s("ff-r")} strokeWidth="0.5"/>
        <ellipse cx="37" cy="118" rx="10" ry="19" fill={f("fq-l")} stroke={s("fq-l")} strokeWidth="0.5"/>
        <ellipse cx="63" cy="118" rx="10" ry="19" fill={f("fq-r")} stroke={s("fq-r")} strokeWidth="0.5"/>
        <ellipse cx="36" cy="154" rx="7"  ry="12" fill={f("fc-l")} stroke={s("fc-l")} strokeWidth="0.5"/>
        <ellipse cx="64" cy="154" rx="7"  ry="12" fill={f("fc-r")} stroke={s("fc-r")} strokeWidth="0.5"/>

        {/* ── BACK BODY OUTLINE ── */}
        <circle cx="150" cy="17" r="11" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        <rect x="145" y="27" width="10" height="7" rx="1" fill="#16161e" stroke="#2a2a38" strokeWidth="0.5"/>
        <path d="M134,33 Q122,38 121,53 L123,89 Q129,94 150,94 Q171,94 177,89 L179,53 Q178,38 166,33 Q158,30 150,30 Q142,30 134,33Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        <path d="M124,38 Q113,44 113,67 Q115,73 120,73 Q124,71 126,67 Q127,46 133,35Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        <path d="M176,38 Q187,44 187,67 Q185,73 180,73 Q176,71 174,67 Q173,46 167,35Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        <path d="M113,67 Q110,81 111,93 Q114,96 118,96 Q122,96 122,93 Q122,81 120,73 Q117,73 113,67Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        <path d="M187,67 Q190,81 189,93 Q186,96 182,96 Q178,96 178,93 Q178,81 180,73 Q183,73 187,67Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        <path d="M129,91 Q125,97 126,117 L128,139 Q132,146 138,146 Q144,146 146,139 L146,117 Q147,99 145,91Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        <path d="M171,91 Q175,97 174,117 L172,139 Q168,146 162,146 Q156,146 154,139 L154,117 Q153,99 155,91Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        <path d="M128,139 Q126,152 127,165 Q130,170 136,170 Q142,170 143,165 Q144,152 142,139Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>
        <path d="M172,139 Q174,152 173,165 Q170,170 164,170 Q158,170 157,165 Q156,152 158,139Z" fill="#16161e" stroke="#2a2a38" strokeWidth="0.7"/>

        {/* ── BACK MUSCLES ── */}
        <ellipse cx="150" cy="41" rx="23" ry="10" fill={f("btr")}   stroke={s("btr")}   strokeWidth="0.5"/>
        <ellipse cx="126" cy="46" rx="10" ry="8"  fill={f("bd-l")}  stroke={s("bd-l")}  strokeWidth="0.5"/>
        <ellipse cx="174" cy="46" rx="10" ry="8"  fill={f("bd-r")}  stroke={s("bd-r")}  strokeWidth="0.5"/>
        <ellipse cx="132" cy="63" rx="9"  ry="14" fill={f("bl-l")}  stroke={s("bl-l")}  strokeWidth="0.5"/>
        <ellipse cx="168" cy="63" rx="9"  ry="14" fill={f("bl-r")}  stroke={s("bl-r")}  strokeWidth="0.5"/>
        <ellipse cx="120" cy="62" rx="6"  ry="11" fill={f("bt-l")}  stroke={s("bt-l")}  strokeWidth="0.5"/>
        <ellipse cx="180" cy="62" rx="6"  ry="11" fill={f("bt-r")}  stroke={s("bt-r")}  strokeWidth="0.5"/>
        <ellipse cx="144" cy="79" rx="6"  ry="9"  fill={f("ble-l")} stroke={s("ble-l")} strokeWidth="0.5"/>
        <ellipse cx="156" cy="79" rx="6"  ry="9"  fill={f("ble-r")} stroke={s("ble-r")} strokeWidth="0.5"/>
        <ellipse cx="138" cy="103" rx="12" ry="10" fill={f("bg-l")}  stroke={s("bg-l")}  strokeWidth="0.5"/>
        <ellipse cx="162" cy="103" rx="12" ry="10" fill={f("bg-r")}  stroke={s("bg-r")}  strokeWidth="0.5"/>
        <ellipse cx="137" cy="125" rx="10" ry="18" fill={f("bh-l")}  stroke={s("bh-l")}  strokeWidth="0.5"/>
        <ellipse cx="163" cy="125" rx="10" ry="18" fill={f("bh-r")}  stroke={s("bh-r")}  strokeWidth="0.5"/>
        <ellipse cx="136" cy="155" rx="7"  ry="12" fill={f("bc-l")}  stroke={s("bc-l")}  strokeWidth="0.5"/>
        <ellipse cx="164" cy="155" rx="7"  ry="12" fill={f("bc-r")}  stroke={s("bc-r")}  strokeWidth="0.5"/>
      </svg>
    </div>
  );
}
