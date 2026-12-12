/**
 * Panel 3 of "What happens next": inside attention, from score tables to new meanings.
 *
 *  A. What attention is: find the relationships between words and score how useful each one is.
 *  B. One embedding × three learned matrices (Wq, Wk, Wv) gives a Query, a Key and a Value.
 *  C. A Query is compared with every Key (dot product), and softmax turns the scores into percentages.
 *  D. Every word builds its own score table, and all the tables are computed at the same time.
 *  E. Each word mixes the Values by its scores (a weighted sum) and gets its own new, richer meaning.
 *  G. The whole corrected flow with real numbers for one word, and a gallery of more diagrams.
 *
 * All vectors, matrices and scores are small, hand-made illustrations: real models learn them and use
 * hundreds of numbers. Here every word may look at every other word (encoder style, as in panel 1).
 */
import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Icon } from './ui';
import type { IconName } from './ui';
import { t, useTx } from './FineTuneScenes';
import type { Text } from './FineTuneScenes';
import './inside-attention.css';

const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;
const tone = (color: string) => ({ ['--tone' as string]: color }) as CSSProperties;
const fmt = (value: number, digits = 2) => (value < -0.0049 ? '−' : '') + Math.abs(value).toFixed(digits);
const pct = (value: number) => `${Math.round(value * 100)}%`;
const dot = (a: number[], b: number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);

function Figure({ name, width, height, alt, caption, size = 0.5 }: { name: string; width: number; height: number; alt: Text; caption: Text; size?: number }) {
  const say = useTx();
  return <figure className="ia-fig" style={{ maxWidth: Math.round(width * size) }} data-testid={`ia-fig-${name}`}>
    <a href={asset(`reference/attention/${name}.webp`)} target="_blank" rel="noreferrer" aria-label={say(t('Open the illustration full size', 'افتح الرسم بالحجم الكامل'))}>
      <img src={asset(`reference/attention/${name}.webp`)} width={width} height={height} loading="lazy" alt={say(alt)}/>
    </a>
    <figcaption><Icon name="expand" size={11}/>{say(caption)}</figcaption>
  </figure>;
}

function Step({ n, title, children, testId }: { n: string; title: ReactNode; children: ReactNode; testId?: string }) {
  return <section className="ia-step" data-testid={testId}>
    <h5 className="ia-h"><span className="ia-letter">{n}</span>{title}</h5>
    {children}
  </section>;
}

// ================================================================ A · what attention is

const PIPELINE: { icon: IconName; name: Text; text: Text; color: string }[] = [
  { icon: 'book', name: t('Token table', 'جدول الرموز'), text: t('Words become tokens with IDs.', 'تتحوّل الكلمات إلى رموز بأرقام.'), color: '#60a5fa' },
  { icon: 'grid', name: t('Embedding table', 'جدول التضمين'), text: t('Each ID looks up its vector, its “picture”.', 'يبحث كل رقم عن متجهه، أي «صورته».'), color: '#22c55e' },
  { icon: 'layers', name: t('Query, Key, Value', 'الاستعلام والمفتاح والقيمة'), text: t('The vector × Wq, Wk and Wv.', 'المتجه × Wq و Wk و Wv.'), color: '#a855f7' },
  { icon: 'target', name: t('Compare and score', 'قارن وأعطِ درجات'), text: t('Queries meet Keys: high scores for related words.', 'تلتقي الاستعلامات بالمفاتيح: درجات عالية للكلمات المترابطة.'), color: '#ec4899' },
  { icon: 'sparkle', name: t('Mix the Values', 'امزج القيم'), text: t('The scores mix the Values into a richer meaning.', 'تمزج الدرجاتُ القيمَ في معنى أغنى.'), color: '#f59e0b' },
];

function WhatAttentionIs() {
  const say = useTx();
  return <Step n="A" title={say(t('What is the attention mechanism?', 'ما آلية الانتباه؟'))} testId="ia-what">
    <p className="ia-define">{say(t('Attention is a way to find the relationship between words and to give each relationship a score. For the current word, it asks about every other word: “How useful is this other word for understanding the current word?”',
      'الانتباه طريقة لإيجاد العلاقة بين الكلمات وإعطاء كل علاقة درجة. فهو يسأل، من أجل الكلمة الحالية، عن كل كلمة أخرى: «ما مدى فائدة هذه الكلمة لفهم الكلمة الحالية؟»'))}</p>
    <div className="ia-scores">
      <span className="hi"><Icon name="check" size={14}/>{say(t('A high score means “this word is important to me right now.”', 'الدرجة العالية تعني «هذه الكلمة مهمة لي الآن».'))}</span>
      <span className="lo"><Icon name="minus" size={14}/>{say(t('A low score means “this word is not very relevant.”', 'الدرجة المنخفضة تعني «هذه الكلمة ليست ذات صلة كبيرة».'))}</span>
    </div>
    <p className="trf-text">{say(t('Without scores, every word would be treated equally. The scores let the model focus on the relationships that actually matter. Attention does two things at once: it looks at the relationship between a word and every other word in the sentence, and it gives each relationship a score. The stronger or more useful the relationship, the higher the score. The model then uses those scores to decide how much information to take from each word.',
      'من دون الدرجات تُعامَل الكلمات كلها بالتساوي، أما الدرجات فتتيح للنموذج أن يركّز على العلاقات المهمة فعلًا. والانتباه يفعل أمرين معًا: ينظر إلى العلاقة بين الكلمة وكل كلمة أخرى في الجملة، ويعطي كل علاقة درجة. وكلما كانت العلاقة أقوى أو أنفع كانت الدرجة أعلى. ثم يستخدم النموذج تلك الدرجات ليقرّر مقدار المعلومات التي يأخذها من كل كلمة.'))}</p>
    <p className="ia-formula" data-testid="ia-formula"><b>{say(t('Attention', 'الانتباه'))}</b> = {say(t('find the relationships', 'إيجاد العلاقات'))} + {say(t('score how important each relationship is', 'تقدير أهمية كل علاقة'))}</p>
    <ol className="ia-pipeline" data-testid="ia-pipeline">
      {PIPELINE.map((step, i) => <li key={i} style={tone(step.color)}><span className="ia-pn">{i + 1}</span><Icon name={step.icon} size={16}/><b>{say(step.name)}</b><small>{say(step.text)}</small></li>)}
    </ol>
    <div className="ia-figs">
      <Figure name="steps" width={1580} height={908} alt={t('How attention works, step by step: token table, embedding table, create Query, Key and Value, compare and score, mix Values into a richer meaning.', 'كيف يعمل الانتباه خطوة بخطوة: جدول الرموز، وجدول التضمين، وصنع الاستعلام والمفتاح والقيمة، والمقارنة والتقدير، ومزج القيم في معنى أغنى.')}
        caption={t('How attention works, step by step', 'كيف يعمل الانتباه خطوة بخطوة')}/>
      <Figure name="pipeline" width={1508} height={868} alt={t('Tokens → embeddings → attention for “trip mountain today”: token IDs, embedding vectors, Query, Key and Value, comparing the Query of “mountain” with the Keys, and combining the Values.', 'الرموز ← التضمينات ← الانتباه لـ «trip mountain today»: أرقام الرموز، ومتجهات التضمين، والاستعلام والمفتاح والقيمة، ومقارنة استعلام «mountain» بالمفاتيح، ودمج القيم.')}
        caption={t('Tokens → embeddings → attention: how a sentence becomes meaning', 'الرموز ← التضمينات ← الانتباه: كيف تصبح الجملة معنى')}/>
    </div>
  </Step>;
}

