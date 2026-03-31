import { Feature, ExamData, Resources } from '../types';

export const features: Feature[] = [
  {
    icon: "https://img.icons8.com/color/96/000000/test-passed.png",
    title: "Mock Tests",
    desc: "Attempt full-length and sectional mock tests designed to match real exam patterns.",
    link: "/mock-tests"
  },
  {
    icon: "https://img.icons8.com/color/96/000000/globe--v1.png",
    title: "All India Live",
    desc: "Compete live with aspirants across India and see your national ranking instantly.",
    link: "/live-tests"
  },
  {
    icon: "https://img.icons8.com/color/96/000000/questions.png",
    title: "PYQs & Practice",
    desc: "Practice with a vast collection of previous year questions and topic-wise quizzes.",
    link: "/pyq"
  },
  {
    icon: "https://img.icons8.com/color/96/000000/calendar--v1.png",
    title: "Exam Calendar",
    desc: "Never miss an important date with our regularly updated exam calendar.",
    link: "/exam-calendar"
  },
  {
    icon: "https://img.icons8.com/color/96/000000/books.png",
    title: "Saved Questions",
    desc: "Access your bookmarked questions anytime for quick revision and focused practice.",
    link: "/saved-questions"
  },
  {
    icon: "https://img.icons8.com/color/96/000000/combo-chart--v1.png",
    title: "Performance Analytics",
    desc: "Track your progress, analyze strengths, and identify areas to improve.",
    link: "/analytics"
  },
];

export const resources: Resources = {
  "Government Exams & Jobs": [
    "SSC CGL", "SSC CHSL", "SSC MTS", "SSC GD", "SSC CPO",
    "RRB NTPC", "RRB Group D", "IBPS PO", "SBI PO", "NDA"
  ],
  "Previous Year Papers": [
    "SSC CGL PYQs", "SSC CHSL PYQs", "SSC MTS PYQs",
    "RRB NTPC PYQs", "RRB Group D PYQs", "NDA PYQs",
    "IBPS PO PYQs", "SBI PO PYQs", "CDS PYQs",
    "CTET PYQs"
  ],
  "Explore Exams": [
    "SSC CGL", "SSC CHSL", "SSC MTS", "RRB NTPC", "RRB Group D", "RRB ALP"
  ],
};

