import type { Lang } from "./types";

// ALL caregiver-screen text lives here, in English and Tamil.
// Add a key to `en` first; TypeScript then forces you to add it to `ta`.
// To add a language: add one more object below and one entry in `languages`.
// The doctor view (/d/[code]) is English-only by design and does not use this file.

export const en = {
  appName: "Ramesh's Records",
  nav: { records: "Records", summary: "Visit", chat: "Ask" },
  lang: { label: "Language", en: "English", ta: "தமிழ்" },

  landing: {
    hook: "In an emergency you can't organise a file. So we make sure it's already organised, and every fact can be checked.",
    sub: "Collect paper records from every hospital and clinic, prepare the right history for any visit, and share a one-page summary with the doctor by QR.",
    patientLabel: "Patient",
    age: "Age",
    bloodGroup: "Blood group",
    emergencyContact: "Emergency contact",
    caregiver: "Caregiver",
    start: "Start",
    synthetic: "SYNTHETIC",
    howTitle: "How it works",
    steps: [
      { title: "Add records", body: "Photograph a prescription, lab report or bill, in English or Tamil." },
      { title: "Check the facts", body: "The AI reads it. You confirm it. Only confirmed records are used." },
      { title: "Prepare the visit", body: "Pick the visit type. Every item is cited to its source record." },
      { title: "Share by QR", body: "The doctor gets an English one-pager that expires in 24 hours." },
    ],
    demoNotice: "Demo with synthetic data. Not a real patient.",
  },

  common: {
    syntheticBanner: "SYNTHETIC DEMO DATA – not a real patient",
    footer: "Recorded facts from the documents listed. For the treating doctor to interpret.",
    loading: "Loading…",
    save: "Save",
    cancel: "Cancel",
    confirm: "Confirm",
    back: "Back",
  },

  visitTypes: {
    new_specialist: "New specialist",
    emergency: "Emergency",
    follow_up: "Follow-up",
  },

  summary: {
    title: "Visit summary",
    chooseVisit: "Choose the visit type",
    medicines: "Medicines",
    bloodThinners: "Blood thinners and insulin on record",
    conditions: "Conditions",
    allergies: "Allergies",
    keyTests: "Key tests",
    followUps: "Follow-ups",
    gaps: "Gaps found in the records",
    needsChecking: "Needs checking",
    notYetChecked: "Not yet checked",
    notYetCheckedHint: "These records are not used until you confirm them.",
    lastDischarge: "Last discharge",
    emergencyContact: "Emergency contact",
    noAllergyRecorded: "No allergy recorded in any checked record.",
    source: "Source",
    share: "Share with doctor",
    otherMedicines: "Other current medicines",
    genericNotConfirmed: "Generic name not confirmed",
    loadError: "Could not load the summary. Please try again.",
  },

  share: {
    title: "Share with the doctor",
    expires: "Link expires in 24 hours",
    scan: "Doctor: scan this QR code",
    copy: "Copy link",
    copied: "Copied",
    consentTitle: "Share with a doctor?",
    consentBody: "You're sharing Ramesh's {visit} summary: medicines, conditions, allergies and tests. The link works for 24 hours. Original photos are not shared.",
    consentShare: "Share",
    consentCancel: "Not now",
    creating: "Creating the link…",
    openAsDoctor: "Open as the doctor",
    error: "Could not create the link. Please try again.",
  },

  chat: {
    title: "Ask your records",
    permanentLine:
      "Answers come only from Ramesh's checked records. This app never advises starting, stopping or changing medicines.",
    placeholder: "Ask about Ramesh's records…",
    send: "Ask",
    sources: "Sources",
  },

  records: {
    title: "Records",
    add: "Add record",
    confirmed: "Confirmed",
    aiRead: "Not yet checked",
  },
};

export type Strings = typeof en;

