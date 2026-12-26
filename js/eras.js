// eras.js — the words. Change names, jokes and the letter here.
export const NAME = 'Ridhima Di';

export const LETTER = `Happy birthday, Di.

Every era of you has been a good one. The jewelled one, the pink one, even the one where you refused to smile.

I hope this new one is loud and a little sparkly, and full of people who know all the words.`;
export const SIGN = 'Love, the one who gets to call you Di';

// song = her official lyric video on YouTube, with our own line about the photo
// tint = the era's colour, key = how far the music shifts, code = what types itself beside the photo
export const ERAS = [
  {
    id: 'showgirl', song: { title: 'The Life of a Showgirl', yt: 'OU6362Nggg0', line: 'Born with the headpiece on. The stage came later.' },
    ar: 1280 / 720, name: 'The Life of a Showgirl', tint: '#ff6a1f', key: 0,
    code: `const di = await load("tiny.jpg");
di.wear(headpiece, coins, goldTrim);
stage.backdrop = "tinsel";

// nobody has ever been this
// dressed up for one photo
di.face;  // → "wait, what?"`,
  },
  {
    id: 'evermore', song: { title: 'willow', yt: '7EvwIw4gIyk', line: 'One small hand out, and the whole room followed it.' },
    ar: 720 / 1220, name: 'evermore', tint: '#e8871e', key: -3,
    code: `const knit = new Jumper("orange");

for (const edge of knit.edges) {
  edge.add(stripes);
}

di.wave(crowd);  // → one hand out`,
  },
  {
    id: 'reputation', song: { title: 'Look What You Made Me Do', yt: '3K0RzZGpyds', line: 'Somebody said smile. This was the answer.' },
    ar: 720 / 1280, name: 'reputation', tint: '#8f96a3', key: -5,
    code: `try {
  di.smile();
} catch (look) {
  // TypeError: she refused
  photographer.apologise();
}

di.stare.power;  // → 9001`,
  },
  {
    id: 'speaknow', song: { title: 'Never Grow Up', yt: 'maEVfpxDB8k', line: 'Small enough to be carried. Could we have kept it like this?' },
    ar: 1230 / 855, name: 'Speak Now', tint: '#9b51e0', key: 2,
    code: `portrait.centre === di;  // → true

di.speak();     // → undefined
di.smile;       // → null
di.isInCharge;  // → true`,
  },
  {
    id: 'red', song: { title: '22', yt: '9boiT64sm0Q', line: 'Whatever number is on the cake, dance like this.' },
    ar: 700 / 1085, name: 'Red', tint: '#f0202f', key: 4,
    code: `di.top = "red";
di.jeans.add(flowers);
di.arm.raise({ when: "now" });

while (music.playing) {
  di.dance();
}`,
  },
  {
    id: 'lover', song: { title: 'ME!', yt: 'S--WI8PUVVo', line: 'There was only ever going to be one of her.' },
    ar: 786 / 1250, name: 'Lover', tint: '#ff6fae', key: 5,
    code: `di.outfit.fill("pink");
di.necklaces = 2;
di.hands.up();

crowd.noise = Infinity;
// she knew it was a stage`,
  },
  {
    id: 'fearless', song: { title: 'The Best Day', yt: 'KZeI9I875Ig', line: 'A bench, your people, and no reason to leave.' },
    ar: 960 / 1280, name: 'Fearless', tint: '#f5b82e', key: 7,
    code: `const di = await load("today.jpg");

di.hair.upgrade();
di.eyes === sameAsBefore;  // → true
squad.centre = di;  // as always

export default di;  // finished product`,
  },
];
