export const CLINIC_MISSION =
  'To provide quality and affordable dental services through skilled professionals, modern technology, and compassionate care. We are committed to promoting oral health, ensuring patient comfort, and building lasting relationships based on trust and integrity.';

export const CLINIC_VISION =
  'To be a private dental clinic recognised for delivering excellent, patient-centered care and creating confident, healthy smiles in the community.';

export const CLINIC_STORY = [
  'Founded in 2006, Barnabas Dental Clinic began with a clear purpose: deliver compassionate, high-quality dental care one patient at a time. From modest beginnings in Cainta, the practice has grown into a trusted private clinic built on skill, integrity, and genuine concern for every smile.',
  'Named after “Barnabas”—meaning “Son of Encouragement”—we combine professional treatment with a welcoming environment. Today we continue that promise with modern equipment, affordable care, and lasting relationships rooted in trust.',
];

/** Homepage — short, warm, no stock-photo dependency */
export const HOME_COPY = {
  heroTitle: 'Gentle care for every smile',
  heroLead: 'We listen first. Then we help — with kindness and skill.',
  promiseLine: 'Barnabas means encouragement. That is how we care for you.',
  servicesTitle: 'How we help',
  visitTitle: 'Visit us in Cainta',
  faqTitle: 'FAQ',
  feedbackTitle: 'Share your feedback',
  feedbackLead: 'We read every note. Tell us how we can care for you better.',
};

/**
 * Capstone Beta Testing — Patient Feedback Survey Configuration
 * When starting beta testing, you can paste your Google Form / Microsoft Form URL into `formUrl`.
 * Setting `enabled: false` will cleanly hide the card once beta testing concludes.
 */
export const BETA_FEEDBACK_CONFIG = {
  enabled: true,
  badge: 'Capstone Beta Testing',
  badgePill: 'Patient Evaluation Survey',
  title: 'Help Us Improve Your Clinic Experience',
  description:
    'We are currently beta testing the Barnabas Dental Clinic portal for our capstone research. Your honest feedback on ease of appointment booking, features, and overall usability is invaluable to us!',
  buttonText: 'Answer Beta Feedback Form',
  helperText: 'Takes ~2-3 minutes to complete • Responses are anonymous and confidential',
  /**
   * REPLACE THIS WITH YOUR ACTUAL GOOGLE FORM / MICROSOFT FORM LINK:
   * e.g., 'https://forms.gle/your-form-id' or 'https://docs.google.com/forms/d/e/.../viewform'
   */
  formUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSeYj1CJXen__lZPc82o1eZo862T3jkl7cnFi8tpTggSJdFYHg/viewform',
};

/** Homepage FAQ cards */
export const HOME_FAQS = [
  {
    question: 'What are your clinic hours?',
    answer: 'We are open Monday to Saturday, 9 AM to 6 PM, with lunch from 12 PM to 1 PM.',
  },
  {
    question: 'Can I book online?',
    answer: 'Yes. Create a patient account to book visits, see your schedule, and follow billing online.',
  },
  {
    question: 'How long has the clinic been here?',
    answer: 'Barnabas Dental Clinic has been caring for patients in Cainta since 2006.',
  },
  {
    question: 'Do you see children?',
    answer: 'Yes. We offer gentle pediatric visits for first checkups and growing smiles.',
  },
  {
    question: 'Do you have X-ray in the clinic?',
    answer: 'Yes. We have periapical X-ray on site, so answers can stay in one visit when we can.',
  },
  {
    question: 'Do you accept walk-ins?',
    answer: 'When a slot opens, yes. Call ahead if you are able so we can fit you in.',
  },
  {
    question: 'Why the name Barnabas?',
    answer: 'Barnabas means “son of encouragement.” That is still how we care for every patient.',
  },
  {
    question: 'Will treatment be explained first?',
    answer: 'Always. We share a clear plan before we begin — no rush, and no surprise steps.',
  },
];

