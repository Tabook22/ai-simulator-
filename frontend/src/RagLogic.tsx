/**
 * Part 12, "RAG in depth": the logic behind RAG and the machinery underneath it.
 *
 *  - WhyRagExists: the two limits of every normal LLM (a limited context window, frozen knowledge).
 *  - LongContext: do very large context windows make RAG unnecessary? No, and why.
 *  - MeaningVectors: text turned into numbers that capture meaning, and search by meaning.
 *  - EmbeddingTables: the vocabulary and the embedding table, every token's starting point.
 *  - ChunkToVector: how a 150-word chunk becomes one vector, and how attention mixes its tokens.
 *  - SessionsAndContext: what a model sees in a new, a continuing and a closed chat.
 *
 * Token IDs in EmbeddingTables are real o200k_base IDs (tests/test_tokenizer.py). Vectors, angles and
 * token counts are illustrations. Illustrations live in public/reference/rag/.
 */
import { useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Icon } from './ui';
import type { IconName } from './ui';
import { t, useTx } from './FineTuneScenes';
import type { Text } from './FineTuneScenes';
import { tokenize } from './RagDeep';
import './rag-logic.css';

const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;
const tone = (color: string) => ({ ['--tone' as string]: color }) as CSSProperties;
const fmt = (value: number) => (value < 0 ? '−' : '') + Math.abs(value).toFixed(2);
const thousands = (value: number) => value.toLocaleString('en-US');

function Heading({ icon, children, testId }: { icon: IconName; children: ReactNode; testId?: string }) {
  return <h4 className="llm-sub ft-handson" data-testid={testId}><Icon name={icon} size={13}/>{children}</h4>;
}

/** An illustration from public/reference/rag; opens full size in a new tab. */
function Figure({ name, width, height, alt, caption, size = 0.62 }: { name: string; width: number; height: number; alt: Text; caption: Text; size?: number }) {
  const say = useTx();
  return <figure className="rl-fig" style={{ maxWidth: Math.round(width * size) }} data-testid={`rl-fig-${name}`}>
    <a href={asset(`reference/rag/${name}.webp`)} target="_blank" rel="noreferrer" aria-label={say(t('Open the illustration full size', 'افتح الرسم بالحجم الكامل'))}>
      <img src={asset(`reference/rag/${name}.webp`)} width={width} height={height} loading="lazy" alt={say(alt)}/>
    </a>
    <figcaption><Icon name="expand" size={11}/>{say(caption)}</figcaption>
  </figure>;
}

function Callout({ icon = 'bulb', color = '#ffc46b', title, children, testId }: { icon?: IconName; color?: string; title?: ReactNode; children: ReactNode; testId?: string }) {
  return <div className="rl-callout" style={tone(color)} data-testid={testId}>
    <Icon name={icon} size={16}/><div>{title && <b>{title}</b>}{children}</div>
  </div>;
}

// ================================================================ 1 · why RAG exists

const LIBRARY_TOKENS = 1_200_000;
const RAG_TOKENS = 5 * 300;
const WINDOWS = [8_000, 128_000, 1_000_000];

export function WhyRagExists() {
  const say = useTx();
  const [mode, setMode] = useState<'all' | 'rag'>('all');
  const [window, setWindow] = useState(WINDOWS[1]);
  const sent = mode === 'all' ? LIBRARY_TOKENS : RAG_TOKENS;
  const fits = sent <= window;
  const fill = Math.min(1, sent / window);
  return <div className="rl-block" data-testid="rl-why">
    <Heading icon="bulb">{say(t('The logic behind RAG: two limits of every normal LLM', 'المنطق وراء RAG: حدّان في كل نموذج لغوي عادي'))}</Heading>
    <p className="rl-did"><span>{say(t('Did you know?', 'هل تعلم؟'))}</span>{say(t('RAG was created to solve two main limitations of normal large language models.', 'أُنشئ RAG ليعالج قيدين رئيسيين في النماذج اللغوية الكبيرة العادية.'))}</p>
    <div className="rl-limits">
      <article style={tone('#5ee7ff')}>
        <span className="rl-num">1</span><Icon name="layers" size={22}/>
        <h5>{say(t('Limited context window', 'نافذة سياق محدودة'))}</h5>
        <p>{say(t('The model can only read a limited amount of text at one time. It cannot look at a whole long document, or many documents, at once.', 'لا يستطيع النموذج أن يقرأ إلا قدرًا محدودًا من النص في المرة الواحدة، فلا يستطيع أن ينظر إلى وثيقة طويلة كاملة، أو إلى وثائق كثيرة، دفعة واحدة.'))}</p>
      </article>
      <article style={tone('#a78bfa')}>
        <span className="rl-num">2</span><Icon name="lock" size={22}/>
        <h5>{say(t('Frozen knowledge', 'معرفة مجمَّدة'))}</h5>
        <p>{say(t('The model’s knowledge stops at the time it was trained. It does not know about new or private documents unless you give them to it.', 'تتوقف معرفة النموذج عند وقت تدريبه، فلا يعرف الوثائق الجديدة أو الخاصة ما لم تعطه إياها.'))}</p>
      </article>
    </div>
    <div className="rl-figrow">
      <Figure name="llm-limits" width={568} height={320} alt={t('LLM limitations: a robot with a limited context window and frozen knowledge, then a robot receiving helpful documents.', 'قيود النموذج اللغوي: روبوت بنافذة سياق محدودة ومعرفة مجمَّدة، ثم روبوت يتلقى وثائق مفيدة.')}
        caption={t('LLM limitations: a small window and frozen knowledge', 'قيود النموذج: نافذة صغيرة ومعرفة مجمَّدة')} size={0.75}/>
      <ul className="rl-answers">
        <li style={tone('#5ef2a0')}><Icon name="plus" size={15}/><span><b>{say(t('Keep adding new knowledge', 'أضف معرفة جديدة باستمرار'))}</b>{say(t('as documents, without retraining the model.', 'في صورة وثائق، دون إعادة تدريب النموذج.'))}</span></li>
        <li style={tone('#ffc46b')}><Icon name="search" size={15}/><span><b>{say(t('Retrieve only what is needed', 'استرجع ما تحتاج إليه فقط'))}</b>{say(t('the relevant parts, instead of reading every document whole.', 'الأجزاء ذات الصلة، بدل قراءة كل وثيقة كاملة.'))}</span></li>
      </ul>
    </div>
    <p className="pc-lead">{say(t('In simple words: an LLM is limited by the amount of text it can see and process at once, and the knowledge it learned during training cannot simply be added to. RAG solves both by finding the most relevant chunks in your documents and giving only those chunks to the model when you ask a question. The model can then use fresh, specific information without reading every document at once.',
      'بعبارة بسيطة: النموذج اللغوي محدود بكمية النص التي يستطيع أن يراها ويعالجها دفعة واحدة، والمعرفة التي تعلّمها في التدريب لا يمكن ببساطة الإضافة إليها. ويعالج RAG الأمرين بإيجاد أكثر المقاطع صلةً في وثائقك، وإعطاء تلك المقاطع وحدها للنموذج حين تسأل. فيستطيع النموذج أن يستخدم معلومات حديثة ومحددة دون أن يقرأ كل الوثائق دفعة واحدة.'))}</p>

    <h5 className="pc-h5">{say(t('How RAG works: chunk → embed → retrieve → answer', 'كيف يعمل RAG: قطّع ← ضمِّن ← استرجع ← أجب'))}</h5>
    <div className="rl-figrow">
      <Figure name="how-rag-works" width={544} height={320} alt={t('How RAG works: document chunking, an embedding model, a vector database, the user question turned into a vector, and retrieval sent to the LLM.', 'كيف يعمل RAG: تقطيع الوثائق، ونموذج تضمين، وقاعدة بيانات متجهات، وسؤال المستخدم محوَّلًا إلى متجه، والاسترجاع المرسَل إلى النموذج اللغوي.')}
        caption={t('How RAG works, in five steps', 'كيف يعمل RAG في خمس خطوات')} size={0.75}/>
      <ol className="rl-howlist" data-testid="rl-how">
        {[[t('Chunk the documents', 'قطّع الوثائق'), t('RAG starts by cutting the documents into smaller pieces called chunks.', 'يبدأ RAG بتقطيع الوثائق إلى أجزاء أصغر تُسمّى مقاطع.')],
          [t('Embed each chunk', 'ضمِّن كل مقطع'), t('The words of each chunk become tokens, and an embedding model turns the whole chunk into one meaning vector.', 'تتحوّل كلمات كل مقطع إلى رموز، ويحوّل نموذج التضمين المقطع كله إلى متجه معنى واحد.')],
          [t('Store the vectors', 'خزّن المتجهات'), t('The chunk vectors are stored in a vector database, with each chunk’s text and source.', 'تُخزَّن متجهات المقاطع في قاعدة بيانات متجهات، مع نص كل مقطع ومصدره.')],
          [t('Turn the question into a vector', 'حوّل السؤال إلى متجه'), t('When a user asks, the question is embedded the same way.', 'حين يسأل المستخدم، يُضمَّن السؤال بالطريقة نفسها.')],
          [t('Retrieve and send to the LLM', 'استرجع وأرسل إلى النموذج'), t('The closest chunks are retrieved and given to the LLM, which writes the answer from them.', 'تُسترجَع المقاطع الأقرب وتُعطى للنموذج اللغوي، فيكتب الإجابة منها.')]].map(([name, text], i) =>
          <li key={i}><b>{say(name)}</b><span>{say(text)}</span></li>)}
      </ol>
    </div>
    <div className="rl-window" data-testid="rl-window">
      <div className="rl-window-controls">
        <div className="ft-tabs" role="group" aria-label={say(t('What to send', 'ما الذي يُرسَل'))}>
          <button type="button" className={mode === 'all' ? 'current' : ''} aria-pressed={mode === 'all'} onClick={() => setMode('all')} data-testid="rl-send-all">{say(t('Send the whole library', 'أرسل المكتبة كلها'))}</button>
          <button type="button" className={mode === 'rag' ? 'current' : ''} aria-pressed={mode === 'rag'} onClick={() => setMode('rag')} data-testid="rl-send-rag">{say(t('Send only the relevant chunks (RAG)', 'أرسل المقاطع ذات الصلة فقط (RAG)'))}</button>
        </div>
        <label className="rl-select">{say(t('Context window', 'نافذة السياق'))}
          <select value={window} onChange={event => setWindow(Number(event.target.value))} data-testid="rl-window-size">
            {WINDOWS.map(size => <option key={size} value={size}>{thousands(size)} {say(t('tokens', 'رمز'))}</option>)}
          </select>
        </label>
      </div>
      <div className={`rl-meter${fits ? ' ok' : ' over'}`}><i style={{ width: `${fill * 100}%` }}/><span dir="ltr">{thousands(sent)} / {thousands(window)}</span></div>
      <p className={`rl-verdict${fits ? ' ok' : ' over'}`} data-testid="rl-verdict"><Icon name={fits ? 'check' : 'close'} size={15}/>{fits
        ? say(t(`It fits: ${thousands(sent)} tokens use ${(fill * 100).toFixed(fill < 0.01 ? 2 : 1)}% of the window, and they are exactly the passages the question needs.`, `يتسع: ${thousands(sent)} رمز تشغل ${(fill * 100).toFixed(fill < 0.01 ? 2 : 1)}٪ من النافذة، وهي بالضبط المقاطع التي يحتاج إليها السؤال.`))
        : say(t(`It does not fit: the library is ${thousands(LIBRARY_TOKENS)} tokens (40 documents), more than this window can hold. And even when it fits, the model would read all of it for every question.`, `لا يتسع: المكتبة ${thousands(LIBRARY_TOKENS)} رمز (40 وثيقة)، أكثر مما تحمله هذه النافذة. وحتى حين يتسع، سيقرأ النموذج كل ذلك مع كل سؤال.`))}</p>
      <small className="rl-small">{say(t('Illustrative numbers: 40 documents of about 30,000 tokens each, and RAG sending 5 chunks of about 300 tokens.', 'أرقام توضيحية: 40 وثيقة في كل منها نحو 30,000 رمز، و RAG يرسل 5 مقاطع في كل منها نحو 300 رمز.'))}</small>
    </div>

    <h5 className="pc-h5">{say(t('Before and after RAG', 'قبل RAG وبعده'))}</h5>
    <div className="rl-figrow">
      <Figure name="rag-solves" width={560} height={308} alt={t('Without RAG the robot says “I don’t know new info”; with RAG, holding relevant chunks, it says “With the right context, I can answer correctly!”', 'دون RAG يقول الروبوت «لا أعرف المعلومات الجديدة»، ومع RAG وبين يديه المقاطع ذات الصلة يقول «مع السياق الصحيح أستطيع أن أجيب بدقة!»')}
        caption={t('RAG solves the problem: from a confused LLM to an informed, accurate one', 'RAG يحل المشكلة: من نموذج حائر إلى نموذج مطّلع ودقيق')} size={0.75}/>
      <Callout icon="target" color="#5ef2a0" title={say(t('The whole idea in one sentence', 'الفكرة كلها في جملة'))} testId="rl-summary">
        <p>{say(t('“Don’t give the model the whole document.” RAG first finds the small parts that are most relevant to the question, using meaning vectors, and then lets the model, which can read and reason, read only those parts and answer.',
          '«لا تعطِ النموذج الوثيقة كلها.» يجد RAG أولًا الأجزاء الصغيرة الأكثر صلة بالسؤال، باستخدام متجهات المعنى، ثم يترك النموذج، القادر على القراءة والاستنتاج، يقرأ تلك الأجزاء وحدها ويجيب.'))}</p>
        <p>{say(t('Chunking matters, but the real power comes from turning everything into meaning vectors and retrieving only the matching pieces. That is what makes RAG efficient and accurate.', 'التقطيع مهم، لكن القوة الحقيقية تأتي من تحويل كل شيء إلى متجهات معنى واسترجاع القطع المطابقة وحدها. وهذا ما يجعل RAG فعّالًا ودقيقًا.'))}</p>
      </Callout>
    </div>
  </div>;
}

