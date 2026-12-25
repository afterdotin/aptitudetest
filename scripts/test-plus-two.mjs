import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({structuredClone, assert});
for (const asset of ['streamsphere-data','streamsphere-i18n','streamsphere-ml','plus-two','streamsphere']) {
  const source = readFileSync(new URL('../assets/' + asset + '.js', import.meta.url),'utf8');
  vm.runInContext(source.split('if (document.readyState')[0],context,{filename:asset});
}

vm.runInContext(`
  const legacy = '1.1.0-1.0-1.000000000000';
  assert(decodeResult(legacy));
  assert.equal(encodeResult(),legacy);
  assert.equal(assessmentQuestions().length,12);
  assert(!getRecommendations().catalog);
  assert(!decodeResult('2-unknown.1.0.0.000000000000000'));
  for (const language of ['en','ml']) {
    LANG = language;
    if (LANG === 'ml') applyMalayalamContent();
    for (const [id,stream] of Object.entries(PLUS_STREAMS)) {
      for (const pathId of stream.paths) {
        state.grade = 'after-12';
        setPlusStream(id);
        const questions = assessmentQuestions();
        assert.equal(questions.length,15);
        state.personality = Object.fromEntries(questions.map(q =>
          [q.id, q.id.startsWith('course-') ? pathId : q.options[0].value]));
        state.personalityIndex = 7;
        const saved = snapshotAnswers();
        const link = encodeResult();
        const rec = getRecommendations();
        assert.equal(rec.primary.id,pathId);
        assert.equal(Object.values(rec.shares).reduce((a,b)=>a+b),100);
        assert.equal(Object.values(rec.fieldShares).reduce((a,b)=>a+b),100);
        assert(rec.careers.every(c => c.title));
        assert(rec.primary.careers.includes(rec.careers[0].id));
        assert(!renderResults().includes('undefined'));
        assert(!renderCareers().includes('undefined'));
        assert(!renderGuidance().includes('undefined'));
        setPlusStream(null);
        assert(!state.personality['course-project']);
        applyAnswersSnapshot(saved);
        assert.equal(state.personalityIndex,7);
        assert.equal(encodeResult(),link);
        assert(decodeResult(link));
        assert.equal(getRecommendations().primary.id,pathId);
      }
    }
    applyAnswersSnapshot({grade:'after-12',currentStep:'personality'});
    assert.equal(resumeStepFor({answers:snapshotAnswers()}),'grade');
    assert(decodeResult('1.0.0-1.0-1.000000000000'));
    assert.equal(assessmentQuestions().length,12);
    assert(!getRecommendations().catalog);
  }
`,context);
console.log('Plus Two course rankings, translations, progress and share links passed.');