// ================================================================ B · one embedding × three matrices

const EMBED: Record<string, number[]> = {
  going: [0.6, -0.2, 0.8, 0.1],
  mountain: [0.21, -0.37, 0.58, 0.73],
  today: [-0.4, 0.9, 0.1, 0.3],
};
const MATS: { key: 'q' | 'k' | 'v'; name: string; color: string; m: number[][]; ask: Text; text: Text }[] = [
  { key: 'q', name: 'Wq', color: '#60a5fa', m: [[0.5, 0.1, -0.3, 0.2], [0.0, 0.6, 0.2, -0.1], [0.4, -0.2, 0.7, 0.3], [0.1, 0.3, 0.0, 0.8]],
    ask: t('Query: “What am I looking for?”', 'الاستعلام: «عمّ أبحث؟»'), text: t('What this word needs to know from the other words. It looks for a word that has the information about its question.', 'ما تحتاج هذه الكلمة إلى معرفته من الكلمات الأخرى. فهي تبحث عن كلمة لديها معلومات عن سؤالها.') },
  { key: 'k', name: 'Wk', color: '#22c55e', m: [[0.3, 0.6, 0.0, -0.2], [0.2, -0.1, 0.5, 0.4], [0.7, 0.1, 0.2, 0.0], [-0.1, 0.4, 0.3, 0.6]],
    ask: t('Key: “What do I contain?”', 'المفتاح: «ماذا أحتوي؟»'), text: t('Just a label that tells other words what information this word can offer when they ask. It does not contain the information itself.', 'مجرد تسمية تخبر الكلمات الأخرى بالمعلومات التي تستطيع هذه الكلمة تقديمها حين تسأل. وهو لا يحتوي المعلومات نفسها.') },
  { key: 'v', name: 'Wv', color: '#f97316', m: [[0.6, 0.0, 0.2, 0.1], [0.1, 0.7, -0.2, 0.3], [0.2, 0.3, 0.6, -0.1], [0.0, 0.2, 0.1, 0.7]],
    ask: t('Value: “What information can I give?”', 'القيمة: «ما المعلومات التي أستطيع تقديمها؟»'), text: t('The real information: the data this word passes on to any word that pays attention to it.', 'المعلومات الحقيقية: البيانات التي تمرّرها هذه الكلمة إلى كل كلمة تنتبه إليها.') },
];
const times = (e: number[], m: number[][]) => m[0].map((_, j) => e.reduce((sum, value, i) => sum + value * m[i][j], 0));