// ================================================================ 2 · long context

const LONG_ROWS: { icon: IconName; problem: Text; solved: 'no' | 'partly'; why: Text }[] = [
  { icon: 'gauge', problem: t('Cost and speed', 'التكلفة والسرعة'), solved: 'no', why: t('Processing 100,000 to 1,000,000 tokens for every question is expensive and slow. RAG sends only the few relevant chunks.', 'معالجة 100,000 إلى 1,000,000 رمز مع كل سؤال مكلفة وبطيئة. أما RAG فيرسل المقاطع القليلة ذات الصلة فقط.') },
  { icon: 'target', problem: t('Focus and accuracy', 'التركيز والدقة'), solved: 'partly', why: t('Models often get “lost in the middle” of very long texts and miss details placed there. RAG gives only the most relevant parts.', 'كثيرًا ما «تضيع» النماذج في منتصف النصوص الطويلة جدًا وتفوتها التفاصيل الموضوعة هناك. أما RAG فيقدّم الأجزاء الأكثر صلة فقط.') },
  { icon: 'lock', problem: t('Private and new knowledge', 'المعرفة الخاصة والجديدة'), solved: 'no', why: t('A bigger window does not teach the model your private documents, or anything that appeared after training.', 'النافذة الأكبر لا تعلّم النموذج وثائقك الخاصة، ولا أي شيء ظهر بعد تدريبه.') },
  { icon: 'library', problem: t('Huge knowledge bases', 'قواعد المعرفة الضخمة'), solved: 'no', why: t('Even a one-million-token window cannot hold millions of documents. RAG can search across all of them.', 'حتى نافذة المليون رمز لا تستوعب ملايين الوثائق، أما RAG فيستطيع البحث فيها كلها.') },
  { icon: 'search', problem: t('Precision', 'الدقة في الاختيار'), solved: 'no', why: t('Retrieving the best-matching chunks is often more accurate than dumping everything into the prompt.', 'استرجاع أنسب المقاطع كثيرًا ما يكون أدق من إلقاء كل شيء في التلقين.') },
];

export function LongContext() {
  const say = useTx();
  return <div className="rl-block" data-testid="rl-long">
    <Heading icon="help">{say(t('Models now have very large context windows. Is RAG still important?', 'أصبحت للنماذج نوافذ سياق كبيرة جدًا. فهل ما زال RAG مهمًا؟'))}</Heading>
    <p className="pc-lead">{say(t('Yes. Context windows of 128,000, 200,000 or even more than a million tokens are helpful, but they do not remove the main reasons RAG exists.',
      'نعم. نوافذ السياق التي تبلغ 128,000 أو 200,000 رمز، أو حتى أكثر من مليون رمز، مفيدة، لكنها لا تزيل الأسباب الرئيسية لوجود RAG.'))}</p>
    <div className="rl-long" role="table" aria-label={say(t('Why RAG remains useful', 'لماذا يبقى RAG مفيدًا'))}>
      <div className="row head" role="row"><span role="columnheader">{say(t('Problem', 'المشكلة'))}</span><span role="columnheader">{say(t('Does a large window solve it?', 'هل تحلها النافذة الكبيرة؟'))}</span><span role="columnheader">{say(t('Why RAG still helps', 'لماذا يبقى RAG مفيدًا'))}</span></div>
      {LONG_ROWS.map(row => <div key={row.problem.en} className="row" role="row" data-testid={`rl-long-${row.solved}`}>
        <span role="rowheader"><Icon name={row.icon} size={15}/><b>{say(row.problem)}</b></span>
        <span role="cell"><em className={row.solved}>{row.solved === 'no' ? say(t('No', 'لا')) : say(t('Partly', 'جزئيًا'))}</em></span>
        <span role="cell">{say(row.why)}</span>
      </div>)}
    </div>
    <p className="pc-note"><Icon name="bulb" size={13}/>{say(t('Large windows and RAG work together: RAG chooses what deserves to be in the window, and the window gives the model room to read it carefully.', 'النوافذ الكبيرة و RAG يعملان معًا: يختار RAG ما يستحق أن يكون في النافذة، وتعطي النافذة النموذج مساحة ليقرأه بعناية.'))}</p>
  </div>;
}

