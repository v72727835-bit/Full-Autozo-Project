/**
 * Shops write their items in English, but people say "मुझे ब्रेक पैड चाहिए" or
 * "show me brake pads". This keeps the words that name the part or service.
 */
const HINDI: Record<string, string> = {
  // Parts
  ब्रेक: 'brake',
  पैड: 'pad',
  पैड्स: 'pad',
  शू: 'shoe',
  डिस्क: 'disc',
  इंजन: 'engine',
  ऑयल: 'oil',
  ऑइल: 'oil',
  आयल: 'oil',
  तेल: 'oil',
  मोबिल: 'oil',
  फिल्टर: 'filter',
  एयर: 'air',
  कूलेंट: 'coolant',
  स्पार्क: 'spark',
  प्लग: 'plug',
  क्लच: 'clutch',
  किट: 'kit',
  लाइट: 'light',
  हेडलाइट: 'headlight',
  हेडलैंप: 'headlamp',
  टेल: 'tail',
  लैंप: 'lamp',
  मिरर: 'mirror',
  शीशा: 'mirror',
  साइड: 'side',
  वाइपर: 'wiper',
  ब्लेड: 'blade',
  शॉक: 'shock',
  शॉकर: 'shock',
  गियर: 'gear',
  गियरबॉक्स: 'gearbox',
  आगे: 'front',
  अगला: 'front',
  फ्रंट: 'front',
  पीछे: 'rear',
  पिछला: 'rear',
  रियर: 'rear',
  पार्ट: 'part',
  पार्ट्स: 'part',
  पुर्जे: 'part',
  पुर्जा: 'part',
  // Tyres and battery
  टायर: 'tyre',
  टायर्स: 'tyre',
  ट्यूब: 'tube',
  पहिया: 'wheel',
  व्हील: 'wheel',
  अलॉय: 'alloy',
  अलाइनमेंट: 'alignment',
  बैलेंसिंग: 'balancing',
  पंचर: 'puncture',
  पंक्चर: 'puncture',
  बैटरी: 'battery',
  बैट्री: 'battery',
  जंप: 'jump',
  अल्टरनेटर: 'alternator',
  // Accessories
  सीट: 'seat',
  कवर: 'cover',
  बॉडी: 'body',
  मैट: 'mat',
  डैश: 'dash',
  रिवर्स: 'reverse',
  कैमरा: 'camera',
  म्यूजिक: 'music',
  सिस्टम: 'system',
  हेलमेट: 'helmet',
  एक्सेसरीज: 'accessories',
  // Services
  सर्विस: 'service',
  सर्विसिंग: 'service',
  एसी: 'ac',
  गैस: 'gas',
  चेंज: 'change',
  रिपेयर: 'repair',
  रिपेयरिंग: 'repair',
  मरम्मत: 'repair',
  वायरिंग: 'wiring',
  डेंटिंग: 'denting',
  पेंट: 'paint',
  पेंटिंग: 'paint',
  गैराज: 'garage',
  गैरेज: 'garage',
  मैकेनिक: 'mechanic',
  मिस्त्री: 'mechanic',
  वॉश: 'wash',
  वाश: 'wash',
  वॉशिंग: 'wash',
  वाशिंग: 'wash',
  धुलाई: 'wash',
  धोना: 'wash',
  धुलवाना: 'wash',
  धुलवानी: 'wash',
  पॉलिश: 'polish',
  कोटिंग: 'coating',
  सिरेमिक: 'ceramic',
  टोइंग: 'towing',
  क्रेन: 'towing',
  आरटीओ: 'rto',
  इंश्योरेंस: 'insurance',
  बीमा: 'insurance',
  वारंटी: 'warranty',
  फाइनेंस: 'finance',
  लोन: 'finance',
  डीलर: 'dealer',
  // Brands
  बॉश: 'bosch',
  एमआरएफ: 'mrf',
  अपोलो: 'apollo',
  सिएट: 'ceat',
  एक्साइड: 'exide',
  अमरोन: 'amaron',
  कैस्ट्रॉल: 'castrol',
};

/** Other words for the same thing, also what the phone hears by mistake. */
const SAME: Record<string, string> = {
  break: 'brake',
  breaks: 'brake',
  tire: 'tyre',
  tires: 'tyre',
  tayar: 'tyre',
  washing: 'wash',
  dhulai: 'wash',
  servicing: 'service',
  batteries: 'battery',
  accessories: 'accessories',
  puncher: 'puncture',
  panchar: 'puncture',
  shocker: 'shock',
  shockers: 'shock',
  sheesha: 'mirror',
  mistri: 'mechanic',
  bima: 'insurance',
  loan: 'finance',
};

const FILLER = new Set(
  (
    'i me my we a an the to for of in on is it and with some please show find search get give buy need want looking near ' +
    'car cars bike bikes scooter truck vehicle gaadi gadi gari ' +
    'mujhe mujhko mera meri mere hume chahiye chaiye ka ki ke ko hai hain aur liye do dikhao dikhaiye batao karna karni ' +
    'karwana karwani karvana karvani lena leni kharab wala wali'
  ).split(' '),
);

const DEVANAGARI = /[\u0900-\u097F]/;
/** The same Hindi word can be written with or without these marks. */
const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\u093C/g, '')
    .replace(/\u0901/g, '\u0902');
const hindi = new Map(Object.entries(HINDI).map(([h, e]) => [plain(h), e]));

const english = (word: string) =>
  SAME[word] ??
  (/[^s]s$/.test(word) && word.length > 3 ? word.slice(0, -1) : word);

/**
 * @param ownVehicle brand and model of the chosen vehicle. The page already searches for it.
 */
export function spokenSearch(said: string, ownVehicle = ''): string {
  const own = new Set(ownVehicle.toLowerCase().split(/\s+/));
  const words = plain(said)
    .toLowerCase()
    .replace(/[.,!?।"']/g, ' ')
    .replace(/ए\s+सी(?=\s|$)/g, 'एसी')
    .split(/\s+/)
    .filter(Boolean);
  const useful = words.flatMap(w => {
    if (DEVANAGARI.test(w)) return hindi.get(w) ?? [];
    return FILLER.has(w) || own.has(w) ? [] : english(w);
  });
  return [...new Set(useful)].join(' ') || said.trim();
}
