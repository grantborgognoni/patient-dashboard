"""Source lists for the synthetic seed data. Nothing here describes a real person."""

from dataclasses import dataclass

FIRST_NAMES = [
    "Aaliyah", "Adrian", "Aisha", "Alejandro", "Amara", "Andre", "Anika", "Arjun", "Beatriz",
    "Benjamin", "Camila", "Carlos", "Chloe", "Daniel", "Darius", "Elena", "Eli", "Emma", "Ethan",
    "Fatima", "Gabriel", "Grace", "Hannah", "Hiroshi", "Imani", "Isaac", "Isabella", "Jamal",
    "Jasmine", "Javier", "Julia", "Kenji", "Keisha", "Kwame", "Layla", "Leo", "Liam", "Lucia",
    "Malik", "Maria", "Mateo", "Mei", "Naomi", "Nathan", "Nia", "Noah", "Olivia", "Omar",
    "Priya", "Rafael", "Rosa", "Samuel", "Sofia", "Tariq", "Thomas", "Valentina", "Victor",
    "Wei", "Yusuf", "Zoe",
]  # fmt: skip

LAST_NAMES = [
    "Abdi", "Adeyemi", "Alvarez", "Anderson", "Bailey", "Banerjee", "Bennett", "Brooks",
    "Castillo", "Chen", "Clarke", "Cohen", "Cruz", "Davis", "Diaz", "Edwards", "Evans",
    "Fernandez", "Foster", "Garcia", "Gupta", "Hall", "Haddad", "Hernandez", "Hughes", "Ibrahim",
    "Jackson", "Johnson", "Kim", "Kowalski", "Lee", "Lopez", "Martin", "Mensah", "Morales",
    "Murphy", "Nakamura", "Nguyen", "O'Brien", "Okafor", "Patel", "Perez", "Ramirez", "Reyes",
    "Rivera", "Robinson", "Rossi", "Sanchez", "Schmidt", "Singh", "Suzuki", "Tanaka", "Taylor",
    "Thompson", "Torres", "Walker", "Williams", "Wilson", "Yilmaz", "Zhang",
]  # fmt: skip

STREETS = [
    "Maple Street", "Oak Avenue", "Cedar Lane", "Elm Street", "Washington Avenue", "Park Road",
    "Highland Drive", "Lakeview Terrace", "Church Street", "Willow Court", "Madison Avenue",
    "Sunset Boulevard", "River Road", "Chestnut Street", "Franklin Avenue",
]  # fmt: skip

# (city, state, ZIP prefix, area code)
CITIES = [
    ("Memphis", "TN", "381", "901"),
    ("Nashville", "TN", "372", "615"),
    ("Atlanta", "GA", "303", "404"),
    ("Chicago", "IL", "606", "312"),
    ("Brooklyn", "NY", "112", "718"),
    ("Queens", "NY", "113", "718"),
    ("Austin", "TX", "787", "512"),
    ("Denver", "CO", "802", "303"),
    ("Seattle", "WA", "981", "206"),
    ("Boston", "MA", "021", "617"),
]

# Rough population frequencies, so the seeded mix looks plausible.
BLOOD_TYPE_WEIGHTS = {
    "O+": 37, "A+": 36, "B+": 9, "AB+": 3, "O-": 7, "A-": 6, "B-": 2, "AB-": 1,
}  # fmt: skip

ALLERGIES = [
    "Penicillin", "Sulfa drugs", "Latex", "Peanuts", "Shellfish", "Aspirin", "Codeine",
    "Iodinated contrast", "Bee stings", "Eggs", "Amoxicillin", "Ibuprofen",
]  # fmt: skip


@dataclass(frozen=True)
class Condition:
    name: str
    min_age: int
    max_age: int
    # In date order: the first visit, a follow-up, then the most recent visit.
    notes: tuple[str, str, str]
    # Used as the latest note for a patient with critical status.
    urgent_note: str


