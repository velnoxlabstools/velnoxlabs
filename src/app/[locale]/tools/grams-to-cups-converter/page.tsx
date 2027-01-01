'use client';

import React, { useState, useMemo } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { INGREDIENT_LOCALES } from './ingredientsData';
import {
  Scale,
  Sparkles,
  Copy,
  Check,
  Search,
  BookOpen,
  ChefHat,
  Sliders,
  FileText,
  Globe,
  Printer,
} from 'lucide-react';

interface CupStandard {
  id: string;
  name: string;
  ml: number;
  region: string;
}

const CUP_STANDARDS: Record<string, CupStandard> = {
  usCustomary: { id: 'usCustomary', name: 'US Customary', ml: 236.588, region: 'US Home Recipes' },
  metric: { id: 'metric', name: 'Metric Cup (250ml)', ml: 250.0, region: 'AU, NZ, CA, UK, India' },
  usLegal: {
    id: 'usLegal',
    name: 'US Legal / Nutrition',
    ml: 240.0,
    region: 'FDA Nutrition Labels',
  },
  imperial: { id: 'imperial', name: 'Imperial (UK)', ml: 284.13, region: 'Traditional British' },
  japanese: { id: 'japanese', name: 'Japanese Cup', ml: 200.0, region: 'Japan' },
};

interface Ingredient {
  id: string;
  name: string;
  category: 'flour' | 'sugar' | 'dairy' | 'pasta_grain' | 'cheese' | 'baking' | 'nuts';
  densityGramsPerUsCup: number;
  description: string;
}

const INGREDIENTS: Ingredient[] = [
  // Flours & Starches
  {
    id: 'all-purpose-flour',
    name: 'All-Purpose Flour (Spoon & Leveled)',
    category: 'flour',
    densityGramsPerUsCup: 120,
    description: 'Standard King Arthur / USDA baking flour',
  },
  {
    id: 'all-purpose-flour-dip',
    name: 'All-Purpose Flour (Dip & Sweep)',
    category: 'flour',
    densityGramsPerUsCup: 140,
    description: 'Denser scoop method',
  },
  {
    id: 'bread-flour',
    name: 'Bread Flour',
    category: 'flour',
    densityGramsPerUsCup: 127,
    description: 'High protein yeast baking flour',
  },
  {
    id: 'cake-flour',
    name: 'Cake Flour (Sifted)',
    category: 'flour',
    densityGramsPerUsCup: 114,
    description: 'Fine texture low-gluten flour',
  },
  {
    id: 'whole-wheat-flour',
    name: 'Whole Wheat Flour',
    category: 'flour',
    densityGramsPerUsCup: 120,
    description: 'Stoneground whole grain',
  },
  {
    id: 'almond-flour',
    name: 'Almond Flour (Blanched)',
    category: 'flour',
    densityGramsPerUsCup: 96,
    description: 'Grain-free almond meal',
  },
  {
    id: 'coconut-flour',
    name: 'Coconut Flour',
    category: 'flour',
    densityGramsPerUsCup: 112,
    description: 'High-fiber keto flour',
  },
  {
    id: 'cornstarch',
    name: 'Cornstarch / Corn Flour',
    category: 'flour',
    densityGramsPerUsCup: 128,
    description: 'Sauce thickener and pastry starch',
  },
  {
    id: 'tapioca-flour',
    name: 'Tapioca Flour / Starch',
    category: 'flour',
    densityGramsPerUsCup: 120,
    description: 'Gluten-free binding starch',
  },
  {
    id: 'semolina',
    name: 'Semolina Flour (Durum)',
    category: 'flour',
    densityGramsPerUsCup: 167,
    description: 'Coarse pasta and bread semolina',
  },

  // Sugars & Sweeteners
  {
    id: 'granulated-sugar',
    name: 'Granulated White Sugar',
    category: 'sugar',
    densityGramsPerUsCup: 200,
    description: 'Standard white table sugar',
  },
  {
    id: 'brown-sugar-packed',
    name: 'Brown Sugar (Packed)',
    category: 'sugar',
    densityGramsPerUsCup: 213,
    description: 'Moist light or dark brown sugar',
  },
  {
    id: 'powdered-sugar',
    name: 'Powdered / Icing Sugar',
    category: 'sugar',
    densityGramsPerUsCup: 120,
    description: 'Confectioners sugar (unsifted)',
  },
  {
    id: 'honey',
    name: 'Pure Honey',
    category: 'sugar',
    densityGramsPerUsCup: 340,
    description: 'Dense liquid natural sweetener',
  },
  {
    id: 'maple-syrup',
    name: 'Pure Maple Syrup',
    category: 'sugar',
    densityGramsPerUsCup: 312,
    description: 'Liquid maple sweetener',
  },
  {
    id: 'molasses',
    name: 'Blackstrap Molasses',
    category: 'sugar',
    densityGramsPerUsCup: 328,
    description: 'Thick baking molasses',
  },
  {
    id: 'corn-syrup',
    name: 'Light Corn Syrup',
    category: 'sugar',
    densityGramsPerUsCup: 328,
    description: 'Liquid glucose syrup',
  },

  // Dairy & Fats
  {
    id: 'butter',
    name: 'Butter (Solid / Sticks)',
    category: 'dairy',
    densityGramsPerUsCup: 227,
    description: '1 US cup = 2 sticks = 16 tbsp = 8 oz',
  },
  {
    id: 'melted-butter',
    name: 'Butter (Melted)',
    category: 'dairy',
    densityGramsPerUsCup: 227,
    description: 'Liquid cooled butter',
  },
  {
    id: 'vegetable-oil',
    name: 'Vegetable / Canola Oil',
    category: 'dairy',
    densityGramsPerUsCup: 218,
    description: 'Cooking & baking oil',
  },
  {
    id: 'olive-oil',
    name: 'Extra Virgin Olive Oil',
    category: 'dairy',
    densityGramsPerUsCup: 216,
    description: 'Culinary olive oil',
  },
  {
    id: 'coconut-oil',
    name: 'Coconut Oil (Solid/Melted)',
    category: 'dairy',
    densityGramsPerUsCup: 216,
    description: 'Virgin coconut cooking fat',
  },
  {
    id: 'water-milk',
    name: 'Water / Whole Milk',
    category: 'dairy',
    densityGramsPerUsCup: 237,
    description: '1g per 1ml standard liquid baseline',
  },
  {
    id: 'heavy-cream',
    name: 'Heavy Whipping Cream',
    category: 'dairy',
    densityGramsPerUsCup: 238,
    description: '36% milk fat heavy cream',
  },
  {
    id: 'sour-cream',
    name: 'Sour Cream',
    category: 'dairy',
    densityGramsPerUsCup: 240,
    description: 'Cultured baking sour cream',
  },
  {
    id: 'greek-yogurt',
    name: 'Greek Yogurt (Plain Whole)',
    category: 'dairy',
    densityGramsPerUsCup: 285,
    description: 'Strained thick yogurt',
  },

  // Pasta, Grains & Rice
  {
    id: 'rolled-oats',
    name: 'Rolled Oats (Old Fashioned)',
    category: 'pasta_grain',
    densityGramsPerUsCup: 89,
    description: 'Uncooked breakfast rolled oats',
  },
  {
    id: 'quick-oats',
    name: 'Quick / Instant Oats',
    category: 'pasta_grain',
    densityGramsPerUsCup: 80,
    description: 'Fine-milled cooking oats',
  },
  {
    id: 'white-rice-uncooked',
    name: 'White Rice (Long Grain Uncooked)',
    category: 'pasta_grain',
    densityGramsPerUsCup: 185,
    description: 'Dry raw long grain rice',
  },
  {
    id: 'brown-rice-uncooked',
    name: 'Brown Rice (Uncooked)',
    category: 'pasta_grain',
    densityGramsPerUsCup: 190,
    description: 'Dry raw whole grain brown rice',
  },
  {
    id: 'pasta-short-raw',
    name: 'Pasta (Short Raw - Penne, Macaroni)',
    category: 'pasta_grain',
    densityGramsPerUsCup: 100,
    description: 'Uncooked dry elbow / penne',
  },
  {
    id: 'pasta-cooked',
    name: 'Pasta (Cooked & Drained)',
    category: 'pasta_grain',
    densityGramsPerUsCup: 140,
    description: 'Boiled tender pasta',
  },
  {
    id: 'quinoa-raw',
    name: 'Quinoa (Dry Grain)',
    category: 'pasta_grain',
    densityGramsPerUsCup: 170,
    description: 'Whole raw quinoa',
  },

  // Cheeses
  {
    id: 'cheddar-shredded',
    name: 'Cheddar Cheese (Shredded)',
    category: 'cheese',
    densityGramsPerUsCup: 113,
    description: 'Medium/coarse grated cheddar',
  },
  {
    id: 'parmesan-grated',
    name: 'Parmesan Cheese (Finely Grated)',
    category: 'cheese',
    densityGramsPerUsCup: 100,
    description: 'Hard aged grated cheese',
  },
  {
    id: 'cream-cheese',
    name: 'Cream Cheese (Block)',
    category: 'cheese',
    densityGramsPerUsCup: 227,
    description: 'Soft brick cream cheese',
  },
  {
    id: 'ricotta',
    name: 'Ricotta Cheese',
    category: 'cheese',
    densityGramsPerUsCup: 250,
    description: 'Whole milk fresh ricotta',
  },
  {
    id: 'mozzarella-shredded',
    name: 'Mozzarella (Shredded)',
    category: 'cheese',
    densityGramsPerUsCup: 112,
    description: 'Low-moisture pizza mozzarella',
  },

  // Baking Spices, Leaveners & Nuts
  {
    id: 'cocoa-powder',
    name: 'Cocoa Powder (Unsweetened / Dutch)',
    category: 'baking',
    densityGramsPerUsCup: 84,
    description: 'King Arthur verified standard (84g)',
  },
  {
    id: 'chocolate-chips',
    name: 'Semi-Sweet Chocolate Chips',
    category: 'baking',
    densityGramsPerUsCup: 170,
    description: 'Standard baking morsels',
  },
  {
    id: 'table-salt',
    name: 'Table Salt (Fine Iodized)',
    category: 'baking',
    densityGramsPerUsCup: 292,
    description: 'Dense fine grain salt',
  },
  {
    id: 'kosher-salt-diamond',
    name: 'Kosher Salt (Diamond Crystal)',
    category: 'baking',
    densityGramsPerUsCup: 137,
    description: 'Light flake culinary kosher salt',
  },
  {
    id: 'kosher-salt-morton',
    name: 'Kosher Salt (Morton)',
    category: 'baking',
    densityGramsPerUsCup: 241,
    description: 'Dense coarse kosher salt',
  },
  {
    id: 'baking-powder',
    name: 'Baking Powder',
    category: 'baking',
    densityGramsPerUsCup: 192,
    description: 'Double acting leavener',
  },
  {
    id: 'baking-soda',
    name: 'Baking Soda',
    category: 'baking',
    densityGramsPerUsCup: 288,
    description: 'Pure sodium bicarbonate',
  },
  {
    id: 'cinnamon-ground',
    name: 'Cinnamon (Ground)',
    category: 'baking',
    densityGramsPerUsCup: 125,
    description: 'Fine ground spice',
  },
  {
    id: 'whole-almonds',
    name: 'Almonds (Whole Raw)',
    category: 'nuts',
    densityGramsPerUsCup: 142,
    description: 'Whole unshelled almonds',
  },
  {
    id: 'chopped-walnuts',
    name: 'Walnuts (Chopped)',
    category: 'nuts',
    densityGramsPerUsCup: 117,
    description: 'Roughly chopped nuts',
  },
  {
    id: 'peanut-butter',
    name: 'Peanut Butter (Smooth)',
    category: 'nuts',
    densityGramsPerUsCup: 270,
    description: 'Creamy commercial peanut butter',
  },
];