function ThreeMatrices() {
  const say = useTx();
  const [word, setWord] = useState('mountain');
  const [mat, setMat] = useState<'q' | 'k' | 'v'>('q');
  const e = EMBED[word];
  const chosen = MATS.find(item => item.key === mat)!;
  const out = times(e, chosen.m);
  return <Step n="B" title={say(t('One embedding × three matrices: Query, Key and Value', 'تضمين واحد × ثلاث مصفوفات: الاستعلام والمفتاح والقيمة'))} testId="ia-matrices">
    <p className="trf-text">{say(t('From each word’s embedding vector, the model extracts three new vectors. The embedding is multiplied separately by each of three special matrices, Wq, Wk and Wv, so one list of numbers becomes three different lists. This happens for every word in the sentence.',
      'من متجه تضمين كل كلمة يستخرج النموذج ثلاثة متجهات جديدة: يُضرب التضمين في كل واحدة من ثلاث مصفوفات خاصة، Wq و Wk و Wv، على حدة، فتصبح قائمة الأرقام الواحدة ثلاث قوائم مختلفة. ويحدث هذا لكل كلمة في الجملة.'))}</p>
    <div className="ia-qkv">
      {MATS.map(item => <article key={item.key} style={tone(item.color)}>
        <code dir="ltr">{say(t('Embedding', 'التضمين'))} × {item.name} → {item.key === 'q' ? 'Query' : item.key === 'k' ? 'Key' : 'Value'}</code>
        <b>{say(item.ask)}</b><p>{say(item.text)}</p>
      </article>)}
    </div>
    <div className="ia-lab" data-testid="ia-matlab">
      <div className="ia-lab-controls">
        <div className="ia-chips" role="group" aria-label={say(t('Word', 'الكلمة'))}>
          {Object.keys(EMBED).map(name => <button key={name} type="button" className={word === name ? 'on' : ''} aria-pressed={word === name} onClick={() => setWord(name)} data-testid={`ia-word-${name}`}><span data-keep>{name}</span></button>)}
        </div>
        <div className="ia-chips" role="group" aria-label={say(t('Matrix', 'المصفوفة'))}>
          {MATS.map(item => <button key={item.key} type="button" className={mat === item.key ? 'on' : ''} style={tone(item.color)} aria-pressed={mat === item.key} onClick={() => setMat(item.key)} data-testid={`ia-mat-${item.key}`}><span data-keep>{item.name}</span></button>)}
        </div>
      </div>
      <div className="ia-mult" dir="ltr" style={tone(chosen.color)}>
        <div className="ia-vec"><small>{word} · embedding</small>{e.map((value, i) => <i key={i}>{fmt(value)}</i>)}</div>
        <span className="ia-op">×</span>
        <div className="ia-matrix"><small>{chosen.name}</small><div>{chosen.m.flat().map((value, i) => <i key={i} className={i % 4 === 0 ? 'col' : ''}>{fmt(value, 1)}</i>)}</div></div>
        <span className="ia-op">=</span>
        <div className="ia-vec out" data-testid="ia-out"><small>{chosen.key === 'q' ? 'Query' : chosen.key === 'k' ? 'Key' : 'Value'}</small>{out.map((value, i) => <i key={i} className={i === 0 ? 'first' : ''}>{fmt(value)}</i>)}</div>
      </div>
      <p className="ia-work" data-testid="ia-work">{say(t('First number', 'الرقم الأول'))}: <bdi dir="ltr">{e.map((value, i) => `${fmt(value)}×${fmt(chosen.m[i][0], 1)}`).join(' + ')} = <b>{fmt(out[0])}</b></bdi></p>
      <small className="trf-note">{say(t('Each number of the result multiplies the embedding by one column of the matrix and adds the products. Real embeddings and matrices have hundreds of rows and columns.', 'كل رقم في الناتج يضرب التضمين في عمود واحد من المصفوفة ويجمع النواتج. والتضمينات والمصفوفات الحقيقية فيها مئات الصفوف والأعمدة.'))}</small>
    </div>
    <ul className="ia-facts">
      <li>{say(t('Wq, Wk and Wv are learned during training and then fixed. The same three matrices are used for every word.', 'تُتعلَّم Wq و Wk و Wv أثناء التدريب ثم تثبت، وتُستخدم المصفوفات الثلاث نفسها لكل الكلمات.'))}</li>
      <li>{say(t('Because every word starts with a different embedding, every word gets its own Query, Key and Value.', 'ولأن كل كلمة تبدأ بتضمين مختلف، تحصل كل كلمة على استعلامها ومفتاحها وقيمتها.'))}</li>
      <li>{say(t('Each matrix learns a different view of the same embedding. The results are three vectors (lists of numbers): one Query, one Key and one Value per word.', 'كل مصفوفة تتعلّم نظرة مختلفة إلى التضمين نفسه. والنواتج ثلاثة متجهات (قوائم أرقام): استعلام واحد ومفتاح واحد وقيمة واحدة لكل كلمة.'))}</li>
    </ul>
    <div className="ia-figs">
      <Figure name="three-matrices" width={1010} height={564} alt={t('One embedding multiplied by the Query, Key and Value matrices: Query asks “What am I looking for?”, Key “What do I offer?”, Value “What can I give?”.', 'تضمين واحد مضروب في مصفوفات الاستعلام والمفتاح والقيمة: الاستعلام يسأل «عمّ أبحث؟» والمفتاح «ماذا أقدّم؟» والقيمة «ماذا أعطي؟».')}
        caption={t('Each matrix learns a different view of the same embedding', 'كل مصفوفة تتعلّم نظرة مختلفة إلى التضمين نفسه')} size={0.55}/>
      <Figure name="three-vectors" width={1056} height={660} alt={t('From each word, three vectors: going, mountain and today each produce a Query, a Key and a Value; Queries are compared with Keys to give attention scores.', 'من كل كلمة ثلاثة متجهات: going و mountain و today تنتج كلٌّ منها استعلامًا ومفتاحًا وقيمة، وتُقارَن الاستعلامات بالمفاتيح لتعطي درجات الانتباه.')}
        caption={t('Every word produces its own Query, Key and Value', 'كل كلمة تنتج استعلامها ومفتاحها وقيمتها')} size={0.55}/>
    </div>
  </Step>;
}

// ================================================================ C · compare a Query with every Key

const SHORT = ['We', 'are', 'going', 'to', 'the', 'mountain', 'today'];
/** Illustrative dot products of the Query of “mountain” with each word's Key. */
const SHORT_RAW = [0.5, 0.7, 1.9, 0.4, 0.6, 1.2, 2.6];
const softmax = (scores: number[]) => { const top = Math.max(...scores); const e = scores.map(s => Math.exp(s - top)); const total = e.reduce((a, b) => a + b, 0); return e.map(v => v / total); };

