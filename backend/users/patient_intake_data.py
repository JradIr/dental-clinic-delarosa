"""Paper-form constants for Patient Information Record."""

MEDICAL_QUESTION_KEYS = [
    "good_health",
    "under_treatment",
    "serious_illness",
    "hospitalized",
    "medications",
    "allergic_penicillin",
    "allergic_aspirin",
    "allergic_antibiotics",
    "bleeding_gums",
    "uses_aspirin",
    "uses_ibuprofen",
    "latex_allergy",
    "other_allergy",
    "pregnant",
    "nursing",
    "birth_control",
]

MEDICAL_CONDITION_KEYS = [
    "high_blood_pressure",
    "epilepsy",
    "kidney_problems",
    "asthma",
    "heart_disease",
    "heart_attack",
    "hepatitis_liver",
    "anemia",
    "tuberculosis",
    "diabetes",
    "cancer_tumors",
    "thyroid_problem",
]

DEFAULT_MEDICAL_QUESTIONNAIRE = {key: "" for key in MEDICAL_QUESTION_KEYS}