// ================================================================ 3 · meaning vectors

const QUESTION: Text = t('How do I change my password?', 'كيف أغيّر كلمة المرور؟');
const CHUNKS: { key: string; text: Text; angle: number; shared: number }[] = [
  { key: 'reset', text: t('Steps to reset your account login credentials', 'خطوات إعادة تعيين بيانات الدخول إلى حسابك'), angle: 14, shared: 0 },
  { key: 'forgot', text: t('Forgot your sign-in details? Here is how to recover them.', 'نسيت بيانات الدخول؟ إليك كيف تستعيدها.'), angle: -24, shared: 1 },
  { key: 'font', text: t('How do I change the font size on my screen?', 'كيف أغيّر حجم الخط على شاشتي؟'), angle: 58, shared: 5 },
  { key: 'hours', text: t('Library opening hours and holiday dates', 'مواعيد عمل المكتبة وأيام العطل'), angle: -81, shared: 0 },
];
/** The question points straight up; each chunk's arrow is turned by its angle (degrees) to one side or the other. */
const ORIGIN = { x: 160, y: 176 };

export function MeaningVectors() {
  const say = useTx();
  const [pick, setPick] = useState('reset');
  const scored = CHUNKS.map(chunk => ({ ...chunk, cos: Math.cos((Math.abs(chunk.angle) * Math.PI) / 180) })).sort((a, b) => b.cos - a.cos);
  const chosen = scored.find(chunk => chunk.key === pick)!;
  const end = (angle: number, length = 128) => {
    const radians = ((90 + angle) * Math.PI) / 180;
    return { x: ORIGIN.x + Math.cos(radians) * length, y: ORIGIN.y - Math.sin(radians) * length };
  };
  const q = end(0, 150);
  const arcFrom = end(0, 52), arcTo = end(chosen.angle, 52);
  const arc = `M${arcFrom.x} ${arcFrom.y} A52 52 0 0 ${chosen.angle > 0 ? 0 : 1} ${arcTo.x} ${arcTo.y}`;
  return <div className="rl-block" data-testid="rl-meaning">
    <Heading icon="sparkle">{say(t('Meaning vectors: searching by meaning, not by words', 'متجهات المعنى: البحث بالمعنى لا بالكلمات'))}</Heading>
    <Callout icon="tokens" color="#a78bfa">
      <p>{say(t('“Converting to meaning” or “meaning vectors” means turning text into a list of numbers that represents what the text is about, not the exact words it uses.', '«التحويل إلى معنى» أو «متجهات المعنى» يعني تحويل النص إلى قائمة أرقام تمثّل موضوع النص، لا الكلمات الحرفية التي يستخدمها.'))}</p>
    </Callout>
    <div className="rl-two">
      <div>
        <h5 className="rl-h5">{say(t('When we “convert a chunk into a meaning vector”, we mean:', 'حين نقول «نحوّل المقطع إلى متجه معنى» فإننا نعني:'))}</h5>
        <ol className="rl-steps">
          <li>{say(t('The embedding model reads the whole chunk.', 'يقرأ نموذج التضمين المقطع كله.'))}</li>
          <li>{say(t('It creates a fixed-size list of numbers, for example 384, 768 or 1,024 numbers, depending on the model.', 'ينشئ قائمة أرقام ثابتة الطول، مثل 384 أو 768 أو 1,024 رقمًا، بحسب النموذج.'))}</li>
          <li>{say(t('That list is a summary of the meaning of the chunk. These summaries are what the vector database stores.', 'هذه القائمة ملخّص لمعنى المقطع، وهذه الملخّصات هي ما تخزّنه قاعدة بيانات المتجهات.'))}</li>
          <li>{say(t('Chunks about similar ideas get similar lists of numbers: their vectors point in similar directions. The meaning is in the direction, and similar meanings point close together.', 'المقاطع التي تتناول أفكارًا متشابهة تحصل على قوائم أرقام متشابهة، فتشير متجهاتها في اتجاهات متقاربة. المعنى في الاتجاه، والمعاني المتشابهة تتجه متقاربة.'))}</li>
        </ol>
        <p className="rl-small">{say(t('These number lists are called meaning vectors, or embeddings.', 'تُسمّى قوائم الأرقام هذه متجهات المعنى أو التضمينات.'))}</p>
      </div>
      <div className="rl-compass" data-testid="rl-compass">
        <svg viewBox="0 0 320 186" role="img" aria-label={say(t('Meaning vectors drawn as arrows: the closer the direction, the closer the meaning', 'متجهات المعنى مرسومة أسهمًا: كلما تقارب الاتجاه تقارب المعنى'))}>
          <defs><marker id="rl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="context-stroke"/></marker></defs>
          <path d={arc} className="rl-arc"/>
          <text x={(arcFrom.x + arcTo.x) / 2 + (chosen.angle > 0 ? -16 : 16)} y={Math.min(arcFrom.y, arcTo.y) + 14} className="rl-angle" textAnchor="middle">{Math.abs(chosen.angle)}°</text>
          {CHUNKS.map(chunk => { const p = end(chunk.angle); return <g key={chunk.key} className={`rl-arrow${pick === chunk.key ? ' on' : ''}`} onClick={() => setPick(chunk.key)}>
            <line x1={ORIGIN.x} y1={ORIGIN.y} x2={p.x} y2={p.y} markerEnd="url(#rl-head)"/>
            <circle cx={p.x} cy={p.y} r="9"/>
          </g>; })}
          <line x1={ORIGIN.x} y1={ORIGIN.y} x2={q.x} y2={q.y} className="rl-q" markerEnd="url(#rl-head)"/>
          <text x={q.x + 8} y={q.y + 10} className="rl-qlabel">?</text>
        </svg>
        <p className="rl-small">{say(t('Real meaning vectors have hundreds of numbers. This picture squeezes them into two so you can see the angles.', 'متجهات المعنى الحقيقية فيها مئات الأرقام، وهذه الصورة تختصرها إلى اثنين لترى الزوايا.'))}</p>
      </div>
    </div>

    <h5 className="pc-h5">{say(t('Why we do this: the question and the chunk use different words', 'لماذا نفعل ذلك: السؤال والمقطع يستخدمان كلمات مختلفة'))}</h5>
    <p className="rl-question"><Icon name="help" size={15}/><b>{say(QUESTION)}</b></p>
    <div className="rl-ranks" data-testid="rl-ranks">
      {scored.map((chunk, rank) => <button key={chunk.key} type="button" className={`${pick === chunk.key ? 'on' : ''}${rank < 2 ? ' kept' : ''}`} aria-pressed={pick === chunk.key} onClick={() => setPick(chunk.key)} data-testid={`rl-chunk-${chunk.key}`}>
        <span className="rl-rank">{rank + 1}</span><span className="rl-ctext">{say(chunk.text)}<small>{say(t(`${chunk.shared} ${chunk.shared === 1 ? 'word' : 'words'} in common with the question`, `كلمات مشتركة مع السؤال: ${chunk.shared}`))}</small></span>
        <span className="rl-cos" dir="ltr"><i style={{ width: `${Math.max(0, chunk.cos) * 100}%` }}/>{chunk.cos.toFixed(2)}</span>
        {rank < 2 && <em>{say(t('retrieved', 'مسترجَع'))}</em>}
      </button>)}
    </div>
    <p className="pc-note" data-testid="rl-meaning-note"><Icon name="bulb" size={13}/>{chosen.key === 'font'
      ? say(t('This chunk shares five words with the question (“How do I change my”), yet its meaning is about the screen, not the password. Its direction is far away, so it is not retrieved. Keyword search would have ranked it first.', 'يشترك هذا المقطع مع السؤال في خمس كلمات، لكن معناه عن الشاشة لا عن كلمة المرور. اتجاهه بعيد، فلا يُسترجَع. أما البحث بالكلمات فكان سيضعه أولًا.'))
      : say(t(`Cosine similarity ${chosen.cos.toFixed(2)}. ${chosen.shared <= 1 ? 'It shares almost no words with the question, but its meaning vector points close to the question’s, so the system finds it.' : ''}`, `تشابه جيب التمام ${chosen.cos.toFixed(2)}. ${chosen.shared <= 1 ? 'لا يكاد يشترك مع السؤال في أي كلمة، لكن متجه معناه يتجه قريبًا من متجه السؤال، فيجده النظام.' : ''}`))}</p>

    <h5 className="pc-h5">{say(t('What “first find the most relevant parts, using meaning vectors” means', 'ماذا تعني «جد الأجزاء الأكثر صلة أولًا باستخدام متجهات المعنى»'))}</h5>
    <ol className="rl-flow3">
      <li style={tone('#5ee7ff')}><Icon name="tokens" size={16}/>{say(t('Turn the question into a meaning vector.', 'حوّل السؤال إلى متجه معنى.'))}</li>
      <li style={tone('#ffc46b')}><Icon name="target" size={16}/>{say(t('Compare it with the meaning vectors of all chunks, using cosine similarity.', 'قارنه بمتجهات معنى كل المقاطع باستخدام تشابه جيب التمام.'))}</li>
      <li style={tone('#5ef2a0')}><Icon name="check" size={16}/>{say(t('Bring back only the chunks whose meaning is closest to the question.', 'أعد المقاطع الأقرب معنًى إلى السؤال فقط.'))}</li>
    </ol>
    <p className="rl-quote"><Icon name="bookmark" size={15}/>{say(t('Meaning vectors are numerical fingerprints of meaning. They let the system match ideas instead of exact words, and that is the core power of the retrieval step in RAG.', 'متجهات المعنى بصمات رقمية للمعنى، تتيح للنظام أن يطابق الأفكار بدل الكلمات الحرفية، وهذه هي القوة الجوهرية لخطوة الاسترجاع في RAG.'))}</p>
  </div>;
}