function CompareKeys() {
  const say = useTx();
  const [shown, setShown] = useState<'raw' | 'pct'>('pct');
  const weights = softmax(SHORT_RAW);
  const best = weights.indexOf(Math.max(...weights));
  return <Step n="C" title={say(t('Comparing a Query with every Key: the attention scores', 'مقارنة الاستعلام بكل مفتاح: درجات الانتباه'))} testId="ia-compare">
    <p className="trf-text">{say(t('The similarity between words is measured by comparing the Query of the current word with the Key of every other word, one by one. A high similarity means the two words are more related; a low similarity means they are less relevant to each other. To measure the relationship between word A and word B:',
      'تُقاس العلاقة بين الكلمات بمقارنة استعلام الكلمة الحالية بمفتاح كل كلمة أخرى، واحدة تلو الأخرى. التشابه العالي يعني أن الكلمتين أكثر ارتباطًا، والمنخفض يعني أنهما أقل صلة. ولقياس العلاقة بين الكلمة A والكلمة B:'))}</p>
    <ol className="ia-recipe">
      <li>{say(t('Take the Query of word A.', 'خذ استعلام الكلمة A.'))}</li>
      <li>{say(t('Compare it with the Key of word B: a similarity check, the dot product.', 'قارنه بمفتاح الكلمة B: فحص تشابه، وهو الضرب النقطي.'))}</li>
      <li>{say(t('The more similar they are, the higher the score.', 'كلما زاد التشابه ارتفعت الدرجة.'))}</li>
      <li>{say(t('Do this for every other word in the sentence.', 'افعل ذلك لكل كلمة أخرى في الجملة.'))}</li>
      <li>{say(t('Turn all the scores into percentages that add up to 100% (softmax). These percentages are the attention scores.', 'حوّل كل الدرجات إلى نسب مئوية مجموعها 100٪ (softmax). وهذه النسب هي درجات الانتباه.'))}</li>
    </ol>
    <div className="ia-lab" data-testid="ia-comparelab">
      <div className="ia-lab-controls">
        <p className="ia-sentence" dir="ltr">{SHORT.map((word, i) => <span key={i} className={i === 5 ? 'q' : i === best ? 'best' : ''} data-keep>{word}</span>)}</p>
        <div className="ia-chips" role="group" aria-label={say(t('Show', 'اعرض'))}>
          <button type="button" className={shown === 'raw' ? 'on' : ''} aria-pressed={shown === 'raw'} onClick={() => setShown('raw')} data-testid="ia-show-raw">{say(t('Raw scores (Query · Key)', 'الدرجات الخام (استعلام · مفتاح)'))}</button>
          <button type="button" className={shown === 'pct' ? 'on' : ''} aria-pressed={shown === 'pct'} onClick={() => setShown('pct')} data-testid="ia-show-pct">{say(t('After softmax (%)', 'بعد softmax (٪)'))}</button>
        </div>
      </div>
      <small className="ia-caption">{say(t('Query of “mountain” compared with the Key of every word', 'استعلام «mountain» مقارَنًا بمفتاح كل كلمة'))}</small>
      <div className="ia-bars" data-testid="ia-compare-bars">
        {SHORT.map((word, i) => {
          const value = shown === 'raw' ? SHORT_RAW[i] : weights[i];
          const width = shown === 'raw' ? (SHORT_RAW[i] / 2.8) * 100 : weights[i] * 100;
          return <div key={i} className={`ia-bar${i === best ? ' best' : ''}`}><code data-keep dir="ltr">{word}</code><span><i style={{ width: `${width}%` }}/></span><b dir="ltr">{shown === 'raw' ? fmt(value, 1) : pct(value)}</b></div>;
        })}
      </div>
      <p className="ia-result" data-testid="ia-compare-result"><Icon name="target" size={14}/>{shown === 'pct'
        ? say(t(`“today” gets ${pct(weights[best])} of the attention of “mountain”, and “going” ${pct(weights[2])}: the trip is to the mountain, today. The percentages add up to 100%.`, `تأخذ «today» ${pct(weights[best])} من انتباه «mountain»، و«going» ${pct(weights[2])}: الرحلة إلى الجبل، اليوم. ومجموع النسب 100٪.`))
        : say(t('Raw dot products can be any size. Real models also divide them by the square root of the vector length before softmax, which keeps them in a sensible range.', 'الضرب النقطي الخام قد يكون بأي حجم، والنماذج الحقيقية تقسمه أيضًا على الجذر التربيعي لطول المتجه قبل softmax، فيبقى في مدى معقول.'))}</p>
    </div>
    <p className="trf-text">{say(t('Words whose Key matches the Query well get high scores, so the model pays more attention to them; words that do not match get low scores and are mostly ignored. That comparison, the Query of one word with the Key of another, is how a relationship is found and scored.',
      'الكلمات التي يطابق مفتاحُها الاستعلامَ جيدًا تأخذ درجات عالية، فينتبه إليها النموذج أكثر، والتي لا تطابق تأخذ درجات منخفضة وتُهمَل غالبًا. وهذه المقارنة، أي استعلام كلمة بمفتاح أخرى، هي طريقة إيجاد العلاقة وتقديرها.'))}</p>
    <Figure name="compare-mountain" width={1188} height={680} alt={t('“We are going to the mountain today”: each word produces Q, K and V, and the Query of “mountain” is compared with the other words’ Keys; “today” gets a high score, “going” a medium one.', '«We are going to the mountain today»: تنتج كل كلمة Q و K و V، ويُقارَن استعلام «mountain» بمفاتيح الكلمات الأخرى، فتأخذ «today» درجة عالية و«going» درجة متوسطة.')}
      caption={t('Comparing the Query of “mountain” with the other words’ Keys', 'مقارنة استعلام «mountain» بمفاتيح الكلمات الأخرى')} size={0.6}/>
  </Step>;
}

// ================================================================ D + E · score tables and the weighted sum

export const LONG = ['we', 'are', 'going', 'to', 'the', 'mountain', 'for', 'a', 'trip', 'today', 'what', 'is', 'the', 'weather'];
type Focus = 'weather' | 'trip' | 'mountain' | 'today';
/** Each focus word's own score table over the 14 words (illustrative; each row adds up to 1). */
export const TABLES: Record<Focus, number[]> = {
  weather: [0.01, 0.01, 0.05, 0.01, 0.02, 0.40, 0.01, 0.00, 0.15, 0.30, 0.01, 0.01, 0.00, 0.02],
  trip: [0.00, 0.00, 0.04, 0.00, 0.01, 0.62, 0.00, 0.00, 0.00, 0.23, 0.00, 0.00, 0.00, 0.10],
  mountain: [0.01, 0.01, 0.10, 0.01, 0.06, 0.05, 0.01, 0.01, 0.35, 0.12, 0.01, 0.01, 0.00, 0.25],
  today: [0.05, 0.01, 0.15, 0.01, 0.01, 0.20, 0.01, 0.00, 0.12, 0.04, 0.01, 0.01, 0.00, 0.38],
};
/** Value vectors with four readable features (a teaching simplification: real features have no names). */
const FEATURES: Text[] = [t('place', 'مكان'), t('time', 'زمن'), t('travel', 'سفر'), t('question', 'سؤال')];
const VALUES: Record<string, number[]> = {
  we: [0.05, 0, 0.1, 0], are: [0, 0.05, 0, 0.05], going: [0.1, 0.05, 0.8, 0], to: [0.05, 0, 0.2, 0], the: [0, 0, 0, 0],
  mountain: [0.9, 0, 0.3, 0.05], for: [0, 0, 0.1, 0], a: [0, 0, 0, 0], trip: [0.3, 0.1, 0.9, 0], today: [0, 0.95, 0.1, 0.05],
  what: [0, 0, 0, 0.9], is: [0, 0.05, 0, 0.2], weather: [0.4, 0.3, 0.05, 0.5],
};
const FOCUS_WORDS: Focus[] = ['weather', 'trip', 'mountain', 'today'];
const level = (w: number) => w >= 0.2 ? 'high' : w >= 0.08 ? 'medium' : 'low';