export const examData: ExamData = {
  "SSC Exams": [
    { name: "SSC CGL (Combined Graduate Level)", icon: "https://img.icons8.com/color/48/000000/contract-job.png", link: "/exam-categories/ssc/cgl" },
    { name: "SSC CHSL (10+2)", icon: "https://img.icons8.com/color/48/000000/contract-job.png", link: "/exam-categories/ssc/chsl" },
    { name: "SSC MTS", icon: "https://img.icons8.com/color/48/000000/contract-job.png", link: "/exam-categories/ssc/mts" },
    { name: "SSC GD Constable", icon: "https://img.icons8.com/color/48/000000/police-badge.png", link: "/exam-categories/ssc/gd" },
    { name: "SSC CPO (Delhi Police, CAPF)", icon: "https://img.icons8.com/color/48/000000/police-badge.png", link: "/exam-categories/ssc/cpo" },
    { name: "SSC JE (Junior Engineer)", icon: "https://img.icons8.com/color/48/000000/engineering.png", link: "/exam-categories/ssc/je" },
  ],
  "Railways (RRB)": [
    { name: "RRB NTPC", icon: "https://img.icons8.com/color/48/000000/train.png", link: "/exam-categories/railways/ntpc" },
    { name: "RRB Group D", icon: "https://img.icons8.com/color/48/000000/train.png", link: "/exam-categories/railways/group-d" },
    { name: "RRB JE", icon: "https://img.icons8.com/color/48/000000/engineering.png", link: "/exam-categories/railways/je" },
  ],
  "Banking": [
    { name: "IBPS PO / Clerk", icon: "https://img.icons8.com/color/48/000000/bank.png", link: "/exam-categories/banking/ibps" },
    { name: "SBI PO / Clerk", icon: "https://img.icons8.com/color/48/000000/bank.png", link: "/exam-categories/banking/sbi" },
    { name: "RBI Assistant", icon: "https://img.icons8.com/color/48/000000/bank.png", link: "/exam-categories/banking/rbi" },
    { name: "IBPS RRB (Officer & Assistant)", icon: "https://img.icons8.com/color/48/000000/bank.png", link: "/exam-categories/banking/rrb" },
  ],
  "Defence": [
    { name: "Agniveer (Army/Navy/Airforce)", icon: "https://img.icons8.com/color/48/000000/soldier.png", link: "/exam-categories/defence/agniveer" },
    { name: "NDA", icon: "https://img.icons8.com/color/48/000000/military-helmet.png", link: "/exam-categories/defence/nda" },
    { name: "CDS", icon: "https://img.icons8.com/color/48/000000/army-star.png", link: "/exam-categories/defence/cds" },
    { name: "AFCAT", icon: "https://img.icons8.com/color/48/000000/airport.png", link: "/exam-categories/defence/afcat" },
  ],
  "Teaching": [
    { name: "CTET (Central Teacher Eligibility Test)", icon: "https://img.icons8.com/color/48/000000/classroom.png", link: "/exam-categories/teaching/ctet" },
    { name: "UPTET / Other State TETs", icon: "https://img.icons8.com/color/48/000000/classroom.png", link: "/exam-categories/teaching/tet" },
    { name: "Super TET", icon: "https://img.icons8.com/color/48/000000/classroom.png", link: "/exam-categories/teaching/super-tet" },
  ],
  "UPSC": [
    { name: "IAS Exam", icon: "https://img.icons8.com/color/48/000000/india.png", link: "/exam-categories/upsc/ias" },
    { name: "IES", icon: "https://img.icons8.com/color/48/000000/india.png", link: "/exam-categories/upsc/ies" },
    { name: "CMS", icon: "https://img.icons8.com/color/48/000000/india.png", link: "/exam-categories/upsc/cms" },
    { name: "EPFO", icon: "https://img.icons8.com/color/48/000000/india.png", link: "/exam-categories/upsc/epfo" },
    { name: "CAPF", icon: "https://img.icons8.com/color/48/000000/india.png", link: "/exam-categories/upsc/capf" },
    { name: "Geo Scientist", icon: "https://img.icons8.com/color/48/000000/india.png", link: "/exam-categories/upsc/geo-scientist" },
    { name: "IES", icon: "https://img.icons8.com/color/48/000000/india.png", link: "/exam-categories/upsc/ies" },
    { name: "IFoS", icon: "https://img.icons8.com/color/48/000000/india.png", link: "/exam-categories/upsc/ifos" },
  ],
  "State-Level PSC Exams": [
    { name: "UPPSC / BPSC / MPPSC / RPSC / WBPSC / etc.", icon: "https://img.icons8.com/color/48/000000/india.png", link: "/exam-categories/psc/state-psc" },
    { name: "Subordinate Services (Lower PCS)", icon: "https://img.icons8.com/color/48/000000/india.png", link: "/exam-categories/psc/lower-pcs" },
  ],
  "Police Recruitment": [
    { name: "UP Police (SI/Constable)", icon: "https://img.icons8.com/color/48/000000/police-badge.png", link: "/exam-categories/police/up-police" },
    { name: "Delhi Police Constable", icon: "https://img.icons8.com/color/48/000000/police-badge.png", link: "/exam-categories/police/delhi-police" },
    { name: "State-wise Police Exams", icon: "https://img.icons8.com/color/48/000000/police-badge.png", link: "/exam-categories/police/state-police" },
  ],
  "Other State Govt. Jobs": [
    { name: "Patwari / Lekhpal", icon: "https://img.icons8.com/color/48/000000/contract-job.png", link: "/exam-categories/state/patwari" },
    { name: "VDO / Gram Panchayat Adhikari", icon: "https://img.icons8.com/color/48/000000/contract-job.png", link: "/exam-categories/state/vdo" },
    { name: "Junior Assistant / Clerk posts", icon: "https://img.icons8.com/color/48/000000/contract-job.png", link: "/exam-categories/state/clerk" },
    { name: "State-Level Group C/D Exams", icon: "https://img.icons8.com/color/48/000000/contract-job.png", link: "/exam-categories/state/group-cd" },
  ],
  "Insurance Exams": [
    { name: "LIC AAO / ADO", icon: "https://img.icons8.com/color/48/000000/insurance.png", link: "/exam-categories/insurance/lic" },
    { name: "NIACL AO / Assistant", icon: "https://img.icons8.com/color/48/000000/insurance.png", link: "/exam-categories/insurance/niacl" },
  ],
  "High Court & Judiciary Exams": [
    { name: "District Court Clerk / Steno / Group C", icon: "https://img.icons8.com/color/48/000000/law.png", link: "/exam-categories/judiciary/court-clerk" },
    { name: "Judicial Services (for Law grads)", icon: "https://img.icons8.com/color/48/000000/law.png", link: "/exam-categories/judiciary/judicial-services" },
  ],
  "Entrance Exams for Govt Colleges": [
    { name: "CUET (UG/PG)", icon: "https://img.icons8.com/color/48/000000/university.png", link: "/exam-categories/entrance/cuet" },
    { name: "Polytechnic Entrance (JEECUP etc.)", icon: "https://img.icons8.com/color/48/000000/university.png", link: "/exam-categories/entrance/polytechnic" },
    { name: "ITI Entrance", icon: "https://img.icons8.com/color/48/000000/university.png", link: "/exam-categories/entrance/iti" },
  ],
};