// ================================================================ 4 · vocabulary and embedding tables

/** Real o200k_base tokens and IDs. */
export const DOG_BARKING = [[976, 'The'], [6446, ' dog'], [382, ' is'], [170947, ' barking'], [13, '.']];
export const DOG_SLEEPING = [[976, 'The'], [6446, ' dog'], [382, ' is'], [30515, ' sleeping'], [13, '.']];
export const RESET_PASSWORD = [[17518, 'Reset'], [922, ' my'], [6088, ' password'], [13, '.']];
const EXAMPLES: { key: string; tokens: (string | number)[][] }[] = [
  { key: 'barking', tokens: DOG_BARKING }, { key: 'sleeping', tokens: DOG_SLEEPING }, { key: 'password', tokens: RESET_PASSWORD },
];

function seeded(seed: number, size: number) {
  let value = seed * 2654435761 >>> 0;
  return Array.from({ length: size }, () => { value = Math.imul(value ^ (value >>> 15), 2246822507) >>> 0; return ((value % 2001) / 1000) - 1; });
}
/** The fixed row of the embedding table for one token ID (illustrative numbers). */
const startVector = (id: number) => seeded(id, 4);
/** The same token after attention: its own row mixed with the rest of the sentence (illustrative). */
function contextVector(ids: number[], index: number) {
  const own = startVector(ids[index]);
  const others = ids.filter((_, i) => i !== index).map(startVector);
  return own.map((value, d) => 0.55 * value + 0.45 * others.reduce((sum, row) => sum + row[d], 0) / Math.max(1, others.length));
}
const piece = (text: string) => text.replace(/^ /, '·');

export function EmbeddingTables() {
  const say = useTx();
  const [example, setExample] = useState('barking');
  const [token, setToken] = useState(1);
  const tokens = EXAMPLES.find(item => item.key === example)!.tokens as [number, string][];
  const ids = tokens.map(([id]) => id);
  const index = Math.min(token, tokens.length - 1);
  const start = startVector(ids[index]);
  const context = contextVector(ids, index);
  const otherDog = example === 'barking' ? DOG_SLEEPING : example === 'sleeping' ? DOG_BARKING : null;
  return <div className="rl-block" data-testid="rl-tables">
    <Heading icon="grid">{say(t('Vocabulary and embedding tables: every token’s starting point', 'جدول المفردات وجدول التضمين: نقطة انطلاق كل رمز'))}</Heading>
    <p className="pc-lead">{say(t('Before a model can mix anything, two tables turn text into numbers. They are the starting point for both the embedding model that indexes your chunks and the LLM that writes the answer.', 'قبل أن يمزج النموذج أي شيء، يحوّل جدولان النص إلى أرقام. وهما نقطة الانطلاق لنموذج التضمين الذي يفهرس مقاطعك، وللنموذج اللغوي الذي يكتب الإجابة.'))}</p>
    <div className="rl-tables">
      <article style={tone('#5ee7ff')}>
        <h5><Icon name="book" size={15}/>{say(t('Vocabulary (token table)', 'المفردات (جدول الرموز)'))}</h5>
        <ol><li>{say(t('Holds the list of tokens and their IDs.', 'يحفظ قائمة الرموز وأرقامها.'))}</li><li>{say(t('Converts text into token IDs.', 'يحوّل النص إلى أرقام رموز.'))}</li></ol>
      </article>
      <article style={tone('#a78bfa')}>
        <h5><Icon name="grid" size={15}/>{say(t('Embedding table', 'جدول التضمين'))}</h5>
        <ol><li>{say(t('Holds a fixed starting vector for each token ID.', 'يحفظ متجهًا ابتدائيًا ثابتًا لكل رقم رمز.'))}</li><li>{say(t('Converts those IDs into vectors that carry the initial meaning.', 'يحوّل تلك الأرقام إلى متجهات تحمل المعنى الأولي.'))}</li></ol>
      </article>
    </div>
    <div className="rl-chain" dir="ltr">
      {[t('Text', 'النص'), t('Vocabulary', 'المفردات'), t('Token IDs', 'أرقام الرموز'), t('Embedding table', 'جدول التضمين'), t('Starting vectors', 'المتجهات الابتدائية'), t('Attention takes over', 'يتولّى الانتباه')].map((step, i) =>
        <span key={i} className={i === 5 ? 'last' : ''}>{i > 0 && <Icon name="arrow" size={13}/>}<b>{say(step)}</b></span>)}
    </div>

    <div className="rl-tablelab" data-testid="rl-tablelab">
      <div className="ft-tabs" role="group" aria-label={say(t('Example sentence', 'جملة المثال'))}>
        {EXAMPLES.map(item => <button key={item.key} type="button" className={example === item.key ? 'current' : ''} aria-pressed={example === item.key}
          onClick={() => { setExample(item.key); setToken(1); }} data-testid={`rl-ex-${item.key}`}><bdi>{item.tokens.map(([, text]) => text).join('')}</bdi></button>)}
      </div>
      <div className="rl-lookup" dir="ltr">
        <div className="rl-vocab"><b>{say(t('Vocabulary: token → ID', 'المفردات: رمز ← رقم'))}</b>
          {tokens.map(([id, text], i) => <button key={i} type="button" className={i === index ? 'on' : ''} onClick={() => setToken(i)} data-testid={`rl-token-${i}`}><code data-keep>{piece(text)}</code><span>{id}</span></button>)}
        </div>
        <Icon name="arrow" size={18}/>
        <div className="rl-embed"><b>{say(t('Embedding table: ID → starting vector', 'جدول التضمين: رقم ← متجه ابتدائي'))}</b>
          {tokens.map(([id], i) => <div key={i} className={i === index ? 'on' : ''}><span>{id}</span><code data-keep>[{startVector(id).map(fmt).join(', ')}, …]</code></div>)}
        </div>
      </div>
      <div className="rl-context" data-testid="rl-context">
        <div><small>{say(t('Starting vector (fixed, the same in every sentence)', 'المتجه الابتدائي (ثابت، نفسه في كل جملة)'))}</small><code dir="ltr" data-keep>{piece(tokens[index][1])} → [{start.map(fmt).join(', ')}, …]</code></div>
        <div className="after"><small>{say(t('After attention (changed by the words around it)', 'بعد الانتباه (غيّرته الكلمات المحيطة به)'))}</small><code dir="ltr" data-keep>{piece(tokens[index][1])} → [{context.map(fmt).join(', ')}, …]</code></div>
      </div>
      {otherDog && tokens[index][1] === ' dog' && <p className="rl-small" data-testid="rl-dog-note"><Icon name="check" size={12}/>{say(t(`“dog” has the same ID (6446) and the same starting vector in “${otherDog.map(([, text]) => text).join('')}”, but after attention its vector is different, because its neighbours are different.`, `لكلمة «dog» الرقم نفسه (6446) والمتجه الابتدائي نفسه في «${otherDog.map(([, text]) => text).join('')}»، لكن متجهها بعد الانتباه مختلف، لأن جيرانها مختلفون.`))}</p>}
      <small className="rl-small">{say(t('The token IDs come from a real vocabulary (o200k_base). The vector numbers are illustrations: real rows hold hundreds or thousands of numbers.', 'أرقام الرموز من مفردات حقيقية (o200k_base). أما أرقام المتجهات فتوضيحية، فالصفوف الحقيقية فيها مئات أو آلاف الأرقام.'))}</small>
    </div>

    <div className="rl-figrow">
      <Figure name="vocab-embedding" width={650} height={348} alt={t('The tokenizer breaks “The dog is barking” into tokens, the vocabulary gives each an ID, and the embedding table gives each ID its fixed starting vector.', 'يقسّم المُرمِّز «The dog is barking» إلى رموز، وتعطي المفردات كلَّ رمز رقمًا، ويعطي جدول التضمين كلَّ رقم متجهه الابتدائي الثابت.')}
        caption={t('How the vocabulary and the embedding table work together', 'كيف يعمل جدول المفردات وجدول التضمين معًا')}/>
      <Figure name="embedding-table" width={728} height={408} alt={t('An embedding table: dog, cat, password and capital, each with its own fixed starting vector.', 'جدول تضمين: dog و cat و password و capital، لكلٍّ منها متجهه الابتدائي الثابت.')}
        caption={t('Every token starts with its fixed vector from this table', 'كل رمز يبدأ بمتجهه الثابت من هذا الجدول')}/>
    </div>
    <ul className="rl-facts">
      <li>{say(t('Inside every LLM there is a large table called the embedding matrix, or embedding table. Each token has its own row.', 'داخل كل نموذج لغوي جدول كبير يُسمّى مصفوفة التضمين أو جدول التضمين، ولكل رمز صفّه الخاص.'))}</li>
      <li>{say(t('That row is a fixed list of numbers. “dog” always starts with exactly the same list; “cat” starts with a different one; “password” with yet another.', 'هذا الصف قائمة أرقام ثابتة: «dog» تبدأ دائمًا بالقائمة نفسها تمامًا، و«cat» بقائمة مختلفة، و«password» بقائمة أخرى.'))}</li>
      <li>{say(t('The starting vectors are learned during training and then stay fixed while the model is used.', 'تُتعلَّم المتجهات الابتدائية أثناء التدريب، ثم تبقى ثابتة أثناء استخدام النموذج.'))}</li>
      <li>{say(t('A word does not keep its starting list all the way through: attention modifies it, layer by layer, using the words around it.', 'لا تحتفظ الكلمة بقائمتها الابتدائية حتى النهاية، بل يعدّلها الانتباه طبقةً بعد طبقة بحسب الكلمات المحيطة بها.'))}</li>
    </ul>
  </div>;
}