function ScoreTables() {
  const say = useTx();
  const [focus, setFocus] = useState<Focus>('weather');
  const weights = TABLES[focus];
  const rows = LONG.map((word, i) => ({ word, i, w: weights[i], v: VALUES[word] }));
  const sorted = [...rows].sort((a, b) => b.w - a.w);
  const kept = sorted.filter(row => row.w >= 0.04);
  const mixed = [0, 1, 2, 3].map(d => rows.reduce((sum, row) => sum + row.w * row.v[d], 0));
  const top = sorted.slice(0, 3);
  const own = VALUES[focus];
  return <>
    <Step n="D" title={say(t('Every word builds its own score table, all at the same time', 'كل كلمة تبني جدول درجاتها، وكلها في الوقت نفسه'))} testId="ia-tables">
      <p className="trf-text">{say(t('Take the sentence “we are going to the mountain for a trip today, what is the weather?”. Each word has a table of scores related to it only, showing which words are more useful for understanding it. The model computes all these tables at the same time, in parallel, not one after another.',
        'خذ الجملة «we are going to the mountain for a trip today, what is the weather?». لكل كلمة جدول درجات خاص بها وحدها، يبيّن أي الكلمات أنفع لفهمها. ويحسب النموذج كل هذه الجداول في الوقت نفسه، بالتوازي، لا واحدًا بعد الآخر.'))}</p>
      <div className="ia-lab" data-testid="ia-tablelab">
        <div className="ia-chips" role="group" aria-label={say(t('Whose score table?', 'جدول درجات أي كلمة؟'))}>
          {FOCUS_WORDS.map(word => <button key={word} type="button" className={focus === word ? 'on' : ''} aria-pressed={focus === word} onClick={() => setFocus(word)} data-testid={`ia-focus-${word}`}><span data-keep>{word}</span></button>)}
        </div>
        <div className="ia-tablegrid">
          <div className="ia-table" data-testid="ia-table">
            <div className="row head"><span>{say(t('Word', 'الكلمة'))}</span><span>{say(t(`Score for “${focus}”`, `الدرجة لـ «${focus}»`))}</span></div>
            {sorted.slice(0, 6).map(row => <div key={row.i} className={`row ${level(row.w)}`}><span data-keep>{row.word}</span><span className="ia-cell"><i style={{ width: `${row.w * 100 / 0.65}%` }}/><b dir="ltr">{pct(row.w)}</b><em>{say(level(row.w) === 'high' ? t('high', 'عالية') : level(row.w) === 'medium' ? t('medium', 'متوسطة') : t('low', 'منخفضة'))}</em></span></div>)}
            <div className="row low"><span>{say(t('other words', 'كلمات أخرى'))}</span><span className="ia-cell"><b dir="ltr">{pct(sorted.slice(6).reduce((sum, row) => sum + row.w, 0))}</b><em>{say(t('very small', 'صغيرة جدًا'))}</em></span></div>
          </div>
          <div className="ia-heat" dir="ltr" data-testid="ia-heat">
            <small>{say(t('All four tables, computed at the same time', 'الجداول الأربعة، محسوبة في الوقت نفسه'))}</small>
            <table dir="ltr"><thead><tr><th/>{LONG.map((word, i) => <th key={i} scope="col"><span data-keep>{word}</span></th>)}</tr></thead>
              <tbody>{FOCUS_WORDS.map(word => <tr key={word} className={word === focus ? 'on' : ''}><th scope="row"><button type="button" onClick={() => setFocus(word)}><span data-keep>{word}</span></button></th>
                {TABLES[word].map((w, i) => <td key={i} style={{ ['--w' as string]: Math.min(1, w / 0.6) }} title={`${word} → ${LONG[i]}: ${pct(w)}`}/>)}</tr>)}</tbody></table>
          </div>
        </div>
      </div>
      <div className="ia-why">
        <div><h6>{say(t('Why this is important', 'لماذا هذا مهم'))}</h6>
          <p>{say(t('Without these score tables, the model would treat every word in the sentence as equally important, and it would be hard to understand the meaning correctly. With them:', 'من دون جداول الدرجات هذه، سيعامل النموذج كل كلمات الجملة على أنها متساوية الأهمية، وسيصعب فهم المعنى بدقة. أما معها:'))}</p>
          <ol>
            <li>{say(t('Each word can focus on the words that actually help it.', 'تستطيع كل كلمة أن تركّز على الكلمات التي تساعدها فعلًا.'))}</li>
            <li>{say(t('The model builds a context-aware meaning for every word.', 'يبني النموذج معنى يراعي السياق لكل كلمة.'))}</li>
            <li>{say(t('Relationships, such as “weather” depending on “mountain” and “today”, become clear.', 'تتضح العلاقات، مثل اعتماد «weather» على «mountain» و«today».'))}</li>
            <li>{say(t('The understanding of the whole sentence becomes much more accurate.', 'يصبح فهم الجملة كلها أدق بكثير.'))}</li>
          </ol></div>
        <div><h6>{say(t('In this sentence', 'في هذه الجملة'))}</h6>
          <ul>
            <li>{say(t('“weather” needs to know about “mountain” and “today”.', '«weather» تحتاج إلى معرفة «mountain» و«today».'))}</li>
            <li>{say(t('“trip” needs to know about “mountain”.', '«trip» تحتاج إلى معرفة «mountain».'))}</li>
            <li>{say(t('“the” needs almost nothing from the others.', '«the» لا تحتاج تقريبًا إلى شيء من غيرها.'))}</li>
          </ul>
          <p>{say(t('That is why attention works so well: every word gets its own focused view of the sentence instead of a flat, equal view of everything.', 'لهذا يعمل الانتباه جيدًا: تحصل كل كلمة على نظرة مركّزة خاصة بها إلى الجملة، بدل نظرة مسطّحة متساوية إلى كل شيء.'))}</p></div>
      </div>
      <div className="ia-figs">
        <Figure name="parallel" width={800} height={448} alt={t('Attention scores work in parallel: going, mountain, trip, today and weather each have their own score table, all calculated at the same time.', 'درجات الانتباه تعمل بالتوازي: لكلٍّ من going و mountain و trip و today و weather جدول درجاته، وكلها تُحسب في الوقت نفسه.')}
          caption={t('Every word builds its own score table at the same time', 'كل كلمة تبني جدول درجاتها في الوقت نفسه')} size={0.6}/>
        <Figure name="parallel-words" width={1100} height={652} alt={t('How weather, mountain and trip each attend to the other words of “we are going to the mountain for a trip today, what is the weather?”.', 'كيف تنتبه weather و mountain و trip كلٌّ منها إلى الكلمات الأخرى في «we are going to the mountain for a trip today, what is the weather?».')}
          caption={t('Parallel attention: each word looks at the words it needs', 'الانتباه المتوازي: كل كلمة تنظر إلى الكلمات التي تحتاج إليها')} size={0.5}/>
      </div>
    </Step>

    <Step n="E" title={say(t('Mixing the Values with the scores: the weighted sum', 'مزج القيم بالدرجات: المجموع الموزون'))} testId="ia-mix">
      <p className="trf-text">{say(t(`To get the new, richer meaning of “${focus}”, the model takes the Value (the real information) of every word, multiplies each Value by that word’s score from “${focus}”’s table, and adds them all together. The result is a new vector for the same word, whose meaning has been shaped by the other words in the sentence.`,
        `للحصول على المعنى الجديد الأغنى لـ «${focus}»، يأخذ النموذج القيمة (المعلومات الحقيقية) لكل كلمة، ويضرب كل قيمة في درجة تلك الكلمة من جدول «${focus}»، ثم يجمعها كلها. والنتيجة متجه جديد للكلمة نفسها، شكّلت الكلماتُ الأخرى في الجملة معناه.`))}</p>
      <div className="ia-lab" data-testid="ia-mixlab">
        <div className="ia-chips" role="group" aria-label={say(t('Whose new meaning?', 'المعنى الجديد لأي كلمة؟'))}>
          {FOCUS_WORDS.map(word => <button key={word} type="button" className={focus === word ? 'on' : ''} aria-pressed={focus === word} onClick={() => setFocus(word)} data-testid={`ia-mixfocus-${word}`}><span data-keep>{word}</span></button>)}
        </div>
        <div className="ia-sum" dir="ltr">
          <div className="row head"><span>{say(t('word', 'الكلمة'))}</span><span>{say(t('score', 'الدرجة'))}</span><span>× {say(t('Value', 'القيمة'))} [{FEATURES.map(f => say(f)).join(', ')}]</span><span>= {say(t('weighted', 'الموزون'))}</span></div>
          {kept.map(row => <div key={row.i} className={`row ${level(row.w)}`}><span data-keep>{row.word}</span><b>{fmt(row.w)}</b><code>[{row.v.map(x => fmt(x)).join(', ')}]</code><code className="out">[{row.v.map(x => fmt(row.w * x)).join(', ')}]</code></div>)}
          <div className="row faded"><span>…</span><b>{fmt(rows.filter(row => row.w < 0.04).reduce((sum, row) => sum + row.w, 0))}</b><code>{say(t('the other words', 'الكلمات الأخرى'))}</code><code className="out">≈ 0</code></div>
          <div className="row total" data-testid="ia-newvec"><span>Σ</span><b>1.00</b><code>{say(t(`new vector for “${focus}”`, `المتجه الجديد لـ «${focus}»`))}</code><code className="out">[{mixed.map(x => fmt(x)).join(', ')}]</code></div>
        </div>
        <div className="ia-compare">
          {[[t('Its own Value before attention', 'قيمتها قبل الانتباه'), own, 'before'], [t('Its new meaning after attention', 'معناها الجديد بعد الانتباه'), mixed, 'after']].map(([label, vec, cls]) =>
            <div key={cls as string} className={cls as string}><small>{say(label as Text)}</small>
              <div className="ia-feat">{(vec as number[]).map((x, d) => <span key={d}><i style={{ height: `${Math.max(4, x * 100)}%` }}/><em>{say(FEATURES[d])}</em></span>)}</div></div>)}
        </div>
        <p className="ia-result" data-testid="ia-mix-result"><Icon name="sparkle" size={14}/>{say(t(`Result for “${focus}”: a new meaning made mostly of “${top[0].word}” (${pct(top[0].w)}) and “${top[1].word}” (${pct(top[1].w)}), a little “${top[2].word}” (${pct(top[2].w)}), and almost nothing from the unimportant words.`,
          `النتيجة لـ «${focus}»: معنى جديد معظمه من «${top[0].word}» (${pct(top[0].w)}) و«${top[1].word}» (${pct(top[1].w)})، وقليل من «${top[2].word}» (${pct(top[2].w)})، ولا شيء تقريبًا من الكلمات غير المهمة.`))}</p>
        <small className="trf-note">{say(t('The four named features (place, time, travel, question) are a teaching simplification: real Value vectors have hundreds of numbers with no names. The scores and vectors are illustrative.', 'الخصائص الأربع المسمّاة (مكان، زمن، سفر، سؤال) تبسيط تعليمي: فمتجهات القيم الحقيقية فيها مئات الأرقام بلا أسماء. والدرجات والمتجهات توضيحية.'))}</small>
      </div>
      <div className="ia-figs">
        <Figure name="mixing" width={972} height={560} alt={t('Mixing Values with scores for “weather”: mountain × 40%, today × 30%, trip × 15%, others low, giving a new richer meaning of weather.', 'مزج القيم بالدرجات لـ «weather»: mountain × 40٪ و today × 30٪ و trip × 15٪ والباقي قليل، فينتج معنى أغنى لـ weather.')}
          caption={t('High scores contribute more; low scores contribute almost nothing', 'الدرجات العالية تساهم أكثر، والمنخفضة لا تساهم تقريبًا')} size={0.55}/>
        <Figure name="weighted-weather" width={1148} height={650} alt={t('Weighted sum in attention for the query word “weather”: the score table, each Value multiplied by its weight, and the sum, a new context-aware vector.', 'المجموع الموزون في الانتباه لكلمة «weather»: جدول الدرجات، وكل قيمة مضروبة في وزنها، والمجموع، وهو متجه جديد يراعي السياق.')}
          caption={t('The weighted sum for “weather”', 'المجموع الموزون لـ «weather»')} size={0.5}/>
        <Figure name="weighted-trip" width={1180} height={668} alt={t('Weighted sum in attention for the query word “trip”: mountain has the highest weight, so the new vector is most influenced by mountain.', 'المجموع الموزون في الانتباه لكلمة «trip»: لـ mountain أعلى وزن، فيتأثر المتجه الجديد بها أكثر.')}
          caption={t('The weighted sum for “trip”', 'المجموع الموزون لـ «trip»')} size={0.5}/>
      </div>
    </Step>
  </>;
}

