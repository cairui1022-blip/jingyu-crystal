import type { CrystalProfile, RenderSpec, AccessoryKind } from "./product-types";

export type ContentItem = {
  title: string;
  subtitle?: string;
  image?: string;
  price?: number;
  tag?: string;
  renderImage?: string;
  renderSpec?: RenderSpec;
};

export type SiteContent = {
  brand: { name: string; englishName: string; logo: string };
  home: {
    heroTitle: string;
    heroSubtitle: string;
    heroImage: string;
    heroButton: string;
    features: ContentItem[];
    hotTitle: string;
    hotProducts: ContentItem[];
  };
  quiz: {
    title: string;
    subtitle: string;
    energies: ContentItem[];
    styles: string[];
    colors: string[];
    wristSizes: string[];
    submitText: string;
  };
  result: {
    heading: string;
    subtitle: string;
    planTitle: string;
    explanation: string;
    braceletImage: string;
  };
  recommendations: { title: string; subtitle: string; items: Array<ContentItem & { description: string }> };
  diy: {
    title: string;
    emptyHint: string;
    crystalProfiles: CrystalProfile[];
    beads: Array<ContentItem & { size: string; colorGroup: string; crystalId?: string }>;
    cords: Array<ContentItem & { color: string; style: string }>;
  };
  accessories: { title: string; groups: Array<{ title: string; kind?: AccessoryKind; items: ContentItem[] }> };
  checkout: {
    title: string;
    productionNote: string;
    couponText: string;
    paymentButton: string;
    gifts: ContentItem[];
  };
  newcomer: {
    title: string;
    subtitle: string;
    coupons: ContentItem[];
  };
  navigation: { home: string; diy: string; inspiration: string; cart: string; mine: string };
};

const U = "/assets/uploaded";
const P = "/assets/images";

