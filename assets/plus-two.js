/* Plus Two students compare courses, not school streams. Keep route IDs stable
   for saved answers. The order within a stream is also used by v2 share links. */
const PLUS_STREAMS = {
  pcm: { name:['Science · PCM','സയൻസ് · PCM'], subjects:['Physics, Chemistry & Maths','ഫിസിക്സ്, കെമിസ്ട്രി, ഗണിതം'], area:'Technology', paths:['engineering','computing','architecture','business','design'] },
  pcb: { name:['Science · PCB','സയൻസ് · PCB'], subjects:['Physics, Chemistry & Biology','ഫിസിക്സ്, കെമിസ്ട്രി, ബയോളജി'], area:'Academic', paths:['health','bioscience','allied','society','business'] },
  pcmb: { name:['Science · PCMB','സയൻസ് · PCMB'], subjects:['Maths and Biology with Physics & Chemistry','ഗണിതം, ബയോളജി, ഫിസിക്സ്, കെമിസ്ട്രി'], area:'Academic', paths:['engineering','computing','health','bioscience','allied'] },
  commerce: { name:['Commerce','കൊമേഴ്സ്'], subjects:['With or without Maths','ഗണിതം ഉള്ളതോ ഇല്ലാത്തതോ'], area:'Business', paths:['finance','business','economics','law','media'] },
  arts: { name:['Humanities / Arts','ഹ്യുമാനിറ്റീസ് / ആർട്സ്'], subjects:['Social sciences, languages or arts','സാമൂഹിക ശാസ്ത്രം, ഭാഷകൾ, കല'], area:'People', paths:['society','media','law','design','business'] },
  vocational: { name:['Vocational / VHSE','വൊക്കേഷണൽ / VHSE'], subjects:['Skill-based and technical subjects','തൊഴിൽപരവും സാങ്കേതികവുമായ വിഷയങ്ങൾ'], area:'Practical', paths:['trades','hospitality','design','business','media'] },
  other: { name:['Other combination','മറ്റ് വിഷയങ്ങൾ'], subjects:['Explore a mix of fields','വിവിധ മേഖലകൾ നോക്കാം'], area:'Creative', paths:['business','society','design','hospitality','media'] },
};

const localized = pair => pair[LANG === 'ml' ? 1 : 0];
const plusStream = () => state.grade === 'after-12' ? PLUS_STREAMS[state.plusTwoStream] : null;

