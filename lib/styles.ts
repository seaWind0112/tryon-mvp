export type StylePreset = {
  id: string;
  label: string;
  emoji: string;
  description: string;
  /**
   * English prompt sent to Gemini. Keep it concrete:
   * - preserve identity / face / body proportions
   * - describe outfit + makeup + hair + background + lighting
   */
  prompt: string;
};

const IDENTITY_LOCK =
  "Keep the subject's face, identity, facial features, skin tone, age and body proportions EXACTLY the same as the input photo. Do not alter facial identity. Keep the same head pose and framing. Output a photorealistic full-body or half-body portrait at high resolution.";

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "office",
    label: "职场通勤",
    emoji: "💼",
    description: "干练西装 · 自然淡妆 · 简约办公背景",
    prompt: `Restyle this person for a modern office commute look. Outfit: a well-tailored neutral-toned blazer (beige, grey or navy) over a crisp white silk blouse, slim straight-cut trousers, minimal gold jewelry, a structured leather tote bag. Makeup: clean natural "no-makeup" makeup, groomed brows, nude glossy lips, soft blush, light contour. Hair: sleek low ponytail or neatly blown-out straight hair. Background: a softly blurred modern office lobby with glass and warm daylight. Lighting: bright, soft, professional. ${IDENTITY_LOCK}`,
  },
  {
    id: "gala",
    label: "晚宴礼服",
    emoji: "🥂",
    description: "高级感长裙 · 精致妆容 · 夜景光影",
    prompt: `Restyle this person for an elegant black-tie gala. Outfit: a floor-length haute-couture evening gown with delicate draping (emerald green, deep burgundy or midnight black), subtle shimmer, tasteful neckline, paired with diamond drop earrings and a matching clutch. Makeup: glamorous evening makeup, smoky eyes with shimmer, defined brows, sculpted contour, bold satin red or berry lip. Hair: polished Hollywood waves or an elegant low chignon. Background: a softly blurred luxury ballroom at night with warm chandelier bokeh. Lighting: cinematic, warm, soft golden rim light. ${IDENTITY_LOCK}`,
  },
  {
    id: "hanfu",
    label: "古风汉服",
    emoji: "🏮",
    description: "齐胸襦裙 · 古典妆发 · 园林亭台",
    prompt: `Restyle this person in traditional Chinese Hanfu style. Outfit: an authentic Ming/Tang-dynasty style Hanfu — a flowing qixiong ruqun or aoqun, layered silk with delicate embroidery of plum blossoms or cranes, soft pastel palette (misty blue, peach pink or moon white), wide sleeves, a silk sash. Accessories: a traditional hair ornament (buyao / hairpin with jade or pearls), a folding fan. Makeup: classical Chinese gu-feng makeup, pale porcelain skin, willow-leaf brows, delicate peach-pink lips shaped in a small heart, subtle flower forehead mark (huadian). Hair: classical updo with hair sticks. Background: a softly blurred traditional Chinese garden with a moon gate, bamboo and a stone bridge. Lighting: soft diffused daylight with an ink-painting aesthetic. ${IDENTITY_LOCK}`,
  },
  {
    id: "street",
    label: "街头潮流",
    emoji: "🧢",
    description: "oversize 穿搭 · 酷感妆容 · 都市街景",
    prompt: `Restyle this person in bold streetwear fashion. Outfit: an oversized graphic hoodie or varsity jacket, baggy cargo pants or wide-leg jeans, chunky sneakers, a crossbody bag, a cap or beanie, layered silver chains. Makeup: edgy cool-toned makeup, glossy skin, sharp winged eyeliner, soft brown smoky eye, glossy lips. Hair: messy textured bun, low space buns, or sleek slicked-back look. Background: a softly blurred neon-lit urban street at dusk with graffiti walls and light trails. Lighting: moody cinematic with magenta and cyan rim light. ${IDENTITY_LOCK}`,
  },
  {
    id: "date",
    label: "约会穿搭",
    emoji: "🌸",
    description: "甜美温柔 · 元气妆容 · 咖啡馆光影",
    prompt: `Restyle this person for a soft, romantic date look. Outfit: a delicate pastel-toned midi dress with subtle floral print or soft knit cardigan over a slip dress, a slim leather belt, a small shoulder bag, ballet flats or low heels. Makeup: fresh dewy "douyin" makeup, glowing skin, soft pink blush sweeping across the cheeks and nose, glossy coral-pink lips, fluttery lashes. Hair: loose soft waves, half-up bow, or a low ponytail with a silk ribbon. Background: a softly blurred cozy coffee shop or cherry-blossom street in spring. Lighting: warm golden-hour natural light. ${IDENTITY_LOCK}`,
  },
  {
    id: "interview",
    label: "面试正装",
    emoji: "🎯",
    description: "得体正装 · 干净妆发 · 专业场景",
    prompt: `Restyle this person for a formal job interview. Outfit: a clean, conservative navy or charcoal business suit — a well-tailored blazer with matching trousers or a knee-length pencil skirt, a crisp light-blue or white button-up shirt, closed-toe low-heeled leather pumps, a simple leather watch. Makeup: minimal professional makeup, groomed brows, matte skin with light coverage, soft rosy lip tint, no heavy eyeliner. Hair: neatly tied back in a low bun or smooth straight hair tucked behind the ears. Background: a softly blurred bright corporate meeting room or neutral studio backdrop. Lighting: clean, even, soft frontal light — no harsh shadows. ${IDENTITY_LOCK}`,
  },
];