function formatBakingFraction(
  cups: number,
  cupSingular: string = 'cup',
  cupPlural: string = 'cups',
  tbspUnit: string = 'tbsp'
): string {
  if (cups <= 0) return `0 ${cupPlural}`;
  const whole = Math.floor(cups);
  const frac = cups - whole;

  const fractionMap: [number, string][] = [
    [0.125, '1/8'],
    [0.25, '1/4'],
    [0.333, '1/3'],
    [0.375, '3/8'],
    [0.5, '1/2'],
    [0.625, '5/8'],
    [0.667, '2/3'],
    [0.75, '3/4'],
    [0.875, '7/8'],
  ];

  for (const [val, label] of fractionMap) {
    if (Math.abs(frac - val) <= 0.035) {
      if (whole === 0) return `${label} ${cupSingular}`;
      return `${whole} ${label} ${cupPlural}`;
    }
  }

  if (Math.abs(frac - 1) <= 0.035) {
    return `${whole + 1} ${cupPlural}`;
  }

  if (frac < 0.035) {
    return whole === 1 ? `1 ${cupSingular}` : `${whole} ${cupPlural}`;
  }

  // Fallback: nearest common fraction + tablespoons remainder
  const approxCups = Math.floor(cups * 4) / 4;
  const remMl = (cups - approxCups) * 236.588;
  const remTbsp = Math.round(remMl / 14.7868);

  if (remTbsp > 0 && remTbsp < 4) {
    const fracStr =
      approxCups === 0
        ? ''
        : approxCups === 0.25
          ? `1/4 ${cupSingular}`
          : approxCups === 0.5
            ? `1/2 ${cupSingular}`
            : approxCups === 0.75
              ? `3/4 ${cupSingular}`
              : `${approxCups} ${cupPlural}`;
    return fracStr ? `${fracStr} + ${remTbsp} ${tbspUnit}` : `${remTbsp} ${tbspUnit}`;
  }

  return `${cups.toFixed(2)} ${cupPlural}`;
}

function getIngredientLocalized(ing: Ingredient, locale: string) {
  const locMap = INGREDIENT_LOCALES[ing.id];
  const locEntry = locMap ? locMap[locale] || locMap['en'] : null;
  return {
    name: locEntry ? locEntry.name : ing.name,
    description: locEntry ? locEntry.description : ing.description,
  };
}