// Each path pairs concrete projects, subject preferences and work samples
// with IDs from the existing bilingual career catalogue.
function path(field, degrees, careers, name, project, topic, work) {
  return {field, degrees, careers:careers.split(' '), name, project, topic, work};
}
const COURSE_PATHS = {
  engineering: path('pcm',['B.Tech','B.E.'],'engineering robotics aerospace',
    ['Engineering','എൻജിനീയറിങ്'],['Build a sensor-controlled robot','സെൻസർ ഉപയോഗിച്ച് റോബോട്ട് നിർമിക്കുക'],['Motion, circuits and machines','ചലനം, സർക്യൂട്ടുകൾ, യന്ത്രങ്ങൾ'],['Test a prototype in a workshop','വർക്ക്‌ഷോപ്പിൽ ഒരു മാതൃക പരീക്ഷിക്കുക']),
  computing: path('pcm',['B.Sc Computer Science','BCA','B.Tech CSE'],'software-dev ai cybersecurity data-science',
    ['Computing & data','കമ്പ്യൂട്ടിങ്ങും ഡാറ്റയും'],['Code an app for your classmates','കൂട്ടുകാർക്കായി ഒരു ആപ്പ് നിർമിക്കുക'],['Algorithms and data patterns','അൽഗോരിതങ്ങളും ഡാറ്റയിലെ പാറ്റേണുകളും'],['Debug software with a developer','ഡെവലപ്പറോടൊപ്പം കോഡിലെ പിഴവുകൾ കണ്ടെത്തുക']),
  architecture: path('pcm',['B.Arch','B.Plan'],'architecture interior-design',
    ['Architecture & planning','വാസ്തുവിദ്യയും ആസൂത്രണവും'],['Redesign your school library','സ്കൂൾ ലൈബ്രറി പുനർരൂപകൽപ്പന ചെയ്യുക'],['Geometry, space and buildings','ജ്യാമിതി, സ്ഥലം, കെട്ടിടങ്ങൾ'],['Create a scale model with an architect','ആർക്കിടെക്ടിനൊപ്പം കെട്ടിടത്തിന്റെ മാതൃക നിർമിക്കുക']),
  health: path('pcb',['MBBS','BDS','B.Sc Nursing'],'doctor dentistry nursing',
    ['Clinical care','രോഗീപരിചരണം'],['Create a first-aid awareness campaign','പ്രഥമശുശ്രൂഷാ ബോധവൽക്കരണം നടത്തുക'],['Human anatomy and disease','മനുഷ്യശരീരവും രോഗങ്ങളും'],['Observe a clinical team caring for patients','ആശുപത്രിയിലെ രോഗീപരിചരണം നിരീക്ഷിക്കുക']),
  bioscience: path('pcb',['B.Sc Biotechnology','B.Sc Microbiology'],'biotechnology microbiology',
    ['Life sciences','ജീവശാസ്ത്രം'],['Study how plants respond to light','വെളിച്ചം ചെടികളുടെ വളർച്ചയെ എങ്ങനെ ബാധിക്കുന്നു എന്ന് പഠിക്കുക'],['Cells, genes and microbes','കോശങ്ങൾ, ജീനുകൾ, സൂക്ഷ്മജീവികൾ'],['Analyse samples in a research lab','ലാബിൽ സാമ്പിളുകൾ വിശകലനം ചെയ്യുക']),
  allied: path('pcb',['BPT','B.Sc Nutrition','BOT'],'physiotherapy nutritionist occupational-therapy speech-therapy',
    ['Allied health','അനുബന്ധ ആരോഗ്യ മേഖല'],['Design an accessible sports day','എല്ലാവർക്കും പങ്കെടുക്കാവുന്ന കായികമേള ഒരുക്കുക'],['Movement, nutrition and recovery','ചലനം, പോഷണം, പുനരധിവാസം'],['Follow a rehabilitation team at work','പുനരധിവാസ സംഘത്തിന്റെ പ്രവർത്തനം മനസ്സിലാക്കുക']),
  finance: path('commerce',['B.Com','B.Com (Hons)','CA'],'ca-cs finance banking insurance',
    ['Accounting & finance','അക്കൗണ്ടിങ്ങും ധനകാര്യവും'],['Balance the accounts for a school fair','സ്കൂൾ മേളയുടെ വരവുചെലവുകൾ കണക്കാക്കുക'],['Financial statements and taxation','സാമ്പത്തിക റിപ്പോർട്ടുകളും നികുതിയും'],['Review a company budget with an accountant','അക്കൗണ്ടന്റിനൊപ്പം കമ്പനി ബജറ്റ് പരിശോധിക്കുക']),
  economics: path('commerce',['BA Economics','B.Sc Economics'],'finance stock-market banking',
    ['Economics','സാമ്പത്തികശാസ്ത്രം'],['Compare food prices across neighbourhoods','വിവിധ സ്ഥലങ്ങളിലെ ഭക്ഷ്യവില താരതമ്യം ചെയ്യുക'],['Markets, inflation and public policy','വിപണി, വിലക്കയറ്റം, പൊതുനയം'],['Interpret survey data with an analyst','സർവേ ഫലങ്ങൾ വിശകലനം ചെയ്യുക']),
  business: path('commerce',['BBA','BMS'],'business-mgmt entrepreneurship marketing ecommerce',
    ['Business & management','ബിസിനസും മാനേജ്മെന്റും'],['Launch a small student-run shop','വിദ്യാർഥികൾ നടത്തുന്ന കട തുടങ്ങുക'],['Customers, products and strategy','ഉപഭോക്താക്കൾ, ഉൽപ്പന്നങ്ങൾ, തന്ത്രങ്ങൾ'],['Plan a product launch with a startup','സ്റ്റാർട്ടപ്പിനൊപ്പം ഉൽപ്പന്നം വിപണിയിലെത്തിക്കുക']),
  law: path('arts',['BA LL.B','BBA LL.B'],'law civil-services',
    ['Law & public policy','നിയമവും പൊതുനയവും'],['Argue a case in a mock court','മാതൃകാ കോടതിയിൽ വാദിക്കുക'],['Rights, laws and government','അവകാശങ്ങൾ, നിയമങ്ങൾ, ഭരണകൂടം'],['Research a case with a legal team','നിയമസംഘത്തോടൊപ്പം ഒരു കേസ് പഠിക്കുക']),
  society: path('arts',['BA Psychology','BSW','BA Sociology'],'psychology social-work teaching',
    ['Psychology & society','മനഃശാസ്ത്രവും സമൂഹവും'],['Survey students about exam stress','പരീക്ഷാസമ്മർദത്തെക്കുറിച്ച് സർവേ നടത്തുക'],['Behaviour, learning and relationships','പെരുമാറ്റം, പഠനം, ബന്ധങ്ങൾ'],['Help run a community support programme','സാമൂഹിക സഹായ പദ്ധതിയിൽ പ്രവർത്തിക്കുക']),
  media: path('arts',['BA Journalism','BA Mass Communication'],'media-comm filmmaking content-creation public-relations',
    ['Media & communication','മാധ്യമങ്ങളും ആശയവിനിമയവും'],['Produce a short documentary','ഒരു ഹ്രസ്വ ഡോക്യുമെന്ററി നിർമിക്കുക'],['Language, storytelling and news','ഭാഷ, കഥപറച്ചിൽ, വാർത്തകൾ'],['Interview people for a newsroom','വാർത്തയ്ക്കായി അഭിമുഖം നടത്തുക']),
  design: path('arts',['B.Des','BFA'],'design graphic-design animation-vfx fashion-design',
    ['Design & visual arts','ഡിസൈനും ദൃശ്യകലയും'],['Design posters for a festival','ഉത്സവത്തിനായി പോസ്റ്ററുകൾ ഒരുക്കുക'],['Colour, form and visual expression','നിറം, ആകൃതി, ദൃശ്യാവിഷ്കാരം'],['Create a brand identity in a design studio','സ്റ്റുഡിയോയിൽ ബ്രാൻഡ് രൂപകൽപ്പന ചെയ്യുക']),
  trades: path('vocational',['Diploma in Automobile Engineering','ITI trades'],'automotive-tech',
    ['Technical trades','സാങ്കേതിക തൊഴിലുകൾ'],['Restore a bicycle or small motor','സൈക്കിളോ മോട്ടോറോ നന്നാക്കുക'],['Tools, engines and maintenance','ഉപകരണങ്ങൾ, എൻജിനുകൾ, അറ്റകുറ്റപ്പണി'],['Diagnose faults in a service centre','സർവീസ് സെന്ററിൽ തകരാറുകൾ കണ്ടെത്തുക']),
  hospitality: path('vocational',['BHM','Diploma in Culinary Arts'],'hotel-mgmt culinary hospitality event-mgmt',
    ['Hospitality & food','ഹോസ്പിറ്റാലിറ്റിയും ഭക്ഷണവും'],['Organise a pop-up café','ഒരു താൽക്കാലിക കഫേ നടത്തുക'],['Food, travel and guest services','ഭക്ഷണം, യാത്ര, അതിഥിസേവനം'],['Coordinate a hotel event','ഹോട്ടലിൽ പരിപാടി ഏകോപിപ്പിക്കുക']),
};