export const CLINIC_CONTACT = {
  addressLine1: 'Blk 1 Lot 15 A Birmingham Springfield',
  addressLine2: 'Sub Gen Ricarte San Juan Cainta Rizal',
  phone: '09684743090',
  phoneDisplay: '0968 474 3090',
  email: 'barnabasdentalc@gmail.com',
};

/** Social media links displayed in the footer sections */
export const CLINIC_SOCIAL_LINKS = {
  facebook: 'https://www.facebook.com/profile.php?id=61557321902695',
  instagram: 'https://www.instagram.com/',
  youtube: 'https://www.youtube.com/',
  tiktok: 'https://www.tiktok.com/',
};

export const CLINIC_HOURS = {
  days: 'Monday – Saturday',
  open: '9:00 AM',
  close: '6:00 PM',
  lunch: '12:00 PM – 1:00 PM',
};

export const CLINIC_ANNOUNCEMENTS = [
  {
    id: 1,
    title: 'Welcome to our online patient portal',
    body: 'Register an account to book appointments, view your schedule, and manage billing online.',
    date: '2026-06-01',
  },
  {
    id: 2,
    title: 'Clinic hours reminder',
    body: 'We are open Monday through Saturday, 9 AM to 6 PM, with lunch from 12 PM to 1 PM.',
    date: '2026-06-15',
  },
];

export const DENTAL_SERVICES = [
  'Dental cleaning',
  'Oral prophylaxis',
  'Dental consultation',
  'Tooth extraction',
  'Dental filling',
  'Braces / orthodontics',
  'Root canal treatment',
  'Teeth whitening',
  'Dentures',
  'Pediatric dentistry',
];

export const SERVICE_DESCRIPTIONS = {
  'Dental cleaning':
    'A gentle clean that removes plaque and leaves the mouth feeling fresh.',
  'Oral prophylaxis':
    'A preventive cleaning that helps keep teeth and gums healthy.',
  'Dental consultation':
    'A visit to talk through what you feel and decide the next step.',
  'Pediatric dentistry': 'Checkups and gentle care planned for children.',
  'Tooth extraction':
    'Removal of a tooth that cannot be saved, with the steps explained first.',
  'Dental filling':
    'Repair for a cavity or a small chip so the tooth can keep working.',
  'Root canal treatment': 'Care for an infected tooth so it can stay in place.',
  Dentures: 'A removable set made to replace missing teeth.',
  'Braces / orthodontics':
    'A plan that guides teeth into a healthier position over time.',
  'Teeth whitening':
    'A whitening option chosen after the dentist looks at the teeth.',
};

/** Homepage pillars — title + one short line only */
export const SERVICE_PILLARS = [
  {
    id: 'preventive',
    title: 'Stay healthy',
    line: 'Cleanings and checkups that keep problems small.',
  },
  {
    id: 'restorative',
    title: 'Feel better',
    line: 'Clear, careful treatment when something hurts.',
  },
  {
    id: 'cosmetic',
    title: 'Smile brighter',
    line: 'Options that help you feel confident again.',
  },
];

/** Full grouped list for About page */
export const SERVICE_GROUPS = [
  {
    id: 'preventive',
    title: 'Stay healthy',
    description: 'Gentle checkups and cleanings that keep small concerns from becoming big worries.',
    items: ['Dental cleaning', 'Oral prophylaxis', 'Dental consultation', 'Pediatric dentistry'],
  },
  {
    id: 'restorative',
    title: 'Feel better',
    description: 'Thoughtful treatment when something hurts or needs repair — explained clearly first.',
    items: ['Tooth extraction', 'Dental filling', 'Root canal treatment', 'Dentures'],
  },
  {
    id: 'cosmetic',
    title: 'Smile with confidence',
    description: 'Care that helps you feel proud of your smile again.',
    items: ['Braces / orthodontics', 'Teeth whitening'],
  },
];