function getStandardRegion(stdId: string, loc: string, fallback: string): string {
  const regions: Record<string, Record<string, string>> = {
    usCustomary: {
      en: 'US Home Recipes',
      pt: 'Receitas Caseiras dos EUA',
      es: 'Recetas Caseras de EE. UU.',
      ja: '米国家庭レシピ',
      ko: '미국 가정식 레시피',
      de: 'US-Hausrezepte',
      fr: 'Recettes Maison Américaines',
      it: 'Ricette Casalinghe USA',
      ru: 'Домашние рецепты США',
      zh: '美国家庭食谱',
    },
    metric: {
      en: 'AU, NZ, CA, UK, India',
      pt: 'Austrália, Nova Zelândia, Canadá, Reino Unido',
      es: 'Australia, Nueva Zelanda, Canadá, Reino Unido',
      ja: '豪州・カナダ・英国・NZ',
      ko: '호주, 뉴질랜드, 캐나다, 영국',
      de: 'AU, NZ, CA, UK, International',
      fr: 'Australie, Nouvelle-Zélande, Canada, Royaume-Uni',
      it: 'Australia, Nuova Zelanda, Canada, Regno Unito',
      ru: 'Австралия, Канада, Великобритания, Новая Зеландия',
      zh: '澳洲、新西兰、加拿大、英国、国际',
    },
    usLegal: {
      en: 'FDA Nutrition Labels',
      pt: 'Rótulos Nutricionais FDA',
      es: 'Etiquetas Nutricionales de la FDA',
      ja: '米国FDA栄養成分表示',
      ko: '미국 FDA 영양성분표',
      de: 'FDA-Nährwertangaben',
      fr: 'Étiquettes Nutritionnelles FDA',
      it: 'Etichette Nutrizionali FDA',
      ru: 'Пищевая маркировка FDA США',
      zh: '美国FDA营养成分标签',
    },
    imperial: {
      en: 'Traditional British',
      pt: 'Britânico Tradicional',
      es: 'Británico Tradicional',
      ja: '英国伝統規格',
      ko: '전통 영국 규격',
      de: 'Traditionell Britisch',
      fr: 'Britannique Traditionnel',
      it: 'Tradizionale Britannico',
      ru: 'Традиционный британский',
      zh: '传统英制',
    },
    japanese: {
      en: 'Japan',
      pt: 'Japão',
      es: 'Japón',
      ja: '日本国内規格（200ml）',
      ko: '일본 규격 (200ml)',
      de: 'Japan',
      fr: 'Japon',
      it: 'Giappone',
      ru: 'Япония',
      zh: '日本标准 (200ml)',
    },
  };
  return regions[stdId]?.[loc] || regions[stdId]?.['en'] || fallback;
}

function getDefaultRecipeSample(loc: string): string {
  switch (loc) {
    case 'pt':
      return '250g farinha de trigo\n150g açúcar refinado\n100g manteiga\n5g fermento em pó\n120g leite';
    case 'es':
      return '250g harina de trigo\n150g azúcar blanco\n100g mantequilla\n5g polvo de hornear\n120g leche';
    case 'ja':
      return '250g 薄力粉\n150g 砂糖\n100g バター\n5g ベーキングパウダー\n120g 牛乳';
    case 'ko':
      return '250g 중력분 밀가루\n150g 설탕\n100g 버터\n5g 베이킹파우더\n120g 우유';
    case 'de':
      return '250g Weizenmehl\n150g Zucker\n100g Butter\n5g Backpulver\n120g Milch';
    case 'fr':
      return '250g farine de blé\n150g sucre blanc\n100g beurre\n5g levure chimique\n120g lait';
    case 'it':
      return '250g farina 00\n150g zucchero\n100g burro\n5g lievito per dolci\n120g latte';
    case 'ru':
      return '250г мука пшеничная\n150г сахар\n100г сливочное масло\n5г разрыхлитель\n120г молоко';
    case 'zh':
      return '250克 中筋面粉\n150克 白砂糖\n100克 黄油\n5克 泡打粉\n120克 牛奶';
    default:
      return '250g all-purpose flour\n150g granulated sugar\n100g butter\n5g baking powder\n120g milk';
  }
}