export const examCategories = [
  "SSC Exams",
  "Railways (RRB)",
  "Banking",
  "Defence",
  "Teaching",
  "UPSC",
  "State-Level PSC Exams",
  "Police Recruitment",
  "Other State Govt. Jobs",
  "Insurance Exams",
  "High Court & Judiciary Exams",
  "Entrance Exams for Govt Colleges"
];

export const shortExamName = (name: string): string => {
  const mappings: { [key: string]: string } = {
    "SSC CGL": "SSC CGL",
    "SSC CHSL": "SSC CHSL",
    "SSC MTS": "SSC MTS",
    "SSC GD Constable": "SSC GD Constable",
    "SSC CPO": "SSC CPO",
    "SSC JE": "SSC JE",
    "RRB NTPC": "RRB NTPC",
    "RRB Group D": "RRB Group D",
    "RRB JE": "RRB JE",
    "IBPS PO": "IBPS PO",
    "IBPS Clerk": "IBPS Clerk",
    "SBI PO": "SBI PO",
    "SBI Clerk": "SBI Clerk",
    "RBI Assistant": "RBI Assistant",
    "Agniveer": "Agniveer",
    "NDA": "NDA",
    "CDS": "CDS",
    "AFCAT": "AFCAT",
    "CTET": "CTET",
    "UPTET": "UPTET",
    "Super TET": "Super TET",
    "IAS": "IAS",
    "UPSC": "UPSC",
    "IES": "IES",
    "CMS": "CMS",
    "EPFO": "EPFO",
    "CAPF": "CAPF",
    "Geo Scientist": "Geo Scientist",
    "IFoS": "IFoS",
    "UPPSC": "UPPSC",
    "BPSC": "BPSC",
    "MPPSC": "MPPSC",
    "RPSC": "RPSC",
    "WBPSC": "WBPSC",
    "Subordinate Services": "Lower PCS",
    "UP Police": "UP Police",
    "Delhi Police": "Delhi Police",
    "Patwari": "Patwari",
    "VDO": "VDO",
    "Junior Assistant": "Jr. Assistant",
    "LIC AAO": "LIC AAO",
    "NIACL AO": "NIACL AO",
    "District Court": "Court Clerk",
    "Judicial Services": "Judicial Services",
    "CUET": "CUET",
    "Polytechnic": "Polytechnic",
    "ITI": "ITI",
  };

  for (const [key, value] of Object.entries(mappings)) {
    if (name.includes(key)) return value;
  }

  return name.split(" ")[0];
};

// Mapping of exam slugs to their short and full names
// shortName: displayed in dropdowns, menus
// fullName: displayed in tooltips, subtitles, detail pages
export interface ExamNameMapping {
  shortName: string;
  fullName: string;
}

