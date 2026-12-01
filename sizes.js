// Where a cover gets used, and the sizes Slate draws for each.
// Sizes come from third-party guides (Buffer, Sprout, Sked); check each platform's help page before release.
export const USES = [
  { id: 'blog', name: 'Blog post', sizes: [['header', 'Desktop header', 2400, 1000], ['mobile', 'Mobile header', 1080, 1350], ['card', 'Post card', 800, 450], ['share', 'Share image', 1200, 630]] },
  { id: 'social', name: 'Social post', sizes: [['linkedin', 'LinkedIn', 1200, 627], ['x', 'X large card', 1200, 600], ['ig', 'Instagram portrait', 1080, 1350], ['igsq', 'Instagram square', 1080, 1080], ['story', 'Story', 1080, 1920], ['pin', 'Pinterest', 1000, 1500], ['pintall', 'Pinterest tall', 1080, 1920]] },
  { id: 'dev', name: 'Dev platforms', sizes: [['hashnode', 'Hashnode', 1600, 840], ['devto', 'DEV', 1000, 420], ['medium', 'Medium', 1400, 788], ['substack', 'Substack', 1200, 630]] },
  { id: 'news', name: 'Newsletter', sizes: [['banner', 'Email banner', 1200, 400], ['cover', 'Cover', 1200, 630]] },
  { id: 'video', name: 'Video', sizes: [['yt', 'YouTube thumbnail', 1280, 720], ['slide', 'Slide', 1920, 1080]] },
  { id: 'app', name: 'App or store', sizes: [['play', 'Play feature graphic', 1024, 500]] },
  { id: 'print', name: 'Print', sizes: [['a4', 'A4, 300 dpi', 2480, 3508], ['letter', 'Letter, 300 dpi', 2550, 3300]] },
];
// id -> { id, use, name, w, h }
export const SIZES = Object.fromEntries(USES.flatMap(u => u.sizes.map(([k, name, w, h]) => [u.id + '-' + k, { id: u.id + '-' + k, use: u.id, name, w, h }])));
export const DEFAULT_SIZE = 'blog-share';
export const sizeOf = (id, custom) => id === 'custom' && custom ? { id, use: 'custom', name: 'Custom', w: custom[0], h: custom[1] } : SIZES[id] || SIZES[DEFAULT_SIZE];