// ================================================================ G · the whole flow

const FLOW_WORDS = ['going', 'mountain', 'today'];
const FLOW_STAGES: { icon: IconName; name: Text; text: Text; color: string }[] = [
  { icon: 'grid', name: t('Start with the input', 'ابدأ بالمدخل'), text: t('The word’s original vector x (here 4 numbers; in real models hundreds, for example 512).', 'المتجه الأصلي للكلمة x (هنا 4 أرقام، وفي النماذج الحقيقية مئات، مثل 512).'), color: '#8b5cf6' },
  { icon: 'layers', name: t('Create Query, Key, Value', 'اصنع الاستعلام والمفتاح والقيمة'), text: t('Q = x·Wq, K = x·Wk, V = x·Wv, with learned weight matrices.', 'Q = x·Wq و K = x·Wk و V = x·Wv، بمصفوفات أوزان متعلَّمة.'), color: '#3b82f6' },
  { icon: 'target', name: t('Compute the attention scores', 'احسب درجات الانتباه'), text: t('The Query is compared with all Keys (dot product, ÷ √d), then softmax: the scores add up to 1.', 'يُقارَن الاستعلام بكل المفاتيح (ضرب نقطي ÷ √d)، ثم softmax: مجموع الدرجات 1.'), color: '#22c55e' },
  { icon: 'chart', name: t('Weight the Values by the scores', 'رجّح القيم بالدرجات'), text: t('Each Value is multiplied by its score, so it counts as much as it is relevant.', 'تُضرب كل قيمة في درجتها، فتُحسب بقدر صلتها.'), color: '#f59e0b' },
  { icon: 'sparkle', name: t('Sum to get the output', 'اجمع لتحصل على الناتج'), text: t('All the weighted Values are added: a new, richer, context-aware vector for the word.', 'تُجمع كل القيم الموزونة: متجه جديد أغنى يراعي السياق للكلمة.'), color: '#ec4899' },
];
const GALLERY: { name: string; width: number; height: number; caption: Text }[] = [
  { name: 'simple-steps', width: 818, height: 480, caption: t('How attention works: simple steps', 'كيف يعمل الانتباه: خطوات بسيطة') },
  { name: 'mountain-steps', width: 838, height: 468, caption: t('“We are going to the mountain today”, in five steps', '«We are going to the mountain today» في خمس خطوات') },
  { name: 'multiplying', width: 860, height: 460, caption: t('Multiplying an embedding by three matrices', 'ضرب التضمين في ثلاث مصفوفات') },
  { name: 'self-attention-cat', width: 829, height: 492, caption: t('How self-attention uses Queries, Keys and Values: “The cat sat on the mat”', 'كيف يستخدم الانتباه الذاتي الاستعلامات والمفاتيح والقيم: «The cat sat on the mat»') },
  { name: 'step-by-step', width: 869, height: 499, caption: t('Attention step by step: Queries compared with Keys → scores → mix the Values', 'الانتباه خطوة بخطوة: الاستعلامات مقارنةً بالمفاتيح ← الدرجات ← مزج القيم') },
  { name: 'weighted-weather-2', width: 978, height: 538, caption: t('The weighted sum for “weather”, with every word of the sentence', 'المجموع الموزون لـ «weather» مع كل كلمات الجملة') },
];

