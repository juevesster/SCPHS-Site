export const GRADE_LEVELS = ["7", "8", "9", "10", "11", "12"];

export const GRADE_SUBJECT_ROOMS = {
  "7": [
    { id: "eng7", subject: "English", mechanic: "sprint", icon: "📖", topic: "Context Clues & Grammar" },
    { id: "fil7", subject: "Filipino", mechanic: "sprint", icon: "🇵🇭", topic: "Kayarian ng Salita" },
    { id: "math7", subject: "Mathematics", mechanic: "math", icon: "🧮", topic: "Integers, Ratios & %" },
    { id: "sci7", subject: "Science", mechanic: "sprint", icon: "🔬", topic: "Matter & Scientific Method" },
    { id: "ap7", subject: "Araling Panlipunan", mechanic: "sprint", icon: "🌏", topic: "Asya & Kasaysayan" },
    { id: "mapeh7", subject: "MAPEH", mechanic: "sprint", icon: "🎵", topic: "Music, Arts, PE & Health" },
    { id: "tle7", subject: "TLE / ICT", mechanic: "sprint", icon: "🛠️", topic: "Safety & Digital Basics" },
    { id: "esp7", subject: "Values / EsP", mechanic: "sprint", icon: "🧭", topic: "Civic & Moral Choices" }
  ],
  "8": [
    { id: "eng8", subject: "English", mechanic: "sprint", icon: "📖", topic: "Claims & Cohesion" },
    { id: "fil8", subject: "Filipino", mechanic: "sprint", icon: "🇵🇭", topic: "Panitikan & Retorika" },
    { id: "math8", subject: "Mathematics", mechanic: "math", icon: "🧮", topic: "Algebra & Linear Equations" },
    { id: "sci8", subject: "Science", mechanic: "sprint", icon: "🔬", topic: "Force, Motion & Energy" },
    { id: "ap8", subject: "Araling Panlipunan", mechanic: "sprint", icon: "🌏", topic: "Kasaysayan ng Daigdig" },
    { id: "mapeh8", subject: "MAPEH", mechanic: "sprint", icon: "🎵", topic: "Wellness & Performance" },
    { id: "tle8", subject: "TLE / ICT", mechanic: "sprint", icon: "🛠️", topic: "Drafting, Tools & Web" },
    { id: "esp8", subject: "Values / EsP", mechanic: "sprint", icon: "🧭", topic: "Family & Community" }
  ],
  "9": [
    { id: "eng9", subject: "English", mechanic: "sprint", icon: "📖", topic: "Rhetoric & Synthesis" },
    { id: "fil9", subject: "Filipino", mechanic: "sprint", icon: "🇵🇭", topic: "Akdang Pampanitikan" },
    { id: "math9", subject: "Mathematics", mechanic: "math", icon: "🧮", topic: "Quadratics & Variation" },
    { id: "sci9", subject: "Science", mechanic: "sprint", icon: "🔬", topic: "Life & Earth Systems" },
    { id: "ap9", subject: "Araling Panlipunan", mechanic: "sprint", icon: "🌏", topic: "Ekonomiks" },
    { id: "mapeh9", subject: "MAPEH", mechanic: "sprint", icon: "🎵", topic: "First Aid & Fitness" },
    { id: "tle9", subject: "TLE / ICT", mechanic: "sprint", icon: "🛠️", topic: "Shop & System Basics" },
    { id: "esp9", subject: "Values / EsP", mechanic: "sprint", icon: "🧭", topic: "Rights & Duties" }
  ],
  "10": [
    { id: "eng10", subject: "English", mechanic: "sprint", icon: "📖", topic: "Argumentation & Research" },
    { id: "fil10", subject: "Filipino", mechanic: "sprint", icon: "🇵🇭", topic: "Suring-Basa & Diskurso" },
    { id: "math10", subject: "Mathematics", mechanic: "math", icon: "🧮", topic: "Sequences & Probability" },
    { id: "sci10", subject: "Science", mechanic: "sprint", icon: "🔬", topic: "Waves, Genetics & Plate Tectonics" },
    { id: "ap10", subject: "Araling Panlipunan", mechanic: "sprint", icon: "🌏", topic: "Kontemporaryong Isyu" },
    { id: "mapeh10", subject: "MAPEH", mechanic: "sprint", icon: "🎵", topic: "Health Careers & Arts" },
    { id: "tle10", subject: "TLE / ICT", mechanic: "sprint", icon: "🛠️", topic: "Applied Tech Skills" },
    { id: "esp10", subject: "Values / EsP", mechanic: "sprint", icon: "🧭", topic: "Career & Ethics" }
  ],
  "11": [
    { id: "oral11", subject: "Oral Comm", mechanic: "sprint", icon: "🎤", topic: "Speech & Context" },
    { id: "genmath11", subject: "General Math", mechanic: "math", icon: "🧮", topic: "Functions & Interest" },
    { id: "els11", subject: "Earth & Life Sci", mechanic: "sprint", icon: "🌍", topic: "Systems & Ecology" },
    { id: "auto11", subject: "Automotive Prep", mechanic: "driving3d", icon: "🚗", topic: "Shop Safety & 3D Lab" }
  ],
  "12": [
    { id: "auto12", subject: "Automotive / Driving", mechanic: "driving3d", icon: "🏎️", topic: "3D Highway, BLOWBAGETS & Safety" },
    { id: "shopmath12", subject: "Shop Math", mechanic: "math", icon: "📐", topic: "Fuel Economy & Ratios" },
    { id: "engsci12", subject: "Engine Science", mechanic: "sprint", icon: "⚡", topic: "Circuits, Torque & Heat" },
    { id: "career12", subject: "Work Immersion", mechanic: "sprint", icon: "📋", topic: "Workplace Readiness" }
  ]
};