const COURSE_QUESTIONS = [
  ['project','Which project would you choose?', 'ഏത് പ്രോജക്ട് തിരഞ്ഞെടുക്കും?', 'work-environment'],
  ['topic','What would you like to study in depth?', 'ഏത് വിഷയം കൂടുതൽ പഠിക്കാൻ ഇഷ്ടമാണ്?', 'learning-style'],
  ['work','How would you spend a day on an internship?', 'ഇന്റേൺഷിപ്പിൽ ഒരു ദിവസം എന്ത് ചെയ്യാനാണ് ഇഷ്ടം?', 'structure'],
];

const PLUS_PROJECTS = {
  pcm:['Which project would you try after PCM?', 'PCM കഴിഞ്ഞ് ഏത് പ്രോജക്ട് ചെയ്യാൻ ഇഷ്ടമാണ്?'],
  pcb:['Where would you take your interest in Biology?', 'ബയോളജിക്കു ശേഷം ഏത് പ്രോജക്ട് തിരഞ്ഞെടുക്കും?'],
  pcmb:['Would you rather build something or study life?', 'എന്തെങ്കിലും നിർമിക്കാനോ ജീവശാസ്ത്രം പഠിക്കാനോ ഇഷ്ടം?'],
  commerce:['Which project would you take on for a school fair?', 'സ്കൂൾ മേളയിൽ ഏത് ചുമതല തിരഞ്ഞെടുക്കും?'],
  arts:['Which Humanities project would you lead?', 'ഹ്യുമാനിറ്റീസിൽ ഏത് പ്രോജക്ടിന് നേതൃത്വം നൽകും?'],
  vocational:['Which hands-on project would you try first?', 'ഏത് പ്രായോഗിക പ്രവർത്തനം ആദ്യം ചെയ്യാൻ ഇഷ്ടമാണ്?'],
  other:['Which project would you choose?', 'ഏത് പ്രോജക്ട് തിരഞ്ഞെടുക്കും?'],
};

