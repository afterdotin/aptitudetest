/* FitMyStream – language support (English / Malayalam).
   Loaded after streamsphere-data.js and streamsphere-ml.js, before the app.
   - UI_TEXT holds every interface string; t(key, ...args) reads it.
   - Content (streams, interests, questions, careers) lives in the data files;
     setLanguage() restores the English data and lays the Malayalam overlay on top. */

const LANGS = ['en', 'ml'];
const LANG_KEY = 'fms-lang';
let LANG = 'en';

const UI_TEXT = {
  en: {
    pageTitle: 'FitMyStream – Find Your Stream & Career Path',
    pageDesc: 'Free stream and career guidance for students after Class 10 and 12. Pick your interests, strengths and personality and see which stream and careers fit you.',
    langCode: 'EN',
    langButton: 'Language',
    start: 'Start',
    navHow: 'How it works',
    navStreams: 'Streams',
    navFaq: 'FAQs',

    stepNames: { welcome: 'Welcome', grade: 'Your stage', interests: 'Interests', skills: 'Strengths', personality: 'About you', results: 'Your match', careers: 'Careers', guidance: 'Next steps' },
    stepOf: (a, b) => `${a} of ${b}`,
    step: (n) => `Step ${n}`,
    back: 'Back',
    continue: 'Continue',
    next: 'Next',
    pressEnter: 'Press <kbd>Enter</kbd>',
    selected: (n) => `<strong>${n}</strong> selected`,

    // Welcome
    pill: 'Free · No sign-up · About 10 minutes',
    heroTitle: '<span class="ss-line" style="--l:0">Find the stream</span> <span class="ss-line" style="--l:1">that <span class="ss-highlight">fits you.</span></span>',
    heroSub: 'Not sure what to choose after 10th or 12th? Tell us what you enjoy and see which streams, degrees and 50+ careers match you — without pressure or comparison.',
    startExploring: 'Start exploring',
    howItWorks: 'How it works',
    factCareers: 'Careers',
    factStreams: 'Stream tracks',
    factSteps: 'Short steps',
    heroAlt: 'Students exploring career paths with FitMyStream',
    floatTitle: 'Interest-based matching',
    floatSub: 'For students in Class 8 to 12 and their parents',

    // Grade
    gradeTitle: 'Where are you in your journey?',
    gradeDesc: 'This tailors the advice to your stage.',
    gradeAria: 'Your stage',

    // Interests & skills
    interestsTitle: 'What interests you?',
    interestsDesc: (n) => `Tap everything that genuinely excites you. ${n} options across 7 areas — pick at least 3 for a better match.`,
    skillsTitle: 'What are you good at?',
    skillsDesc: 'Pick the skills you have or are building. Be honest — not modest.',

    // Personality
    questionKicker: (i, n) => `Step 5 · Question ${i} of ${n}`,
    seeResults: 'See my results',

    // Analyzing
    matching: 'Matching you to streams…',
    weighing: (n) => `Weighing your ${n} interests`,
    adding: (n) => `Adding your ${n} strengths`,
    reading: 'Reading your personality answers',

    // Results
    bestFit: 'Best fit',
    yourBestFit: 'Your best fit',
    alsoFits: (p) => `Also fits · ${p}%`,
    subjects1112: 'Subjects in 11th &amp; 12th',
    degreeOptions: 'Degree &amp; diploma options',
    degreesLeadTo: 'Degrees this leads to',
    examsPlan: 'Entrance exams to plan for',
    examsLater: 'Entrance exams later on',
    myths: 'Myths',
    facts: 'Facts',
    pairTitle: 'Pair it with skill courses',
    pairText: (primary, paths) => `Your answers also lean strongly towards hands-on, practical work. Alongside ${primary}, look at skill courses for paths like ${paths} — many can run in parallel with school.`,
    pairFallback: 'culinary arts, hospitality or design',
    closeCall: (a, b) => `<strong>Close call.</strong> ${a} and ${b} fit you almost equally. Compare their subjects and careers below before deciding.`,
    resultsHeading10: 'Here’s your stream match',
    resultsHeading12: 'Your best-fit fields after 12th',
    recFields: 'Recommended fields',
    recStreams: 'Recommended streams',
    recStream: 'Recommended stream',
    sharedTitle: 'Someone shared their stream match with you',
    sharedSub: 'Curious where you would fit? It takes about 10 minutes and it’s free.',
    takeQuiz: 'Take the quiz',
    sharedKicker: 'Shared result',
    yourResults: 'Your results',
    sharedHeading: 'A shared stream match',
    ofYourProfile: 'of your profile',
    ofTheirProfile: 'of their profile',
    shareThis: 'Share this result',
    shareMine: 'Share my result',
    whatsapp: 'WhatsApp',
    saveImage: 'Save image',
    copyLink: 'Copy link',
    answersSplit: 'How your answers split',
    chartNote: 'Weighted so no track wins just by appearing in more options. Adds up to 100%.',
    yourInterests: 'Your interests',
    strengthsTraits: 'Strengths &amp; traits',
    resultsFootnote: 'These are starting points for exploration — not final decisions. Every path can lead to success with dedication and the right guidance.',
    exploreCareers: (n) => `Explore ${n} careers`,
    chartAria: (name, pct) => `${name}: ${pct}% of your profile`,

    // Careers
    careersTitle: 'Explore career paths',
    careersDesc: (n, hasTop) => `${n} careers, ranked by fit${hasTop ? ' — “Top match” ones link directly to interests you picked' : ''}. Tap any career for salary, exams, pros and cons.`,
    all: 'All',
    searchPh: 'Search careers or roles',
    shown: (n) => `${n} career${n !== 1 ? 's' : ''} shown`,
    noMatch: 'No careers match your search.',
    nextSteps: 'Next steps',
    close: 'Close',
    topMatch: 'Top match',
    salaryRange: 'Salary range',
    stream: 'Stream',
    duration: 'Duration',
    workEnv: 'Work environment',
    dayInLife: 'A day in the life',
    keySubjects: 'Key subjects',
    skillsNeeded: 'Skills needed',
    entranceExams: 'Entrance exams',
    topInstitutes: 'Top institutes',
    pros: 'Pros',
    cons: 'Cons',
    futureScope: 'Future scope',
    certifications: 'Certifications',
    trends: 'Emerging trends',
    jobRoles: 'Job roles',
    relatedCareers: 'Related careers',

    // Guidance
    tip10: 'Research 11th & 12th subjects for your recommended streams. Talk to seniors already in those streams.',
    tip12: 'Shortlist 5–10 colleges and their entrance exams. Note application deadlines on a calendar.',
    tipExplore: 'Start exploring early — attend career fairs, watch day-in-the-life videos, and try free online courses.',
    journeyTitle: 'Your journey ahead',
    journeyQuote: 'No stream is superior to another. The best path is the one that matches your interests, skills, personality and goals.',
    g1: 'Research further',
    g2: 'Talk with parents &amp; mentors',
    g2p: 'Share your FitMyStream results. Have open conversations — not arguments — about your future.',
    g3: 'Take one action this week',
    g3p: 'Pick one recommended career, watch 3 videos about it, and talk to one person working in that field.',
    g4: 'Decide with confidence',
    g4p: 'Choose based on self-understanding, not pressure, comparison or social media trends.',
    guidanceNote: '<strong>Note:</strong> FitMyStream recommendations are for guidance and exploration only. Final decisions should come after personal research, discussion with parents and mentors, and understanding your own strengths and goals.',
    startOver: 'Start over',

    // Profile text
    groupStrength: {
      Academic: 'Strong academic & scientific curiosity', Creative: 'Creative and expressive mindset',
      Practical: 'Hands-on, practical approach', Technology: 'Tech-savvy and future-oriented',
      People: 'People-centred and empathetic', Business: 'Business-minded and ambitious',
      Nature: 'Environmentally conscious thinker',
    },
    profile: ({ count, grade, group }) => {
      const stage = { 'after-10': 'Right after 10th', 'after-12': 'Right after 12th', exploring: 'At this early stage' }[grade] || 'At this stage';
      const plural = count === 1 ? 'interest' : 'interests';
      if (!group) return `${stage}, you're exploring ${count} ${plural}.`;
      const desc = {
        Academic: 'a curious, knowledge-seeking mind drawn to understanding how things work',
        Creative: 'a creative spirit who thrives on expression, aesthetics, and original ideas',
        Practical: 'a hands-on learner who prefers doing, building, and real-world application',
        Technology: 'a future-focused thinker excited by digital innovation and emerging tech',
        People: 'someone who cares deeply about human connection, society, and helping others',
        Business: 'an ambitious mind interested in commerce, strategy, and creating value',
        Nature: 'an environmentally aware individual passionate about the planet and sustainability',
      }[group] || 'a diverse range of passions';
      return `Based on the ${count} ${plural} you picked, you come across as ${desc}. ${stage}, this profile points to the paths below — here's how they fit you.`;
    },

    // Sharing
    shareTextMine: (name, pct, url) => `My FitMyStream result: ${name} is the best fit (${pct}%). Find your stream, free: ${url}`,
    shareTextShared: (name, pct, url) => `This FitMyStream result shows ${name} is the best fit (${pct}%). Find your stream, free: ${url}`,
    shareTitle: 'My FitMyStream match',
    linkCopied: 'Link copied — paste it anywhere',
    linkFailed: 'Could not copy the link',
    imageSaved: 'Image saved',
    imageSavedLink: 'Image saved and link copied',
    shareUnavailable: 'Sharing was not available — try Save image',
    cardKickerMine: 'MY STREAM MATCH',
    cardKickerShared: 'STREAM MATCH',
    cardOfProfile: 'of the profile',
    cardSplit: 'HOW THE ANSWERS SPLIT',
    cardCta: 'Find your stream, free',
  },

  ml: {
    pageTitle: 'FitMyStream – നിങ്ങൾക്ക് ചേരുന്ന സ്ട്രീമും കരിയറും കണ്ടെത്താം',
    pageDesc: 'പത്താം ക്ലാസിനും പ്ലസ് ടുവിനും ശേഷം സ്ട്രീമും കരിയറും തിരഞ്ഞെടുക്കാൻ സൗജന്യ മാർഗ്ഗനിർദ്ദേശം. നിങ്ങളുടെ ഇഷ്ടങ്ങളും കഴിവുകളും സ്വഭാവവും പറയൂ, ചേരുന്ന സ്ട്രീമും കരിയറുകളും കാണൂ.',
    langCode: 'മല',
    langButton: 'ഭാഷ',
    start: 'തുടങ്ങാം',
    navHow: 'എങ്ങനെ',
    navStreams: 'സ്ട്രീമുകൾ',
    navFaq: 'സംശയങ്ങൾ',

    stepNames: { welcome: 'സ്വാഗതം', grade: 'നിങ്ങളുടെ ഘട്ടം', interests: 'ഇഷ്ടങ്ങൾ', skills: 'കഴിവുകൾ', personality: 'നിങ്ങളെക്കുറിച്ച്', results: 'ഫലം', careers: 'കരിയറുകൾ', guidance: 'അടുത്ത പടികൾ' },
    stepOf: (a, b) => `${a} / ${b}`,
    step: (n) => `ഘട്ടം ${n}`,
    back: 'പിന്നോട്ട്',
    continue: 'തുടരാം',
    next: 'അടുത്തത്',
    pressEnter: '<kbd>Enter</kbd> അമർത്തുക',
    selected: (n) => `<strong>${n}</strong> തിരഞ്ഞെടുത്തു`,

    pill: 'സൗജന്യം · സൈൻ-അപ്പ് വേണ്ട · ഏകദേശം 10 മിനിറ്റ്',
    heroTitle: '<span class="ss-line" style="--l:0">നിങ്ങൾക്ക് <span class="ss-highlight">ചേരുന്ന</span></span> <span class="ss-line" style="--l:1">സ്ട്രീം കണ്ടെത്താം.</span>',
    heroSub: 'പത്താം ക്ലാസിനോ പ്ലസ് ടുവിനോ ശേഷം എന്ത് തിരഞ്ഞെടുക്കണമെന്ന് സംശയമുണ്ടോ? നിങ്ങൾക്ക് ഇഷ്ടമുള്ളത് പറയൂ — ഏതൊക്കെ സ്ട്രീമുകളും ഡിഗ്രികളും 50-ലധികം കരിയറുകളും നിങ്ങൾക്ക് ചേരുമെന്ന് കാണാം. സമ്മർദ്ദമോ താരതമ്യമോ ഇല്ലാതെ.',
    startExploring: 'തുടങ്ങാം',
    howItWorks: 'എങ്ങനെ പ്രവർത്തിക്കുന്നു',
    factCareers: 'കരിയറുകൾ',
    factStreams: 'സ്ട്രീമുകൾ',
    factSteps: 'ചെറിയ ഘട്ടങ്ങൾ',
    heroAlt: 'FitMyStream ഉപയോഗിച്ച് കരിയർ വഴികൾ തേടുന്ന വിദ്യാർത്ഥികൾ',
    floatTitle: 'ഇഷ്ടങ്ങൾ അടിസ്ഥാനമാക്കിയുള്ള മാച്ചിംഗ്',
    floatSub: '8 മുതൽ 12 വരെ ക്ലാസുകളിലെ വിദ്യാർത്ഥികൾക്കും മാതാപിതാക്കൾക്കും',

    gradeTitle: 'നിങ്ങൾ ഇപ്പോൾ ഏത് ഘട്ടത്തിലാണ്?',
    gradeDesc: 'നിങ്ങളുടെ ഘട്ടത്തിനനുസരിച്ച് നിർദ്ദേശങ്ങൾ നൽകാൻ ഇത് സഹായിക്കും.',
    gradeAria: 'നിങ്ങളുടെ ഘട്ടം',

    interestsTitle: 'നിങ്ങൾക്ക് എന്തിലാണ് താൽപ്പര്യം?',
    interestsDesc: (n) => `ശരിക്കും ആവേശം തോന്നുന്നവയെല്ലാം തിരഞ്ഞെടുക്കൂ. 7 മേഖലകളിലായി ${n} ഓപ്ഷനുകൾ — നല്ല ഫലത്തിന് കുറഞ്ഞത് 3 എണ്ണം തിരഞ്ഞെടുക്കുക.`,
    skillsTitle: 'നിങ്ങൾ എന്തിലാണ് മിടുക്കർ?',
    skillsDesc: 'നിങ്ങൾക്കുള്ളതോ വളർത്തിയെടുക്കുന്നതോ ആയ കഴിവുകൾ തിരഞ്ഞെടുക്കൂ. സത്യസന്ധമായി — വിനയം വേണ്ട.',

    questionKicker: (i, n) => `ഘട്ടം 5 · ചോദ്യം ${i} / ${n}`,
    seeResults: 'ഫലം കാണാം',

    matching: 'നിങ്ങൾക്ക് ചേരുന്ന സ്ട്രീമുകൾ കണ്ടെത്തുന്നു…',
    weighing: (n) => `നിങ്ങളുടെ ${n} ഇഷ്ടങ്ങൾ വിലയിരുത്തുന്നു`,
    adding: (n) => `നിങ്ങളുടെ ${n} കഴിവുകൾ ചേർക്കുന്നു`,
    reading: 'സ്വഭാവത്തെക്കുറിച്ചുള്ള ഉത്തരങ്ങൾ നോക്കുന്നു',

    bestFit: 'ഏറ്റവും ചേരുന്നത്',
    yourBestFit: 'നിങ്ങൾക്ക് ഏറ്റവും ചേരുന്നത്',
    alsoFits: (p) => `ഇതും ചേരും · ${p}%`,
    subjects1112: 'പ്ലസ് വൺ, പ്ലസ് ടു വിഷയങ്ങൾ',
    degreeOptions: 'ഡിഗ്രി, ഡിപ്ലോമ ഓപ്ഷനുകൾ',
    degreesLeadTo: 'പിന്നീട് ചെയ്യാവുന്ന ഡിഗ്രികൾ',
    examsPlan: 'തയ്യാറെടുക്കേണ്ട പ്രവേശന പരീക്ഷകൾ',
    examsLater: 'പിന്നീടുള്ള പ്രവേശന പരീക്ഷകൾ',
    myths: 'തെറ്റിദ്ധാരണകൾ',
    facts: 'യാഥാർത്ഥ്യങ്ങൾ',
    pairTitle: 'ഒപ്പം സ്കിൽ കോഴ്സുകളും നോക്കൂ',
    pairText: (primary, paths) => `നിങ്ങളുടെ ഉത്തരങ്ങൾ പ്രായോഗിക, കൈകൊണ്ടുള്ള ജോലികളിലേക്കും ശക്തമായി ചായുന്നുണ്ട്. ${primary}-നൊപ്പം ${paths} പോലുള്ള വഴികൾക്കുള്ള സ്കിൽ കോഴ്സുകൾ നോക്കൂ — പലതും സ്കൂൾ പഠനത്തോടൊപ്പം ചെയ്യാം.`,
    pairFallback: 'പാചകം, ഹോസ്പിറ്റാലിറ്റി, ഡിസൈൻ',
    closeCall: (a, b) => `<strong>ഒപ്പത്തിനൊപ്പം.</strong> ${a}-ഉം ${b}-ഉം നിങ്ങൾക്ക് ഏതാണ്ട് ഒരുപോലെ ചേരുന്നു. തീരുമാനിക്കും മുമ്പ് താഴെ അവയുടെ വിഷയങ്ങളും കരിയറുകളും താരതമ്യം ചെയ്യൂ.`,
    resultsHeading10: 'നിങ്ങൾക്ക് ചേരുന്ന സ്ട്രീം ഇതാ',
    resultsHeading12: 'പ്ലസ് ടുവിന് ശേഷം നിങ്ങൾക്ക് ചേരുന്ന മേഖലകൾ',
    recFields: 'നിർദ്ദേശിക്കുന്ന മേഖലകൾ',
    recStreams: 'നിർദ്ദേശിക്കുന്ന സ്ട്രീമുകൾ',
    recStream: 'നിർദ്ദേശിക്കുന്ന സ്ട്രീം',
    sharedTitle: 'ഒരാൾ അവരുടെ സ്ട്രീം ഫലം നിങ്ങളുമായി പങ്കുവെച്ചു',
    sharedSub: 'നിങ്ങൾക്ക് ഏതാണ് ചേരുക എന്നറിയണോ? ഏകദേശം 10 മിനിറ്റ് മതി, സൗജന്യമാണ്.',
    takeQuiz: 'ക്വിസ് ചെയ്യാം',
    sharedKicker: 'പങ്കുവെച്ച ഫലം',
    yourResults: 'നിങ്ങളുടെ ഫലം',
    sharedHeading: 'പങ്കുവെച്ച ഒരു സ്ട്രീം ഫലം',
    ofYourProfile: 'നിങ്ങളുടെ പ്രൊഫൈലിൽ',
    ofTheirProfile: 'അവരുടെ പ്രൊഫൈലിൽ',
    shareThis: 'ഈ ഫലം പങ്കുവെക്കൂ',
    shareMine: 'എന്റെ ഫലം പങ്കുവെക്കൂ',
    whatsapp: 'WhatsApp',
    saveImage: 'ചിത്രം സേവ് ചെയ്യൂ',
    copyLink: 'ലിങ്ക് കോപ്പി',
    answersSplit: 'നിങ്ങളുടെ ഉത്തരങ്ങൾ എങ്ങനെ വിഭജിക്കുന്നു',
    chartNote: 'കൂടുതൽ ഓപ്ഷനുകളിൽ വരുന്നതുകൊണ്ട് മാത്രം ഒരു സ്ട്രീം മുന്നിലെത്താതിരിക്കാൻ ക്രമീകരിച്ചിരിക്കുന്നു. ആകെ 100%.',
    yourInterests: 'നിങ്ങളുടെ ഇഷ്ടങ്ങൾ',
    strengthsTraits: 'കഴിവുകളും സ്വഭാവഗുണങ്ങളും',
    resultsFootnote: 'ഇവ അന്വേഷണത്തിനുള്ള തുടക്കങ്ങളാണ് — അന്തിമ തീരുമാനങ്ങളല്ല. അർപ്പണബോധവും ശരിയായ മാർഗ്ഗനിർദ്ദേശവും ഉണ്ടെങ്കിൽ ഏത് വഴിയും വിജയത്തിലെത്തിക്കും.',
    exploreCareers: (n) => `${n} കരിയറുകൾ കാണാം`,
    chartAria: (name, pct) => `${name}: നിങ്ങളുടെ പ്രൊഫൈലിന്റെ ${pct}%`,

    careersTitle: 'കരിയർ വഴികൾ അറിയാം',
    careersDesc: (n, hasTop) => `ചേർച്ചയനുസരിച്ച് ക്രമീകരിച്ച ${n} കരിയറുകൾ${hasTop ? ' — “മികച്ച മാച്ച്” എന്നവ നിങ്ങൾ തിരഞ്ഞെടുത്ത ഇഷ്ടങ്ങളുമായി നേരിട്ട് ബന്ധമുള്ളവയാണ്' : ''}. ശമ്പളം, പരീക്ഷകൾ, ഗുണദോഷങ്ങൾ അറിയാൻ ഏത് കരിയറിലും ടാപ്പ് ചെയ്യൂ.`,
    all: 'എല്ലാം',
    searchPh: 'കരിയറുകളോ ജോലികളോ തിരയൂ',
    shown: (n) => `${n} കരിയറുകൾ കാണിക്കുന്നു`,
    noMatch: 'നിങ്ങളുടെ തിരച്ചിലിന് ചേരുന്ന കരിയറുകൾ ഇല്ല.',
    nextSteps: 'അടുത്ത പടികൾ',
    close: 'അടയ്ക്കുക',
    topMatch: 'മികച്ച മാച്ച്',
    salaryRange: 'ശമ്പള പരിധി',
    stream: 'സ്ട്രീം',
    duration: 'പഠന കാലയളവ്',
    workEnv: 'ജോലി ചെയ്യുന്ന ഇടം',
    dayInLife: 'ഒരു ദിവസം എങ്ങനെ',
    keySubjects: 'പ്രധാന വിഷയങ്ങൾ',
    skillsNeeded: 'വേണ്ട കഴിവുകൾ',
    entranceExams: 'പ്രവേശന പരീക്ഷകൾ',
    topInstitutes: 'മികച്ച സ്ഥാപനങ്ങൾ',
    pros: 'ഗുണങ്ങൾ',
    cons: 'ദോഷങ്ങൾ',
    futureScope: 'ഭാവി സാധ്യതകൾ',
    certifications: 'സർട്ടിഫിക്കേഷനുകൾ',
    trends: 'പുതിയ ട്രെൻഡുകൾ',
    jobRoles: 'ജോലി സാധ്യതകൾ',
    relatedCareers: 'ബന്ധപ്പെട്ട കരിയറുകൾ',

    tip10: 'നിർദ്ദേശിച്ച സ്ട്രീമുകളിലെ പ്ലസ് വൺ, പ്ലസ് ടു വിഷയങ്ങളെക്കുറിച്ച് അന്വേഷിക്കൂ. ആ സ്ട്രീമുകളിൽ പഠിക്കുന്ന സീനിയേഴ്സിനോട് സംസാരിക്കൂ.',
    tip12: '5–10 കോളേജുകളും അവയുടെ പ്രവേശന പരീക്ഷകളും ഷോർട്ട്‌ലിസ്റ്റ് ചെയ്യൂ. അപേക്ഷിക്കേണ്ട അവസാന തീയതികൾ കലണ്ടറിൽ കുറിച്ചുവെക്കൂ.',
    tipExplore: 'നേരത്തേ തുടങ്ങൂ — കരിയർ മേളകളിൽ പോകൂ, ഓരോ ജോലിയിലെയും ഒരു ദിവസം കാണിക്കുന്ന വീഡിയോകൾ കാണൂ, സൗജന്യ ഓൺലൈൻ കോഴ്സുകൾ പരീക്ഷിക്കൂ.',
    journeyTitle: 'മുന്നോട്ടുള്ള യാത്ര',
    journeyQuote: 'ഒരു സ്ട്രീമും മറ്റൊന്നിനേക്കാൾ മികച്ചതല്ല. നിങ്ങളുടെ ഇഷ്ടങ്ങൾക്കും കഴിവുകൾക്കും സ്വഭാവത്തിനും ലക്ഷ്യങ്ങൾക്കും ചേരുന്നതാണ് ഏറ്റവും നല്ല വഴി.',
    g1: 'കൂടുതൽ അന്വേഷിക്കൂ',
    g2: 'മാതാപിതാക്കളോടും മെന്റർമാരോടും സംസാരിക്കൂ',
    g2p: 'നിങ്ങളുടെ FitMyStream ഫലം പങ്കുവെക്കൂ. ഭാവിയെക്കുറിച്ച് തർക്കമല്ല, തുറന്ന സംഭാഷണം നടത്തൂ.',
    g3: 'ഈ ആഴ്ച ഒരു കാര്യം ചെയ്യൂ',
    g3p: 'നിർദ്ദേശിച്ച ഒരു കരിയർ തിരഞ്ഞെടുക്കൂ, അതിനെക്കുറിച്ച് 3 വീഡിയോകൾ കാണൂ, ആ മേഖലയിൽ ജോലി ചെയ്യുന്ന ഒരാളോട് സംസാരിക്കൂ.',
    g4: 'ആത്മവിശ്വാസത്തോടെ തീരുമാനിക്കൂ',
    g4p: 'സമ്മർദ്ദമോ താരതമ്യമോ സോഷ്യൽ മീഡിയ ട്രെൻഡുകളോ നോക്കിയല്ല, സ്വയം മനസ്സിലാക്കി തിരഞ്ഞെടുക്കൂ.',
    guidanceNote: '<strong>ശ്രദ്ധിക്കുക:</strong> FitMyStream നിർദ്ദേശങ്ങൾ മാർഗ്ഗനിർദ്ദേശത്തിനും അന്വേഷണത്തിനും മാത്രമുള്ളതാണ്. സ്വന്തം അന്വേഷണം, മാതാപിതാക്കളുമായും മെന്റർമാരുമായുമുള്ള ചർച്ച, സ്വന്തം കഴിവുകളെയും ലക്ഷ്യങ്ങളെയും കുറിച്ചുള്ള ധാരണ എന്നിവയ്ക്ക് ശേഷമാകണം അന്തിമ തീരുമാനം.',
    startOver: 'വീണ്ടും തുടങ്ങാം',

    groupStrength: {
      Academic: 'പഠനത്തിലും ശാസ്ത്രത്തിലും ശക്തമായ ജിജ്ഞാസ', Creative: 'സർഗ്ഗാത്മകവും ആവിഷ്കാരപരവുമായ മനസ്സ്',
      Practical: 'പ്രായോഗികമായ, ചെയ്തുനോക്കുന്ന സമീപനം', Technology: 'ടെക്നോളജിയിൽ താൽപ്പര്യം, ഭാവിയിലേക്ക് നോട്ടം',
      People: 'ആളുകളോട് കരുതലും സഹാനുഭൂതിയും', Business: 'ബിസിനസ് ബുദ്ധിയും ലക്ഷ്യബോധവും',
      Nature: 'പരിസ്ഥിതി ബോധമുള്ള ചിന്താഗതി',
    },
    profile: ({ count, grade, group }) => {
      const stage = { 'after-10': 'പത്താം ക്ലാസ് കഴിഞ്ഞ ഈ ഘട്ടത്തിൽ', 'after-12': 'പ്ലസ് ടു കഴിഞ്ഞ ഈ ഘട്ടത്തിൽ', exploring: 'ഈ തുടക്ക ഘട്ടത്തിൽ' }[grade] || 'ഈ ഘട്ടത്തിൽ';
      if (!group) return `${stage} നിങ്ങൾ ${count} ഇഷ്ടങ്ങൾ പരിശോധിക്കുന്നു.`;
      const desc = {
        Academic: 'കാര്യങ്ങൾ എങ്ങനെ പ്രവർത്തിക്കുന്നു എന്നറിയാൻ ആഗ്രഹിക്കുന്ന, അറിവ് തേടുന്ന ഒരാളാണ്',
        Creative: 'ആവിഷ്കാരത്തിലും സൗന്ദര്യത്തിലും പുതിയ ആശയങ്ങളിലും തിളങ്ങുന്ന സർഗ്ഗാത്മക വ്യക്തിയാണ്',
        Practical: 'ചെയ്തും നിർമ്മിച്ചും യഥാർത്ഥ ലോകത്ത് പ്രയോഗിച്ചും പഠിക്കാൻ ഇഷ്ടപ്പെടുന്ന ഒരാളാണ്',
        Technology: 'ഡിജിറ്റൽ നൂതനത്വവും പുതിയ ടെക്നോളജിയും ആവേശം കൊള്ളിക്കുന്ന, ഭാവിയിലേക്ക് നോക്കുന്ന ഒരാളാണ്',
        People: 'മനുഷ്യബന്ധങ്ങളെയും സമൂഹത്തെയും മറ്റുള്ളവരെ സഹായിക്കുന്നതിനെയും ആഴത്തിൽ കരുതുന്ന ഒരാളാണ്',
        Business: 'വ്യാപാരത്തിലും തന്ത്രങ്ങളിലും മൂല്യം സൃഷ്ടിക്കുന്നതിലും താൽപ്പര്യമുള്ള, ലക്ഷ്യബോധമുള്ള ഒരാളാണ്',
        Nature: 'ഭൂമിയെയും സുസ്ഥിരതയെയും കുറിച്ച് കരുതലുള്ള, പരിസ്ഥിതി ബോധമുള്ള ഒരാളാണ്',
      }[group] || 'പല കാര്യങ്ങളിലും താൽപ്പര്യമുള്ള ഒരാളാണ്';
      return `നിങ്ങൾ തിരഞ്ഞെടുത്ത ${count} ഇഷ്ടങ്ങൾ നോക്കുമ്പോൾ, നിങ്ങൾ ${desc}. ${stage}, ഈ പ്രൊഫൈൽ താഴെയുള്ള വഴികളിലേക്കാണ് ചൂണ്ടുന്നത് — അവ നിങ്ങൾക്ക് എങ്ങനെ ചേരുന്നു എന്ന് നോക്കാം.`;
    },

    shareTextMine: (name, pct, url) => `എന്റെ FitMyStream ഫലം: എനിക്ക് ഏറ്റവും ചേരുന്നത് ${name} (${pct}%). നിങ്ങളുടെ സ്ട്രീം സൗജന്യമായി കണ്ടെത്തൂ: ${url}`,
    shareTextShared: (name, pct, url) => `ഈ FitMyStream ഫലം അനുസരിച്ച് ഏറ്റവും ചേരുന്നത് ${name} (${pct}%). നിങ്ങളുടെ സ്ട്രീം സൗജന്യമായി കണ്ടെത്തൂ: ${url}`,
    shareTitle: 'എന്റെ FitMyStream ഫലം',
    linkCopied: 'ലിങ്ക് കോപ്പി ചെയ്തു — എവിടെയും പേസ്റ്റ് ചെയ്യാം',
    linkFailed: 'ലിങ്ക് കോപ്പി ചെയ്യാനായില്ല',
    imageSaved: 'ചിത്രം സേവ് ചെയ്തു',
    imageSavedLink: 'ചിത്രം സേവ് ചെയ്തു, ലിങ്ക് കോപ്പി ചെയ്തു',
    shareUnavailable: 'പങ്കുവെക്കാൻ കഴിഞ്ഞില്ല — ചിത്രം സേവ് ചെയ്ത് നോക്കൂ',
    cardKickerMine: 'എന്റെ സ്ട്രീം ഫലം',
    cardKickerShared: 'സ്ട്രീം ഫലം',
    cardOfProfile: 'പ്രൊഫൈലിൽ',
    cardSplit: 'ഉത്തരങ്ങൾ എങ്ങനെ വിഭജിക്കുന്നു',
    cardCta: 'നിങ്ങളുടെ സ്ട്രീം സൗജന്യമായി കണ്ടെത്തൂ',
  },
};

