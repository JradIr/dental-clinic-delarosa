"""Tooth chart legend and numbering (FDI-style keys)."""

TOOTH_LEGEND_GROUPS = [
    (
        "Condition",
        [
            ("C", "Present tooth"),
            ("D", "Decayed / caries"),
            ("M", "Missing due to caries"),
            ("MO", "Missing due to other"),
            ("MI", "Missing congenitally"),
            ("I", "Impacted"),
            ("Sp", "Supernumerary tooth"),
            ("R", "Root fragment"),
            ("U", "Unerupted"),
        ],
    ),
    (
        "Restorations and prosthetics",
        [
            ("Am", "Amalgam filling"),
            ("Co", "Composite"),
            ("Cr", "Crown"),
            ("JC", "Jacket crown"),
            ("PFM", "Porcelain fused to metal"),
            ("AB", "Abutment"),
            ("Att", "Attachment"),
            ("Pon", "Pontic"),
            ("Br", "Bridge"),
            ("In", "Inlay"),
            ("Imp", "Implant"),
            ("S", "Sealants"),
            ("P", "Temporary filling"),
            ("De", "Denture"),
            ("Rm", "Removable denture"),
        ],
    ),
    (
        "Surgery",
        [
            ("X", "Extraction (caries)"),
            ("XO", "Extraction (other)"),
        ],
    ),
]

TOOTH_LEGEND = {
    code: name for _label, symbols in TOOTH_LEGEND_GROUPS for code, name in symbols
}

PERMANENT_TEETH = {
    "upper_right": ["18", "17", "16", "15", "14", "13", "12", "11"],
    "upper_left": ["21", "22", "23", "24", "25", "26", "27", "28"],
    "lower_left": ["38", "37", "36", "35", "34", "33", "32", "31"],
    "lower_right": ["41", "42", "43", "44", "45", "46", "47", "48"],
}

PRIMARY_TEETH = {
    "upper_right": ["55", "54", "53", "52", "51"],
    "upper_left": ["61", "62", "63", "64", "65"],
    "lower_left": ["75", "74", "73", "72", "71"],
    "lower_right": ["81", "82", "83", "84", "85"],
}

PERIODONTAL_OPTIONS = [
    "gingivitis",
    "early_periodontitis",
    "moderate_periodontitis",
    "advanced_periodontitis",
]

OCCLUSION_OPTIONS = [
    "class_i",
    "class_ii",
    "overjet",
    "overbite",
    "midline_deviation",
    "crossbite",
]

APPLIANCE_OPTIONS = [
    "full_denture",
    "partial_denture",
    "orthodontic",
    "night_guard",
]

TMD_OPTIONS = ["clenching", "grinding", "tinnitus", "muscle_spasm"]
