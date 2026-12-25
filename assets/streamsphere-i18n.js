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
    pageTitle: 'FitMyStream | Free Stream & Career Finder After 10th & 12th',
    pageDesc: 'Free stream and career guidance after Class 10 and 12. Match your interests, strengths and personality to streams and 50+ careers in English or Malayalam.',
    langCode: 'EN',
    langButton: 'Language',
    menuOpen: 'Open menu',
    menuClose: 'Close menu',
    menuTitle: 'Menu',
    start: 'Start test',
    navHome: 'Home',
    navHow: 'How it works',
    navStreams: 'Streams',
    navFaq: 'FAQs',

    stepNames: { welcome: 'Welcome', student: 'Student', grade: 'Your stage', interests: 'Interests', skills: 'Strengths', personality: 'About you', profile: 'Your details', results: 'Your match', careers: 'Careers', guidance: 'Next steps' },
    stepOf: (a, b) => `${a} of ${b}`,
    step: (n) => `Step ${n}`,
    back: 'Back',
    continue: 'Continue',
    next: 'Next',
    pressEnter: 'Press <kbd>Enter</kbd>',
    selected: (n) => `<strong>${n}</strong> selected`,

    // Welcome
    pill: 'Free · No sign-up · About 10 minutes',
    heroTitle: '<span class="ss-line">Find the stream</span> <span class="ss-line">that <span class="ss-highlight">fits you.</span></span>',
    heroSub: 'Discover which streams and careers match your interests, strengths and personality.',
    startExploring: 'Start the test',
    howItWorks: 'How it works',
    badgeCareersValue: '50+',
    badgeCareersLabel: 'Career paths',
    badgeTimeValue: '10 min',
    badgeTimeLabel: 'Free test',
    badgeStreamsValue: '5',
    badgeStreamsLabel: 'Stream matches',
    factCareers: 'Careers',
    factStreams: 'Stream tracks',
    factSteps: 'Short steps',
    heroAlt: 'Students exploring career paths with FitMyStream',
    floatTitle: 'Interest-based matching',
    floatSub: 'For students in Class 8 to 12 and their parents',

    // Student profile
    studentTitle: 'First, find your profile',
    studentIntro: 'Enter your mobile number. If you’ve started before, we’ll pull up your saved answers and progress.',
    studentPhone: 'Mobile number',
    studentPhonePlaceholder: '98765 43210',
    studentPhoneError: 'Enter a valid 10-digit Indian mobile number.',
    studentFind: 'Find my profile',
    studentFinding: 'Checking your profile…',
    studentVerifyNote: 'New here? Select your stage on the next step.',
    studentNewTitle: 'No profile found yet',
    studentNewIntro: 'Choose your current stage and create your student profile to begin.',
    studentGrade: 'Where are you right now?',
    studentCreate: 'Create profile &amp; continue',
    studentCreating: 'Creating your profile…',
    studentPhoneExists: 'That mobile number already has a profile. Try again.',
    studentCheckFields: 'Please check your details.',
    studentUnavailable: 'We couldn’t reach the student sheet. Check your connection and try again.',
    studentSwitchVerify: 'Verify an existing profile instead',
    studentDataNote: 'We use your mobile number only to save, update and reopen your assessment result.',
    studentRosterTitle: 'Demo student sheet',
    studentRosterNote: 'Pick a sample student to fill the form. Details come from the local mock store.',
    studentRosterLoading: 'Loading demo roster…',
    studentRosterEmpty: 'No demo students yet.',
    studentFallbackName: 'Student',
    studentUse: 'Use',
    studentStatus: (status) => ({ Registered: 'Registered', 'In Progress': 'In progress', Completed: 'Completed' }[status] || status),

    // Grade
    gradeTitle: 'Where are you in your journey?',
    gradeDesc: 'This tailors the advice to your stage.',
    gradeAria: 'Your stage',

    // Interests & skills
    interestsTitle: 'What interests you?',
    interestsDesc: (n) => `Swipe through 7 areas. Pick at least one interest. Three or more give a better match.`,
    skillsTitle: 'What are you good at?',
    skillsDesc: 'Pick the skills you have or are building. Think about what you enjoy doing.',

    // Personality
    questionKicker: (i, n) => `Question ${i} of ${n}`,
    profileNext: 'One last step',
    profileTitle: 'Tell us a little about you',
    profileIntro: 'Add these details just before your results so your profile stays complete.',
    profileName: 'Your name',
    profileNamePlaceholder: 'e.g. Ananya',
    profileNameError: 'Enter your name using 2 to 80 characters.',
    profileStudying: 'What are you studying now?',
    profileStudyingError: 'Choose what you are studying now.',
    profileStream: 'Which stream are you in?',
    profileStreamError: 'Choose your current stream.',
    profileCourse: 'What course or career interests you next?',
    profileCoursePlaceholder: 'e.g. Computer Science Engineering',
    profileCourseError: 'Enter a course or career using 2 to 120 characters.',
    profileSaving: 'Saving your details…',
    profileSaveError: 'We couldn’t save your details. Check your connection and try again.',
    profileCheckFields: 'Please check your details and try again.',
    profileNote: 'We ask for these details just before your results; staff don’t need to fill them for you.',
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
    sharePrivacyNote: 'This result link opens your saved match. It does not show your mobile number.',
    resultSaving: 'Saving your result to the student sheet…',
    resultSaved: 'Saved to your student profile. Reopen it any time with your mobile number or this result link.',
    resultSaveFailed: 'Your result is ready, but it hasn’t been saved to the sheet yet.',
    resultRetry: 'Retry save',
    sharedLoading: 'Loading shared result…',
    sharedUnavailableTitle: 'We couldn’t open this shared result',
    sharedUnavailable: 'Check your connection and try again, or start your own assessment.',
    sharedInvalidTitle: 'This shared link is incomplete or out of date',
    sharedInvalid: 'Start the assessment to see a complete, current stream match.',
    answersSplit: 'How your answers split',
    chartNote: 'Weighted so no track wins just by appearing in more options. Adds up to 100%.',
    yourInterests: 'Your interests',
    strengthsTraits: 'Strengths &amp; traits',
    resultsFootnote: 'These are starting points for exploration — not final decisions. Every path can lead to success with dedication and the right guidance.',
    exploreCareers: (n) => `Explore ${n} careers`,
    chartAria: (name, pct) => `${name}: ${pct}% of your profile`,

    leadStepName: 'Your details',
    leadKicker: 'One last step',
    leadTitle: 'Tell us about you to see your result',
    leadIntro: 'Your details are required for admission guidance. Your stream match opens as soon as you submit.',
    leadRequiredNote: 'Name, mobile number and consent are required. Course or career interest is optional.',
    leadGateBack: 'Back to answers',
    leadName: 'Student name',
    leadNamePlaceholder: 'e.g. Anjali Nair',
    leadPhone: 'Mobile number',
    leadPhoneHint: '10-digit Indian mobile number. We will only use it to contact you about this request.',
    leadPhonePlaceholder: '98765 43210',
    leadCourse: 'Course or career you’re curious about',
    leadOptional: 'Optional',
    leadCoursePlaceholder: 'e.g. B.Com, nursing, hotel management',
    leadConsent: 'I agree that AfterDot may contact me about admission and career guidance, and that my details may be stored securely for this purpose.',
    leadPrivacy: 'How your details are used',
    leadSubmit: 'Show my result',
    leadSending: 'Unlocking your result…',
    leadRetry: 'Try again',
    leadFixErrors: 'Please check the highlighted fields and try again.',
    leadNameError: 'Enter your name using 2 to 80 characters.',
    leadPhoneError: 'Enter a valid 10-digit Indian mobile number.',
    leadCourseError: 'Keep this under 160 characters and avoid line breaks.',
    leadConsentError: 'Please agree before continuing to your result.',
    leadUnavailable: 'We couldn’t save your details, so your result is still locked. Please try again.',
    leadInvalid: 'We couldn’t accept those details. Check them and try again.',
    leadRateLimited: 'Too many attempts. Please wait a few minutes and try again.',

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
    pageDesc: 'പത്താം ക്ലാസിനും പ്ലസ് ടുവിനും ശേഷം സ്ട്രീമും കരിയറും തിരഞ്ഞെടുക്കാൻ സൗജന്യ മാർഗ്ഗനിർദ്ദേശം. ഇഷ്ടങ്ങൾ, കഴിവുകൾ, സ്വഭാവം എന്നിവ പങ്കിട്ട് ചേരുന്ന സ്ട്രീമും 50+ കരിയറുകളും കണ്ടെത്തൂ.',
    langCode: 'മല',
    langButton: 'ഭാഷ',
    menuOpen: 'മെനു തുറക്കുക',
    menuClose: 'മെനു അടയ്ക്കുക',
    menuTitle: 'മെനു',
    start: 'തുടങ്ങാം',
    navHome: 'ഹോം',
    navHow: 'എങ്ങനെ',
    navStreams: 'സ്ട്രീമുകൾ',
    navFaq: 'സംശയങ്ങൾ',

    stepNames: { welcome: 'സ്വാഗതം', student: 'വിദ്യാർത്ഥി', grade: 'നിങ്ങളുടെ ഘട്ടം', interests: 'ഇഷ്ടങ്ങൾ', skills: 'കഴിവുകൾ', personality: 'നിങ്ങളെക്കുറിച്ച്', profile: 'നിങ്ങളുടെ വിവരങ്ങൾ', results: 'ഫലം', careers: 'കരിയറുകൾ', guidance: 'അടുത്ത പടികൾ' },
    stepOf: (a, b) => `${a} / ${b}`,
    step: (n) => `ഘട്ടം ${n}`,
    back: 'പിന്നോട്ട്',
    continue: 'തുടരാം',
    next: 'അടുത്തത്',
    pressEnter: '<kbd>Enter</kbd> അമർത്തുക',
    selected: (n) => `<strong>${n}</strong> തിരഞ്ഞെടുത്തു`,

    pill: 'സൗജന്യം · സൈൻ-അപ്പ് വേണ്ട · ഏകദേശം 10 മിനിറ്റ്',
    heroTitle: '<span class="ss-line">നിങ്ങൾക്ക് <span class="ss-highlight">ചേരുന്ന</span></span> <span class="ss-line">സ്ട്രീം കണ്ടെത്താം.</span>',
    heroSub: 'നിങ്ങളുടെ താൽപര്യങ്ങൾക്കും കഴിവുകൾക്കും വ്യക്തിത്വത്തിനും ചേരുന്ന സ്ട്രീമുകളും കരിയറുകളും കണ്ടെത്താം.',
    startExploring: 'ടെസ്റ്റ് തുടങ്ങാം',
    howItWorks: 'എങ്ങനെ പ്രവർത്തിക്കുന്നു',
    badgeCareersValue: '50+',
    badgeCareersLabel: 'കരിയർ വഴികൾ',
    badgeTimeValue: '10 മിനിറ്റ്',
    badgeTimeLabel: 'സൗജന്യ ടെസ്റ്റ്',
    badgeStreamsValue: '5',
    badgeStreamsLabel: 'സ്ട്രീം മാച്ചുകൾ',
    factCareers: 'കരിയറുകൾ',
    factStreams: 'സ്ട്രീമുകൾ',
    factSteps: 'ചെറിയ ഘട്ടങ്ങൾ',
    heroAlt: 'FitMyStream ഉപയോഗിച്ച് കരിയർ വഴികൾ തേടുന്ന വിദ്യാർത്ഥികൾ',
    floatTitle: 'ഇഷ്ടങ്ങൾ അടിസ്ഥാനമാക്കിയുള്ള മാച്ചിംഗ്',
    floatSub: '8 മുതൽ 12 വരെ ക്ലാസുകളിലെ വിദ്യാർത്ഥികൾക്കും മാതാപിതാക്കൾക്കും',

    studentTitle: 'ആദ്യം, നിങ്ങളുടെ പ്രൊഫൈൽ കണ്ടെത്താം',
    studentIntro: 'നിങ്ങളുടെ മൊബൈൽ നമ്പർ നൽകുക. മുമ്പ് തുടങ്ങിയിട്ടുണ്ടെങ്കിൽ, സേവ് ചെയ്ത ഉത്തരങ്ങളും പുരോഗതിയും ഞങ്ങൾ കണ്ടെത്തും.',
    studentPhone: 'മൊബൈൽ നമ്പർ',
    studentPhonePlaceholder: '98765 43210',
    studentPhoneError: 'ശരിയായ 10 അക്ക ഇന്ത്യൻ മൊബൈൽ നമ്പർ നൽകുക.',
    studentFind: 'എന്റെ പ്രൊഫൈൽ കണ്ടെത്തൂ',
    studentFinding: 'പ്രൊഫൈൽ പരിശോധിക്കുന്നു…',
    studentVerifyNote: 'പുതിയ ആളാണോ? അടുത്ത ഘട്ടത്തിൽ നിങ്ങളുടെ ഘട്ടം തിരഞ്ഞെടുക്കുക.',
    studentNewTitle: 'പ്രൊഫൈൽ ഇതുവരെ ഇല്ല',
    studentNewIntro: 'നിങ്ങളുടെ ഇപ്പോഴത്തെ ഘട്ടം തിരഞ്ഞെടുത്ത് തുടങ്ങാൻ വിദ്യാർത്ഥി പ്രൊഫൈൽ ഉണ്ടാക്കുക.',
    studentGrade: 'നിങ്ങൾ ഇപ്പോൾ ഏത് ഘട്ടത്തിലാണ്?',
    studentCreate: 'പ്രൊഫൈൽ ഉണ്ടാക്കി തുടരൂ',
    studentCreating: 'പ്രൊഫൈൽ ഉണ്ടാക്കുന്നു…',
    studentPhoneExists: 'ഈ മൊബൈൽ നമ്പറിന് ഇതിനകം പ്രൊഫൈൽ ഉണ്ട്. വീണ്ടും ശ്രമിക്കുക.',
    studentCheckFields: 'വിവരങ്ങൾ പരിശോധിക്കുക.',
    studentUnavailable: 'വിദ്യാർത്ഥി ഷീറ്റിൽ എത്താനായില്ല. കണക്ഷൻ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.',
    studentSwitchVerify: 'നിലവിലുള്ള പ്രൊഫൈൽ പരിശോധിക്കുക',
    studentDataNote: 'നിങ്ങളുടെ മൊബൈൽ നമ്പർ പരീക്ഷണ ഫലം സേവ് ചെയ്യാനും പുതുക്കാനും വീണ്ടും തുറക്കാനും മാത്രമാണ് ഉപയോഗിക്കുന്നത്.',
    studentRosterTitle: 'ഡെമോ വിദ്യാർത്ഥി ഷീറ്റ്',
    studentRosterNote: 'ഫോം പൂരിപ്പിക്കാൻ ഒരു മാതൃകാ വിദ്യാർത്ഥിയെ തിരഞ്ഞെടുക്കുക. വിവരങ്ങൾ ലോക്കൽ മോക്ക് സ്റ്റോറിൽ നിന്നാണ്.',
    studentRosterLoading: 'ഡെമോ പട്ടിക ലോഡ് ചെയ്യുന്നു…',
    studentRosterEmpty: 'ഡെമോ വിദ്യാർത്ഥികൾ ഇല്ല.',
    studentFallbackName: 'വിദ്യാർത്ഥി',
    studentUse: 'ഉപയോഗിക്കുക',
    studentStatus: (status) => ({ Registered: 'രജിസ്റ്റർ ചെയ്തു', 'In Progress': 'പുരോഗതിയിൽ', Completed: 'പൂർത്തിയായി' }[status] || status),

    gradeTitle: 'നിങ്ങൾ ഇപ്പോൾ ഏത് ഘട്ടത്തിലാണ്?',
    gradeDesc: 'നിങ്ങളുടെ ഘട്ടത്തിനനുസരിച്ച് നിർദ്ദേശങ്ങൾ നൽകാൻ ഇത് സഹായിക്കും.',
    gradeAria: 'നിങ്ങളുടെ ഘട്ടം',

    interestsTitle: 'നിങ്ങൾക്ക് എന്തിലാണ് താൽപ്പര്യം?',
    interestsDesc: (n) => `7 മേഖലകൾ സ്വൈപ്പ് ചെയ്ത് കാണൂ. ഒരു താൽപര്യമെങ്കിലും തിരഞ്ഞെടുക്കൂ. മൂന്നോ അതിലധികമോ തിരഞ്ഞെടുത്താൽ കൂടുതൽ നല്ല ഫലം ലഭിക്കും.`,
    skillsTitle: 'നിങ്ങൾ എന്തിലാണ് മിടുക്കർ?',
    skillsDesc: 'നിങ്ങൾക്കുള്ളതോ വളർത്തിയെടുക്കുന്നതോ ആയ കഴിവുകൾ തിരഞ്ഞെടുക്കൂ. സത്യസന്ധമായി — വിനയം വേണ്ട.',

    questionKicker: (i, n) => `ചോദ്യം ${i} / ${n}`,
    profileNext: 'അവസാന ഘട്ടം',
    profileTitle: 'നിങ്ങളെക്കുറിച്ച് കുറച്ച് പറയൂ',
    profileIntro: 'ഫലം കാണുന്നതിന് തൊട്ടുമുമ്പ് ഈ വിവരങ്ങൾ നൽകൂ, നിങ്ങളുടെ പ്രൊഫൈൽ പൂർണ്ണമാകാൻ.',
    profileName: 'നിങ്ങളുടെ പേര്',
    profileNamePlaceholder: 'ഉദാ. അനന്യ',
    profileNameError: '2 മുതൽ 80 അക്ഷരങ്ങളിൽ നിങ്ങളുടെ പേര് നൽകുക.',
    profileStudying: 'നിങ്ങൾ ഇപ്പോൾ എന്താണ് പഠിക്കുന്നത്?',
    profileStudyingError: 'നിങ്ങൾ ഇപ്പോൾ പഠിക്കുന്നത് തിരഞ്ഞെടുക്കുക.',
    profileStream: 'നിങ്ങൾ ഏത് സ്ട്രീമിലാണ്?',
    profileStreamError: 'നിങ്ങളുടെ ഇപ്പോഴത്തെ സ്ട്രീം തിരഞ്ഞെടുക്കുക.',
    profileCourse: 'അടുത്തതായി ഏത് കോഴ്സ് അല്ലെങ്കിൽ കരിയറിലാണ് താൽപ്പര്യം?',
    profileCoursePlaceholder: 'ഉദാ. കമ്പ്യൂട്ടർ സയൻസ് എൻജിനീയറിംഗ്',
    profileCourseError: '2 മുതൽ 120 അക്ഷരങ്ങളിൽ കോഴ്സ് അല്ലെങ്കിൽ കരിയർ നൽകുക.',
    profileSaving: 'വിവരങ്ങൾ സേവ് ചെയ്യുന്നു…',
    profileSaveError: 'വിവരങ്ങൾ സേവ് ചെയ്യാനായില്ല. കണക്ഷൻ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.',
    profileCheckFields: 'വിവരങ്ങൾ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.',
    profileNote: 'ഫലത്തിന് തൊട്ടുമുമ്പ് ഈ വിവരങ്ങൾ നിങ്ങളോട് തന്നെ ചോദിക്കുന്നു; സ്റ്റാഫ് ഇവ പൂരിപ്പിക്കേണ്ടതില്ല.',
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
    sharePrivacyNote: 'ഈ ഫല ലിങ്ക് സേവ് ചെയ്ത മാച്ച് കാണിക്കുന്നു. നിങ്ങളുടെ മൊബൈൽ നമ്പർ ഇതിൽ കാണില്ല.',
    resultSaving: 'നിങ്ങളുടെ ഫലം വിദ്യാർത്ഥി ഷീറ്റിൽ സേവ് ചെയ്യുന്നു…',
    resultSaved: 'നിങ്ങളുടെ പ്രൊഫൈലിൽ സേവ് ചെയ്തു. മൊബൈൽ നമ്പർ നൽകിയോ ഈ ലിങ്ക് ഉപയോഗിച്ചോ എപ്പോൾ വേണമെങ്കിലും വീണ്ടും തുറക്കാം.',
    resultSaveFailed: 'ഫലം തയ്യാറാണ്, പക്ഷേ ഇതുവരെ ഷീറ്റിൽ സേവ് ചെയ്തിട്ടില്ല.',
    resultRetry: 'വീണ്ടും സേവ് ചെയ്യൂ',
    sharedLoading: 'പങ്കുവെച്ച ഫലം ലോഡ് ചെയ്യുന്നു…',
    sharedUnavailableTitle: 'ഈ പങ്കുവെച്ച ഫലം തുറക്കാനായില്ല',
    sharedUnavailable: 'കണക്ഷൻ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക, അല്ലെങ്കിൽ സ്വന്തം പരീക്ഷണം തുടങ്ങുക.',
    sharedInvalidTitle: 'ഈ പങ്കുവെച്ച ലിങ്ക് അസമ്പൂർണ്ണമാണ് അല്ലെങ്കിൽ കാലഹരണപ്പെട്ടതാണ്',
    sharedInvalid: 'പൂർണ്ണവും പുതിയതുമായ സ്ട്രീം ഫലം കാണാൻ പരീക്ഷണം ആരംഭിക്കുക.',
    answersSplit: 'നിങ്ങളുടെ ഉത്തരങ്ങൾ എങ്ങനെ വിഭജിക്കുന്നു',
    chartNote: 'കൂടുതൽ ഓപ്ഷനുകളിൽ വരുന്നതുകൊണ്ട് മാത്രം ഒരു സ്ട്രീം മുന്നിലെത്താതിരിക്കാൻ ക്രമീകരിച്ചിരിക്കുന്നു. ആകെ 100%.',
    yourInterests: 'നിങ്ങളുടെ ഇഷ്ടങ്ങൾ',
    strengthsTraits: 'കഴിവുകളും സ്വഭാവഗുണങ്ങളും',
    resultsFootnote: 'ഇവ അന്വേഷണത്തിനുള്ള തുടക്കങ്ങളാണ് — അന്തിമ തീരുമാനങ്ങളല്ല. അർപ്പണബോധവും ശരിയായ മാർഗ്ഗനിർദ്ദേശവും ഉണ്ടെങ്കിൽ ഏത് വഴിയും വിജയത്തിലെത്തിക്കും.',
    exploreCareers: (n) => `${n} കരിയറുകൾ കാണാം`,
    chartAria: (name, pct) => `${name}: നിങ്ങളുടെ പ്രൊഫൈലിന്റെ ${pct}%`,

    leadStepName: 'നിങ്ങളുടെ വിവരങ്ങൾ',
    leadKicker: 'അവസാന ഘട്ടം',
    leadTitle: 'ഫലം കാണാൻ നിങ്ങളെക്കുറിച്ച് പറയൂ',
    leadIntro: 'അഡ്മിഷൻ മാർഗ്ഗനിർദ്ദേശത്തിനായി നിങ്ങളുടെ വിവരങ്ങൾ ആവശ്യമാണ്. സമർപ്പിച്ചാൽ ഉടൻ നിങ്ങളുടെ സ്ട്രീം മാച്ച് തുറക്കും.',
    leadRequiredNote: 'പേര്, മൊബൈൽ നമ്പർ, സമ്മതം എന്നിവ നിർബന്ധമാണ്. കോഴ്സ് അല്ലെങ്കിൽ കരിയർ താൽപ്പര്യം നിർബന്ധമല്ല.',
    leadGateBack: 'ഉത്തരങ്ങളിലേക്ക് മടങ്ങാം',
    leadName: 'വിദ്യാർത്ഥിയുടെ പേര്',
    leadNamePlaceholder: 'ഉദാ. അഞ്ജലി നായർ',
    leadPhone: 'മൊബൈൽ നമ്പർ',
    leadPhoneHint: 'ഇന്ത്യൻ 10 അക്ക മൊബൈൽ നമ്പർ. ഈ അഭ്യർത്ഥനയെക്കുറിച്ച് ബന്ധപ്പെടാൻ മാത്രമേ ഇത് ഉപയോഗിക്കൂ.',
    leadPhonePlaceholder: '98765 43210',
    leadCourse: 'നിങ്ങൾക്ക് താൽപ്പര്യമുള്ള കോഴ്സ് അല്ലെങ്കിൽ കരിയർ',
    leadOptional: 'നിർബന്ധമല്ല',
    leadCoursePlaceholder: 'ഉദാ. B.Com, നഴ്സിംഗ്, ഹോട്ടൽ മാനേജ്മെന്റ്',
    leadConsent: 'അഡ്മിഷൻ, കരിയർ മാർഗ്ഗനിർദ്ദേശത്തിനായി AfterDot എന്നെ ബന്ധപ്പെടാമെന്നും ഈ ആവശ്യത്തിനായി എന്റെ വിവരങ്ങൾ സുരക്ഷിതമായി സൂക്ഷിക്കാമെന്നും ഞാൻ സമ്മതിക്കുന്നു.',
    leadPrivacy: 'നിങ്ങളുടെ വിവരങ്ങൾ എങ്ങനെ ഉപയോഗിക്കുന്നു',
    leadSubmit: 'എന്റെ ഫലം കാണിക്കൂ',
    leadSending: 'ഫലം തുറക്കുന്നു…',
    leadRetry: 'വീണ്ടും ശ്രമിക്കൂ',
    leadFixErrors: 'അടയാളപ്പെടുത്തിയ കോളങ്ങൾ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കൂ.',
    leadNameError: '2 മുതൽ 80 വരെ അക്ഷരങ്ങളുള്ള പേര് നൽകുക.',
    leadPhoneError: 'ശരിയായ 10 അക്ക ഇന്ത്യൻ മൊബൈൽ നമ്പർ നൽകുക.',
    leadCourseError: '160 അക്ഷരത്തിൽ കുറവായി നൽകുക; വരിമാറ്റങ്ങൾ ഒഴിവാക്കുക.',
    leadConsentError: 'ഫലം കാണുന്നതിന് മുമ്പ് സമ്മതം നൽകുക.',
    leadUnavailable: 'നിങ്ങളുടെ വിവരങ്ങൾ സേവ് ചെയ്യാനായില്ല, അതിനാൽ ഫലം ഇപ്പോഴും ലഭ്യമല്ല. വീണ്ടും ശ്രമിക്കൂ.',
    leadInvalid: 'ആ വിവരങ്ങൾ സ്വീകരിക്കാനായില്ല. പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കൂ.',
    leadRateLimited: 'വളരെയധികം ശ്രമങ്ങൾ. കുറച്ച് മിനിറ്റ് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കൂ.',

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