function t(key, ...args) {
  const v = UI_TEXT[LANG]?.[key] ?? UI_TEXT.en[key];
  return typeof v === 'function' ? v(...args) : (v ?? key);
}

/* English content snapshot, taken once before any overlay is applied. */
const EN_CONTENT = structuredClone({ INTEREST_GROUPS, STREAMS, INTERESTS, SKILL_OPTIONS, PERSONALITY_QUESTIONS, GRADE_OPTIONS, CAREERS });

/* English career title for search, so "doctor" still finds ഡോക്ടർ. */
const englishCareerTitle = (id) => EN_CONTENT.CAREERS[id]?.title || '';

function restoreEnglishContent() {
  const fill = (target, src) => { Object.keys(src).forEach((k) => { target[k] = structuredClone(src[k]); }); };
  fill(INTEREST_GROUPS, EN_CONTENT.INTEREST_GROUPS);
  fill(STREAMS, EN_CONTENT.STREAMS);
  fill(INTERESTS, EN_CONTENT.INTERESTS);
  fill(SKILL_OPTIONS, EN_CONTENT.SKILL_OPTIONS);
  fill(PERSONALITY_QUESTIONS, EN_CONTENT.PERSONALITY_QUESTIONS);
  fill(GRADE_OPTIONS, EN_CONTENT.GRADE_OPTIONS);
  fill(CAREERS, EN_CONTENT.CAREERS);
}