// ================================================================ 5 · a 150-word chunk becomes one vector

const SAMPLE_CHUNK: Text = t(
  'Frankincense trees grow in the dry mountains and valleys of Dhofar, in southern Oman. The tree, Boswellia sacra, is small, with papery bark that peels in thin layers. To collect the resin, harvesters make small, careful cuts in the bark. A milky sap seeps out and slowly hardens in the air. After some days the drops have dried into pale tears of resin, which are scraped off and gathered. Several cuts are made over a season. The resin is burned as incense in homes, at gatherings and on special occasions, and it is also used in traditional practices. For centuries frankincense from Dhofar was traded across Arabia and beyond, by land and by sea. Sites linked to this trade, including Shisr, Khor Rori, Al-Baleed and Wadi Dawkah, are protected together as the Land of Frankincense, a UNESCO World Heritage property. Today the resin is still sold in the markets of Salalah.',
  'تنمو أشجار اللبان في الجبال والأودية الجافة في ظفار جنوب عُمان. والشجرة، Boswellia sacra، صغيرة، لحاؤها ورقي يتقشّر في طبقات رقيقة. ولجمع الراتنج يُحدث الجامعون جروحًا صغيرة دقيقة في اللحاء، فيسيل نسغ حليبي ويتصلّب ببطء في الهواء. وبعد أيام تجف القطرات فتصير دموعًا شاحبة من الراتنج، تُكشط وتُجمع. وتُحدث جروح عدة على مدى الموسم. ويُحرق الراتنج بخورًا في البيوت وفي التجمعات والمناسبات الخاصة، ويُستخدم كذلك في الممارسات التقليدية. وعلى مدى قرون كان لبان ظفار يُتاجَر به في أنحاء الجزيرة العربية وما وراءها برًّا وبحرًا. وتُحمى معًا مواقع مرتبطة بهذه التجارة، منها شصر وخور روري والبليد ووادي دوكة، باسم «أرض اللبان»، وهي من مواقع التراث العالمي لليونسكو. ولا يزال الراتنج يُباع اليوم في أسواق صلالة.');

const CHUNK_STEPS: { icon: IconName; name: Text; text: Text }[] = [
  { icon: 'file', name: t('The chunk enters', 'يدخل المقطع'), text: t('One chunk of about 150 words, cut from a longer document.', 'مقطع واحد من نحو 150 كلمة، مقتطَع من وثيقة أطول.') },
  { icon: 'tokens', name: t('Tokenizer → many tokens', 'المُرمِّز ← رموز كثيرة'), text: t('The tokenizer breaks the chunk into many tokens, each with its ID from the vocabulary.', 'يقسّم المُرمِّز المقطع إلى رموز كثيرة، لكلٍّ منها رقمه من المفردات.') },
  { icon: 'grid', name: t('Embedding table → a starting vector for each token', 'جدول التضمين ← متجه ابتدائي لكل رمز'), text: t('Each token ID looks up its fixed starting vector.', 'يبحث كل رقم رمز عن متجهه الابتدائي الثابت.') },
  { icon: 'network', name: t('Model layers + attention mix all the tokens', 'طبقات النموذج + الانتباه تمزج كل الرموز'), text: t('Layer after layer, attention mixes the tokens together, so each one carries information from the whole chunk.', 'طبقةً بعد طبقة يمزج الانتباه الرموز معًا، فيحمل كل رمز معلومات من المقطع كله.') },
  { icon: 'sparkle', name: t('One final vector: the meaning of the whole chunk', 'متجه نهائي واحد: معنى المقطع كله'), text: t('The token vectors are pooled, for example averaged, into one fixed-size vector.', 'تُجمَّع متجهات الرموز، مثلًا بأخذ متوسطها، في متجه واحد ثابت الطول.') },
  { icon: 'layers', name: t('Stored in the vector database', 'يُخزَّن في قاعدة بيانات المتجهات'), text: t('That one vector is stored with the chunk’s text and its source, ready for similarity search.', 'يُخزَّن هذا المتجه الواحد مع نص المقطع ومصدره، جاهزًا للبحث بالتشابه.') },
];

const GROUP: Text[] = [
  t('Everyone in the room can hear everyone else.', 'كل من في الغرفة يسمع الجميع.'),
  t('Each person decides which voices matter more for their own understanding.', 'كل شخص يقرّر أي الأصوات أهم لفهمه.'),
  t('After listening, each person’s understanding changes based on what the others said.', 'بعد الاستماع يتغيّر فهم كل شخص بحسب ما قاله الآخرون.'),
  t('After several rounds of discussion, the whole group shares one understanding.', 'بعد جولات عدة من النقاش، يصل الفريق كله إلى فهم مشترك.'),
];