export const QUESTION_BANK = {
  eng7: [
    { q: "Which word best completes: 'The drought was ___ ; even the riverbeds cracked.'", choices: ["severe", "mild", "damp"], ans: 0, why: "'Cracked riverbeds' signals extreme dryness (severe)." },
    { q: "Which sentence uses correct subject-verb agreement?", choices: ["The books on the desk is new.", "The books on the desk are new."], ans: 1, why: "Subject is plural ('books'), so use 'are'." }
  ],
  fil7: [
    { q: "Ano ang kayarian ng salitang 'mag-aral'?", choices: ["Payak", "Maylapi", "Tambalan"], ans: 1, why: "May unlapi itong 'mag-' sa salitang-ugat na 'aral'." },
    { q: "Alin ang pangungusap na pasalaysay?", choices: ["Magbasa ka ng aklat.", "Nagbabasa si Lira sa silid-aklatan."], ans: 1, why: "Nagsasalaysay o nagkukwento ito ng kilos." }
  ],
  math7: [
    { q: "What is 25% of 80?", choices: ["15", "20", "25"], ans: 1, why: "0.25 × 80 = 20." },
    { q: "Simplify: (-6) + 10", choices: ["4", "-4", "16"], ans: 0, why: "Adding 10 to -6 moves 10 units right to 4." }
  ],
  sci7: [
    { q: "Which state of matter has a definite volume but takes the shape of its container?", choices: ["Solid", "Liquid", "Gas"], ans: 1, why: "Liquids keep volume but flow to fit their container." },
    { q: "What is the first step in a scientific investigation?", choices: ["Identify the problem", "Record final graphs"], ans: 0, why: "Every investigation starts with a clear question or problem." }
  ],
  ap7: [
    { q: "Aling kontinente matatagpuan ang Pilipinas?", choices: ["Europa", "Asya", "Aprika"], ans: 1, why: "Ang Pilipinas ay nasa Timog-Silangang Asya." },
    { q: "Ano ang pangunahing pakinabang ng kapuluan sa kalakalan noon?", choices: ["Mga daungan at rutang pandagat", "Kawalan ng ulan"], ans: 0, why: "Napapadali ng baybayin ang palitan ng produkto." }
  ],
  mapeh7: [
    { q: "Which activity builds cardiorespiratory endurance?", choices: ["Brisk walking", "Sleeping"], ans: 0, why: "Sustained movement raises heart rate safely." },
    { q: "In music, what does 'tempo' measure?", choices: ["Speed of the beat", "Color of ink"], ans: 0, why: "Tempo is how fast or slow a piece plays." }
  ],
  tle7: [
    { q: "Why should you unplug a tool before changing blades or bits?", choices: ["Prevent accidental startup", "Save ink"], ans: 0, why: "Disconnecting power prevents injury." },
    { q: "Which practice keeps passwords safer?", choices: ["Using a unique passphrase", "Sharing on chat"], ans: 0, why: "Unique passphrases reduce account takeover risk." }
  ],
  esp7: [
    { q: "You spot a classmate's lost ID. Best action?", choices: ["Return it to Adviser/Guidance", "Ignore it"], ans: 0, why: "Honesty and stewardship protect peers' records." },
    { q: "What helps resolve a group-project disagreement fairly?", choices: ["Active listening & clear roles", "Leaving the group"], ans: 0, why: "Shared criteria keep teamwork constructive." }
  ],
  auto12: [
    { q: "What does the 'B' in BLOWBAGETS remind you to check first?", choices: ["Battery", "Bluetooth"], ans: 0, why: "Battery terminals, charge, and cables are essential before starting." },
    { q: "On wet asphalt, what should you do compared to dry roads?", choices: ["Increase following distance", "Tailgate to draft"], ans: 0, why: "Stopping distances grow when traction drops." }
  ]
};