function WholeFlow() {
  const say = useTx();
  const x = EMBED.mountain;
  const q = times(x, MATS[0].m);
  const keys = FLOW_WORDS.map(word => times(EMBED[word], MATS[1].m));
  const values = FLOW_WORDS.map(word => times(EMBED[word], MATS[2].m));
  const raw = keys.map(k => dot(q, k) / Math.sqrt(x.length));
  const alpha = softmax(raw);
  const out = [0, 1, 2, 3].map(d => values.reduce((sum, v, i) => sum + alpha[i] * v[d], 0));
  const vec = (v: number[]) => `[${v.map(value => fmt(value)).join(', ')}]`;
  return <Step n="G" title={say(t('The whole flow: from one input vector to a richer one', 'المسار كاملًا: من متجه مدخل واحد إلى متجه أغنى'))} testId="ia-flow">
    <p className="trf-text">{say(t('Here is the complete, corrected flow in five stages. The step people often miss is the middle one: the Query is compared with the Keys of the other words, and that comparison creates the score table. Only then are the scores used to multiply the Values, which are added together to produce the new, richer vector.',
      'هذا هو المسار الكامل المصحَّح في خمس مراحل. والخطوة التي تُغفَل غالبًا هي الوسطى: يُقارَن الاستعلام بمفاتيح الكلمات الأخرى، وهذه المقارنة تنشئ جدول الدرجات. وبعدها فقط تُستخدم الدرجات لضرب القيم، التي تُجمع لتنتج المتجه الجديد الأغنى.'))}</p>
    <ol className="ia-stages" data-testid="ia-stages">
      {FLOW_STAGES.map((stage, i) => <li key={i} style={tone(stage.color)}><span className="ia-pn">{i + 1}</span><Icon name={stage.icon} size={16}/><b>{say(stage.name)}</b><small>{say(stage.text)}</small></li>)}
    </ol>
    <p className="ia-formula ia-math" dir="ltr" data-testid="ia-math">Q = x·W<sub>q</sub>, K = x·W<sub>k</sub>, V = x·W<sub>v</sub> &nbsp;→&nbsp; α = softmax(Q·K / √d) &nbsp;→&nbsp; output = Σ α<sub>i</sub>·V<sub>i</sub></p>

    <div className="ia-lab" data-testid="ia-flowlab">
      <small className="ia-caption">{say(t('Follow “mountain” through every stage, in “going · mountain · today”, with the same embeddings and matrices as step B', 'تتبّع «mountain» في كل المراحل، في «going · mountain · today»، بالتضمينات والمصفوفات نفسها التي في الخطوة B'))}</small>
      <div className="ia-flowgrid" dir="ltr">
        <div className="ia-fbox" style={tone('#8b5cf6')}><b>1 · x</b><code>{vec(x)}</code><small>mountain</small></div>
        <div className="ia-fbox" style={tone('#3b82f6')}><b>2 · Q = x·Wq</b><code>{vec(q)}</code>
          {FLOW_WORDS.map((word, i) => <small key={word}>K<sub>{word}</sub> = {vec(keys[i])}</small>)}</div>
        <div className="ia-fbox" style={tone('#22c55e')}><b>3 · softmax(Q·K / √4)</b>
          {FLOW_WORDS.map((word, i) => <small key={word}>{word}: {fmt(raw[i])} → <strong>{pct(alpha[i])}</strong></small>)}
          <small className="sum">Σ = {pct(alpha.reduce((a, b) => a + b, 0))}</small></div>
        <div className="ia-fbox" style={tone('#f59e0b')}><b>4 · α × V</b>
          {FLOW_WORDS.map((word, i) => <small key={word}>{fmt(alpha[i])} × V<sub>{word}</sub> = {vec(values[i].map(v => v * alpha[i]))}</small>)}</div>
        <div className="ia-fbox out" style={tone('#ec4899')} data-testid="ia-flow-out"><b>5 · Σ = output</b><code>{vec(out)}</code><small dir="auto">{say(t('the new vector for “mountain”', 'المتجه الجديد لـ «mountain»'))}</small></div>
      </div>
      <p className="ia-result" data-testid="ia-flow-result"><Icon name="sparkle" size={14}/>{say(t(`“mountain” gives ${pct(alpha[2])} of its attention to “today”, ${pct(alpha[1])} to itself and ${pct(alpha[0])} to “going”, so its new vector [${out.map(v => fmt(v)).join(', ')}] blends their Values in those proportions.`,
        `تعطي «mountain» ${pct(alpha[2])} من انتباهها لـ «today»، و${pct(alpha[1])} لنفسها، و${pct(alpha[0])} لـ «going»، فيمزج متجهها الجديد [${out.map(v => fmt(v)).join(', ')}] قيمها بهذه النسب.`))}</p>
      <small className="trf-note">{say(t('Some diagrams write Q = Wq·x, treating x as a column; here x is a row, so the matrix comes second. It is the same calculation. In this example Wq, Wk and Wv are 4 × 4; in real models they are learned during training and often map to a smaller size for each head.', 'بعض الرسوم تكتب Q = Wq·x باعتبار x عمودًا، وهنا x صف فتأتي المصفوفة ثانيًا، والحساب واحد. وفي هذا المثال Wq و Wk و Wv بحجم 4 × 4، وفي النماذج الحقيقية تُتعلَّم أثناء التدريب، وكثيرًا ما تنقل إلى حجم أصغر لكل رأس.'))}</small>
    </div>
    <div className="ia-figs">
      <Figure name="corrected-flow" width={928} height={518} alt={t('How attention works, the corrected flow: start with the input vector, create Query, Key and Value, compute the attention scores with a dot product and softmax, weight the Values by the scores, and sum to get the new richer vector.', 'كيف يعمل الانتباه، المسار المصحَّح: ابدأ بمتجه المدخل، واصنع الاستعلام والمفتاح والقيمة، واحسب درجات الانتباه بالضرب النقطي و softmax، ورجّح القيم بالدرجات، واجمع لتحصل على المتجه الجديد الأغنى.')}
        caption={t('How attention works: the corrected flow', 'كيف يعمل الانتباه: المسار المصحَّح')} size={0.8}/>
    </div>
    <p className="ia-final-short"><Icon name="bulb" size={15}/><span><b>{say(t('In short: ', 'باختصار: '))}</b>{say(t('the attention mechanism compares a Query with Keys to get relevance scores, then uses those scores to weigh and blend Values into a richer, context-aware output.', 'تقارن آلية الانتباه الاستعلام بالمفاتيح لتحصل على درجات الصلة، ثم تستخدم تلك الدرجات لترجيح القيم ومزجها في ناتج أغنى يراعي السياق.'))}</span></p>

    <h6 className="ia-gallery-title"><Icon name="grid" size={14}/>{say(t('More diagrams to study', 'رسوم أخرى للدراسة'))}</h6>
    <div className="ia-gallery" data-testid="ia-gallery">
      {GALLERY.map(item => <Figure key={item.name} name={item.name} width={item.width} height={item.height} alt={item.caption} caption={item.caption} size={0.5}/>)}
    </div>
  </Step>;
}

