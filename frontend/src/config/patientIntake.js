export const TOOTH_LEGEND_GROUPS = [
  {
    label: 'Condition',
    symbols: [
      ['C', 'Present tooth'],
      ['D', 'Decayed / caries'],
      ['M', 'Missing due to caries'],
      ['MO', 'Missing due to other'],
      ['MI', 'Missing congenitally'],
      ['I', 'Impacted'],
      ['Sp', 'Supernumerary tooth'],
      ['R', 'Root fragment'],
      ['U', 'Unerupted'],
    ],
  },
  {
    label: 'Restorations and prosthetics',
    symbols: [
      ['Am', 'Amalgam filling'],
      ['Co', 'Composite'],
      ['Cr', 'Crown'],
      ['JC', 'Jacket crown'],
      ['PFM', 'Porcelain fused to metal'],
      ['AB', 'Abutment'],
      ['Att', 'Attachment'],
      ['Pon', 'Pontic'],
      ['Br', 'Bridge'],
      ['In', 'Inlay'],
      ['Imp', 'Implant'],
      ['S', 'Sealants'],
      ['P', 'Temporary filling'],
      ['De', 'Denture'],
      ['Rm', 'Removable denture'],
    ],
  },
  {
    label: 'Surgery',
    symbols: [
      ['X', 'Extraction (caries)'],
      ['XO', 'Extraction (other)'],
    ],
  },
];

export const TOOTH_LEGEND = Object.fromEntries(
  TOOTH_LEGEND_GROUPS.flatMap((group) => group.symbols),
);

export const LEGEND_CODES = TOOTH_LEGEND_GROUPS.flatMap((group) =>
  group.symbols.map(([code]) => code),
);

export const PERMANENT_TEETH = {
  upper_right: ['18', '17', '16', '15', '14', '13', '12', '11'],
  upper_left: ['21', '22', '23', '24', '25', '26', '27', '28'],
  lower_left: ['38', '37', '36', '35', '34', '33', '32', '31'],
  lower_right: ['41', '42', '43', '44', '45', '46', '47', '48'],
};

export const PRIMARY_TEETH = {
  upper_right: ['55', '54', '53', '52', '51'],
  upper_left: ['61', '62', '63', '64', '65'],
  lower_left: ['75', '74', '73', '72', '71'],
  lower_right: ['81', '82', '83', '84', '85'],
};

export const MEDICAL_QUESTIONS = [
  { key: 'good_health', label: 'Are you in good health?' },
  { key: 'under_treatment', label: 'Are you under medical treatment now?' },
  { key: 'serious_illness', label: 'Have you had any serious illness or surgical operation?', detailKey: 'serious_illness_detail', detailLabel: 'If yes, what illness or operation?' },
  { key: 'hospitalized', label: 'Have you ever been hospitalized?' },
  { key: 'medications', label: 'Do you take any prescription or non-prescription medication?', detailKey: 'medications_detail', detailLabel: 'If yes, please specify' },
  { key: 'allergic_penicillin', label: 'Allergic to penicillin?' },
  { key: 'allergic_aspirin', label: 'Allergic to aspirin?' },
  { key: 'allergic_antibiotics', label: 'Allergic to antibiotics?' },
  { key: 'bleeding_gums', label: 'Bleeding gums?' },
  { key: 'uses_aspirin', label: 'Do you use aspirin?' },
  { key: 'uses_ibuprofen', label: 'Do you use ibuprofen?' },
  { key: 'latex_allergy', label: 'Latex allergy?' },
  { key: 'other_allergy', label: 'Other allergies?', detailKey: 'other_allergy_detail', detailLabel: 'Specify' },
  { key: 'pregnant', label: 'Are you pregnant?' },
  { key: 'nursing', label: 'Are you nursing?' },
  { key: 'birth_control', label: 'Are you taking birth control pills?' },
];

export const MEDICAL_CONDITIONS = [
  { key: 'high_blood_pressure', label: 'High blood pressure' },
  { key: 'epilepsy', label: 'Epilepsy' },
  { key: 'kidney_problems', label: 'Kidney problems' },
  { key: 'asthma', label: 'Asthma' },
  { key: 'heart_disease', label: 'Heart disease' },
  { key: 'heart_attack', label: 'Heart attack' },
  { key: 'hepatitis_liver', label: 'Hepatitis / liver disease' },
  { key: 'anemia', label: 'Anemia' },
  { key: 'tuberculosis', label: 'Tuberculosis' },
  { key: 'diabetes', label: 'Diabetes' },
  { key: 'cancer_tumors', label: 'Cancer / tumors' },
  { key: 'thyroid_problem', label: 'Thyroid problem' },
];

export const PERIODONTAL_OPTIONS = [
  { key: 'gingivitis', label: 'Gingivitis' },
  { key: 'early_periodontitis', label: 'Early periodontitis' },
  { key: 'moderate_periodontitis', label: 'Moderate periodontitis' },
  { key: 'advanced_periodontitis', label: 'Advanced periodontitis' },
];

