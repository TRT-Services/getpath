/** The supplied full-stack outline is independent from legacy progress IDs. */
const CATALOG_URL = new URL('../data/fullstack.json', import.meta.url);
const CONTENT_URL = new URL('../data/fullstack-content.json', import.meta.url);
const GUIDES_URL = new URL('../data/fullstack-guides.json', import.meta.url);
let catalogPromise, contentPromise, guidesPromise;

async function fetchJSON(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Unable to load full-stack learning material (${response.status}). Please try again.`);
  return response.json();
}
function loadOutline() {
  catalogPromise ||= fetchJSON(CATALOG_URL).then(value => {
    if (!Array.isArray(value.items) || !Array.isArray(value.modules) || value.modules.length !== 67) throw new Error('The full-stack syllabus is incomplete.');
    return value;
  }).catch(error => { catalogPromise = null; throw error; });
  return catalogPromise;
}
function loadDetails() {
  contentPromise ||= fetchJSON(CONTENT_URL).catch(error => { contentPromise = null; throw error; });
  return contentPromise;
}
function loadGuides() {
  guidesPromise ||= fetchJSON(GUIDES_URL).then(raw => new Map((raw.modules || []).map(guide => [guide.moduleId, guide]))).catch(error => { guidesPromise = null; throw error; });
  return guidesPromise;
}

/** Set includeContent:false for navigation; detailed material remains lazy. */
export async function loadFullStack({ includeContent = true } = {}) {
  const outline = await loadOutline();
  return { ...outline, content: includeContent ? await loadDetails() : null };
}

/** Shared examples are honestly labeled module examples, not fabricated topic solutions. */
export async function loadFullStackContent(id) {
  const [content, guides] = await Promise.all([loadDetails(), loadGuides()]);
  const topic = content[id];
  if (!topic) return null;
  const guide = guides.get(topic.sourceModule);
  const question = topic.interviewQuestion || `Explain ${topic.topic}.`;
  return {
    ...topic,
    interviewQuestions: topic.interviewQuestions||[],
    topicPractice: topic.topicPractice || {
      question,
      answer: topic.definition,
      exercise: topic.learningObjective,
      solutionApproach: [
        `Identify the specific responsibility of ${topic.topic} within ${topic.sourceOutline?.submodule || 'this module'}.`,
        'Trace one concrete input or user action through the behavior and state what result is expected.',
        'Verify the result and one boundary or failure case; explain the trade-off rather than only naming the tool.'
      ]
    },
    ...(guide ? { moduleGuide: { ...guide, scope: `Shared worked example for Module ${topic.sourceModule} — ${guide.title}. It provides module context; it is not a separate implementation of every atomic topic.` } } : {})
  };
}
