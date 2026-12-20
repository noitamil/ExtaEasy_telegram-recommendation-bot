// @ts-check
// Feature A — Daily Insight. Short, evidence-informed, non-clinical readings. One per day, the same for both partners.
// Categories are a fixed list (analytics spec: insight_category must use agreed values).
export const INSIGHT_CATEGORIES = ['desire', 'communication', 'body', 'connection', 'play'];

/** @type {{id: string, category: string, title: string, body: string, source?: string}[]} */
export const INSIGHTS = [
  { id: 'i01', category: 'desire', title: 'Desire thrives on anticipation.', body: 'A little waiting, a little curiosity. Planning a moment hours ahead can make it feel more intense than starting cold.' },
  { id: 'i02', category: 'desire', title: 'Desire can come second.', body: 'For many people arousal starts with touch and only then turns into wanting. Not feeling it before you begin is common, not a problem.', source: 'Basson, 2000' },
  { id: 'i03', category: 'body', title: 'Most orgasms need the outside too.', body: 'Only a minority of women reach orgasm from penetration alone. A hand or a toy in the mix is anatomy, not a workaround.', source: 'Herbenick et al., 2018' },
  { id: 'i04', category: 'body', title: 'Angles change everything.', body: 'Most women in a large study said that tilting or lifting the pelvis changes how penetration feels. Small shifts count.', source: 'Hensel et al., 2021' },
  { id: 'i05', category: 'body', title: 'Depth grows with arousal.', body: 'When aroused, the vagina lengthens and the cervix lifts. Deeper positions usually feel better later in the evening than at the start.', source: 'Masters & Johnson; Schültz et al., 1999' },
  { id: 'i06', category: 'communication', title: 'Say what you want, not what you don’t.', body: '“Slower, like that” lands softer than “not so fast”. Asking for more of something keeps the mood.' },
  { id: 'i07', category: 'communication', title: 'Talk about it outside the bedroom.', body: 'Conversations about sex feel easier on a walk or over dinner than in the moment. Less pressure, more honesty.' },
  { id: 'i08', category: 'connection', title: 'Small touches add up.', body: 'Couples who touch affectionately outside of sex tend to report more satisfaction with sex itself. Start with a hand on the back.' },
  { id: 'i09', category: 'connection', title: 'Novelty brings you closer.', body: 'Doing something new together, even outside the bedroom, is linked to feeling closer and more satisfied together.', source: 'Aron et al., 2000' },
  { id: 'i10', category: 'play', title: 'Slow it down on purpose.', body: 'Try one evening at half your usual pace. Slower rhythm leaves room to notice what actually feels good.' },
  { id: 'i11', category: 'play', title: 'Change one thing, not everything.', body: 'A new angle in a familiar position is often more exciting than a whole new position you have to figure out.' },
  { id: 'i12', category: 'body', title: 'Your back has a say.', body: 'If your lower back gets sore, move from your hips rather than your spine. Some positions load the back far less than others.', source: 'Sidorkewicz & McGill, 2014' },
  { id: 'i13', category: 'desire', title: 'Different appetites are normal.', body: 'Almost every couple has times when one wants sex more than the other. It is something to talk about, not a verdict on the relationship.' },
  { id: 'i14', category: 'communication', title: 'Feedback is a gift.', body: 'Try one “I loved when you…” after sex. Positive, specific feedback is easier to hear and to repeat.' },
  { id: 'i15', category: 'connection', title: 'Afterwards matters.', body: 'Cuddling and talking after sex is linked to higher sexual and relationship satisfaction. Stay a few minutes longer.', source: 'Muise et al., 2014' },
  { id: 'i16', category: 'play', title: 'Lead and follow.', body: 'Take turns deciding the pace for a few minutes each. Who leads changes how the same position feels.' },
  { id: 'i17', category: 'body', title: 'Pain is information.', body: 'Pain during sex is common and often linked to specific angles or depth. If it keeps happening, a doctor or pelvic physio can help.' },
  { id: 'i18', category: 'desire', title: 'Stress turns the volume down.', body: 'A tired, busy week can quiet desire. Rest and lower expectations often bring it back faster than trying harder.' },
  { id: 'i19', category: 'connection', title: 'Ask a better question.', body: 'Instead of “how was your day?”, try “what was the best part of your day?”. Specific questions get real answers.' },
  { id: 'i20', category: 'play', title: 'Rhythm is shared.', body: 'Matching your breathing or tapping a rhythm together is a simple way to sync before you even touch.' },
  { id: 'i21', category: 'communication', title: 'Yes, no, maybe.', body: 'Writing separate yes / no / maybe lists and comparing them is a low-pressure way to find shared wants.' },
];

const dayIndex = (date = new Date()) => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
/** Today's insight: same for everyone on the same calendar day (so both partners read the same one). */
export const insightForDay = (date = new Date()) => INSIGHTS[dayIndex(date) % INSIGHTS.length];
export { dayIndex };
