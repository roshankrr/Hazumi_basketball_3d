/**
 * Single source of truth for every visible string in HAZUMI No.1.
 */
export const CONTENT = {
  meta: {
    title: 'HAZUMI No.1 — Built for the Street',
    demoNotice: 'Demo store — nothing is sold or charged.',
  },

  loader: {
    sig: 'Hazumi',
    title: 'NO.1 STREET BALL',
    subtitle: "KYOTO '26 · LOADING STUDIO ASSETS",
    enterSound: 'Enter with sound',
    enterQuiet: 'Enter quietly',
  },

  chrome: {
    brandSig: 'Hazumi',
    brandNum: 'No.1',
    nav: [
      { id: 'chapter-skin', label: 'Skin', act: 1 },
      { id: 'chapter-built', label: 'Built', act: 2 },
      { id: 'chapter-bounce', label: 'Bounce', act: 3 },
      { id: 'chapter-colours', label: 'Colours', act: 4 },
      { id: 'chapter-specs', label: 'Specs', act: 5 },
    ],
    soundOn: 'Sound: On',
    soundOff: 'Sound: Off',
    bagLabel: 'Bag',
  },

  hero: {
    lines: ['BUILT FOR', 'THE STREET.'],
    jpStamp: "京都 '26",
    scrollCue: 'Scroll to inspect',
  },

  productCard: {
    inStock: 'In stock',
    sizePill: 'Size 7',
    name: 'No.1 Street Ball',
    rating: '4.9 ★ from 1,240 players',
    features: [
      'Indoor / outdoor',
      'Composite leather - deep channels',
      'Made in small runs in Kyoto',
    ],
    seeBuilt: 'See it built',
    addToBag: 'Add to bag | $89',
    warranty: 'Free shipping - 2-year grip warranty',
  },

  colourways: [
    { id: 'washi', name: 'Washi', hex: '#E8E2D4', desc: 'Cream, like paper screens' },
    { id: 'sumi', name: 'Sumi', hex: '#232326', desc: 'Ink black, for night runs' },
    { id: 'kaki', name: 'Kaki', hex: '#C4612F', desc: 'Persimmon, a run of 800' },
  ],

  giantWords: ['', 'Grip', 'Built', '1.30', 'Washi', 'Size 7', ''],

  chapters: {
    skin: {
      num: '01 / SKIN',
      title: 'Move to light the leather',
      cta: 'Move to light the leather',
      body: 'Raking light across 1.8 mm micro-pebbles and deep channels carved for raw asphalt grip.',
      chips: ['PEBBLE 1.8 mm', 'LEATHER 3.2 mm', 'CHANNELS 4.4 mm'],
    },
    built: {
      num: '02 / CONSTRUCTION',
      title: 'EIGHT PANELS. THREE LAYERS.',
      body: 'Symmetrical eight-panel composite skin thermo-bonded over nylon winding and a butyl bladder.',
      sliderLeft: 'Together',
      sliderRight: 'Apart',
      callouts: [
        { title: 'Composite leather', sub: '8 panels · 3.2 mm' },
        { title: 'Deep channels', sub: 'rubber · 4.4 mm' },
        { title: 'Wound carcass', sub: 'nylon over the bladder' },
        { title: 'Butyl bladder', sub: 'holds air 3x longer' },
      ],
    },
    bounce: {
      num: '03 / BOUNCE',
      title: 'DROP IT. IT COMES BACK 1.30 m',
      apexSub: 'back up from a 1.80 m drop',
      legalBand: 'Regulation rebound band: 1.20–1.40 m',
      dropBtn: 'Drop it from 1.80 m',
      telemetry: {
        height: 'Apex',
        velocity: 'Velocity',
        restitution: 'Restitution',
        bounces: 'Bounces',
      },
    },
    colours: {
      num: '04 / COLOURWAYS',
      title: 'THREE INKS.',
      body: 'Sweep an archival pigment wipe across the carcass — warm Washi, matte Sumi, or burnt Kaki.',
    },
    specs: {
      num: '05 / SPECS',
      title: 'SIZE 7. GAME WEIGHT.',
      rows: [
        { k: 'Circumference', v: '29.5 in / 75 cm' },
        { k: 'Weight', v: '600 g' },
        { k: 'Pressure', v: '0.55 bar / 8 psi' },
        { k: 'Panels', v: '8 deep channel' },
        { k: 'Surface', v: 'Indoor + outdoor' },
      ],
    },
  },

  finale: {
    eyebrow: 'NIGHT COURT',
    title: 'YOUR NEXT RUN STARTS HERE.',
    notifyPlaceholder: 'you@example.com',
    notifyBtn: 'Email me when Kaki drops',
    notifySuccess: "You're on the list.",
    credit: 'HAZUMI Kyoto Studio · Three.js WebGL Product Film',
  },

  footer: {
    brandSig: 'Hazumi',
    brandSub: "No.1 Street Ball · 京都 '26",
    legal: 'Demo store — nothing is sold or charged. Built for street basketball.',
  },
};