export const DEFAULT_CRYSTAL_PROFILES: CrystalProfile[] = [
  { id:"amethyst", name:"紫水晶", appearance:"紫色，呈柔和的深浅层次", transparency:"透明至半透明", texture:"晶莹光泽与自然内含纹理", origin:"乌拉圭、巴西", styles:["清新淡雅","简约治愈","高级气场"], symbolism:"安定、专注与内在平衡的文化象征", preferences:["情绪疗愈","睡眠","学业事业"] },
  { id:"clear-quartz", name:"白水晶", appearance:"无色至清透白色，适合调和主色", transparency:"清透", texture:"清亮光泽与细微内含纹理", origin:"巴西、中国", styles:["清新淡雅","简约治愈"], symbolism:"纯净、清晰与平衡的文化象征", preferences:["好运","情绪疗愈","人际关系"] },
  { id:"citrine", name:"黄水晶", appearance:"温暖的淡金黄至蜜黄色", transparency:"透明至半透明", texture:"暖金色光泽，与金色配饰协调", origin:"巴西、赞比亚", styles:["高级气场","温柔浪漫"], symbolism:"丰盈、积极与成长的文化象征", preferences:["财运","好运","学业事业"] },
  { id:"rose-quartz", name:"粉水晶", appearance:"柔和的浅粉色", transparency:"半透明", texture:"柔润光泽与轻微雾感", origin:"巴西、马达加斯加", styles:["温柔浪漫","清新淡雅"], symbolism:"温柔、关怀与亲密关系的文化象征", preferences:["桃花","人际关系"] },
  { id:"green-phantom", name:"绿幽灵", appearance:"清透晶体内含层叠绿色幽灵包裹体", transparency:"透明至半透明", texture:"玻璃光泽与天然绿泥石内含纹理", origin:"巴西", styles:["简约治愈","高级气场"], symbolism:"事业、财富与生机勃发的文化象征", preferences:["财运","学业事业","好运"] },
  { id:"obsidian", name:"黑曜石", appearance:"深邃墨黑，偶见猫眼光带", transparency:"不透明", texture:"玻璃光泽细腻致密", origin:"墨西哥、美国", styles:["高级气场","简约治愈"], symbolism:"辟邪、守护与稳定心绪的文化象征", preferences:["情绪疗愈","睡眠","好运"] },
  { id:"aquamarine", name:"海蓝宝", appearance:"清澈淡海蓝色，如海水般通透", transparency:"透明", texture:"清亮玻璃光泽", origin:"巴西、马达加斯加", styles:["清新淡雅","温柔浪漫"], symbolism:"勇气、沟通与平静心海的文化象征", preferences:["人际关系","情绪疗愈","好运"] },
  { id:"strawberry-quartz", name:"草莓晶", appearance:"粉嫩晶体内散布红色纤铁矿点", transparency:"半透明", texture:"柔润光泽与星点内含", origin:"马达加斯加", styles:["温柔浪漫","清新淡雅"], symbolism:"爱情、人缘与甜蜜能量的文化象征", preferences:["桃花","人际关系","好运"] },
  { id:"moonstone", name:"月光石", appearance:"乳白半透，泛柔和蓝光晕", transparency:"半透明", texture:"温润光泽与月光效应", origin:"印度、缅甸", styles:["温柔浪漫","简约治愈"], symbolism:"直觉、柔情与内在安宁的文化象征", preferences:["睡眠","情绪疗愈","桃花"] },
  { id:"garnet", name:"石榴石", appearance:"浓郁酒红至玫红，色泽饱满", transparency:"透明至半透明", texture:"强玻璃光泽", origin:"马达加斯加、坦桑尼亚", styles:["高级气场","温柔浪漫"], symbolism:"活力、气血与坚定意志的文化象征", preferences:["好运","学业事业","情绪疗愈"] },
  { id:"tigers-eye", name:"虎眼石", appearance:"金褐相间，带丝绢猫眼光带", transparency:"不透明至微透", texture:"丝绢光泽与流动光带", origin:"南非、澳大利亚", styles:["高级气场","简约治愈"], symbolism:"勇气、决断与事业突破的文化象征", preferences:["学业事业","财运","好运"] },
  { id:"lapis-lazuli", name:"青金石", appearance:"深邃帝青蓝，缀金色黄铁矿星点", transparency:"不透明", texture:"温润光泽与金色斑点", origin:"阿富汗", styles:["高级气场","清新淡雅"], symbolism:"智慧、洞察与尊贵气度的文化象征", preferences:["学业事业","人际关系","情绪疗愈"] },
  { id:"tourmaline", name:"碧玺", appearance:"深酒红至红褐，带天然色带", transparency:"透明至半透明", texture:"玻璃光泽与天然色带纹理", origin:"巴西、缅甸、尼日利亚", styles:["高级气场","温柔浪漫"], symbolism:"热情、活力与平衡正负能量的文化象征", preferences:["好运","情绪疗愈","人际关系"] },
  { id:"pink-tourmaline", name:"粉碧玺", appearance:"柔和的玫瑰粉色", transparency:"半透明", texture:"玻璃光泽与轻微内含", origin:"巴西、马达加斯加", styles:["温柔浪漫","清新淡雅"], symbolism:"温柔、爱与情感疗愈的文化象征", preferences:["桃花","人际关系","情绪疗愈"] },
  { id:"gold-rutilated-quartz", name:"金发晶", appearance:"清透晶体内含金色针状发丝", transparency:"透明", texture:"玻璃光泽与金色发丝内含", origin:"巴西、乌拉圭", styles:["高级气场","简约治愈"], symbolism:"招财、事业与行动力的文化象征", preferences:["财运","学业事业","好运"] },
  { id:"silver-rutilated-quartz", name:"银发晶", appearance:"清透晶体内含银白针状发丝", transparency:"透明", texture:"玻璃光泽与银白发丝内含", origin:"巴西、乌拉圭", styles:["清新淡雅","高级气场"], symbolism:"净化、直觉与贵人运的文化象征", preferences:["好运","人际关系","情绪疗愈"] },
  { id:"black-rutilated-quartz", name:"黑发晶", appearance:"清透晶体内含黑色针状发丝", transparency:"透明", texture:"玻璃光泽与黑色发丝内含", origin:"巴西、马达加斯加", styles:["高级气场","简约治愈"], symbolism:"辟邪、守护与稳固根基的文化象征", preferences:["好运","情绪疗愈","学业事业"] },
  { id:"copper-rutilated-quartz", name:"铜发晶", appearance:"清透晶体内含铜色针状发丝", transparency:"透明", texture:"玻璃光泽与铜色发丝内含", origin:"巴西、乌拉圭", styles:["高级气场","温柔浪漫"], symbolism:"活力、创造与热情能量的文化象征", preferences:["桃花","财运","好运"] },
  { id:"fluorite", name:"萤石", appearance:"紫绿相间的色带，清透", transparency:"透明至半透明", texture:"玻璃光泽与天然色带", origin:"中国、赞比亚", styles:["清新淡雅","简约治愈"], symbolism:"专注、智慧与提升记忆力的文化象征", preferences:["学业事业","情绪疗愈","好运"] },
  { id:"apatite", name:"磷灰石", appearance:"浓郁的海洋蓝，清透", transparency:"透明至半透明", texture:"玻璃光泽与细微内含", origin:"墨西哥、纳米比亚", styles:["清新淡雅","高级气场"], symbolism:"表达、沟通与自我疗愈的文化象征", preferences:["人际关系","情绪疗愈","好运"] },
  { id:"sunstone", name:"日光石", appearance:"暖橙色，带闪烁砂金效应", transparency:"半透明", texture:"玻璃光泽与金色闪光点", origin:"印度、缅甸", styles:["温柔浪漫","高级气场"], symbolism:"活力、自信与阳光能量的文化象征", preferences:["好运","桃花","财运"] },
  { id:"rhodonite", name:"蔷薇辉石", appearance:"柔和粉色，带黑色锰纹", transparency:"不透明", texture:"温润光泽与黑色纹理", origin:"南非、墨西哥", styles:["温柔浪漫","清新淡雅"], symbolism:"温柔、疗愈与情感平衡的文化象征", preferences:["桃花","情绪疗愈","人际关系"] },
  { id:"chrysoprase", name:"葡萄石", appearance:"清透的苹果绿色", transparency:"半透明", texture:"蜡状光泽温润细腻", origin:"澳大利亚、南非", styles:["清新淡雅","简约治愈"], symbolism:"和平、希望与新生能量的文化象征", preferences:["情绪疗愈","好运","人际关系"] },
  { id:"turquoise", name:"绿松石", appearance:"天蓝至蓝绿色，带铁线纹理", transparency:"不透明", texture:"温润光泽与铁线斑纹", origin:"美国、中国、伊朗", styles:["高级气场","清新淡雅"], symbolism:"守护、幸运与平安的文化象征", preferences:["好运","情绪疗愈","人际关系"] },
  { id:"malachite", name:"孔雀石", appearance:"深绿色，带同心环带纹理", transparency:"不透明", texture:"玻璃光泽与环带纹理", origin:"刚果、纳米比亚", styles:["高级气场","简约治愈"], symbolism:"守护、化煞与稳定情绪的文化象征", preferences:["情绪疗愈","好运","学业事业"] },
  { id:"blue-lace-agate", name:"蓝纹玛瑙", appearance:"浅蓝色，带蕾丝状条带", transparency:"半透明", texture:"温润光泽与条带纹理", origin:"美国、中国", styles:["清新淡雅","温柔浪漫"], symbolism:"平静、沟通与舒缓情绪的文化象征", preferences:["情绪疗愈","人际关系","睡眠"] },
  { id:"blue-sandstone", name:"蓝砂石", appearance:"深蓝色，带闪烁砂金点", transparency:"不透明", texture:"玻璃光泽与闪点内含", origin:"美国、巴西", styles:["高级气场","清新淡雅"], symbolism:"勇气、表达与创造力的文化象征", preferences:["学业事业","好运","情绪疗愈"] },
  { id:"smoky-quartz", name:"烟晶", appearance:"烟灰至棕褐色，清透", transparency:"透明至半透明", texture:"玻璃光泽清亮", origin:"巴西、中国", styles:["简约治愈","高级气场"], symbolism:"沉稳、落地与化解焦虑的文化象征", preferences:["情绪疗愈","睡眠","好运"] },
  { id:"rhodochrosite", name:"菱锰矿", appearance:"柔粉色，带白色条带", transparency:"半透明", texture:"温润光泽与条带纹理", origin:"秘鲁、南非", styles:["温柔浪漫","清新淡雅"], symbolism:"爱心、疗愈与情感打开的文化象征", preferences:["桃花","情绪疗愈","人际关系"] },
  { id:"kunzite", name:"紫锂辉", appearance:"淡紫粉色，清透", transparency:"透明至半透明", texture:"玻璃光泽清亮", origin:"巴西、美国", styles:["温柔浪漫","清新淡雅"], symbolism:"温柔、爱与人际和谐的文化象征", preferences:["桃花","人际关系","情绪疗愈"] },
  { id:"morganite", name:"摩根石", appearance:"温暖的蜜桃粉色", transparency:"透明至半透明", texture:"玻璃光泽清亮", origin:"巴西、马达加斯加", styles:["温柔浪漫","高级气场"], symbolism:"爱、丰盛与自信的文化象征", preferences:["桃花","情绪疗愈","好运"] },
  { id:"opal", name:"欧泊", appearance:"乳白底，带蓝绿橙变彩", transparency:"半透明", texture:"玻璃光泽与变彩效应", origin:"澳大利亚、埃塞俄比亚", styles:["高级气场","温柔浪漫"], symbolism:"希望、灵感与独特个性的文化象征", preferences:["好运","学业事业","情绪疗愈"] },
];