// ================================================================ the panel

export function InsideAttention() {
  const say = useTx();
  return <div className="trf-panel ia" data-testid="ia-panel">
    <h4 className="trf-panel-title ia-title"><span className="trf-n">3</span>{say(t('Inside attention: from score tables to new meanings', 'داخل الانتباه: من جداول الدرجات إلى معانٍ جديدة'))}</h4>
    <p className="trf-text">{say(t('Panels 1 and 2 showed what attention does. This panel opens the machine, one operation at a time: how a word’s embedding splits into a Query, a Key and a Value, how the scores are calculated, how every word gets its own score table, and how the Values are mixed into each word’s new meaning.',
      'بيّنت اللوحتان 1 و 2 ما يفعله الانتباه. وهذه اللوحة تفتح الآلة عملية بعد عملية: كيف ينقسم تضمين الكلمة إلى استعلام ومفتاح وقيمة، وكيف تُحسب الدرجات، وكيف تحصل كل كلمة على جدول درجاتها، وكيف تُمزج القيم في المعنى الجديد لكل كلمة.'))}</p>
    <WhatAttentionIs/>
    <ThreeMatrices/>
    <CompareKeys/>
    <ScoreTables/>
    <Step n="F" title={say(t('Each word ends up with its own new, richer meaning', 'كل كلمة تنتهي بمعنى جديد أغنى خاص بها'))} testId="ia-final">
      <ol className="ia-chain">
        <li>{say(t('Each word’s score table', 'جدول درجات كل كلمة'))}</li>
        <li>{say(t('takes more from high-score words', 'يأخذ أكثر من الكلمات ذات الدرجات العالية'))}</li>
        <li>{say(t('takes almost nothing from low-score words', 'ولا يأخذ تقريبًا شيئًا من ذات الدرجات المنخفضة'))}</li>
        <li>{say(t('produces one new meaning for that word', 'فينتج معنى جديدًا واحدًا لتلك الكلمة'))}</li>
      </ol>
      <div className="ia-final">
        <p><Icon name="bookmark" size={15}/><span><b>{say(t('Final point: ', 'النقطة الأخيرة: '))}</b>{say(t('the tables are not combined into one big table. Every word uses its own table to select and mix the important information: “mountain” uses its own table to mix the Values it cares about, “trip” uses its own, and “today” its own. That is how attention focuses on the related words and ignores the rest.',
          'لا تُدمج الجداول في جدول واحد كبير. بل تستخدم كل كلمة جدولها لتختار المعلومات المهمة وتمزجها: «mountain» تستخدم جدولها لتمزج القيم التي تهمّها، و«trip» جدولها، و«today» جدولها. وهكذا يركّز الانتباه على الكلمات المترابطة ويتجاهل الباقي.'))}</span></p>
        <p><Icon name="layers" size={15}/><span>{say(t('And this is only one layer and one head. Each new vector goes to the next layer, which repeats the whole process, so meanings get richer layer by layer, and several heads do it in parallel, each with its own Wq, Wk and Wv.', 'وهذه طبقة واحدة ورأس واحد فقط. فكل متجه جديد يذهب إلى الطبقة التالية، التي تكرر العملية كلها، فتغتني المعاني طبقةً بعد طبقة، وتفعل ذلك عدة رؤوس بالتوازي، لكلٍّ منها Wq و Wk و Wv الخاصة به.'))}</span></p>
      </div>
      <small className="trf-note">{say(t('In this panel every word may look at every other word, including later ones (encoder style, as in panel 1). In a GPT-style model, which writes text, each word looks only at itself and the words before it (panel 2). The mechanism, Query · Key → softmax → weighted sum of Values, is the same.',
        'في هذه اللوحة تستطيع كل كلمة أن تنظر إلى كل كلمة أخرى، ومنها اللاحقة (أسلوب المُشفِّر، كما في اللوحة 1). أما في نموذج بأسلوب GPT، الذي يكتب النص، فلا تنظر الكلمة إلا إلى نفسها والكلمات التي قبلها (اللوحة 2). والآلية واحدة: استعلام · مفتاح ← softmax ← مجموع موزون للقيم.'))}</small>
    </Step>
    <WholeFlow/>
  </div>;
}