export default function GramsToCupsConverterPage() {
  const tUI = useTranslations('ToolUI.gramsToCups');
  const locale = useLocale();

  const [selectedIngredientId, setSelectedIngredientId] = useState<string>('all-purpose-flour');
  const [cupStandardKey, setCupStandardKey] = useState<string>('usCustomary');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'calculator' | 'recipeParser' | 'scaler' | 'tables'>(
    'calculator'
  );

  // Omnidirectional inputs state (baseline: grams)
  const [gramsInput, setGramsInput] = useState<string>('100');
  const [cupsInput, setCupsInput] = useState<string>('');
  const [ouncesInput, setOuncesInput] = useState<string>('');
  const [tbspInput, setTbspInput] = useState<string>('');
  const [tspInput, setTspInput] = useState<string>('');
  const [mlInput, setMlInput] = useState<string>('');
  const [lastEditedField, setLastEditedField] = useState<
    'grams' | 'cups' | 'oz' | 'tbsp' | 'tsp' | 'ml'
  >('grams');

  // Recipe Parser state
  const [recipeInput, setRecipeInput] = useState<string>(() => getDefaultRecipeSample(locale));
  const [parsedRecipe, setParsedRecipe] = useState<string>('');

  // Scaler state
  const [scaleMultiplier, setScaleMultiplier] = useState<number>(2);

  const getStandardLabel = (id: string, fallback: string) => {
    switch (id) {
      case 'usCustomary':
        return tUI('stdUsCustomary');
      case 'metric':
        return tUI('stdMetric');
      case 'usLegal':
        return tUI('stdUsLegal');
      case 'imperial':
        return tUI('stdImperial');
      case 'japanese':
        return tUI('stdJapanese');
      default:
        return fallback;
    }
  };

  const selectedIngredient = useMemo(() => {
    return INGREDIENTS.find((i) => i.id === selectedIngredientId) || INGREDIENTS[0];
  }, [selectedIngredientId]);

  const selectedLocalized = useMemo(() => {
    return getIngredientLocalized(selectedIngredient, locale);
  }, [selectedIngredient, locale]);

  const selectedCupStandard = useMemo(() => {
    return CUP_STANDARDS[cupStandardKey] || CUP_STANDARDS.usCustomary;
  }, [cupStandardKey]);

  // Effective density in grams for selected cup standard
  const effectiveGramsPerCup = useMemo(() => {
    const ratio = selectedCupStandard.ml / 236.588;
    return selectedIngredient.densityGramsPerUsCup * ratio;
  }, [selectedIngredient, selectedCupStandard]);

  // Synchronized values calculation
  const values = useMemo(() => {
    let g = 0;
    if (lastEditedField === 'grams') {
      g = parseFloat(gramsInput) || 0;
    } else if (lastEditedField === 'cups') {
      const c = parseFloat(cupsInput) || 0;
      g = c * effectiveGramsPerCup;
    } else if (lastEditedField === 'oz') {
      const oz = parseFloat(ouncesInput) || 0;
      g = oz * 28.3495;
    } else if (lastEditedField === 'tbsp') {
      const tbsp = parseFloat(tbspInput) || 0;
      g = (tbsp / 16) * effectiveGramsPerCup;
    } else if (lastEditedField === 'tsp') {
      const tsp = parseFloat(tspInput) || 0;
      g = (tsp / 48) * effectiveGramsPerCup;
    } else if (lastEditedField === 'ml') {
      const ml = parseFloat(mlInput) || 0;
      g = (ml / selectedCupStandard.ml) * effectiveGramsPerCup;
    }

    const cups = effectiveGramsPerCup > 0 ? g / effectiveGramsPerCup : 0;
    const oz = g / 28.3495;
    const tbsp = cups * 16;
    const tsp = cups * 48;
    const ml = cups * selectedCupStandard.ml;
    const fractionText = formatBakingFraction(
      cups,
      tUI('abbrCupSingular'),
      tUI('abbrCupPlural'),
      tUI('abbrTbsp')
    );

    return {
      grams: g,
      cups,
      oz,
      tbsp,
      tsp,
      ml,
      fractionText,
    };
  }, [
    gramsInput,
    cupsInput,
    ouncesInput,
    tbspInput,
    tspInput,
    mlInput,
    lastEditedField,
    effectiveGramsPerCup,
    selectedCupStandard,
    tUI,
  ]);

  // Update input fields when switching ingredient or standard
  const displayGrams =
    lastEditedField === 'grams'
      ? gramsInput
      : values.grams > 0
        ? values.grams >= 10
          ? values.grams.toFixed(1)
          : values.grams.toFixed(2)
        : '0';
  const displayCups =
    lastEditedField === 'cups'
      ? cupsInput
      : values.cups > 0
        ? values.cups < 1
          ? values.cups.toFixed(2)
          : values.cups.toFixed(2)
        : '0';
  const displayOz =
    lastEditedField === 'oz' ? ouncesInput : values.oz > 0 ? values.oz.toFixed(2) : '0';
  const displayTbsp =
    lastEditedField === 'tbsp' ? tbspInput : values.tbsp > 0 ? values.tbsp.toFixed(1) : '0';
  const displayTsp =
    lastEditedField === 'tsp' ? tspInput : values.tsp > 0 ? values.tsp.toFixed(1) : '0';
  const displayMl = lastEditedField === 'ml' ? mlInput : values.ml > 0 ? values.ml.toFixed(1) : '0';

  // Filtered ingredients with multilingual search support
  const filteredIngredients = useMemo(() => {
    return INGREDIENTS.filter((item) => {
      const matchCat = activeCategory === 'all' || item.category === activeCategory;
      const loc = getIngredientLocalized(item, locale);
      const s = searchTerm.toLowerCase();
      const matchSearch =
        item.name.toLowerCase().includes(s) ||
        item.description.toLowerCase().includes(s) ||
        loc.name.toLowerCase().includes(s) ||
        loc.description.toLowerCase().includes(s);
      return matchCat && matchSearch;
    });
  }, [activeCategory, searchTerm, locale]);

  // Quick Preset Helper
  const applyPreset = (ingId: string, grams: number) => {
    setSelectedIngredientId(ingId);
    setGramsInput(String(grams));
    setLastEditedField('grams');
  };

  // Recipe Parser Action
  const handleParseRecipe = () => {
    const lines = recipeInput.split('\n');
    const resultLines: string[] = [];

    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) {
        resultLines.push('');
        return;
      }

      // Multilingual Regex matches: "150g flour", "250g farinha de trigo", "150g de azúcar", "250г мука", "250克 面粉", "150그램 설탕", "100g butter"
      const match = trimmed.match(
        /^(\d+(?:\.\d+)?)\s*(?:g|grams?|gramas?|gramos?|grammes?|gramm|г|гр|克|그램|gs)?\s*(?:de\s+|di\s+|d['\s]|du\s+|of\s+|del\s+|della\s+|von\s+|из\s+)?(.+)$/i
      );
      if (match) {
        const gramsVal = parseFloat(match[1]);
        const ingNameRaw = match[2].trim().toLowerCase();

        // Multilingual safe disambiguation
        let matchedIng: Ingredient | undefined;
        if (
          /(?:brown\s*sugar|mascavado|mascabado|brauner\s*zucker|sucre\s*roux|zucchero\s*di\s*canna|коричневый\s*сахар|黒糖|三温糖|红糖|황설탕|흑설탕)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'brown-sugar-packed');
        } else if (
          /(?:powdered\s*sugar|icing\s*sugar|confectioners|açúcar\s*(?:de\s*confeiteiro|impalpável)|azúcar\s*glas|puderzucker|sucre\s*glace|zucchero\s*a\s*velo|сахарная\s*пудра|粉糖|糖粉|슈가파우더|분당)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'powdered-sugar');
        } else if (
          /(?:sugar|açúcar|azúcar|zucker|sucre|zucchero|сахар|砂糖|白糖|白砂糖|설탕)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'granulated-sugar');
        } else if (
          /(?:almond\s*flour|farinha\s*de\s*amêndoa|harina\s*de\s*almendra|mandelmehl|farine\s*d['\s]amande|farina\s*di\s*mandorle|миндальная\s*мука|アーモンドプードル|アーモンドパウダー|杏仁粉|아몬드가루)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'almond-flour');
        } else if (
          /(?:bread\s*flour|farinha\s*(?:de\s*força|para\s*pão)|harina\s*de\s*fuerza|brotmehl|farine\s*de\s*force|farina\s*manitoba|хлебопекарная\s*мука|強力粉|高筋面粉|강력분)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'bread-flour');
        } else if (
          /(?:cake\s*flour|farinha\s*para\s*bolo|harina\s*de\s*repostería|kuchenmehl|farine\s*(?:à\s*gâteau|t45)|farina\s*per\s*dolci|кондитерская\s*мука|製菓用薄力粉|低筋面粉|박력분)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'cake-flour');
        } else if (
          /(?:whole\s*wheat|integral|vollkorn|complète|integrale|цельнозерновая|全粒粉|全麦粉|통밀가루)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'whole-wheat-flour');
        } else if (
          /(?:flour|farinha|harina|mehl|farine|farina|мука|小麦粉|薄力粉|面粉|밀가루)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'all-purpose-flour');
        } else if (
          /(?:butter|manteiga|mantequilla|beurre|burro|сливочное\s*масло|масло|バター|黄油|버터)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'butter');
        } else if (/(?:cocoa|cacau|cacao|kakao|какао|ココア|可可粉|코코아)/i.test(ingNameRaw)) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'cocoa-powder');
        } else if (
          /(?:chocolate\s*chips?|gotas\s*de\s*chocolate|pepitas\s*de\s*chocolate|schokodrops|pépites\s*de\s*chocolat|gocce\s*di\s*cioccolato|шоколадные\s*капли|チョコチップ|巧克力豆|초코칩)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'chocolate-chips');
        } else if (/(?:salt|sal|salz|sel|sale|соль|塩|盐|소금)/i.test(ingNameRaw)) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'table-salt');
        } else if (
          /(?:baking\s*powder|fermento\s*(?:em\s*pó|químico)|polvo\s*de\s*hornear|levadura\s*química|backpulver|levure\s*chimique|lievito\s*per\s*dolci|разрыхлитель|ベーキングパウダー|泡打粉|베이킹파우더)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'baking-powder');
        } else if (
          /(?:baking\s*soda|bicarbonat|bicarbonate|сода|重曹|小苏打|베이킹소다)/i.test(ingNameRaw)
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'baking-soda');
        } else if (
          /(?:milk|water|leite|água|leche|agua|milch|wasser|lait|eau|latte|acqua|молоко|вода|牛乳|ミルク|水|牛奶|우유|물)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'water-milk');
        } else if (
          /(?:oats|rolled\s*oats|aveia|avena|haferflocken|flocons?\s*d['\s]avoine|овсян|オートミール|燕麦|오트밀)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'rolled-oats');
        } else if (/(?:honey|mel|miel|honig|miele|м[её]д|はちみつ|蜂蜜|꿀)/i.test(ingNameRaw)) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'honey');
        } else if (/(?:rice|arroz|reis|riz|riso|рис|お米|米|大米|쌀)/i.test(ingNameRaw)) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'white-rice-uncooked');
        } else if (
          /(?:pasta|massa|macarrão|fideos|nudeln|pâtes|макарон|パスタ|面条|意面|파스타)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'pasta-short-raw');
        } else if (
          /(?:cheese|queijo|queso|käse|fromage|formaggio|сыр|チーズ|芝士|치즈)/i.test(ingNameRaw)
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'cheddar-shredded');
        } else if (
          /(?:oil|óleo|aceite|öl|huile|olio|масло\s*растительное|油|식용유|오일)/i.test(ingNameRaw)
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'vegetable-oil');
        } else if (
          /(?:cornstarch|maizena|amido\s*de\s*milho|almidón\s*de\s*maíz|maisstärke|fécule\s*de\s*maïs|amido\s*di\s*mais|кукурузный\s*крахмал|コーンスターチ|玉米淀粉|옥수수전분)/i.test(
            ingNameRaw
          )
        ) {
          matchedIng = INGREDIENTS.find((i) => i.id === 'cornstarch');
        } else {
          matchedIng = INGREDIENTS.find((i) => {
            const loc = getIngredientLocalized(i, locale);
            return (
              i.name.toLowerCase().includes(ingNameRaw) ||
              loc.name.toLowerCase().includes(ingNameRaw)
            );
          });
        }

        if (matchedIng) {
          const ratio = selectedCupStandard.ml / 236.588;
          const c = gramsVal / (matchedIng.densityGramsPerUsCup * ratio);
          const frac = formatBakingFraction(
            c,
            tUI('abbrCupSingular'),
            tUI('abbrCupPlural'),
            tUI('abbrTbsp')
          );
          resultLines.push(`• ${frac} (${gramsVal}g) ${match[2].trim()}`);
        } else {
          // Fallback to baseline liquid density
          const c = gramsVal / (237 * (selectedCupStandard.ml / 236.588));
          resultLines.push(
            `• ${formatBakingFraction(c, tUI('abbrCupSingular'), tUI('abbrCupPlural'), tUI('abbrTbsp'))} (${gramsVal}g) ${match[2].trim()}`
          );
        }
      } else {
        resultLines.push(trimmed);
      }
    });

    setParsedRecipe(resultLines.join('\n'));
  };

  const handleCopy = (text: string, key: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  return (
    <GlobalContainer maxWidth="2xl">
      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        <SectionHeading
          title={tUI('title')}
          subtitle={tUI('subtitle')}
          toolSlug="grams-to-cups-converter"
        />

        {/* Cup Standard & Regional Switcher */}
        <div
          style={{
            marginTop: 'var(--space-6)',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Globe size={18} style={{ color: '#3b82f6' }} />
            <div>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>
                {tUI('cupStandardLabel')}
              </span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '8px' }}>
                ({getStandardRegion(selectedCupStandard.id, locale, selectedCupStandard.region)})
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {Object.values(CUP_STANDARDS).map((std) => (
              <button
                key={std.id}
                type="button"
                onClick={() => setCupStandardKey(std.id)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: '1px solid var(--border-color)',
                  backgroundColor: cupStandardKey === std.id ? '#3b82f6' : 'var(--bg-page)',
                  color: cupStandardKey === std.id ? '#ffffff' : 'var(--text-main)',
                }}
              >
                {getStandardLabel(std.id, std.name)}
              </button>
            ))}
          </div>
        </div>

        {/* Popular Instant Presets Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            flexWrap: 'wrap',
            marginBottom: '16px',
          }}
        >
          <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            {tUI('popularPresets')}:
          </span>
          {[
            { label: `100g ${tUI('presetFlour')}`, id: 'all-purpose-flour', g: 100 },
            { label: `50g ${tUI('presetFlour')}`, id: 'all-purpose-flour', g: 50 },
            { label: `80g ${tUI('presetFlour')}`, id: 'all-purpose-flour', g: 80 },
            { label: `100g ${tUI('presetSugar')}`, id: 'granulated-sugar', g: 100 },
            { label: `150g ${tUI('presetSugar')}`, id: 'granulated-sugar', g: 150 },
            { label: `200g ${tUI('presetSugar')}`, id: 'granulated-sugar', g: 200 },
            { label: `100g ${tUI('presetButter')}`, id: 'butter', g: 100 },
            { label: `100g ${tUI('presetPasta')}`, id: 'pasta-short-raw', g: 100 },
            { label: `200g ${tUI('presetRice')}`, id: 'white-rice-uncooked', g: 200 },
            { label: `100g ${tUI('presetCheese')}`, id: 'cheddar-shredded', g: 100 },
          ].map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => applyPreset(item.id, item.g)}
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                padding: '4px 10px',
                borderRadius: '16px',
                backgroundColor: 'rgba(59, 130, 246, 0.08)',
                border: '1px solid rgba(59, 130, 246, 0.25)',
                color: '#3b82f6',
                cursor: 'pointer',
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab Navigation */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            borderBottom: '1px solid var(--border-color)',
            paddingBottom: '8px',
            marginBottom: '18px',
            flexWrap: 'wrap',
          }}
        >
          {[
            { id: 'calculator', label: tUI('tabConverter'), icon: Scale },
            { id: 'recipeParser', label: tUI('tabRecipeParser'), icon: FileText },
            { id: 'scaler', label: tUI('tabScaler'), icon: Sliders },
            { id: 'tables', label: tUI('tabTables'), icon: BookOpen },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: isActive ? '1px solid #3b82f6' : '1px solid transparent',
                  backgroundColor: isActive ? 'rgba(59, 130, 246, 0.12)' : 'transparent',
                  color: isActive ? '#3b82f6' : 'var(--text-muted)',
                }}
              >
                <Icon size={15} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: OMNIDIRECTIONAL 6-IN-1 CONVERTER */}
        {activeTab === 'calculator' && (
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              padding: '24px',
            }}
          >
            {/* Ingredient Selection Bar */}
            <div style={{ marginBottom: '20px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px',
                  marginBottom: '8px',
                }}
              >
                <label
                  style={{
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <ChefHat size={16} style={{ color: '#10b981' }} />
                  {tUI('selectIngredientLabel')}
                </label>
                <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>
                  {tUI('densityBadge', { density: effectiveGramsPerCup.toFixed(1) })}
                </span>
              </div>

              {/* Category Filter Pills & Search */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
                {[
                  { id: 'all', label: tUI('catAll') },
                  { id: 'flour', label: tUI('catFlour') },
                  { id: 'sugar', label: tUI('catSugar') },
                  { id: 'dairy', label: tUI('catDairy') },
                  { id: 'pasta_grain', label: tUI('catPastaGrain') },
                  { id: 'cheese', label: tUI('catCheese') },
                  { id: 'baking', label: tUI('catBaking') },
                  { id: 'nuts', label: tUI('catNuts') },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveCategory(c.id)}
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      padding: '3px 10px',
                      borderRadius: '12px',
                      border: '1px solid var(--border-color)',
                      backgroundColor: activeCategory === c.id ? '#10b981' : 'var(--bg-page)',
                      color: activeCategory === c.id ? '#ffffff' : 'var(--text-muted)',
                      cursor: 'pointer',
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {/* Search input for instant filtering */}
              <div style={{ position: 'relative', marginBottom: '8px' }}>
                <Search
                  size={15}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                    pointerEvents: 'none',
                  }}
                />
                <input
                  type="text"
                  placeholder={tUI('searchPlaceholder')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px 8px 36px',
                    fontSize: '0.85rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Searchable Select */}
              <div style={{ position: 'relative' }}>
                <select
                  value={selectedIngredientId}
                  onChange={(e) => setSelectedIngredientId(e.target.value)}
                  style={{
                    width: '100%',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '10px 14px',
                    fontSize: '0.9rem',
                    color: 'var(--text-main)',
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  {filteredIngredients.map((item) => {
                    const loc = getIngredientLocalized(item, locale);
                    return (
                      <option key={item.id} value={item.id}>
                        {loc.name} — {item.densityGramsPerUsCup}g / {tUI('abbrCupSingular')} (
                        {loc.description})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Omnidirectional 6-Box Input Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(135px, 1fr))',
                gap: '12px',
                marginBottom: '20px',
              }}
            >
              {/* Grams Box */}
              <div
                style={{
                  backgroundColor: 'var(--bg-page)',
                  border:
                    lastEditedField === 'grams'
                      ? '2px solid #3b82f6'
                      : '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '12px',
                  minWidth: 0,
                  overflow: 'hidden',
                }}
              >
                <label
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: '#3b82f6',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px',
                  }}
                >
                  <span>{tUI('unitGrams')}</span>
                  <span style={{ fontSize: '0.72rem', opacity: 0.8 }}>(g)</span>
                </label>
                <input
                  type="number"
                  step="any"
                  value={displayGrams}
                  onChange={(e) => {
                    setGramsInput(e.target.value);
                    setLastEditedField('grams');
                  }}
                  style={{
                    width: '100%',
                    backgroundColor: 'transparent',
                    border: 'none',
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    outline: 'none',
                    fontFamily: 'monospace',
                  }}
                />
              </div>

              {/* Cups Box */}
              <div
                style={{
                  backgroundColor: 'var(--bg-page)',
                  border:
                    lastEditedField === 'cups'
                      ? '2px solid #10b981'
                      : '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '12px',
                  minWidth: 0,
                  overflow: 'hidden',
                }}
              >
                <label
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: '#10b981',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px',
                  }}
                >
                  <span>{tUI('unitCups')}</span>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      opacity: 0.85,
                      maxWidth: '65%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    ({getStandardLabel(selectedCupStandard.id, selectedCupStandard.name)})
                  </span>
                </label>
                <input
                  type="number"
                  step="any"
                  value={displayCups}
                  onChange={(e) => {
                    setCupsInput(e.target.value);
                    setLastEditedField('cups');
                  }}
                  style={{
                    width: '100%',
                    backgroundColor: 'transparent',
                    border: 'none',
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    outline: 'none',
                    fontFamily: 'monospace',
                  }}
                />
              </div>

              {/* Ounces Box */}
              <div
                style={{
                  backgroundColor: 'var(--bg-page)',
                  border:
                    lastEditedField === 'oz'
                      ? '2px solid #a855f7'
                      : '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '12px',
                  minWidth: 0,
                  overflow: 'hidden',
                }}
              >
                <label
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: '#a855f7',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px',
                  }}
                >
                  <span>{tUI('unitOunces')}</span>
                  <span style={{ fontSize: '0.72rem', opacity: 0.8 }}>(oz)</span>
                </label>
                <input
                  type="number"
                  step="any"
                  value={displayOz}
                  onChange={(e) => {
                    setOuncesInput(e.target.value);
                    setLastEditedField('oz');
                  }}
                  style={{
                    width: '100%',
                    backgroundColor: 'transparent',
                    border: 'none',
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    outline: 'none',
                    fontFamily: 'monospace',
                  }}
                />
              </div>

              {/* Tablespoons Box */}
              <div
                style={{
                  backgroundColor: 'var(--bg-page)',
                  border:
                    lastEditedField === 'tbsp'
                      ? '2px solid #f59e0b'
                      : '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '12px',
                  minWidth: 0,
                  overflow: 'hidden',
                }}
              >
                <label
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: '#f59e0b',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px',
                  }}
                >
                  <span>{tUI('unitTbsp')}</span>
                  <span style={{ fontSize: '0.72rem', opacity: 0.8 }}>(tbsp)</span>
                </label>
                <input
                  type="number"
                  step="any"
                  value={displayTbsp}
                  onChange={(e) => {
                    setTbspInput(e.target.value);
                    setLastEditedField('tbsp');
                  }}
                  style={{
                    width: '100%',
                    backgroundColor: 'transparent',
                    border: 'none',
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    outline: 'none',
                    fontFamily: 'monospace',
                  }}
                />
              </div>

              {/* Teaspoons Box */}
              <div
                style={{
                  backgroundColor: 'var(--bg-page)',
                  border:
                    lastEditedField === 'tsp'
                      ? '2px solid #ec4899'
                      : '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '12px',
                  minWidth: 0,
                  overflow: 'hidden',
                }}
              >
                <label
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: '#ec4899',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px',
                  }}
                >
                  <span>{tUI('unitTsp')}</span>
                  <span style={{ fontSize: '0.72rem', opacity: 0.8 }}>(tsp)</span>
                </label>
                <input
                  type="number"
                  step="any"
                  value={displayTsp}
                  onChange={(e) => {
                    setTspInput(e.target.value);
                    setLastEditedField('tsp');
                  }}
                  style={{
                    width: '100%',
                    backgroundColor: 'transparent',
                    border: 'none',
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    outline: 'none',
                    fontFamily: 'monospace',
                  }}
                />
              </div>

              {/* Milliliters Box */}
              <div
                style={{
                  backgroundColor: 'var(--bg-page)',
                  border:
                    lastEditedField === 'ml'
                      ? '2px solid #06b6d4'
                      : '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '12px',
                  minWidth: 0,
                  overflow: 'hidden',
                }}
              >
                <label
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: '#06b6d4',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px',
                  }}
                >
                  <span>{tUI('unitMl')}</span>
                  <span style={{ fontSize: '0.72rem', opacity: 0.8 }}>(ml)</span>
                </label>
                <input
                  type="number"
                  step="any"
                  value={displayMl}
                  onChange={(e) => {
                    setMlInput(e.target.value);
                    setLastEditedField('ml');
                  }}
                  style={{
                    width: '100%',
                    backgroundColor: 'transparent',
                    border: 'none',
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    outline: 'none',
                    fontFamily: 'monospace',
                  }}
                />
              </div>
            </div>

            {/* Smart Featured Snippet Result Card */}
            <div
              style={{
                backgroundColor: 'rgba(59, 130, 246, 0.08)',
                border: '1px solid rgba(59, 130, 246, 0.25)',
                borderRadius: '12px',
                padding: '16px 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  {tUI('resultAnswerHeadline')}:
                </span>
                <div
                  style={{
                    fontSize: '1.35rem',
                    fontWeight: 800,
                    color: '#3b82f6',
                    marginTop: '2px',
                  }}
                >
                  {displayGrams}g • {selectedLocalized.name} ={' '}
                  <span style={{ color: '#10b981' }}>{values.fractionText}</span>
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  {tUI('equivalentTo')} {values.tbsp.toFixed(1)} {tUI('abbrTbsp')} |{' '}
                  {values.oz.toFixed(2)} oz | {values.ml.toFixed(0)} ml
                  {selectedIngredient.id === 'butter' &&
                    ' (~' + (values.grams / 113.4).toFixed(1) + ' ' + tUI('butterSticks') + ')'}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    `${displayGrams}g • ${selectedLocalized.name} = ${values.fractionText} (${values.tbsp.toFixed(1)} ${tUI('abbrTbsp')}, ${values.oz.toFixed(2)} oz)`,
                    'result'
                  )
                }
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: copiedKey === 'result' ? '#10b981' : '#3b82f6',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '9px 16px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {copiedKey === 'result' ? <Check size={14} /> : <Copy size={14} />}
                {copiedKey === 'result' ? tUI('copied') : tUI('copyConversion')}
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: SMART AI RECIPE PARSER */}
        {activeTab === 'recipeParser' && (
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              padding: '24px',
            }}
          >
            <div style={{ marginBottom: '14px' }}>
              <div
                style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}
              >
                <Sparkles size={18} style={{ color: '#8b5cf6' }} />
                <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)' }}>
                  {tUI('recipeParserTitle')}
                </span>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                {tUI('recipeParserDesc')}
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '16px',
              }}
            >
              <div>
                <label
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    display: 'block',
                    marginBottom: '6px',
                  }}
                >
                  {tUI('pasteRecipeLabel')}:
                </label>
                <textarea
                  rows={8}
                  value={recipeInput}
                  onChange={(e) => setRecipeInput(e.target.value)}
                  placeholder={tUI('recipeParserPlaceholder')}
                  style={{
                    width: '100%',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '12px',
                    fontFamily: 'monospace',
                    fontSize: '0.85rem',
                    color: 'var(--text-main)',
                    outline: 'none',
                    resize: 'vertical',
                  }}
                />
                <button
                  type="button"
                  onClick={handleParseRecipe}
                  style={{
                    marginTop: '8px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: '#8b5cf6',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '8px 16px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={14} />
                  {tUI('convertRecipeBtn')}
                </button>
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px',
                  }}
                >
                  <label
                    style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}
                  >
                    {tUI('convertedOutputLabel')}:
                  </label>
                  {parsedRecipe && (
                    <button
                      type="button"
                      onClick={() => handleCopy(parsedRecipe, 'parsed')}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        backgroundColor: 'transparent',
                        border: 'none',
                        color: copiedKey === 'parsed' ? '#10b981' : '#3b82f6',
                        cursor: 'pointer',
                      }}
                    >
                      {copiedKey === 'parsed' ? <Check size={12} /> : <Copy size={12} />}
                      {copiedKey === 'parsed' ? tUI('copied') : tUI('copyAll')}
                    </button>
                  )}
                </div>
                <div
                  style={{
                    minHeight: '185px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '12px',
                    fontFamily: 'monospace',
                    fontSize: '0.85rem',
                    color: '#10b981',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {parsedRecipe || (
                    <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                      {tUI('parsedRecipePlaceholder')}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: RECIPE SCALER */}
        {activeTab === 'scaler' && (
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              padding: '24px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Sliders size={18} style={{ color: '#3b82f6' }} />
              <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)' }}>
                {tUI('scalerTitle')}
              </span>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
              {tUI('scalerDesc')}
            </p>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px' }}>
              {[0.5, 1, 1.5, 2, 3, 4].map((mult) => (
                <button
                  key={mult}
                  type="button"
                  onClick={() => setScaleMultiplier(mult)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '8px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: '1px solid var(--border-color)',
                    backgroundColor: scaleMultiplier === mult ? '#3b82f6' : 'var(--bg-page)',
                    color: scaleMultiplier === mult ? '#ffffff' : 'var(--text-main)',
                  }}
                >
                  {mult}x
                </button>
              ))}
            </div>

            <div
              style={{
                backgroundColor: 'var(--bg-page)',
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                padding: '16px',
              }}
            >
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                {scaleMultiplier}x - {tUI('scaledValueLabel')} {selectedLocalized.name}:
              </span>
              <div
                style={{ fontSize: '1.25rem', fontWeight: 700, color: '#3b82f6', marginTop: '4px' }}
              >
                {(values.grams * scaleMultiplier).toFixed(1)}g ={' '}
                <span style={{ color: '#10b981' }}>
                  {formatBakingFraction(
                    values.cups * scaleMultiplier,
                    tUI('abbrCupSingular'),
                    tUI('abbrCupPlural'),
                    tUI('abbrTbsp')
                  )}
                </span>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                {(values.tbsp * scaleMultiplier).toFixed(1)} {tUI('abbrTbsp')} |{' '}
                {(values.oz * scaleMultiplier).toFixed(2)} oz
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: QUICK REFERENCE CHEAT TABLES */}
        {activeTab === 'tables' && (
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              padding: '24px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '16px',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <BookOpen size={18} style={{ color: '#10b981' }} />
                <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)' }}>
                  {tUI('tablesTitle')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  borderRadius: '6px',
                  padding: '5px 10px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Printer size={13} />
                {tUI('printChartBtn')}
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '16px',
              }}
            >
              {/* Flour Table */}
              <div
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  padding: '12px',
                }}
              >
                <h4
                  style={{
                    margin: '0 0 8px 0',
                    fontSize: '0.85rem',
                    color: '#3b82f6',
                    fontWeight: 700,
                  }}
                >
                  {tUI('tableFlourTitle')}
                </h4>
                <div style={{ fontSize: '0.8rem', lineHeight: 1.8, color: 'var(--text-main)' }}>
                  <div>
                    50g = 0.42 {tUI('abbrCupSingular')} ({tUI('approxLabel')} 1/3{' '}
                    {tUI('abbrCupSingular')} + 1 {tUI('abbrTbsp')})
                  </div>
                  <div>
                    80g = 0.67 {tUI('abbrCupSingular')} (2/3 {tUI('abbrCupSingular')})
                  </div>
                  <div>
                    <strong>
                      100g = 0.83 {tUI('abbrCupSingular')} ({tUI('approxLabel')} 3/4{' '}
                      {tUI('abbrCupSingular')} + 1.5 {tUI('abbrTbsp')})
                    </strong>
                  </div>
                  <div>120g = 1.00 {tUI('abbrCupSingular')}</div>
                  <div>
                    150g = 1.25 {tUI('abbrCupPlural')} (1 1/4 {tUI('abbrCupPlural')})
                  </div>
                  <div>
                    200g = 1.67 {tUI('abbrCupPlural')} (1 2/3 {tUI('abbrCupPlural')})
                  </div>
                  <div>250g = 2.08 {tUI('abbrCupPlural')}</div>
                  <div>500g = 4.17 {tUI('abbrCupPlural')}</div>
                </div>
              </div>

              {/* Granulated Sugar Table */}
              <div
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  padding: '12px',
                }}
              >
                <h4
                  style={{
                    margin: '0 0 8px 0',
                    fontSize: '0.85rem',
                    color: '#10b981',
                    fontWeight: 700,
                  }}
                >
                  {tUI('tableSugarTitle')}
                </h4>
                <div style={{ fontSize: '0.8rem', lineHeight: 1.8, color: 'var(--text-main)' }}>
                  <div>
                    50g = 0.25 {tUI('abbrCupSingular')} (1/4 {tUI('abbrCupSingular')})
                  </div>
                  <div>
                    <strong>
                      100g = 0.50 {tUI('abbrCupSingular')} (1/2 {tUI('abbrCupSingular')})
                    </strong>
                  </div>
                  <div>
                    150g = 0.75 {tUI('abbrCupSingular')} (3/4 {tUI('abbrCupSingular')})
                  </div>
                  <div>200g = 1.00 {tUI('abbrCupSingular')}</div>
                  <div>
                    250g = 1.25 {tUI('abbrCupPlural')} (1 1/4 {tUI('abbrCupPlural')})
                  </div>
                  <div>
                    300g = 1.50 {tUI('abbrCupPlural')} (1 1/2 {tUI('abbrCupPlural')})
                  </div>
                  <div>500g = 2.50 {tUI('abbrCupPlural')}</div>
                </div>
              </div>

              {/* Butter Table */}
              <div
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  padding: '12px',
                }}
              >
                <h4
                  style={{
                    margin: '0 0 8px 0',
                    fontSize: '0.85rem',
                    color: '#f59e0b',
                    fontWeight: 700,
                  }}
                >
                  {tUI('tableButterTitle')}
                </h4>
                <div style={{ fontSize: '0.8rem', lineHeight: 1.8, color: 'var(--text-main)' }}>
                  <div>
                    50g = 0.22 {tUI('abbrCupSingular')} ({tUI('approxLabel')} 3.5 {tUI('abbrTbsp')})
                  </div>
                  <div>
                    <strong>
                      100g = 0.44 {tUI('abbrCupSingular')} (7 {tUI('abbrTbsp')})
                    </strong>
                  </div>
                  <div>
                    <strong>
                      113.4g = 0.50 {tUI('abbrCupSingular')} (1 {tUI('butterSticks')})
                    </strong>
                  </div>
                  <div>
                    150g = 0.66 {tUI('abbrCupSingular')} ({tUI('approxLabel')} 2/3{' '}
                    {tUI('abbrCupSingular')})
                  </div>
                  <div>
                    200g = 0.88 {tUI('abbrCupSingular')} (14 {tUI('abbrTbsp')})
                  </div>
                  <div>
                    <strong>
                      227g = 1.00 {tUI('abbrCupSingular')} (2 {tUI('butterSticks')} / 16{' '}
                      {tUI('abbrTbsp')})
                    </strong>
                  </div>
                </div>
              </div>

              {/* Pasta, Rice & Cheese Table */}
              <div
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  padding: '12px',
                }}
              >
                <h4
                  style={{
                    margin: '0 0 8px 0',
                    fontSize: '0.85rem',
                    color: '#ec4899',
                    fontWeight: 700,
                  }}
                >
                  {tUI('tablePastaRiceTitle')}
                </h4>
                <div style={{ fontSize: '0.8rem', lineHeight: 1.8, color: 'var(--text-main)' }}>
                  <div>
                    <strong>100g {tUI('presetPasta')}</strong> = 1.00 {tUI('abbrCupSingular')} (
                    {tUI('approxLabel')})
                  </div>
                  <div>
                    <strong>200g {tUI('presetRice')}</strong> = 1.08 {tUI('abbrCupPlural')}
                  </div>
                  <div>
                    <strong>100g {tUI('presetCheese')}</strong> = 0.88 {tUI('abbrCupSingular')}
                  </div>
                  <div>
                    <strong>
                      100g{' '}
                      {
                        getIngredientLocalized(
                          INGREDIENTS.find((i) => i.id === 'rolled-oats') || INGREDIENTS[0],
                          locale
                        ).name
                      }
                    </strong>{' '}
                    = 1.12 {tUI('abbrCupPlural')}
                  </div>
                  <div>
                    <strong>
                      100g{' '}
                      {
                        getIngredientLocalized(
                          INGREDIENTS.find((i) => i.id === 'honey') || INGREDIENTS[0],
                          locale
                        ).name
                      }
                    </strong>{' '}
                    = 0.29 {tUI('abbrCupSingular')}
                  </div>
                  <div>
                    <strong>
                      100g{' '}
                      {
                        getIngredientLocalized(
                          INGREDIENTS.find((i) => i.id === 'cocoa-powder') || INGREDIENTS[0],
                          locale
                        ).name
                      }
                    </strong>{' '}
                    = 1.19 {tUI('abbrCupPlural')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SEO Structured Content */}
        <ToolSeoContent
          includeBreadcrumb
          toolSlug="grams-to-cups-converter"
          toolName={tUI('title')}
          description={tUI('subtitle')}
          customAbout={tUI('aboutText')}
          customFeatures={[tUI('feature1'), tUI('feature2'), tUI('feature3'), tUI('feature4')]}
          customSteps={[
            { title: tUI('step1Title'), body: tUI('step1Body') },
            { title: tUI('step2Title'), body: tUI('step2Body') },
            { title: tUI('step3Title'), body: tUI('step3Body') },
          ]}
          customFaqs={[
            { q: tUI('faq1Q'), a: tUI('faq1A') },
            { q: tUI('faq2Q'), a: tUI('faq2A') },
            { q: tUI('faq3Q'), a: tUI('faq3A') },
            { q: tUI('faq4Q'), a: tUI('faq4A') },
            { q: tUI('faq5Q'), a: tUI('faq5A') },
          ]}
        />
      </div>
    </GlobalContainer>
  );
}
