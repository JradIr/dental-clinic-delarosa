export const CLINIC_MISSION =
  'To provide quality and affordable dental services through skilled professionals, modern technology, and compassionate care. We are committed to promoting oral health, ensuring patient comfort, and building lasting relationships based on trust and integrity.';

export const CLINIC_VISION =
  'To be a private dental clinic recognised for delivering excellent, patient-centered care and creating confident, healthy smiles in the community.';

export const CLINIC_STORY = [
  'Founded in 2006, Barnabas Dental Clinic began with a clear purpose: deliver compassionate, high-quality dental care one patient at a time. From modest beginnings in Cainta, the practice has grown into a trusted private clinic built on skill, integrity, and genuine concern for every smile.',
  'Named after “Barnabas”—meaning “Son of Encouragement”—we combine professional treatment with a welcoming environment. Today we continue that promise with modern equipment, affordable care, and lasting relationships rooted in trust.',
];

export const CLINIC_CONTACT = {
  addressLine1: 'Blk 1 Lot 15 A Birmingham Springfield',
  addressLine2: 'Sub Gen Ricarte San Juan Cainta Rizal',
  phone: '09684743090',
  phoneDisplay: '0968 474 3090',
  email: 'barnabasdentalclinic@gmail.com',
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

/** Flat list kept for About / other pages */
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

/** Grouped for homepage — clearer than a long checklist */
export const SERVICE_GROUPS = [
  {
    id: 'preventive',
    title: 'Preventive',
    description: 'Keep your smile healthy with routine care.',
    items: ['Dental cleaning', 'Oral prophylaxis', 'Dental consultation', 'Pediatric dentistry'],
  },
  {
    id: 'restorative',
    title: 'Restorative',
    description: 'Repair and protect teeth that need attention.',
    items: ['Tooth extraction', 'Dental filling', 'Root canal treatment', 'Dentures'],
  },
  {
    id: 'cosmetic',
    title: 'Cosmetic & alignment',
    description: 'Enhance confidence with smile-focused care.',
    items: ['Braces / orthodontics', 'Teeth whitening'],
  },
];
