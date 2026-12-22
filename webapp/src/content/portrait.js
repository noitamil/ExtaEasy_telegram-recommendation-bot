// "Learn yourself" — the portrait questionnaire. Answers stay on this device.
// Each item gets one of three marks; the summary groups them.
export const MARKS = { yes: 'Yes', maybe: 'Maybe', no: 'No' };
export const ZONE_MARKS = { yes: 'Love it', maybe: 'Okay', no: 'Not there' };

export const PORTRAIT = [
  { id: 'mood', title: 'What sets the mood', hint: 'What makes you want it. Mark each one.', items: [
    ['slow', 'A slow build-up and teasing'], ['desired', 'Feeling wanted, hearing it out loud'], ['quick', 'Spontaneous and quick'],
    ['date', 'A planned evening'], ['morning', 'In the morning'], ['lights', 'Lights on'], ['dark', 'In the dark'],
    ['music', 'Music in the background'], ['shower', 'Shower or bath together'] ] },
  { id: 'scenes', title: 'Scenarios', hint: 'Yes = into it. Maybe = curious. No = not for you.', items: [
    ['lead', 'Taking the lead'], ['led', 'Being led'], ['words', 'Talking during sex'], ['roleplay', 'Role play'],
    ['blindfold', 'Blindfold'], ['tied', 'Light restraint'], ['mirror', 'Watching in a mirror'], ['toys', 'Toys together'],
    ['place', 'Somewhere new, not the bed'] ] },
  { id: 'zones', title: 'Your comfort map', hint: 'Where you like to be touched, and where not.', zones: true, items: [
    ['neck', 'Neck'], ['ears', 'Ears'], ['chest', 'Chest and nipples'], ['back', 'Back'], ['thighs', 'Inner thighs'],
    ['butt', 'Butt'], ['feet', 'Feet'], ['hair', 'Hair pulling'], ['bite', 'Light biting'], ['scratch', 'Scratching'] ] },
  { id: 'pace', title: 'Pace and after', hint: 'How you like it to go.', items: [
    ['sensual', 'Slow and sensual'], ['intense', 'Fast and intense'], ['eyes', 'Eye contact'], ['kiss', 'Kissing the whole time'],
    ['cuddle', 'Cuddling after'], ['talk', 'Talking after'], ['quiet', 'Quiet time after'] ] },
];
export const PORTRAIT_TEXTS = [
  { id: 'hardno', title: 'Off limits', hint: 'Anything that is a hard no, or that pulls you out of the moment. Only you see this.', placeholder: 'For example: being rushed, certain words, a past experience you don’t want touched' },
  { id: 'present', title: 'What helps you switch off and be present?', hint: 'Your own words. Only you see this.', placeholder: 'For example: a shower first, phones away, a few minutes of just kissing' },
];
export const portraitDone = (p) => !!p && PORTRAIT.every((s) => s.items.every(([id]) => p.marks?.[`${s.id}.${id}`]));
