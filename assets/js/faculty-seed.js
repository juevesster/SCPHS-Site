
// faculty-seed.js — Corrected: matches actual schedule data in Firestore
export const MASTER_FACULTY_SEED = [
  // --- JHS CLASS ADVISERS (13) ---
  { fullName: "Joan B. Dayag", position: "Teacher III", roleTier: "ADVISER", advisedSection: "Grade 7 Diamond", levelScope: "JHS/SHS", specializations: ["MAPEH", "CPAR"] },
  { fullName: "Joela P. Lunag", position: "Teacher I", roleTier: "ADVISER", advisedSection: "Grade 7 Emerald", levelScope: "JHS/SHS", specializations: ["Mathematics", "General Mathematics"] },
  { fullName: "Glyzle M. Anquiliano", position: "Teacher I", roleTier: "ADVISER", advisedSection: "Grade 7 Ivory", levelScope: "JHS/SHS", specializations: ["Science", "General Physics 1", "General Physics 2", "Physical Science"] },
  { fullName: "Risa M. Himson", position: "Teacher III", roleTier: "ADVISER", advisedSection: "Grade 8 Amethyst", levelScope: "JHS/SHS", specializations: ["Social Studies", "Araling Panlipunan"] },
  { fullName: "Margeline M. Selmo", position: "Teacher III", roleTier: "ADVISER", advisedSection: "Grade 8 Garnet", levelScope: "JHS/SHS", specializations: ["TLE-FCS-Garments", "TLE", "MAPEH"] },
  { fullName: "Lovimer Grace I. Nening", position: "Teacher I", roleTier: "ADVISER", advisedSection: "Grade 8 Jade", levelScope: "JHS/SHS", specializations: ["English", "Mabisang Komunikasyon"] },
  { fullName: "John D. Basilang", position: "Teacher I", roleTier: "ADVISER", advisedSection: "Grade 8 Jasper", levelScope: "JHS", specializations: ["TLE-IA-EPAS", "TLE"] },
  { fullName: "Emmarie M. Dapig", position: "Teacher III", roleTier: "ADVISER", advisedSection: "Grade 9 Aquamarine", levelScope: "JHS/SHS", specializations: ["English", "Effective Communication"] },
  { fullName: "Airish J. Manuel", position: "Teacher I", roleTier: "ADVISER", advisedSection: "Grade 9 Pearl", levelScope: "JHS/SHS", specializations: ["Filipino"] },
  { fullName: "Norberta B. Jomocan", position: "Head Teacher", roleTier: "ADVISER", advisedSection: "Grade 9 Ruby", levelScope: "JHS", specializations: ["TLE", "EsP"] },
  { fullName: "Arlyn S. Paclit", position: "Teacher III", roleTier: "ADVISER", advisedSection: "Grade 10 Alexandrite", levelScope: "JHS/SHS", specializations: ["English", "Effective Communication"] },
  { fullName: "Eldiz Y. Lopez", position: "Teacher III", roleTier: "ADVISER", advisedSection: "Grade 10 Topaz", levelScope: "JHS/SHS", specializations: ["Mathematics", "General Mathematics", "ESP"] },
  { fullName: "Roselyn D. Felipe", position: "Teacher II", roleTier: "ADVISER", advisedSection: "Grade 10 Zircon", levelScope: "JHS/SHS", specializations: ["Filipino", "Mabisang Komunikasyon"] },

  // --- SHS CLASS ADVISERS (9) ---
  { fullName: "Nover D. Paclit", position: "Teacher III", roleTier: "ADVISER", advisedSection: "Grade 11-CITRINE (TechPro)", levelScope: "JHS/SHS", specializations: ["Mathematics", "General Mathematics", "HGP"] },
  { fullName: "Apple W. Velasco", position: "Teacher II", roleTier: "ADVISER", advisedSection: "Grade 11-AZURITE (ACAD)", levelScope: "JHS/SHS", specializations: ["Science", "Chemistry 1", "Chemistry 2", "HGP"] },
  { fullName: "Merly P. Pido", position: "Teacher I", roleTier: "ADVISER", advisedSection: "Grade 11-AMETRINE (ACAD & Techpro)", levelScope: "JHS/SHS", specializations: ["MAPEH", "Life and Career Skills"] },
  { fullName: "Domina A. Osorio", position: "Teacher II", roleTier: "ADVISER", advisedSection: "Grade 11-TANZANITE (ACAD & Techpro)", levelScope: "JHS/SHS", specializations: ["Mathematics", "General Mathematics", "HGP"] },
  { fullName: "Kathlyn B. Danghale", position: "Teacher II", roleTier: "ADVISER", advisedSection: "Grade 12 - AMBER (HUMSS)", levelScope: "JHS/SHS", specializations: ["Filipino", "Mabisang Komunikasyon", "CPAR"] },
  { fullName: "Miller B. Liborio", position: "Teacher II", roleTier: "ADVISER", advisedSection: "Grade 12 - ANGELITE (HUMSS)", levelScope: "SHS", specializations: ["Filipino", "Filipino sa Piling Larang", "Work Immersion", "CPAR"] },
  { fullName: "Daisy Ann C. Balasya", position: "Teacher III", roleTier: "ADVISER", advisedSection: "Grade 12 - BLUE DIAMOND (STEM)", levelScope: "SHS", specializations: ["English", "Effective Communication", "Creative Non-Fiction", "Trends", "HGP", "Work Immersion"] },
  { fullName: "Rashun Pearl A. Coyao", position: "Teacher I", roleTier: "ADVISER", advisedSection: "Grade 12 - MOONSTONE (TVL)", levelScope: "JHS/SHS", specializations: ["TLE", "Entrepreneurship", "Work Immersion", "Physical Science", "HGP"] },
  { fullName: "Efrena P. Tiago", position: "Teacher II", roleTier: "ADVISER", advisedSection: "Grade 12 - PINK DIAMOND (TVL)", levelScope: "JHS/SHS", specializations: ["TLE", "EsP", "Entrepreneurship", "CPAR", "HGP"] },

  // --- NON-ADVISERS & SPECIALISTS / ANCILLARY ---
  { fullName: "Shallon H. Pugong", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "JHS/SHS", specializations: ["TLE", "EsP"] },
  { fullName: "Arman P. Puyao", position: "Teacher / ICT Coordinator", roleTier: "HEAD_TEACHER", advisedSection: null, levelScope: "JHS/SHS", specializations: ["Mathematics", "TLE", "ICT", "Finite Math", "ARAL Program"] },
  { fullName: "Girly Fin B. Cumilang", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "JHS/SHS", specializations: ["Science", "General Science"] },
  { fullName: "Riza S. Arellano", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "JHS/SHS", specializations: ["English", "EsP", "Effective Communication"] },
  { fullName: "Merylene D. Marquez", position: "Master Teacher", roleTier: "HEAD_TEACHER", advisedSection: null, levelScope: "JHS/SHS", specializations: ["Science", "Physical Science", "EsP", "Filipino sa Piling Larang"] },
  { fullName: "Ephraim V. Carino", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "JHS/SHS", specializations: ["Social Studies", "Araling Panlipunan", "Pag-aaral ng Kasaysayan", "Phil. Politics & Gov.", "ESP"] },
  { fullName: "Norbin B. Cangsan", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "JHS/SHS", specializations: ["MAPEH", "Life and Career Skills", "HOPE"] },
  { fullName: "Tim M. Luyaman", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "JHS/SHS", specializations: ["Social Studies", "Araling Panlipunan", "Phil. Politics & Gov."] },
  { fullName: "Rodelio B. Dela Cruz", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "JHS", specializations: ["TLE"] },
  { fullName: "Wilfred C. Ligmayo", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "JHS", specializations: ["TLE"] },
  { fullName: "Shereen P. Chipo", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "JHS/SHS", specializations: ["Science", "Inquiries, Investigation, Immersion", "Physical Science", "General Chemistry 2"] },
  { fullName: "Chester C. Boliquen", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "JHS/SHS", specializations: ["Social Studies", "Pag-aaral ng Kasaysayan", "Intro to Social Sciences", "Phil. Politics & Gov.", "PG-Politics", "Driving"] },
  { fullName: "Ricardo E. Jueves Jr.", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "JHS/SHS", specializations: ["TechPro", "Automotive", "Work Immersion", "Inquiries, Investigation, Immersion", "Agri/Auto Track"] },
  { fullName: "Bilenia A. Aladog", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "JHS/SHS", specializations: ["TechPro", "Agriculture-OAP", "Entrepreneurship", "Agriculture/Auto Track", "CPAR"] },
  { fullName: "Janette C. Kindot", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "SHS", specializations: ["Inquiries, Investigation, Immersion"] },
  { fullName: "Nisan K. Binwag", position: "Teacher", roleTier: "NON_ADVISER", advisedSection: null, levelScope: "SHS", specializations: ["Science", "Physical Science"] },
];