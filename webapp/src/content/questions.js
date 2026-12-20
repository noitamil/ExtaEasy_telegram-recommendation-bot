// @ts-check
// Feature C — Partner Questions. One question a day; each answers privately, then you reveal together.
export const QUESTION_CATEGORIES = ['desire', 'memories', 'boundaries', 'fun', 'future', 'appreciation'];

/** @type {{id: string, category: string, text: string}[]} */
export const PARTNER_QUESTIONS = [
  { id: 'pq01', category: 'desire', text: 'What makes you feel wanted?' },
  { id: 'pq02', category: 'memories', text: 'Which moment with me would you replay?' },
  { id: 'pq03', category: 'fun', text: 'What makes it more exciting for you to wait?' },
  { id: 'pq04', category: 'appreciation', text: 'What did I do recently that you loved?' },
  { id: 'pq05', category: 'desire', text: 'When do you feel most attractive?' },
  { id: 'pq06', category: 'boundaries', text: 'Is there something you’d like us to do less of?' },
  { id: 'pq07', category: 'future', text: 'What would a perfect slow Sunday together look like?' },
  { id: 'pq08', category: 'fun', text: 'One thing you’ve been curious to try?' },
  { id: 'pq09', category: 'memories', text: 'When did you first know you were into me?' },
  { id: 'pq10', category: 'desire', text: 'What kind of touch turns you on the most?' },
  { id: 'pq11', category: 'appreciation', text: 'What’s something about my body you love?' },
  { id: 'pq12', category: 'boundaries', text: 'How do you like to be asked when you’re not in the mood?' },
  { id: 'pq13', category: 'future', text: 'Where would you love to travel with me, just the two of us?' },
  { id: 'pq14', category: 'fun', text: 'Morning, afternoon or night — and why?' },
  { id: 'pq15', category: 'desire', text: 'What helps you switch off and be present?' },
  { id: 'pq16', category: 'memories', text: 'Our best evening so far — what made it?' },
  { id: 'pq17', category: 'appreciation', text: 'What do I do that makes you feel safe?' },
  { id: 'pq18', category: 'fun', text: 'If tonight had a soundtrack, what would it be?' },
  { id: 'pq19', category: 'boundaries', text: 'What should I always check with you first?' },
  { id: 'pq20', category: 'future', text: 'What’s one thing you want more of next month?' },
  { id: 'pq21', category: 'desire', text: 'What word would you like me to say more often?' },
];

/** Same question for both partners on the same day; offset so it doesn't move in lockstep with the insight. */
export const questionForDay = (dayIdx) => PARTNER_QUESTIONS[(dayIdx * 5 + 3) % PARTNER_QUESTIONS.length];
export const SKIP_REASONS = [['not_now', 'Not now'], ['too_personal', 'Too personal'], ['not_relevant', 'Not for us'], ['other', 'Something else']];