function assessmentQuestions(streamId = state.plusTwoStream) {
  const stream = PLUS_STREAMS[streamId];
  if (!stream) return PERSONALITY_QUESTIONS;
  const tailored = COURSE_QUESTIONS.map(([key,en,ml,image]) => ({
    id:'course-' + key, image, question:localized(key === 'project' ? PLUS_PROJECTS[streamId] : [en,ml]),
    hint:localized(stream.name) + ' · ' + localized(['Choose what interests you most.', 'ഏറ്റവും ഇഷ്ടമുള്ളത് തിരഞ്ഞെടുക്കൂ.']),
    options:stream.paths.map(value => ({value,label:localized(COURSE_PATHS[value][key])})),
  }));
  // Reuse the general scoring model while giving examples from the student's subjects.
  const [first, second] = stream.paths.map(id => COURSE_PATHS[id]);
  const general = PERSONALITY_QUESTIONS.map(q => {
    if (q.id === 'learning-style') return {...q, hint:localized([
      `Think about studying ${localized(first.topic).toLowerCase()}.`,
      `${localized(first.topic)} പഠിക്കുന്നതിനെക്കുറിച്ച് ചിന്തിക്കൂ.`
    ])};
    if (q.id === 'work-environment') return {...q, hint:localized([
      `Picture a day working in ${localized(first.name)} or ${localized(second.name)}.`,
      `${localized(first.name)} അല്ലെങ്കിൽ ${localized(second.name)} മേഖലയിൽ ഒരു ദിവസം സങ്കൽപ്പിക്കൂ.`
    ])};
    return q;
  });
  return [...tailored, ...general];
}

function streamPicker(selected, busy = false) {
  const title = localized(['Which stream did you take in Plus Two?', 'പ്ലസ് ടുവിൽ ഏത് സ്ട്രീമാണ് പഠിച്ചത്?']);
  return `<fieldset class="plus-picker">
    <legend>${title}</legend>
    ${Object.entries(PLUS_STREAMS).map(([id,stream]) => `
      <button type="button" data-plus-stream="${id}" aria-pressed="${selected === id}" ${busy ? 'disabled' : ''}>
        <img src="images/streamsphere/paths/${COURSE_PATHS[stream.paths[0]].field}.webp" alt="">
        <span><strong>${localized(stream.name)}</strong><small>${localized(stream.subjects)}</small></span>
        ${icon('check',18)}
      </button>`).join('')}
  </fieldset>`;
}

function startingArea() {
  return Math.max(0, INTEREST_GROUPS.findIndex(group => group.id === plusStream()?.area));
}

function setPlusStream(id) {
  if (state.plusTwoStream === id) return;
  state.plusTwoStream = id;
  state.areaIndex = startingArea();
  state.personalityIndex = 0;
  COURSE_QUESTIONS.forEach(([key]) => delete state.personality['course-' + key]);
  state.recommendations = null;
}