export const examNameMappings: Record<string, ExamNameMapping> = {
  // SSC Exams
  'cgl': { shortName: 'SSC CGL', fullName: 'Combined Graduate Level' },
  'chsl': { shortName: 'SSC CHSL', fullName: 'Combined Higher Secondary Level' },
  'mts': { shortName: 'SSC MTS', fullName: 'Multi Tasking Staff' },
  'gd': { shortName: 'SSC GD', fullName: 'Constable (GD)' },
  'cpo': { shortName: 'SSC CPO', fullName: 'Central Police Organization' },
  'je': { shortName: 'SSC JE', fullName: 'Junior Engineer' },
  'stenographer': { shortName: 'SSC STENO', fullName: 'Stenographer' },
  'selection-post': { shortName: 'SELECTION POST', fullName: 'Selection Post' },
  'ssc-cgl': { shortName: 'SSC CGL', fullName: 'Combined Graduate Level' },
  'ssc-chsl': { shortName: 'SSC CHSL', fullName: 'Combined Higher Secondary Level' },
  'ssc-mts': { shortName: 'SSC MTS', fullName: 'Multi Tasking Staff' },
  'ssc-gd': { shortName: 'SSC GD', fullName: 'Constable (GD)' },
  'ssc-cpo': { shortName: 'SSC CPO', fullName: 'Central Police Organization' },
  'ssc-je': { shortName: 'SSC JE', fullName: 'Junior Engineer' },
  'ssc-stenographer': { shortName: 'SSC STENO', fullName: 'Stenographer' },

  // Railways (RRB) - with all slug variants
  'ntpc': { shortName: 'RRB NTPC', fullName: 'Non-Technical Popular Categories' },
  'group-d': { shortName: 'RRB GROUP D', fullName: 'Group D' },
  'alp': { shortName: 'RRB ALP', fullName: 'Assistant Loco Pilot' },
  'rrb-je': { shortName: 'RRB JE', fullName: 'Junior Engineer' },
  'rrb-ntpc': { shortName: 'RRB NTPC', fullName: 'Non-Technical Popular Categories' },
  'rrb-group-d': { shortName: 'RRB GROUP D', fullName: 'Group D' },
  'rrb-alp': { shortName: 'RRB ALP', fullName: 'Assistant Loco Pilot' },
  'rrb-asm': { shortName: 'RRB ASM', fullName: 'Assistant Station Master' },
  'asm': { shortName: 'RRB ASM', fullName: 'Assistant Station Master' },
  'rrb-tc': { shortName: 'RRB TC', fullName: 'Ticket Collector' },
  'tc': { shortName: 'RRB TC', fullName: 'Ticket Collector' },
  'rrb-rpf': { shortName: 'RRB RPF', fullName: 'Railway Protection Force' },
  'rpf': { shortName: 'RRB RPF', fullName: 'Railway Protection Force' },

  // Banking - with all slug variants
  'ibps-po': { shortName: 'IBPS PO', fullName: 'Institute of Banking Personnel Selection - Probationary Officer' },
  'ibps-clerk': { shortName: 'IBPS CLERK', fullName: 'Institute of Banking Personnel Selection - Clerk' },
  'sbi-po': { shortName: 'SBI PO', fullName: 'State Bank of India - Probationary Officer' },
  'sbi-clerk': { shortName: 'SBI CLERK', fullName: 'State Bank of India - Clerk' },
  'rbi': { shortName: 'RBI GRADE B', fullName: 'Reserve Bank of India - Grade B' },
  'rbi-grade-b': { shortName: 'RBI GRADE B', fullName: 'Reserve Bank of India - Grade B' },
  'rbi-assistant': { shortName: 'RBI ASSISTANT', fullName: 'Reserve Bank of India - Assistant' },
  'rrb': { shortName: 'IBPS RRB', fullName: 'Institute of Banking Personnel Selection - Regional Rural Banks' },
  'ibps-rrb': { shortName: 'IBPS RRB', fullName: 'Institute of Banking Personnel Selection - Regional Rural Banks' },

  // Defence
  'nda': { shortName: 'NDA', fullName: 'National Defence Academy' },
  'cds': { shortName: 'CDS', fullName: 'Combined Defence Services' },
  'afcat': { shortName: 'AFCAT', fullName: 'Air Force Common Admission Test' },
  'agniveer': { shortName: 'AGNIVEER', fullName: 'Agniveer' },

  // Teaching
  'ctet': { shortName: 'CTET', fullName: 'Central Teacher Eligibility Test' },
  'kvs': { shortName: 'KVS', fullName: 'Kendriya Vidyalaya Sangathan' },
  'dsssb': { shortName: 'DSSSB', fullName: 'Delhi Subordinate Services Selection Board' },
  'uptet': { shortName: 'UPTET', fullName: 'Uttar Pradesh Teacher Eligibility Test' },
  'super-tet': { shortName: 'SUPER TET', fullName: 'Super Teacher Eligibility Test' },

  // UPSC
  'cse': { shortName: 'UPSC CSE', fullName: 'Civil Services Examination' },
  'upsc-cds': { shortName: 'UPSC CDS', fullName: 'Combined Defence Services' },
  'ias': { shortName: 'IAS', fullName: 'Indian Administrative Service' },
  'ies': { shortName: 'IES', fullName: 'Indian Engineering Service' },
  'cms': { shortName: 'CMS', fullName: 'Combined Medical Services' },
  'epfo': { shortName: 'EPFO', fullName: 'Employees Provident Fund Organisation' },
  'capf': { shortName: 'CAPF', fullName: 'Central Armed Police Forces' },

  // State PSC
  'bpsc': { shortName: 'BPSC', fullName: 'Bihar Public Service Commission' },
  'uppsc': { shortName: 'UPPSC', fullName: 'Uttar Pradesh Public Service Commission' },
  'mpsc': { shortName: 'MPSC', fullName: 'Maharashtra Public Service Commission' },
  'rpsc': { shortName: 'RPSC', fullName: 'Rajasthan Public Service Commission' },
  'wbpsc': { shortName: 'WBPSC', fullName: 'West Bengal Public Service Commission' },

  // Police
  'delhi': { shortName: 'DELHI POLICE', fullName: 'Delhi Police' },
  'delhi-police': { shortName: 'DELHI POLICE', fullName: 'Delhi Police' },
  'up': { shortName: 'UP POLICE', fullName: 'Uttar Pradesh Police' },
  'up-police': { shortName: 'UP POLICE', fullName: 'Uttar Pradesh Police' },
};