export function ChunkToVector() {
  const say = useTx();
  const [step, setStep] = useState(0);
  const [layers, setLayers] = useState(1);
  const tokens = useMemo(() => tokenize(SAMPLE_CHUNK.en), []);
  const words = SAMPLE_CHUNK.en.split(/\s+/).length;
  const rows = useMemo(() => tokens.map(token => seeded(token.id, 8)), [tokens]);
  const pooled = useMemo(() => rows[0].map((_, d) => rows.reduce((sum, row) => sum + row[d], 0) / rows.length), [rows]);
  const scale = Math.max(...pooled.map(Math.abs)) || 1;
  return <div className="rl-block" data-testid="rl-chunk">
    <Heading icon="chip">{say(t('How a 150-word chunk becomes one meaning vector', 'كيف يصبح مقطع من 150 كلمة متجه معنى واحدًا'))}</Heading>
    <Callout icon="bulb" color="#ff8fb8" title={say(t('Remember: in RAG, embedding happens at the chunk level, before storage', 'تذكّر: في RAG يكون التضمين على مستوى المقطع، قبل التخزين'))}>
      <p>{say(t('The tokenizer runs first, even in RAG: every word becomes tokens, and every token gets a starting vector. Then the embedding model mixes all of them and outputs one summary vector for the entire chunk. That one vector, the overall meaning of the chunk, is what gets stored. RAG does not store a vector for every single word. The LLM works token by token only later, when it is actually writing the answer.',
        'يعمل المُرمِّز أولًا حتى في RAG: تتحوّل كل كلمة إلى رموز، ويأخذ كل رمز متجهًا ابتدائيًا. ثم يمزجها نموذج التضمين كلها ويُخرج متجهًا ملخِّصًا واحدًا للمقطع كله. وهذا المتجه الواحد، أي المعنى العام للمقطع، هو ما يُخزَّن. فـ RAG لا يخزّن متجهًا لكل كلمة. أما النموذج اللغوي فيعمل رمزًا رمزًا لاحقًا فقط، حين يكتب الإجابة فعلًا.'))}</p>
    </Callout>
    <div className="rl-levels" role="table" aria-label={say(t('Two processes, two levels', 'عمليتان ومستويان'))} data-testid="rl-levels">
      <div className="row head" role="row"><span role="columnheader">{say(t('Process', 'العملية'))}</span><span role="columnheader">{say(t('Level', 'المستوى'))}</span><span role="columnheader">{say(t('Purpose', 'الغرض'))}</span></div>
      <div className="row" role="row" style={tone('#5ee7ff')}><span role="rowheader"><b>{say(t('RAG embedding', 'التضمين في RAG'))}</b></span><span role="cell">{say(t('Whole chunk', 'المقطع كله'))}</span><span role="cell">{say(t('Store its meaning for later search', 'تخزين معناه للبحث لاحقًا'))}</span></div>
      <div className="row" role="row" style={tone('#ffc46b')}><span role="rowheader"><b>{say(t('LLM generation', 'التوليد في النموذج اللغوي'))}</b></span><span role="cell">{say(t('Token by token', 'رمزًا رمزًا'))}</span><span role="cell">{say(t('Predict the next word', 'توقّع الكلمة التالية'))}</span></div>
    </div>

    <div className="rl-path">
      <ol className="rl-stepper" data-testid="rl-chunk-steps">
        {CHUNK_STEPS.map((item, i) => <li key={i} className={i === step ? 'on' : i < step ? 'done' : ''}>
          <button type="button" onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined} data-testid={`rl-cstep-${i + 1}`}><span className="rl-num">{i + 1}</span><Icon name={item.icon} size={14}/><b>{say(item.name)}</b></button>
          <p>{say(item.text)}</p>
        </li>)}
      </ol>
      <div className="rl-stage" data-testid="rl-chunk-stage" aria-live="polite">
        {step === 0 && <><p className="rl-chunktext" lang="en" dir="ltr" data-keep>{SAMPLE_CHUNK.en}</p><span className="rl-badge">{words} {say(t('words', 'كلمة'))}</span></>}
        {step === 1 && <><div className="rl-tokens" dir="ltr">{tokens.slice(0, 36).map((token, i) => <span key={i}><b>{token.piece}</b><small>{token.id}</small></span>)}<span className="more">+{tokens.length - 36}</span></div>
          <span className="rl-badge">{words} {say(t('words', 'كلمة'))} → {tokens.length} {say(t('tokens', 'رمزًا'))}</span><small className="rl-small">{say(t('A simplified tokenizer with illustrative IDs; a real one gives a similar count.', 'مُرمِّز مبسّط بأرقام توضيحية، والحقيقي يعطي عددًا قريبًا.'))}</small></>}
        {step === 2 && <div className="rl-rows" dir="ltr">{tokens.slice(0, 6).map((token, i) => <div key={i}><b>{token.piece}</b><code data-keep>[{rows[i].slice(0, 4).map(fmt).join(', ')}, …]</code></div>)}<div className="more">… {tokens.length - 6} {say(t('more rows, one for each token', 'صفًا آخر، صف لكل رمز'))}</div></div>}
        {step === 3 && <div className="rl-mix">
          <svg viewBox="0 0 300 120" role="img" aria-label={say(t('Tokens connected by attention lines', 'رموز تربطها خطوط الانتباه'))}>
            {Array.from({ length: 8 }, (_, a) => Array.from({ length: 8 }, (_, b) => b > a && (a + b) % (5 - layers) === 0
              ? <path key={`${a}-${b}`} d={`M${20 + a * 37} 70 Q ${20 + (a + b) * 18.5} ${70 - (b - a) * 11} ${20 + b * 37} 70`} className="rl-link"/> : null))}
            {Array.from({ length: 8 }, (_, a) => <circle key={a} cx={20 + a * 37} cy="70" r="9" className={`rl-dot c${a % 4}`} style={{ ['--mix' as string]: Math.min(1, layers / 4) }}/>)}
          </svg>
          <label className="rl-slider">{say(t('Layers of mixing', 'طبقات المزج'))} <input type="range" min={1} max={4} value={layers} onChange={event => setLayers(Number(event.target.value))} data-testid="rl-layers"/> <b>{layers}</b></label>
          <small className="rl-small">{say(t('With each layer the mixing goes deeper: the dots take on more of each other’s colour.', 'مع كل طبقة يزداد المزج عمقًا: تأخذ النقاط مزيدًا من ألوان بعضها.'))}</small>
        </div>}
        {step === 4 && <div className="rl-final"><div className="rl-bars" dir="ltr">{pooled.map((value, i) => <i key={i} className={value < 0 ? 'neg' : ''} style={{ height: `${Math.max(6, (Math.abs(value) / scale) * 100)}%` }}/>)}</div>
          <code dir="ltr" data-keep>[{pooled.slice(0, 5).map(fmt).join(', ')}, …]</code><span className="rl-badge">{tokens.length} {say(t('token vectors → 1 chunk vector', 'متجه رمز ← متجه مقطع واحد'))}</span></div>}
        {step === 5 && <pre className="rl-record" dir="ltr" data-keep>{`{
  "id": "dhofar-frankincense-002",
  "text": "Frankincense trees grow in the dry mountains …",
  "vector": [${pooled.slice(0, 3).map(value => value.toFixed(2)).join(', ')}, … 1,024 numbers],
  "source": "Heritage notes, Dhofar",
  "words": ${words}
}`}</pre>}
        <div className="rl-stage-nav">
          <button type="button" className="button small" disabled={step === 0} onClick={() => setStep(step - 1)}><Icon name="previous" size={13}/>{say(t('Back', 'السابق'))}</button>
          <button type="button" className="button small primary" disabled={step === CHUNK_STEPS.length - 1} onClick={() => setStep(step + 1)} data-testid="rl-cnext">{say(t('Next', 'التالي'))}<Icon name="next" size={13}/></button>
        </div>
      </div>
    </div>
    <Figure name="chunk-to-vector" width={924} height={540} alt={t('Six steps: a 150-word chunk, the tokenizer, the embedding table, model layers with attention, one final vector, and the vector database.', 'ست خطوات: مقطع من 150 كلمة، والمُرمِّز، وجدول التضمين، وطبقات النموذج مع الانتباه، ومتجه نهائي واحد، وقاعدة بيانات المتجهات.')}
      caption={t('How a 150-word chunk becomes one vector in RAG', 'كيف يصبح مقطع من 150 كلمة متجهًا واحدًا في RAG')} size={0.6}/>

    <h5 className="pc-h5">{say(t('How attention mixes all the tokens into one meaning vector', 'كيف يمزج الانتباه كل الرموز في متجه معنى واحد'))}</h5>
    <div className="rl-figrow">
      <Figure name="attention-mixing" width={680} height={400} alt={t('Input tokens, attention mixing with thick and thin arrows, and one combined meaning vector.', 'رموز مدخلة، ومزج بالانتباه بأسهم سميكة ورفيعة، ومتجه معنى واحد مجمَّع.')}
        caption={t('Thick arrows: more attention. Thin arrows: less.', 'الأسهم السميكة: انتباه أكثر، والرفيعة: انتباه أقل.')} size={0.7}/>
      <div className="rl-attn">
        <p className="rl-small">{say(t('Even when the words seem unrelated, the model still mixes them through attention.', 'حتى حين تبدو الكلمات غير مترابطة، يظل النموذج يمزجها عبر الانتباه.'))}</p>
        <ol className="rl-steps">
          <li>{say(t('Every token looks at all the other tokens in the chunk.', 'ينظر كل رمز إلى كل الرموز الأخرى في المقطع.'))}</li>
          <li>{say(t('It decides how much attention to give each one: some get more, some get less.', 'يقرّر مقدار الانتباه الذي يعطيه لكلٍّ منها: بعضها يأخذ أكثر وبعضها أقل.'))}</li>
          <li>{say(t('It then takes a weighted mix of their information.', 'ثم يأخذ مزيجًا موزونًا من معلوماتها.'))}</li>
          <li>{say(t('This happens in many layers, so the mixing becomes deeper each time.', 'ويتكرر ذلك في طبقات كثيرة، فيزداد المزج عمقًا في كل مرة.'))}</li>
        </ol>
      </div>
    </div>
    <div className="rl-analogy" data-testid="rl-analogy">
      <div><h6><Icon name="mic" size={14}/>{say(t('A simple analogy: a group discussion', 'تشبيه بسيط: نقاش جماعي'))}</h6><ol>{GROUP.map((line, i) => <li key={i}>{say(line)}</li>)}</ol></div>
      <div><h6><Icon name="chip" size={14}/>{say(t('In the model', 'في النموذج'))}</h6><ol>
        <li>{say(t('The tokens are the people.', 'الرموز هي الأشخاص.'))}</li>
        <li>{say(t('Attention is the listening and the weighting.', 'الانتباه هو الاستماع والترجيح.'))}</li>
        <li>{say(t('After several layers, the model produces one combined meaning for the whole chunk.', 'بعد طبقات عدة، ينتج النموذج معنى مجمَّعًا واحدًا للمقطع كله.'))}</li>
      </ol></div>
    </div>
    <p className="pc-note"><Icon name="bulb" size={13}/>{say(t('The words do not need to be obviously related: attention can still find useful connections, or give little weight to unrelated words. An embedding model reads in both directions, so each token looks at every other token in the chunk; a chat model that writes text looks only at the tokens before it (see “Self-attention, step by step” in the Tokenizer lab). The final single vector is the result of this mixing: that is how many different tokens become one meaning vector.',
      'لا يلزم أن تكون الكلمات مترابطة بوضوح: فالانتباه قد يجد روابط مفيدة، أو يعطي الكلمات غير المرتبطة وزنًا قليلًا. ونموذج التضمين يقرأ في الاتجاهين، فينظر كل رمز إلى كل الرموز الأخرى في المقطع، أما نموذج المحادثة الذي يكتب النص فلا ينظر إلا إلى الرموز التي قبله (انظر «الانتباه الذاتي خطوة بخطوة» في مختبر المُرمِّز). والمتجه النهائي الواحد هو نتيجة هذا المزج: وهكذا تصبح رموز كثيرة مختلفة متجه معنى واحدًا.'))}</p>
  </div>;
}