export const DEFAULT_CONTENT: SiteContent = {
  brand: { name: "晶予", englishName: "JING YU", logo: "/assets/brand/avatar.svg" },
  home: {
    heroTitle: "把喜欢的色彩\n戴进日常",
    heroSubtitle: "AI 读懂偏好，手作留住心意。",
    heroImage: `${U}/01-home/02-hero-silk-20261027.webp`,
    heroButton: "定制我的手串",
    features: [
      { title: "AI测一测", subtitle: "了解自我能量", image: `${U}/01-home/07-feature-icon-1.png`, tag: "quiz" },
      { title: "在线DIY", subtitle: "自由搭配设计", image: `${U}/01-home/08-feature-icon-2.png`, tag: "diy" },
      { title: "热门主题", subtitle: "精选推荐", image: `${U}/01-home/09-feature-icon-3.png`, tag: "recommendations" },
      { title: "新人福利", subtitle: "专属礼包", image: `${U}/01-home/11-feature-icon-5.png`, tag: "gift" },
    ],
    hotTitle: "热门推荐",
    hotProducts: [
      { title: "好运招桃花", image: `${U}/01-home/12-hot-product-1-atelier.webp`, price: 128, tag: "爱情运" },
      { title: "紫气东来", image: `${U}/01-home/13-hot-product-2-atelier.webp`, price: 138, tag: "事业运" },
      { title: "静心安然", image: `${U}/01-home/14-hot-product-3-atelier.webp`, price: 158, tag: "健康运" },
      { title: "财运亨通", image: `${U}/01-home/15-hot-product-4-atelier.webp`, price: 148, tag: "财运" },
      { title: "平安守护", image: `${U}/01-home/16-hot-product-5-atelier.webp`, price: 138, tag: "守护" },
      { title: "人缘贵人", image: `${U}/01-home/17-hot-product-6-atelier.webp`, price: 168, tag: "人际关系" },
    ],
  },
  quiz: {
    title: "选择你想要提升的方向",
    subtitle: "AI 将为你生成专属水晶方案",
    energies: ["好运", "桃花", "财运", "情绪疗愈", "睡眠", "学业事业", "人际关系"].map((title, i) => ({ title, image: `${U}/02-ai-quiz/${String(i + 3).padStart(2, "0")}-energy-icon-${i + 1}.png` })),
    styles: ["清新淡雅", "温柔浪漫", "简约治愈", "高级气场"],
    colors: ["#8846ac", "#b493ff", "#f476c5", "#86d790", "#ffd34d", "#ffb85d", "#eadfce", "#111111"],
    wristSizes: ["14cm", "15cm", "16cm", "17cm", "其他"],
    submitText: "生成我的专属水晶方案 ✨",
  },
  result: {
    heading: "AI已为你生成专属手串✨",
    subtitle: "基于你的能量需求专属推荐",
    planTitle: "温柔治愈 · 好运守护款",
    explanation: "以紫水晶舒缓情绪与提升内在净化力，白水晶增强能量，黄水晶提升财运与聚焦力，助你安定平静，拥抱好运。",
    braceletImage: `${U}/03-ai-result/01-result-bracelet.png`,
  },
  recommendations: {
    title: "AI 搭配建议",
    subtitle: "基于你的需求与当前设计，为你推荐专属水晶方案",
    items: [
      { title: "温柔治愈 · 好运守护款", description: "提升好人缘 · 缓解压力 · 带来好运", image: `${U}/06-recommendations/02-recommend-bracelet-1.png`, price: 168 },
      { title: "财运亨通 · 招财聚宝款", description: "增强财运 · 吸引贵人 · 稳定事业", image: `${U}/06-recommendations/03-recommend-bracelet-2.png`, price: 198 },
      { title: "平衡身心 · 静心安神款", description: "平衡身心 · 提升专注 · 促进睡眠", image: `${U}/06-recommendations/04-recommend-bracelet-3.png`, price: 158 },
    ],
  },
  diy: {
    title: "在线DIY编辑",
    emptyHint: "点击下方珠子，将它加入空绳",
    crystalProfiles: DEFAULT_CRYSTAL_PROFILES,
    beads: [
      { title: "紫水晶", size: "8mm", price: 8, colorGroup: "紫水晶", image: `${U}/04-diy-editor/05-bead-option-01.png?v=5` },
      { title: "紫水晶", size: "10mm", price: 12, colorGroup: "紫水晶", image: `${U}/04-diy-editor/05-bead-option-01.png?v=5` },
      { title: "紫水晶", size: "12mm", price: 16, colorGroup: "紫水晶", image: `${U}/04-diy-editor/05-bead-option-01.png?v=5` },
      { title: "紫水晶", size: "14mm", price: 22, colorGroup: "紫水晶", image: `${U}/04-diy-editor/05-bead-option-01.png?v=5` },
      { title: "白水晶", size: "8mm", price: 6, colorGroup: "白水晶", image: `${U}/04-diy-editor/09-bead-option-05.png?v=5` },
      { title: "白水晶", size: "10mm", price: 12, colorGroup: "白水晶", image: `${U}/04-diy-editor/09-bead-option-05.png?v=5` },
      { title: "白水晶", size: "12mm", price: 18, colorGroup: "白水晶", image: `${U}/04-diy-editor/09-bead-option-05.png?v=5` },
      { title: "黄水晶", size: "8mm", price: 8, colorGroup: "黄水晶", image: `${U}/04-diy-editor/12-bead-option-08.png?v=5` },
      { title: "黄水晶", size: "10mm", price: 13, colorGroup: "黄水晶", image: `${U}/04-diy-editor/12-bead-option-08.png?v=5` },
      { title: "黄水晶", size: "12mm", price: 18, colorGroup: "黄水晶", image: `${U}/04-diy-editor/12-bead-option-08.png?v=5` },
      { title: "粉水晶", size: "8mm", price: 8, colorGroup: "粉水晶", image: `${U}/04-diy-editor/15-bead-option-11.png?v=5` },
      { title: "粉水晶", size: "10mm", price: 13, colorGroup: "粉水晶", image: `${U}/04-diy-editor/15-bead-option-11.png?v=5` },
      { title: "绿幽灵", size: "8mm", price: 16, colorGroup: "绿幽灵", image: `${U}/04-diy-editor/17-bead-option-13.png?v=5` },
      { title: "绿幽灵", size: "10mm", price: 24, colorGroup: "绿幽灵", image: `${U}/04-diy-editor/17-bead-option-13.png?v=5` },
      { title: "黑曜石", size: "8mm", price: 6, colorGroup: "黑曜石", image: `${U}/04-diy-editor/18-bead-option-14.png?v=5` },
      { title: "黑曜石", size: "10mm", price: 10, colorGroup: "黑曜石", image: `${U}/04-diy-editor/18-bead-option-14.png?v=5` },
      { title: "海蓝宝", size: "8mm", price: 14, colorGroup: "海蓝宝", image: `${U}/04-diy-editor/19-bead-option-15.png?v=5` },
      { title: "海蓝宝", size: "10mm", price: 20, colorGroup: "海蓝宝", image: `${U}/04-diy-editor/19-bead-option-15.png?v=5` },
      { title: "草莓晶", size: "8mm", price: 12, colorGroup: "草莓晶", image: `${U}/04-diy-editor/20-bead-option-16.png?v=5` },
      { title: "草莓晶", size: "10mm", price: 18, colorGroup: "草莓晶", image: `${U}/04-diy-editor/20-bead-option-16.png?v=5` },
      { title: "月光石", size: "8mm", price: 14, colorGroup: "月光石", image: `${U}/04-diy-editor/21-bead-option-17.png?v=5` },
      { title: "月光石", size: "10mm", price: 20, colorGroup: "月光石", image: `${U}/04-diy-editor/21-bead-option-17.png?v=5` },
      { title: "石榴石", size: "8mm", price: 12, colorGroup: "石榴石", image: `${U}/04-diy-editor/22-bead-option-18.png?v=5` },
      { title: "石榴石", size: "10mm", price: 18, colorGroup: "石榴石", image: `${U}/04-diy-editor/22-bead-option-18.png?v=5` },
      { title: "虎眼石", size: "8mm", price: 8, colorGroup: "虎眼石", image: `${U}/04-diy-editor/23-bead-option-19.png?v=5` },
      { title: "虎眼石", size: "10mm", price: 12, colorGroup: "虎眼石", image: `${U}/04-diy-editor/23-bead-option-19.png?v=5` },
      { title: "青金石", size: "8mm", price: 14, colorGroup: "青金石", image: `${U}/04-diy-editor/24-bead-option-20.png?v=5` },
      { title: "青金石", size: "10mm", price: 20, colorGroup: "青金石", image: `${U}/04-diy-editor/24-bead-option-20.png?v=5` },
      { title: "碧玺", size: "8mm", price: 16, colorGroup: "碧玺", crystalId: "tourmaline", image: `${U}/04-diy-editor/33-bead-option-29.png?v=5` },
      { title: "碧玺", size: "10mm", price: 24, colorGroup: "碧玺", crystalId: "tourmaline", image: `${U}/04-diy-editor/33-bead-option-29.png?v=5` },
      { title: "粉碧玺", size: "8mm", price: 12, colorGroup: "粉碧玺", crystalId: "pink-tourmaline", image: `${U}/04-diy-editor/34-bead-option-30.png?v=5` },
      { title: "粉碧玺", size: "10mm", price: 18, colorGroup: "粉碧玺", crystalId: "pink-tourmaline", image: `${U}/04-diy-editor/34-bead-option-30.png?v=5` },
      { title: "金发晶", size: "8mm", price: 20, colorGroup: "金发晶", crystalId: "gold-rutilated-quartz", image: `${U}/04-diy-editor/35-bead-option-31.png?v=5` },
      { title: "金发晶", size: "10mm", price: 30, colorGroup: "金发晶", crystalId: "gold-rutilated-quartz", image: `${U}/04-diy-editor/35-bead-option-31.png?v=5` },
      { title: "银发晶", size: "8mm", price: 18, colorGroup: "银发晶", crystalId: "silver-rutilated-quartz", image: `${U}/04-diy-editor/36-bead-option-32.png?v=5` },
      { title: "银发晶", size: "10mm", price: 26, colorGroup: "银发晶", crystalId: "silver-rutilated-quartz", image: `${U}/04-diy-editor/36-bead-option-32.png?v=5` },
      { title: "黑发晶", size: "8mm", price: 16, colorGroup: "黑发晶", crystalId: "black-rutilated-quartz", image: `${U}/04-diy-editor/37-bead-option-33.png?v=5` },
      { title: "黑发晶", size: "10mm", price: 24, colorGroup: "黑发晶", crystalId: "black-rutilated-quartz", image: `${U}/04-diy-editor/37-bead-option-33.png?v=5` },
      { title: "铜发晶", size: "8mm", price: 18, colorGroup: "铜发晶", crystalId: "copper-rutilated-quartz", image: `${U}/04-diy-editor/38-bead-option-34.png?v=5` },
      { title: "铜发晶", size: "10mm", price: 26, colorGroup: "铜发晶", crystalId: "copper-rutilated-quartz", image: `${U}/04-diy-editor/38-bead-option-34.png?v=5` },
      { title: "萤石", size: "8mm", price: 10, colorGroup: "萤石", crystalId: "fluorite", image: `${U}/04-diy-editor/39-bead-option-35.png?v=5` },
      { title: "萤石", size: "10mm", price: 15, colorGroup: "萤石", crystalId: "fluorite", image: `${U}/04-diy-editor/39-bead-option-35.png?v=5` },
      { title: "磷灰石", size: "8mm", price: 14, colorGroup: "磷灰石", crystalId: "apatite", image: `${U}/04-diy-editor/40-bead-option-36.png?v=5` },
      { title: "磷灰石", size: "10mm", price: 20, colorGroup: "磷灰石", crystalId: "apatite", image: `${U}/04-diy-editor/40-bead-option-36.png?v=5` },
      { title: "日光石", size: "8mm", price: 12, colorGroup: "日光石", crystalId: "sunstone", image: `${U}/04-diy-editor/41-bead-option-37.png?v=5` },
      { title: "日光石", size: "10mm", price: 18, colorGroup: "日光石", crystalId: "sunstone", image: `${U}/04-diy-editor/41-bead-option-37.png?v=5` },
      { title: "蔷薇辉石", size: "8mm", price: 10, colorGroup: "蔷薇辉石", crystalId: "rhodonite", image: `${U}/04-diy-editor/42-bead-option-38.png?v=5` },
      { title: "蔷薇辉石", size: "10mm", price: 15, colorGroup: "蔷薇辉石", crystalId: "rhodonite", image: `${U}/04-diy-editor/42-bead-option-38.png?v=5` },
      { title: "葡萄石", size: "8mm", price: 12, colorGroup: "葡萄石", crystalId: "chrysoprase", image: `${U}/04-diy-editor/43-bead-option-39.png?v=5` },
      { title: "葡萄石", size: "10mm", price: 18, colorGroup: "葡萄石", crystalId: "chrysoprase", image: `${U}/04-diy-editor/43-bead-option-39.png?v=5` },
      { title: "绿松石", size: "8mm", price: 16, colorGroup: "绿松石", crystalId: "turquoise", image: `${U}/04-diy-editor/44-bead-option-40.png?v=5` },
      { title: "绿松石", size: "10mm", price: 24, colorGroup: "绿松石", crystalId: "turquoise", image: `${U}/04-diy-editor/44-bead-option-40.png?v=5` },
      { title: "孔雀石", size: "8mm", price: 12, colorGroup: "孔雀石", crystalId: "malachite", image: `${U}/04-diy-editor/45-bead-option-41.png?v=5` },
      { title: "孔雀石", size: "10mm", price: 18, colorGroup: "孔雀石", crystalId: "malachite", image: `${U}/04-diy-editor/45-bead-option-41.png?v=5` },
      { title: "蓝纹玛瑙", size: "8mm", price: 10, colorGroup: "蓝纹玛瑙", crystalId: "blue-lace-agate", image: `${U}/04-diy-editor/46-bead-option-42.png?v=5` },
      { title: "蓝纹玛瑙", size: "10mm", price: 15, colorGroup: "蓝纹玛瑙", crystalId: "blue-lace-agate", image: `${U}/04-diy-editor/46-bead-option-42.png?v=5` },
      { title: "蓝砂石", size: "8mm", price: 12, colorGroup: "蓝砂石", crystalId: "blue-sandstone", image: `${U}/04-diy-editor/47-bead-option-43.png?v=5` },
      { title: "蓝砂石", size: "10mm", price: 18, colorGroup: "蓝砂石", crystalId: "blue-sandstone", image: `${U}/04-diy-editor/47-bead-option-43.png?v=5` },
      { title: "烟晶", size: "8mm", price: 8, colorGroup: "烟晶", crystalId: "smoky-quartz", image: `${U}/04-diy-editor/48-bead-option-44.png?v=5` },
      { title: "烟晶", size: "10mm", price: 12, colorGroup: "烟晶", crystalId: "smoky-quartz", image: `${U}/04-diy-editor/48-bead-option-44.png?v=5` },
      { title: "菱锰矿", size: "8mm", price: 12, colorGroup: "菱锰矿", crystalId: "rhodochrosite", image: `${U}/04-diy-editor/49-bead-option-45.png?v=5` },
      { title: "菱锰矿", size: "10mm", price: 18, colorGroup: "菱锰矿", crystalId: "rhodochrosite", image: `${U}/04-diy-editor/49-bead-option-45.png?v=5` },
      { title: "紫锂辉", size: "8mm", price: 14, colorGroup: "紫锂辉", crystalId: "kunzite", image: `${U}/04-diy-editor/50-bead-option-46.png?v=5` },
      { title: "紫锂辉", size: "10mm", price: 20, colorGroup: "紫锂辉", crystalId: "kunzite", image: `${U}/04-diy-editor/50-bead-option-46.png?v=5` },
      { title: "摩根石", size: "8mm", price: 14, colorGroup: "摩根石", crystalId: "morganite", image: `${U}/04-diy-editor/51-bead-option-47.png?v=5` },
      { title: "摩根石", size: "10mm", price: 20, colorGroup: "摩根石", crystalId: "morganite", image: `${U}/04-diy-editor/51-bead-option-47.png?v=5` },
      { title: "欧泊", size: "8mm", price: 20, colorGroup: "欧泊", crystalId: "opal", image: `${U}/04-diy-editor/52-bead-option-48.png?v=5` },
      { title: "欧泊", size: "10mm", price: 30, colorGroup: "欧泊", crystalId: "opal", image: `${U}/04-diy-editor/52-bead-option-48.png?v=5` },
      { title: "白水晶", size: "14mm", price: 24, colorGroup: "白水晶", crystalId: "clear-quartz", image: `${U}/04-diy-editor/09-bead-option-05.png?v=5` },
      { title: "黄水晶", size: "14mm", price: 24, colorGroup: "黄水晶", crystalId: "citrine", image: `${U}/04-diy-editor/12-bead-option-08.png?v=5` },
      { title: "粉水晶", size: "12mm", price: 18, colorGroup: "粉水晶", crystalId: "rose-quartz", image: `${U}/04-diy-editor/15-bead-option-11.png?v=5` },
      { title: "粉水晶", size: "14mm", price: 24, colorGroup: "粉水晶", crystalId: "rose-quartz", image: `${U}/04-diy-editor/15-bead-option-11.png?v=5` },
      { title: "绿幽灵", size: "12mm", price: 32, colorGroup: "绿幽灵", crystalId: "green-phantom", image: `${U}/04-diy-editor/17-bead-option-13.png?v=5` },
      { title: "绿幽灵", size: "14mm", price: 42, colorGroup: "绿幽灵", crystalId: "green-phantom", image: `${U}/04-diy-editor/17-bead-option-13.png?v=5` },
      { title: "黑曜石", size: "12mm", price: 14, colorGroup: "黑曜石", crystalId: "obsidian", image: `${U}/04-diy-editor/18-bead-option-14.png?v=5` },
      { title: "黑曜石", size: "14mm", price: 18, colorGroup: "黑曜石", crystalId: "obsidian", image: `${U}/04-diy-editor/18-bead-option-14.png?v=5` },
      { title: "海蓝宝", size: "12mm", price: 28, colorGroup: "海蓝宝", crystalId: "aquamarine", image: `${U}/04-diy-editor/19-bead-option-15.png?v=5` },
      { title: "海蓝宝", size: "14mm", price: 36, colorGroup: "海蓝宝", crystalId: "aquamarine", image: `${U}/04-diy-editor/19-bead-option-15.png?v=5` },
      { title: "草莓晶", size: "12mm", price: 24, colorGroup: "草莓晶", crystalId: "strawberry-quartz", image: `${U}/04-diy-editor/20-bead-option-16.png?v=5` },
      { title: "草莓晶", size: "14mm", price: 32, colorGroup: "草莓晶", crystalId: "strawberry-quartz", image: `${U}/04-diy-editor/20-bead-option-16.png?v=5` },
      { title: "月光石", size: "12mm", price: 28, colorGroup: "月光石", crystalId: "moonstone", image: `${U}/04-diy-editor/21-bead-option-17.png?v=5` },
      { title: "月光石", size: "14mm", price: 36, colorGroup: "月光石", crystalId: "moonstone", image: `${U}/04-diy-editor/21-bead-option-17.png?v=5` },
      { title: "石榴石", size: "12mm", price: 24, colorGroup: "石榴石", crystalId: "garnet", image: `${U}/04-diy-editor/22-bead-option-18.png?v=5` },
      { title: "石榴石", size: "14mm", price: 32, colorGroup: "石榴石", crystalId: "garnet", image: `${U}/04-diy-editor/22-bead-option-18.png?v=5` },
      { title: "虎眼石", size: "12mm", price: 16, colorGroup: "虎眼石", crystalId: "tigers-eye", image: `${U}/04-diy-editor/23-bead-option-19.png?v=5` },
      { title: "虎眼石", size: "14mm", price: 22, colorGroup: "虎眼石", crystalId: "tigers-eye", image: `${U}/04-diy-editor/23-bead-option-19.png?v=5` },
      { title: "青金石", size: "12mm", price: 28, colorGroup: "青金石", crystalId: "lapis-lazuli", image: `${U}/04-diy-editor/24-bead-option-20.png?v=5` },
      { title: "青金石", size: "14mm", price: 36, colorGroup: "青金石", crystalId: "lapis-lazuli", image: `${U}/04-diy-editor/24-bead-option-20.png?v=5` },
    ],
    cords: [
      { title: "透明弹力线", subtitle: "柔软隐形", price: 6, color: "#d7cbe0", style: "solid" },
      { title: "紫色弹力线", subtitle: "温柔紫调", price: 8, color: "#9b69b8", style: "solid" },
      { title: "金色编织线", subtitle: "精致闪耀", price: 12, color: "#c99a4b", style: "dashed" },
      { title: "银色钢丝线", subtitle: "稳固耐用", price: 15, color: "#aeb4bd", style: "double" },
      { title: "黑色弹力线", subtitle: "沉稳百搭", price: 6, color: "#2b2b2b", style: "solid" },
      { title: "红色弹力线", subtitle: "喜庆辟邪", price: 8, color: "#b5342f", style: "solid" },
      { title: "彩色编织线", subtitle: "缤纷活力", price: 12, color: "#e08a3c", style: "dashed" },
    ],
  },
    accessories: {
      title: "配件与线材",
      // Packaging is chosen once at checkout (checkout.gifts); it is intentionally
      // not a bracelet accessory so visitors cannot pay for a gift box twice.
      groups: (() => {
        const groups = ["扣头", "隔珠", "吊坠", "金属配件", "延长链"].map((title, group) => ({
          title,
          items: [1, 2, 3, 4, 5].map((n) => ({ title: `${title} ${n}`, price: [8, 10, 12, 10, 8][n - 1], image: `${U}/05-accessories/${String(group * 5 + n).padStart(2, "0")}-${["clasp", "spacer", "pendant", "metal", "extension"][group]}-${n}.png` })),
        }));
        const spacer = groups.find(item => item.title === "隔珠");
        if (spacer) spacer.items.push(
          { title: "金隔珠", price: 12, image: `${U}/05-accessories/11-spacer-6.png` },
          { title: "银隔珠", price: 10, image: `${U}/05-accessories/12-spacer-7.png` },
        );
        return groups;
      })(),
    },
  checkout: {
    title: "确认订单",
    productionNote: "手工定制商品下单后进入排单，制作周期约 3–5 个工作日。",
    couponText: "暂无可用",
    paymentButton: "微信支付",
    gifts: [
      { title: "简约束口袋", subtitle: "轻便环保", price: 6, image: `${P}/05-gift-box-sheet/01-pink-drawstring-pouch.png` },
      { title: "晶予经典礼盒", subtitle: "丝带包装 · 附赠祝福卡", price: 12, image: `${P}/05-gift-box-sheet/02-classic-lavender-gift-box.png` },
      { title: "紫韵臻选礼盒", subtitle: "高级绒布内衬 · 附赠祝福卡", price: 18, image: `${P}/05-gift-box-sheet/03-premium-purple-gift-box.png` },
    ],
  },
  newcomer: {
    title: "新人福利",
    subtitle: "领取专属减免券，定制更划算",
    coupons: [
      { title: "新人立减券", subtitle: "无门槛 · 立减 ¥20", price: 20, tag: "领取后 7 天内有效" },
      { title: "满 ¥199 减 ¥30", subtitle: "全场通用 · 可叠加礼盒", price: 30, tag: "领取后 15 天内有效" },
      { title: "满 ¥299 减 ¥60", subtitle: "全场通用 · 高客单专享", price: 60, tag: "领取后 30 天内有效" },
    ],
  },
  navigation: { home: "首页", diy: "DIY", inspiration: "灵感", cart: "购物车", mine: "我的" },
};