// Common abbreviations that should be fully uppercase
const uppercaseAbbreviations = [
  'rrb', 'ssc', 'ibps', 'sbi', 'rbi', 'nda', 'cds', 'afcat', 'ctet', 'kvs',
  'dsssb', 'uptet', 'tet', 'upsc', 'cse', 'ias', 'ies', 'cms', 'epfo', 'capf',
  'bpsc', 'uppsc', 'mpsc', 'rpsc', 'wbpsc', 'ntpc', 'alp', 'asm', 'tc', 'je',
  'rpf', 'po', 'cgl', 'chsl', 'mts', 'gd', 'cpo'
];

// Helper function to get display name for an exam
export const getExamDisplayName = (slug: string, categorySlug?: string): { shortName: string; fullName: string } => {
  const mapping = examNameMappings[slug];
  if (mapping) {
    return mapping;
  }

  // Fallback: capitalize the slug with proper uppercase for abbreviations
  const fallbackName = slug
    .split('-')
    .map(word => {
      // Check if this word is a known abbreviation that should be uppercase
      if (uppercaseAbbreviations.includes(word.toLowerCase())) {
        return word.toUpperCase();
      }
      // Otherwise, capitalize first letter
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');

  return { shortName: fallbackName.toUpperCase(), fullName: fallbackName };
};

// Helper function to convert API exam name to short display name
export const toShortExamName = (name: string, slug: string): string => {
  const mapping = examNameMappings[slug];
  if (mapping) {
    return mapping.shortName;
  }
  // Fallback to original name if not mapped
  return name;
}; 
