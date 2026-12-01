// Offline ideas: words in the title or the picked moods -> six starting looks.
// Pure function, no canvas, so it can be tested in Node.

export const MOODS = ['Warm', 'Dark', 'Black & white', 'Red', 'Light', 'Calm', 'Minimal', 'Bold', 'Dither', 'Halftone', 'Gritty', 'Retro'];

// topic words: symbol + styles that suit the subject
const TOPICS = [
  [/crypt|cipher|key|pki|sign/, 'key', ['contours', 'fan', 'concentric']],
  [/lock|encrypt|vault|secret/, 'lock', ['ring', 'concentric', 'band']],
  [/password|credential|rainbow|dictionary|brute/, 'hash', ['pattern', 'grid', 'dots']],
  [/hash|checksum|integrity/, 'hash', ['pattern', 'grid']],
  [/auth|login|identity|mfa|sso|oauth|account/, 'user', ['ring', 'orbit', 'band']],
  [/network|packet|traffic|wifi|wireless|dns|tcp/, 'wifi', ['constellation', 'waves', 'circuit']],
  [/firewall|wall|perimeter|segment/, 'wall', ['grid', 'stripes', 'bars']],
  [/supply|chain|dependency|package|npm/, 'chain', ['circuit', 'constellation', 'ribbon']],
  [/phish|email|mail|spoof/, 'hook', ['ribbon', 'waves', 'fluid']],
  [/malware|virus|worm|ransom|trojan|bug/, 'bug', ['warp', 'burst', 'terrain']],
  [/cloud|aws|azure|gcp|saas/, 'cloud', ['waves', 'fluid', 'blob']],
  [/seal|signature|certificate|tls|ssl/, 'seal', ['concentric', 'ring', 'spiral']],
  [/clear ?text|sniff|eavesdrop|monitor|watch|surveil|privacy/, 'eye', ['waves', 'ribbon', 'contours']],
  [/terminal|shell|command|code|exploit/, 'terminal', ['grid', 'circuit', 'bars']],
  [/hardware|chip|firmware|iot|ics|ot\b|scada/, 'chip', ['circuit', 'isometric', 'grid']],
  [/web|browser|xss|csrf|http/, 'globe', ['orbit', 'mesh', 'waves']],
  [/alert|incident|breach|attack|threat/, 'alert', ['burst', 'warp', 'bars']],
  [/finger|biometric/, 'finger', ['contours', 'spiral']],
  [/door|access|backdoor/, 'door', ['band', 'stripes']],
];

const MOOD_THEMES = {
  warm: ['ember', 'terra', 'sand', 'ochre', 'sepia', 'rose'],
  dark: ['ink', 'midnight', 'cobalt', 'forest', 'plum', 'coral'],
  'black & white': ['monoB', 'monoW', 'graphite', 'news'],
  red: ['darknet', 'noir', 'signal'],
  light: ['paper', 'sky', 'bone', 'lilac', 'mint'],
  calm: ['sky', 'mint', 'field', 'paper'],
};
const MOOD_STYLES = { minimal: ['ring', 'band', 'contours', 'concentric'], bold: ['bars', 'burst', 'fan', 'blob'] };
const MOOD_FX = { dither: 'bayer', halftone: 'halftone', gritty: 'screen', retro: 'crt' };
const DEFAULT_THEMES = ['cobalt', 'ink', 'ember', 'monoB', 'paper', 'darknet'];
const SIDES = ['right', 'left', 'right', 'center', 'right', 'left'];

export function ideas(title, moods = [], n = 6, shift = 0) {
  const t = String(title).toLowerCase(), m = moods.map(x => x.toLowerCase());
  const topic = TOPICS.find(([re]) => re.test(t));
  const themes = m.flatMap(x => MOOD_THEMES[x] || []);
  const moodStyles = m.flatMap(x => MOOD_STYLES[x] || []);
  const styles = moodStyles.length ? moodStyles : topic ? [...topic[2], 'contours', 'ribbon', 'orbit'] : ['contours', 'fan', 'ribbon', 'ring', 'band', 'bars'];
  const fx = m.map(x => MOOD_FX[x]).find(Boolean) || 'none';
  const pool = themes.length ? themes : DEFAULT_THEMES;
  return Array.from({ length: n }, (_, k) => {
    const i = k + shift;
    return {
      style: styles[i % styles.length], theme: pool[i % pool.length], side: SIDES[i % SIDES.length],
      icon: topic ? topic[1] : 'shield', fx, grunge: m.includes('gritty') ? .45 : 0, seed: i * 31 + 7,
    };
  });
}