function applyMalayalamContent() {
  const M = typeof ML_CONTENT !== 'undefined' ? ML_CONTENT : null;
  if (!M) return;
  INTEREST_GROUPS.forEach((g) => { if (M.interestGroups[g.id]) g.label = M.interestGroups[g.id]; });
  GRADE_OPTIONS.forEach((g) => Object.assign(g, M.grades[g.id] || {}));
  INTERESTS.forEach((i) => Object.assign(i, M.interests[i.id] || {}));
  SKILL_OPTIONS.forEach((s) => { if (M.skills[s.id]) s.label = M.skills[s.id]; });
  PERSONALITY_QUESTIONS.forEach((q) => {
    const mq = M.personality[q.id];
    if (!mq) return;
    if (mq.question) q.question = mq.question;
    if (mq.hint) q.hint = mq.hint;
    q.options.forEach((o) => Object.assign(o, mq.options?.[o.value] || {}));
  });
  Object.keys(STREAMS).forEach((id) => Object.assign(STREAMS[id], M.streams[id] || {}));
  Object.keys(CAREERS).forEach((id) => {
    const c = CAREERS[id];
    Object.assign(c, M.careers[id] || {});
    if (M.categories[c.category]) c.category = M.categories[c.category];
  });
}

function setLanguage(lang) {
  LANG = LANGS.includes(lang) ? lang : 'en';
  restoreEnglishContent();
  if (LANG === 'ml') applyMalayalamContent();
  document.documentElement.lang = LANG;
  document.title = t('pageTitle');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('pageDesc'));
  // Static page text marked with data-i18n.
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-href]').forEach((el) => {
    el.setAttribute('href', LANG === 'ml' ? `${el.dataset.i18nHref}-ml` : el.dataset.i18nHref);
  });
  document.querySelectorAll('[data-lang-block]').forEach((el) => { el.hidden = el.dataset.langBlock !== LANG; });
  document.querySelectorAll('[data-lang-choice]').forEach((el) => {
    el.setAttribute('aria-pressed', String(el.dataset.langChoice === LANG));
  });
}

function savedLanguage() {
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(fromUrl)) return fromUrl;
  try {
    const v = localStorage.getItem(LANG_KEY);
    return LANGS.includes(v) ? v : null;
  } catch (e) {
    return null;
  }
}

function rememberLanguage(lang) {
  try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* private mode */ }
}