// ================================================================ 6 · sessions

const TURNS: { who: 'user' | 'model'; text: Text; tokens: number }[] = [
  { who: 'user', text: t('What is a dog?', 'ما الكلب؟'), tokens: 6 },
  { who: 'model', text: t('A dog is a friendly domestic animal, often kept as a pet.', 'الكلب حيوان أليف ودود، يُربّى غالبًا في البيوت.'), tokens: 14 },
  { who: 'user', text: t('Does it bark?', 'هل ينبح؟'), tokens: 5 },
  { who: 'model', text: t('Yes. Dogs bark to alert, to greet, or when they are excited.', 'نعم. تنبح الكلاب للتنبيه أو الترحيب أو حين تتحمس.'), tokens: 16 },
];
const SYSTEM_TOKENS = 12;
const WINDOW = 64;

const STAGE_ROWS: { stage: Text; table: Text; attention: Text; context: Text }[] = [
  { stage: t('New session', 'جلسة جديدة'), table: t('Fixed vectors looked up', 'تُستدعى المتجهات الثابتة'), attention: t('Mixes only the new message', 'يمزج الرسالة الجديدة فقط'), context: t('Empty, then the first message only', 'فارغ، ثم الرسالة الأولى فقط') },
  { stage: t('Continuing session', 'جلسة مستمرة'), table: t('Fixed vectors looked up again', 'تُستدعى المتجهات الثابتة من جديد'), attention: t('Mixes the full, growing history', 'يمزج التاريخ الكامل المتنامي'), context: t('Keeps accumulating', 'يستمر في التراكم') },
  { stage: t('New session after closing', 'جلسة جديدة بعد الإغلاق'), table: t('Fixed vectors looked up', 'تُستدعى المتجهات الثابتة'), attention: t('Mixes only the new message', 'يمزج الرسالة الجديدة فقط'), context: t('Cleared completely', 'يُمسح تمامًا') },
];