CONDITIONS = [
    Condition(
        "Hypertension", 30, 110,
        (
            "Blood pressure 152/94 at intake, confirmed on repeat. Started lisinopril 10 mg "
            "daily and reviewed sodium reduction. Recheck in 4 weeks.",
            "Follow-up for hypertension. Home readings average 138/86. Tolerating lisinopril "
            "with no cough or dizziness. Continue the current dose.",
            "Blood pressure 128/80 today. Patient walks 30 minutes most days. Continue "
            "lisinopril 10 mg. Annual labs ordered.",
        ),
        "Blood pressure 188/112 with a headache and blurred vision. No chest pain. Sent to "
        "the emergency department for evaluation of hypertensive urgency.",
    ),
    Condition(
        "Type 2 diabetes", 25, 110,
        (
            "New diagnosis of type 2 diabetes with an A1c of 8.4%. Started metformin 500 mg "
            "twice daily. Referred to diabetes education and ordered a retinal exam.",
            "A1c down to 7.6% after three months. Mild stomach upset with metformin has "
            "resolved. Foot exam normal. Increased metformin to 1000 mg twice daily.",
            "A1c 6.9%. Patient checks fasting glucose most mornings, with readings from 105 to "
            "130. Continue metformin. Recheck A1c in 6 months.",
        ),
        "Fasting glucose readings above 350 for three days with increased thirst and "
        "urination. Ketones negative in clinic. Started basal insulin and scheduled a "
        "follow-up call in 48 hours.",
    ),
    Condition(
        "Asthma", 4, 110,
        (
            "Wheezing and night-time cough twice a week. Spirometry shows reversible "
            "obstruction. Started a low-dose inhaled corticosteroid and reviewed inhaler "
            "technique.",
            "Symptoms improved. Uses the rescue inhaler about once a week. No night-time "
            "waking. Continue the controller inhaler.",
            "Well controlled. No rescue inhaler use in the past month. Updated the asthma "
            "action plan and gave the flu vaccine.",
        ),
        "Asthma flare with shortness of breath at rest and oxygen saturation of 91%. Gave a "
        "nebulizer treatment and oral steroids in clinic. Saturation improved to 95%. "
        "Recheck tomorrow.",
    ),
    Condition(
        "Hyperlipidemia", 30, 110,
        (
            "Lipid panel shows LDL of 172. Ten-year cardiovascular risk is 11%. Discussed "
            "diet and started atorvastatin 20 mg.",
            "LDL 118 on atorvastatin. No muscle aches. Liver enzymes normal. Continue the "
            "current dose.",
            "LDL 96. Patient has cut back on fried food and lost 3 kg. Continue atorvastatin "
            "and recheck lipids in one year.",
        ),
        "Chest pressure on exertion over the past week, relieved by rest. ECG shows no "
        "acute changes. Urgent cardiology referral placed and aspirin started.",
    ),
    Condition(
        "Migraine", 12, 70,
        (
            "Throbbing one-sided headaches with nausea, about four a month. Neurologic exam "
            "normal. Started sumatriptan as needed and a headache diary.",
            "Diary shows a link to skipped meals and poor sleep. Sumatriptan works within an "
            "hour. Headaches down to two a month.",
            "One mild migraine in the past six weeks. Patient keeps a regular sleep schedule. "
            "Continue sumatriptan as needed.",
        ),
        "Worst headache of the patient's life with sudden onset and neck stiffness. This is "
        "unlike the usual migraines. Sent to the emergency department for imaging.",
    ),
    Condition(
        "Generalized anxiety disorder", 16, 90,
        (
            "Constant worry and trouble sleeping for six months. GAD-7 score of 15. Started "
            "sertraline 50 mg and referred to therapy.",
            "GAD-7 down to 9. Sleeping about six hours a night. Attending weekly therapy. "
            "Continue sertraline.",
            "GAD-7 score of 5. Patient reports feeling more like themselves and has returned "
            "to exercise. Continue the current plan.",
        ),
        "Patient reports panic attacks every day and thoughts of self-harm, with no plan. "
        "Completed a safety plan, arranged a same-day behavioral health visit, and gave the "
        "crisis line number.",
    ),
    Condition(
        "Hypothyroidism", 18, 110,
        (
            "Fatigue, weight gain and feeling cold. TSH is 9.8. Started levothyroxine 50 mcg "
            "daily, taken on an empty stomach.",
            "TSH 5.1 after eight weeks. Energy is improving. Increased levothyroxine to 75 mcg.",
            "TSH 2.3. Symptoms resolved. Continue levothyroxine 75 mcg and recheck TSH in "
            "one year.",
        ),
        "Marked slowing, confusion and a heart rate of 46. TSH above 60 after several "
        "missed weeks of medication. Sent to the hospital for evaluation.",
    ),
    Condition(
        "Osteoarthritis", 45, 110,
        (
            "Right knee pain that is worse with stairs. X-ray shows moderate joint space "
            "narrowing. Started topical diclofenac and referred to physical therapy.",
            "Pain improved from 7 to 4 out of 10 with physical therapy. Walking further "
            "without stopping. Continue home exercises.",
            "Knee pain is manageable. Patient uses a cane for long walks only. Discussed "
            "weight management. Follow up as needed.",
        ),
        "Fall at home with severe hip pain and unable to bear weight. Leg appears shortened "
        "and rotated. Ambulance called for suspected hip fracture.",
    ),
    Condition(
        "COPD", 45, 110,
        (
            "Shortness of breath on exertion and a morning cough. Spirometry confirms "
            "moderate COPD. Started tiotropium and discussed quitting smoking.",
            "Breathing is easier on tiotropium. Patient has cut down to five cigarettes a "
            "day. Gave pneumococcal vaccine.",
            "Patient has not smoked for three months. Walks one mile most days. Continue "
            "tiotropium.",
        ),
        "COPD flare with increased sputum and oxygen saturation of 88% on room air. Started "
        "oxygen, steroids and antibiotics. Arranged hospital admission.",
    ),
    Condition(
        "Atrial fibrillation", 50, 110,
        (
            "Irregular pulse found on exam. ECG confirms atrial fibrillation at a rate of "
            "104. Started metoprolol and apixaban. Echocardiogram ordered.",
            "Heart rate 78 on metoprolol. No bleeding on apixaban. Echocardiogram shows "
            "normal heart function.",
            "Rate controlled with no palpitations. Kidney function is stable. Continue "
            "metoprolol and apixaban.",
        ),
        "Heart rate of 148 with lightheadedness and shortness of breath. Blood pressure "
        "96/60. Sent to the emergency department for rapid atrial fibrillation.",
    ),
    Condition(
        "Eczema", 1, 40,
        (
            "Dry, itchy patches on the inner elbows and behind the knees. Started a daily "
            "moisturizer and hydrocortisone 1% for flares.",
            "Skin is much improved. Parent reports less scratching at night. Continue daily "
            "moisturizer.",
            "Mild flare with the change of season, settled within a week of treatment. "
            "Reviewed gentle bathing routine.",
        ),
        "Widespread weeping rash with fever of 38.9 C and crusting. Concern for skin "
        "infection. Started oral antibiotics and scheduled a recheck in 24 hours.",
    ),
    Condition(
        "ADHD", 6, 40,
        (
            "Teacher and parent rating forms both show inattention and impulsivity. "
            "Discussed behavioral strategies and started a low-dose stimulant.",
            "School reports better focus in the mornings. Appetite is lower at lunch. Weight "
            "is stable. Continue the current dose.",
            "Grades have improved this term. Sleep and appetite are normal. Continue "
            "medication with a break during school holidays.",
        ),
        "Chest pain and a racing heart after a dose increase. Heart rate 132 at rest. "
        "Stopped the stimulant and ordered an urgent ECG.",
    ),
    Condition(
        "GERD", 18, 110,
        (
            "Heartburn most nights that is worse after late meals. No trouble swallowing or "
            "weight loss. Started omeprazole 20 mg and raised the head of the bed.",
            "Heartburn down to once a week. Patient avoids eating within three hours of "
            "bedtime. Continue omeprazole.",
            "Symptoms resolved. Started tapering omeprazole to every other day.",
        ),
        "Black, tarry stools for two days with dizziness on standing. Hemoglobin 8.9. Sent "
        "to the emergency department for a suspected upper gastrointestinal bleed.",
    ),
    Condition(
        "Chronic kidney disease", 45, 110,
        (
            "Estimated GFR of 52 on routine labs, confirmed on repeat. Urine protein mildly "
            "raised. Reviewed medicines to avoid and started an ACE inhibitor.",
            "Kidney function stable with a GFR of 54. Blood pressure 126/78. Potassium "
            "normal.",
            "GFR 53 with no change in a year. Reminded the patient to avoid ibuprofen. "
            "Recheck labs in 6 months.",
        ),
        "GFR has fallen from 53 to 31 in two months, with potassium of 5.9 and new leg "
        "swelling. Same-day nephrology referral and repeat labs arranged.",
    ),
]  # fmt: skip

WELLNESS_NOTES = (
    "Annual wellness visit. No new concerns. Vital signs normal and vaccines are up to date.",
    "Routine check-up. Discussed diet, exercise and sleep. Screening labs ordered.",
    "Seen for a cough and sore throat of three days. Lungs clear, no fever. Advised rest "
    "and fluids. Return if symptoms last more than a week.",
)

URGENT_GENERAL_NOTE = (
    "Fever of 39.4 C with confusion and a heart rate of 124. Concern for sepsis. Ambulance "
    "called and the emergency department notified."
)