export const ta: Strings = {
  appName: "ரமேஷின் ஆவணங்கள்",
  nav: { records: "ஆவணங்கள்", summary: "சந்திப்பு", chat: "கேளுங்கள்" },
  lang: { label: "மொழி", en: "English", ta: "தமிழ்" },

  landing: {
    hook: "அவசர நேரத்தில் ஆவணங்களை ஒழுங்குபடுத்த முடியாது. அதனால் முன்பே ஒழுங்குபடுத்தி வைக்கிறோம்; ஒவ்வொரு தகவலையும் சரிபார்க்கலாம்.",
    sub: "எல்லா மருத்துவமனை, கிளினிக் ஆவணங்களையும் சேகரித்து, எந்த மருத்துவ சந்திப்புக்கும் தேவையான வரலாற்றைத் தயாரித்து, ஒரு பக்க சுருக்கத்தை QR மூலம் மருத்துவருடன் பகிருங்கள்.",
    patientLabel: "நோயாளி",
    age: "வயது",
    bloodGroup: "இரத்த வகை",
    emergencyContact: "அவசரத் தொடர்பு",
    caregiver: "பராமரிப்பாளர்",
    start: "தொடங்கு",
    synthetic: "செயற்கை",
    howTitle: "எப்படி செயல்படுகிறது",
    steps: [
      { title: "ஆவணங்களைச் சேர்க்கவும்", body: "மருந்துச் சீட்டு, ஆய்வக அறிக்கை அல்லது பில்லைப் படம் எடுங்கள் (ஆங்கிலம் அல்லது தமிழ்)." },
      { title: "தகவல்களைச் சரிபாருங்கள்", body: "AI படிக்கும். நீங்கள் உறுதி செய்வீர்கள். உறுதி செய்த ஆவணங்கள் மட்டுமே பயன்படுத்தப்படும்." },
      { title: "மருத்துவ சந்திப்புக்குத் தயாராகுங்கள்", body: "சந்திப்பு வகையைத் தேர்ந்தெடுங்கள். ஒவ்வொரு தகவலும் அதன் மூல ஆவணத்துடன் காட்டப்படும்." },
      { title: "QR மூலம் பகிருங்கள்", body: "மருத்துவருக்கு 24 மணி நேரத்தில் காலாவதியாகும் ஆங்கில ஒரு பக்க சுருக்கம் கிடைக்கும்." },
    ],
    demoNotice: "செயற்கைத் தரவுடன் கூடிய டெமோ. உண்மையான நோயாளி அல்ல.",
  },

  common: {
    syntheticBanner: "செயற்கை டெமோ தரவு – உண்மையான நோயாளி அல்ல",
    footer: "பட்டியலிடப்பட்ட ஆவணங்களில் பதிவான தகவல்கள். சிகிச்சை அளிக்கும் மருத்துவர் விளக்கிக் கொள்வதற்காக.",
    loading: "ஏற்றுகிறது…",
    save: "சேமி",
    cancel: "ரத்து செய்",
    confirm: "உறுதி செய்",
    back: "பின்செல்",
  },

  visitTypes: {
    new_specialist: "புதிய சிறப்பு மருத்துவர்",
    emergency: "அவசரம்",
    follow_up: "தொடர் சிகிச்சை",
  },

  summary: {
    title: "மருத்துவ சந்திப்பு சுருக்கம்",
    chooseVisit: "சந்திப்பு வகையைத் தேர்ந்தெடுங்கள்",
    medicines: "மருந்துகள்",
    bloodThinners: "பதிவில் உள்ள இரத்தம் மெலிக்கும் மருந்துகள் மற்றும் இன்சுலின்",
    conditions: "நோய் நிலைகள்",
    allergies: "ஒவ்வாமைகள்",
    keyTests: "முக்கிய பரிசோதனைகள்",
    followUps: "தொடர் பரிசோதனைகள்/சந்திப்புகள்",
    gaps: "ஆவணங்களில் கண்டறியப்பட்ட இடைவெளிகள்",
    needsChecking: "சரிபார்க்க வேண்டியவை",
    notYetChecked: "இன்னும் சரிபார்க்கப்படவில்லை",
    notYetCheckedHint: "நீங்கள் உறுதி செய்யும் வரை இந்த ஆவணங்கள் பயன்படுத்தப்படாது.",
    lastDischarge: "கடைசி டிஸ்சார்ஜ்",
    emergencyContact: "அவசரத் தொடர்பு",
    noAllergyRecorded: "சரிபார்க்கப்பட்ட எந்த ஆவணத்திலும் ஒவ்வாமை பதிவாகவில்லை.",
    source: "மூலம்",
    share: "மருத்துவருடன் பகிர",
    otherMedicines: "மற்ற தற்போதைய மருந்துகள்",
    genericNotConfirmed: "பொது மருந்துப் பெயர் உறுதி செய்யப்படவில்லை",
    loadError: "சுருக்கத்தை ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.",
  },

  share: {
    title: "மருத்துவருடன் பகிருங்கள்",
    expires: "இணைப்பு 24 மணி நேரத்தில் காலாவதியாகும்",
    scan: "மருத்துவர்: இந்த QR ஐ ஸ்கேன் செய்யவும்",
    copy: "இணைப்பை நகலெடு",
    copied: "நகலெடுக்கப்பட்டது",
    consentTitle: "மருத்துவருடன் பகிரவா?",
    consentBody: "ரமேஷின் {visit} சுருக்கத்தைப் பகிர்கிறீர்கள்: மருந்துகள், நோய்கள், ஒவ்வாமைகள், பரிசோதனைகள். இந்த இணைப்பு 24 மணி நேரம் மட்டுமே செயல்படும். அசல் புகைப்படங்கள் பகிரப்படாது.",
    consentShare: "பகிர்",
    consentCancel: "இப்போது வேண்டாம்",
    creating: "இணைப்பு உருவாக்கப்படுகிறது…",
    openAsDoctor: "மருத்துவராகத் திறக்கவும்",
    error: "இணைப்பை உருவாக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.",
  },

  chat: {
    title: "உங்கள் ஆவணங்களைக் கேளுங்கள்",
    permanentLine:
      "பதில்கள் ரமேஷின் சரிபார்க்கப்பட்ட ஆவணங்களிலிருந்து மட்டுமே வரும். மருந்துகளைத் தொடங்கவோ, நிறுத்தவோ, மாற்றவோ இந்த செயலி ஒருபோதும் ஆலோசனை வழங்காது.",
    placeholder: "ரமேஷின் ஆவணங்களைப் பற்றிக் கேளுங்கள்…",
    send: "கேள்",
    sources: "மூலங்கள்",
  },

  records: {
    title: "ஆவணங்கள்",
    add: "ஆவணம் சேர்",
    confirmed: "உறுதி செய்யப்பட்டது",
    aiRead: "இன்னும் சரிபார்க்கப்படவில்லை",
  },
};

export const languages = { en, ta } as const;
export const DEFAULT_LANG: Lang = "en";
export type { Lang };