function siteBaseUrl() {
  const configured = document.querySelector('meta[name="fms-site-url"]')?.getAttribute('content')?.trim();
  const fallback = new URL('./', location.href);
  if (!configured) return fallback;
  try {
    const base = new URL(configured, location.href);
    if (!base.pathname.endsWith('/')) base.pathname += '/';
    base.search = '';
    base.hash = '';
    return base;
  } catch (e) {
    return fallback;
  }
}

function setMetaContent(selector, value) {
  document.querySelector(selector)?.setAttribute('content', value);
}

function applyDocumentMetadata() {
  const base = siteBaseUrl();
  const pageUrl = base.href;
  const imageUrl = new URL('images/streamsphere/fitmystream-og.png', base).href;
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', pageUrl);
  document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((link) => {
    const lang = (link.getAttribute('hreflang') || '').split('-')[0];
    link.setAttribute('href', LANGS.includes(lang) ? new URL(`?lang=${lang}`, base).href : pageUrl);
  });
  setMetaContent('meta[property="og:url"]', pageUrl);
  setMetaContent('meta[property="og:title"]', t('pageTitle'));
  setMetaContent('meta[property="og:description"]', t('pageDesc'));
  setMetaContent('meta[property="og:image"]', imageUrl);
  setMetaContent('meta[property="og:locale"]', LANG === 'ml' ? 'ml_IN' : 'en_IN');
  setMetaContent('meta[name="twitter:title"]', t('pageTitle'));
  setMetaContent('meta[name="twitter:description"]', t('pageDesc'));
  setMetaContent('meta[name="twitter:image"]', imageUrl);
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
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  });
  document.querySelectorAll('[data-lang-block]').forEach((el) => { el.hidden = el.dataset.langBlock !== LANG; });
  document.querySelectorAll('[data-lang-choice]').forEach((el) => {
    el.setAttribute('aria-pressed', String(el.dataset.langChoice === LANG));
  });
  applyDocumentMetadata();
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