export function SessionsAndContext() {
  const say = useTx();
  const [shown, setShown] = useState(2);
  const [closed, setClosed] = useState(false);
  const visible = closed ? [{ who: 'user' as const, text: t('Does it bark?', 'هل ينبح؟'), tokens: 5 }, { who: 'model' as const, text: t('What does “it” refer to? I don’t have an earlier message in this chat.', 'إلامَ تشير «هو»؟ لا توجد رسالة سابقة في هذه المحادثة.'), tokens: 17 }] : TURNS.slice(0, shown);
  const used = SYSTEM_TOKENS + visible.reduce((sum, turn) => sum + turn.tokens, 0);
  const stage = closed ? 2 : shown <= 2 ? 0 : 1;
  return <div className="rl-block" data-testid="rl-sessions">
    <Heading icon="refresh">{say(t('How an LLM handles a session: embeddings, attention and context', 'كيف يتعامل النموذج اللغوي مع الجلسة: التضمين والانتباه والسياق'))}</Heading>
    <p className="pc-lead">{say(t('Most people only see the final answer. Knowing the session lifecycle explains a lot: why the model stays coherent in a long conversation (the context keeps growing and attention mixes everything), why it forgets when you start a new chat (the context is cleared), how the fixed embedding table and attention work together on every turn, and the real limit of an LLM, the context window, which is exactly why techniques like RAG exist.',
      'معظم الناس لا يرون إلا الإجابة النهائية. ومعرفة دورة حياة الجلسة تفسّر الكثير: لماذا يبقى النموذج متماسكًا في محادثة طويلة (السياق يتنامى والانتباه يمزج كل شيء)، ولماذا ينسى حين تبدأ محادثة جديدة (يُمسح السياق)، وكيف يعمل جدول التضمين الثابت والانتباه معًا في كل دور، والقيد الحقيقي للنموذج اللغوي، أي نافذة السياق، وهو بالضبط سبب وجود تقنيات مثل RAG.'))}</p>

    <div className="rl-chat" data-testid="rl-chat">
      <ol className="rl-stages">{[t('1 · New session starts', '1 · تبدأ جلسة جديدة'), t('2 · Continuing the same session', '2 · متابعة الجلسة نفسها'), t('3 · Close the session → new session', '3 · أغلق الجلسة ← جلسة جديدة')].map((label, i) =>
        <li key={i} className={i === stage ? 'on' : ''}>{say(label)}</li>)}</ol>
      <div className="rl-chat-grid">
        <div className="rl-messages">
          <div className="rl-msg system"><small>{say(t('System prompt added by the app', 'تلقين النظام الذي يضيفه التطبيق'))}</small></div>
          {visible.map((turn, i) => <div key={`${closed}-${i}`} className={`rl-msg ${turn.who}`}><small>{turn.who === 'user' ? say(t('You', 'أنت')) : say(t('Model', 'النموذج'))}</small>{say(turn.text)}</div>)}
        </div>
        <div className="rl-ctx">
          <b>{say(t('What the model sees this turn', 'ما يراه النموذج في هذا الدور'))}</b>
          <div className="rl-ctxbar" dir="ltr" data-testid="rl-ctxbar">
            <i className="system" style={{ flexGrow: SYSTEM_TOKENS }}/>
            {visible.map((turn, i) => <i key={`${closed}-${i}`} className={turn.who} style={{ flexGrow: turn.tokens }}/>)}
            <i className="free" style={{ flexGrow: Math.max(0, WINDOW - used) }}/>
          </div>
          <span className="rl-badge" data-testid="rl-ctxcount">{say(t(`about ${used} of ${WINDOW} tokens in the window`, `نحو ${used} من ${WINDOW} رمزًا في النافذة`))}</span>
          <p className="rl-small">{closed
            ? say(t('The old conversation is gone. Every token of the new message starts from its fixed vector, and attention can only mix these few tokens, so “it” has nothing to refer to.', 'ذهبت المحادثة القديمة. يبدأ كل رمز في الرسالة الجديدة من متجهه الثابت، ولا يستطيع الانتباه أن يمزج إلا هذه الرموز القليلة، فلا تجد «هو» ما تشير إليه.'))
            : say(t('On every turn, all the tokens in the window, old and new, start from their fixed embedding vectors, and attention mixes the whole history. That is how “it” is understood as “the dog”.', 'في كل دور تبدأ كل الرموز في النافذة، القديمة والجديدة، من متجهاتها الثابتة، ويمزج الانتباه التاريخ كله. وهكذا تُفهم «هو» على أنها «الكلب».'))}</p>
          <div className="rl-chat-buttons">
            {!closed && shown < TURNS.length && <button type="button" className="button small primary" onClick={() => setShown(shown + 2)} data-testid="rl-continue"><Icon name="next" size={13}/>{say(t('Continue: ask “Does it bark?”', 'تابع: اسأل «هل ينبح؟»'))}</button>}
            {!closed && <button type="button" className="button small" onClick={() => setClosed(true)} data-testid="rl-close"><Icon name="close" size={13}/>{say(t('Close the chat and ask again in a new one', 'أغلق المحادثة واسأل من جديد في محادثة جديدة'))}</button>}
            {closed && <button type="button" className="button small" onClick={() => { setClosed(false); setShown(2); }} data-testid="rl-restart"><Icon name="reset" size={13}/>{say(t('Start over', 'ابدأ من جديد'))}</button>}
          </div>
        </div>
      </div>
    </div>

    <div className="rl-stagetable" role="table" aria-label={say(t('The three stages', 'المراحل الثلاث'))} data-testid="rl-stagetable">
      <div className="row head" role="row"><span role="columnheader">{say(t('Stage', 'المرحلة'))}</span><span role="columnheader">{say(t('Embedding table', 'جدول التضمين'))}</span><span role="columnheader">{say(t('Attention', 'الانتباه'))}</span><span role="columnheader">{say(t('Context', 'السياق'))}</span></div>
      {STAGE_ROWS.map((row, i) => <div key={i} className={`row${i === stage ? ' on' : ''}`} role="row"><span role="rowheader"><b>{say(row.stage)}</b></span><span role="cell">{say(row.table)}</span><span role="cell">{say(row.attention)}</span><span role="cell">{say(row.context)}</span></div>)}
    </div>

    <div className="rl-figrow">
      <Figure name="session-lifecycle" width={762} height={436} alt={t('The LLM session lifecycle: a new session starts, the same session continues with a growing context, and closing the session starts again from the embedding table.', 'دورة حياة جلسة النموذج اللغوي: تبدأ جلسة جديدة، وتستمر الجلسة نفسها بسياق متنامٍ، وإغلاق الجلسة يعيد البدء من جدول التضمين.')}
        caption={t('The session lifecycle: how context is built, updated and cleared', 'دورة حياة الجلسة: كيف يُبنى السياق ويُحدَّث ويُمسح')}/>
      <Figure name="one-turn" width={728} height={464} alt={t('Inside one turn: a token looks up its fixed vector, enters the model, attention connects it to surrounding words, an updated vector comes out, and it is used to predict the next word.', 'داخل دور واحد: يبحث الرمز عن متجهه الثابت، فيدخل النموذج، ويربطه الانتباه بالكلمات المحيطة، فيخرج متجه محدَّث يُستخدم لتوقّع الكلمة التالية.')}
        caption={t('Inside one turn: from a fixed embedding to contextual meaning', 'داخل دور واحد: من تضمين ثابت إلى معنى سياقي')}/>
    </div>
    <div className="rl-three">
      <div style={tone('#5ee7ff')}><h6>{say(t('A new chat', 'محادثة جديدة'))}</h6><p>{say(t('A clean slate: no previous conversation. Every token of your message gets its fixed starting vector, the same one it always starts with. Attention then runs over this message only (and any system prompt the app adds), and the model uses the updated vectors to write the answer, token by token.', 'صفحة بيضاء: لا محادثة سابقة. يأخذ كل رمز في رسالتك متجهه الابتدائي الثابت، وهو نفسه الذي يبدأ به دائمًا. ثم يعمل الانتباه على هذه الرسالة وحدها (ومعها أي تلقين نظام يضيفه التطبيق)، ويستخدم النموذج المتجهات المحدَّثة ليكتب الإجابة رمزًا رمزًا.'))}</p></div>
      <div style={tone('#ffc46b')}><h6>{say(t('Continuing the same chat', 'متابعة المحادثة نفسها'))}</h6><p>{say(t('The context grows. All previous messages stay in the context window. With each new message, every token, old and new, again starts from its fixed vector; attention works over the whole current context, so each word’s meaning is shaped by everything said so far. The cycle repeats until the window is full.', 'يتنامى السياق. تبقى كل الرسائل السابقة في نافذة السياق، ومع كل رسالة جديدة يبدأ كل رمز، قديمًا كان أو جديدًا، من متجهه الثابت، ويعمل الانتباه على السياق الحالي كله، فيتشكّل معنى كل كلمة بكل ما قيل حتى الآن. وتتكرر الدورة حتى تمتلئ النافذة.'))}</p></div>
      <div style={tone('#ff8fb8')}><h6>{say(t('Closing it and starting again', 'إغلاقها والبدء من جديد'))}</h6><p>{say(t('The previous context is discarded and nothing from the old conversation remains. The model returns to the same starting point: only the fixed embedding vectors of the new input, followed by attention on that new input alone.', 'يُتخلَّص من السياق السابق، فلا يبقى شيء من المحادثة القديمة. ويعود النموذج إلى نقطة البداية نفسها: المتجهات الابتدائية الثابتة للمدخل الجديد فقط، ثم الانتباه على ذلك المدخل وحده.'))}</p></div>
    </div>
    <div className="rl-two">
      <Callout icon="target" color="#5ef2a0" title={say(t('Once you see these steps, other things make sense', 'حين ترى هذه الخطوات تتضح أمور أخرى'))}>
        <ul>
          <li>{say(t('Why longer conversations cost more: attention has more tokens to mix on every turn.', 'لماذا تكلّف المحادثات الأطول أكثر: للانتباه رموز أكثر يمزجها في كل دور.'))}</li>
          <li>{say(t('Why models sometimes “forget” earlier details: they fall out of a full window, or get little attention in a very long one.', 'لماذا «تنسى» النماذج أحيانًا تفاصيل سابقة: تخرج من نافذة ممتلئة، أو تنال انتباهًا قليلًا في نافذة طويلة جدًا.'))}</li>
          <li>{say(t('How memory systems try to extend context: they save notes and add them to the prompt of a later chat.', 'كيف تحاول أنظمة الذاكرة توسيع السياق: تحفظ ملاحظات وتضيفها إلى تلقين محادثة لاحقة.'))}</li>
          <li>{say(t('How retrieval methods such as RAG complement the model instead of replacing it: they put the right chunks into the window.', 'كيف تكمّل طرق الاسترجاع مثل RAG النموذج بدل أن تحلّ محلّه: تضع المقاطع الصحيحة في النافذة.'))}</li>
        </ul>
      </Callout>
      <Callout icon="chip" color="#93c5fd" title={say(t('Two practical details', 'تفصيلان عمليان'))}>
        <p>{say(t('Chat apps usually keep the model’s earlier work on old tokens in a cache (the KV cache), so they are not recomputed from scratch each turn; the result is the same, only faster. And some apps offer a “memory” feature that saves facts about you and quietly adds them to the prompt of a new chat. Neither changes the model’s weights or its embedding table.',
          'تحتفظ تطبيقات المحادثة عادة بعمل النموذج السابق على الرموز القديمة في ذاكرة مؤقتة (KV cache)، فلا يُعاد حسابه من البداية في كل دور، والنتيجة نفسها لكن أسرع. وبعض التطبيقات تقدّم ميزة «ذاكرة» تحفظ معلومات عنك وتضيفها بهدوء إلى تلقين محادثة جديدة. ولا يغيّر أيٌّ منهما أوزان النموذج ولا جدول تضمينه.'))}</p>
      </Callout>
    </div>
    <p className="rl-quote"><Icon name="bookmark" size={15}/>{say(t('In short: every token always begins with its fixed embedding vector, and attention adjusts those vectors to the current context. Within one session the context keeps growing, so attention has more to work with; when the session ends, the context is cleared and the process starts again from the embedding table. This moves you from “the model just answers” to “I understand the mechanism that produces the answer”.',
      'باختصار: يبدأ كل رمز دائمًا بمتجه تضمينه الثابت، ويعدّل الانتباه تلك المتجهات بحسب السياق الحالي. وداخل الجلسة الواحدة يتنامى السياق، فيجد الانتباه المزيد ليعمل عليه؛ وحين تنتهي الجلسة يُمسح السياق وتبدأ العملية من جديد من جدول التضمين. وهذا ينقلك من «النموذج يجيب فحسب» إلى «أفهم الآلية التي تنتج الإجابة».'))}</p>
  </div>;
}