function courseRecommendations(scores, personalityAnswers) {
  const stream = plusStream();
  const votes = COURSE_QUESTIONS.map(([key]) => state.personality['course-' + key]);
  const interests = [...state.interests];
  const links = id => interests.filter(key => INTEREST_CAREERS[key]?.includes(id)).length;
  const impact = IMPACT_CAREERS[state.personality.impact] || [];
  // Compare plausible course families for this subject combination. Each
  // component is normalized across the same set, with no admission cutoffs.
  const paths = stream.paths.map(id => {
    const data = COURSE_PATHS[id];
    const careers = data.careers;
    const hits = interests.filter(key => INTEREST_CAREERS[key]?.some(c => careers.includes(c)));
    const choices = votes.filter(v => v === id).length;
    return {id, ...data, name:localized(data.name), choices, hits, affinity:scores[data.field],
      tagline:careers.slice(0,2).map(c => CAREERS[c].title).join(' · ')};
  });
  const total = key => paths.reduce((n,p) => n + key(p),0);
  const affinity = total(p => p.affinity);
  const direct = total(p => p.choices);
  const overlap = total(p => p.hits.length);
  for (const p of paths) {
    p.score = .45 * p.choices / (direct || 1) + .35 * p.affinity / (affinity || 1) +
      .20 * p.hits.length / (overlap || 1);
    const example = COURSE_QUESTIONS.find(([key]) => state.personality['course-' + key] === p.id);
    const reason = example ? localized([
      `One reason this fits is your choice “${localized(p[example[0]])}”.`,
      `നിങ്ങൾ തിരഞ്ഞെടുത്ത “${localized(p[example[0]])}” എന്ന പ്രവർത്തനം ഈ മേഖലയുമായി ബന്ധപ്പെട്ടതാണ്.`
    ]) : localized(['Another field to compare.', 'താരതമ്യം ചെയ്യാവുന്ന മറ്റൊരു മേഖല.']);
    p.description = localized([
      `Explore ${p.degrees.join(' or ')}. ${reason}`,
      `${localized(stream.name)} കഴിഞ്ഞ് ${p.degrees.join(' / ')} പരിഗണിക്കാം. ${reason}`
    ]);
  }
  paths.sort((a,b) => b.score - a.score || b.choices - a.choices);
  const sum = total(p => p.score) || 1;
  const sorted = paths.map(p => [p.id,p.score/sum]);
  const shares = toPercentages(Object.fromEntries(sorted),stream.paths);
  const streams = paths.slice(0,3);
  const primary = paths[0];
  const careerIds = [...new Set(paths.flatMap(p => p.careers))];
  const careers = careerIds.map(id => {
    const rank = paths.findIndex(p => p.careers.includes(id));
    return {id,...CAREERS[id],rank, relevance:links(id) + (impact.includes(id) ? .5 : 0),
      boost:rank === 0 || links(id) > 0};
  }).sort((a,b) => a.rank - b.rank || b.relevance - a.relevance);
  // The students API uses the five original field IDs.
  const fieldShares = emptyScores();
  paths.forEach(p => { fieldShares[p.field] += shares[p.id]; });
  return {sorted,shares,fieldShares,streams,primary,careers,profile:primary.description,
    catalog:Object.fromEntries(paths.map(p => [p.id,p])),
    strengths:deriveStrengths(personalityAnswers),
    interestLabels:interests.map(id => INTERESTS.find(i => i.id === id)?.label).filter(Boolean)};
}

function courseDetails(paths) {
  return paths.map(p => `<article class="ss-result-stream course-detail">
    <h3>${p.name}</h3>
    <p>${localized(p.work)}</p>
    <h4>${localized(['Courses to compare','പരിഗണിക്കാവുന്ന കോഴ്സുകൾ'])}</h4>
    <div class="ss-tags">${p.degrees.map(d => `<span class="ss-tag">${d}</span>`).join('')}</div>
    <h4>${localized(['Career paths','കരിയർ വഴികൾ'])}</h4>
    <p>${p.careers.map(id => CAREERS[id].title).join(' · ')}</p>
  </article>`).join('');
}