export const OCCLUSION_OPTIONS = [
  { key: 'class_i', label: 'Class I (normal)' },
  { key: 'class_ii', label: 'Class II (overbite)' },
  { key: 'overjet', label: 'Overjet' },
  { key: 'overbite', label: 'Overbite' },
  { key: 'midline_deviation', label: 'Midline deviation' },
  { key: 'crossbite', label: 'Crossbite' },
];

export const APPLIANCE_OPTIONS = [
  { key: 'full_denture', label: 'Full denture' },
  { key: 'partial_denture', label: 'Partial denture' },
  { key: 'orthodontic', label: 'Orthodontic appliance' },
  { key: 'night_guard', label: 'Night guard' },
];

export const TMD_OPTIONS = [
  { key: 'clenching', label: 'Clenching' },
  { key: 'grinding', label: 'Grinding' },
  { key: 'tinnitus', label: 'Tinnitus' },
  { key: 'muscle_spasm', label: 'Muscle spasm' },
];

export const INFORMED_CONSENT_SECTIONS = [
  {
    title: 'TREATMENT TO BE DONE',
    text: 'I understand and consent to have my dental treatment done by the dentist, after the procedure, the risks & benefits & to cost have been fully explained. The treatment includes but is not limited to: Examinations, restorations, fillings, crowns, bridges, root canals, periodontal therapy, extractions and/or surgeries as deemed necessary.',
  },
  {
    title: 'DRUGS & MEDICATIONS',
    text: 'I understand that antibiotics, analgesics and other medications can cause allergic reactions like rashes, swelling, redness and anaphylactic shock.',
  },
  {
    title: 'CHANGES IN TREATMENT PLAN',
    text: 'I understand that during treatment it may be necessary to change and/or procedures be added because of conditions found while working on the teeth that could only be discovered during treatment. I give permission to do and assume responsibility to pay all charges related to those changes.',
  },
  {
    title: 'RADIOGRAPH',
    text: 'I understand that my refusal of radiographs may jeopardize my diagnosis and compromise my treatment.',
  },
  {
    title: 'REMOVAL OF TEETH',
    text: 'I understand that alternatives to tooth removal (root canal therapy, crowns or periodontal surgery etc.) & complications include but are not limited to pain, swelling, infection, bleeding and/or an exposed sinus, loss of feeling in my teeth, lips, tongue and surrounding tissues, which can be temporary or permanent. Jaw fracture, Fracturing tuberosity (if happens into of the sinus may require) further to specialist. I understand for follow-ups.',
  },
  {
    title: 'CROWNS (CAPS) & BRIDGES',
    text: 'Preparing a tooth may irritate the nerve tissues; leaving the tooth sensitive or possibly cause the nerve to become non-vital, requiring root canal treatment. I understand that sometimes i may need and treatment may need to have a crowns, caps or bridges placed. This treatment is not permanent and will eventually require replacement at a specialist.',
  },
  {
    title: 'ENDODONTICS (ROOT CANALS)',
    text: 'I understand that root canal treatment may be successful; but that is not a guarantee. Additional treatment that be necessary is complications that may occur include but are not limited to; infection, instrument separation in the root canal, sinus involvement, and perforation of the root. I understand that are additional cost.',
  },
  {
    title: 'PERIODONTAL DISEASE',
    text: 'I understand that periodontal disease is a progressive condition that can cause inflammation of the gums and bone loss. I understand this stable periodontal, condition requires in daily plaque controls (shape to follow-up visits of continue evaluation maintenance treatment.',
  },
  {
    title: 'FILLINGS',
    text: 'I understand that care must be exercised in chewing on fillings, especially during the first 24 hours in order to avoid breakage. I understand that sensitivity is a common occurrence after the fillings are placed and that is follow-up required.',
  },
  {
    title: 'DENTURES',
    text: 'I understand that wearing of dentures can be difficult. Sore spots, altered speech & difficulty to eating may occur. To ensure that proper fit & retention may be difficult to achieve due to bone loss. I understand that the entire lower denture usually feels loose. Immediate dentures may require more adjustments & relines, as the lesions heal and shrink.',
  },
];

export const INFORMED_CONSENT_CLOSING =
  'I understand that dentistry is not an exact science and therefore no dentist can properly guarantee accurate results all the time. However, the dentist consents the personally undertaken as the underwritten accepts, or any physicians which the caps, or conditions of the patient and signs crowns. I hereby order to my cause, other and inspections for any mistakes occurring from the procedure, actions, inactions to surgery disease including.';

export function emptyIntake() {
  return {
    nickname: '',
    religion: '',
    nationality: '',
    occupation: '',
    dental_insurance: '',
    office_no: '',
    parent_guardian_name: '',
    referral_source: '',
    reason_for_consultation: '',
    dental_history: '',
    previous_physician: '',
    last_dental_visit: '',
    physician_name: '',
    physician_specialty: '',
    physician_office: '',
    blood_type: '',
    medical_questionnaire: {},
    medical_conditions: [],
  };
}
