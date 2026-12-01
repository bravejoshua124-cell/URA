/**
 * Fuzzy Item Matching Utility for URA EFRIS Purchases & Sales Invoices
 * 
 * In EFRIS reconciliation, the supplier (seller) invoice description often differs 
 * from the taxpayer's sales invoice description (e.g. abbreviations, brand prefixes,
 * word order differences, or packaging variations).
 * 
 * This engine standardizes commodity terminology, checks numerical specifications
 * (e.g. 50kg, 20L, 12mm), and computes multi-token similarity scores (Jaccard, Overlap, 
 * Levenshtein) to identify matches and compute commercial trading margins.
 */

import { EfrisRawLineItem } from '../types/itemPriceTypes';

export interface FuzzyMatchResultItem {
  canonicalName: string;
  goodsCategory: string;
  matchType: 'EXACT' | 'FUZZY' | 'MANUAL' | 'UNMATCHED';
  similarityScore: number; // 0 to 100
  matchedTokens: string[];
  specMatch: boolean | null; // true if units/sizes match, false if conflict, null if no spec
  sellerDescription: string;
  taxpayerDescription: string;
  allSellerDescriptions: string[];
  allTaxpayerDescriptions: string[];
  purchases: EfrisRawLineItem[];
  sales: EfrisRawLineItem[];
  explanation: string;
}

export interface FuzzyCandidatePair {
  purchaseKey: string;
  salesKey: string;
  purchaseName: string;
  salesName: string;
  score: number;
  matchedTokens: string[];
  specMatch: boolean | null;
  explanation: string;
}

// Noise / filler tokens that add little semantic distinguishing value
const FILLER_TOKENS = new Set([
  'ltd', 'limited', 'co', 'company', 'plc', 'corp', 'corporation',
  'brand', 'pure', 'original', 'genuine', 'super', 'plus', 'premium',
  'standard', 'quality', 'grade', 'works', 'uganda', 'general',
  'and', 'or', 'the', 'for', 'with', 'in', 'of', 'by', 'at', 'per', 'to',
  'item', 'goods', 'product', 'products', 'merchandise', 'commercial'
]);

// Commodity synonym clusters common in Ugandan trade & EFRIS invoices
const SYNONYM_GROUPS: Set<string>[] = [
  new Set(['diesel', 'ago', 'gasoil', 'fuel']),
  new Set(['petrol', 'pms', 'gasoline', 'super']),
  new Set(['sugar', 'cane', 'whitesugar', 'canesugar']),
  new Set(['cement', 'cemii', 'cem2', 'pozzolana', 'portland']),
  new Set(['oil', 'cookingoil', 'vegetableoil', 'edibleoil', 'edible', 'vegetable', 'cooking']),
  new Set(['sheets', 'ironsheets', 'roofingsheets', 'corrugated', 'galvanised', 'galvanized']),
  new Set(['steel', 'rebars', 'rebar', 'deformed', 'bars', 'reinforcement']),
  new Set(['flour', 'maize', 'posho', 'corn']),
];

function areTokensSynonymous(t1: string, t2: string): boolean {
  if (t1 === t2) return true;
  for (const group of SYNONYM_GROUPS) {
    if (group.has(t1) && group.has(t2)) return true;
  }
  return false;
}

/**
 * Standardizes common units, measurements, and packaging terms
 */
export function standardizeUnits(text: string): string {
  if (!text) return '';
  return text
    // Replace punctuation with spaces except decimals inside numbers
    .replace(/[^\w\s.-]/g, ' ')
    // Normalize weights
    .replace(/(\d+(?:\.\d+)?)\s*(?:kgs|kg|kilograms?|kilo)\b/gi, '$1kg')
    // Normalize volumes
    .replace(/(\d+(?:\.\d+)?)\s*(?:litres?|liters?|ltrs?|ltr|lt|l)\b/gi, '$1l')
    // Normalize dimensions
    .replace(/(\d+(?:\.\d+)?)\s*(?:millimetres?|millimeters?|mm)\b/gi, '$1mm')
    .replace(/(\d+(?:\.\d+)?)\s*(?:metres?|meters?|mtrs?|mtr|m)\b/gi, '$1m')
    // Normalize gauges
    .replace(/(?:gauge|g)\s*(\d+)\b/gi, '$1g')
    .replace(/(\d+)\s*(?:gauge|g)\b/gi, '$1g')
    // Normalize packaging
    .replace(/\b(?:bags?|sacks?)\b/gi, 'bag')
    .replace(/\b(?:jerry\s*cans?|jerrycans?|jerricans?)\b/gi, 'jerrycan')
    .replace(/\b(?:cartons?|ctns?)\b/gi, 'ctn')
    .replace(/\b(?:boxes?|bx)\b/gi, 'box')
    .replace(/\b(?:pieces?|pcs|pc)\b/gi, 'pc')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts numerical specifications like 50kg, 20l, 12mm, 28g, 3m
 */
export function extractSpecifications(text: string): string[] {
  const normalized = standardizeUnits(text.toLowerCase());
  const specRegex = /\b(\d+(?:\.\d+)?(?:kg|l|mm|m|g|pc|ctn|box))\b/gi;
  const matches: string[] = [];
  let m;
  while ((m = specRegex.exec(normalized)) !== null) {
    matches.push(m[1].toLowerCase());
  }
  return Array.from(new Set(matches));
}

/**
 * Tokenizes text into cleaned semantic tokens and extracted specifications
 */
export function tokenizeItem(text: string): {
  tokens: string[];
  specs: string[];
  cleanText: string;
} {
  const standardized = standardizeUnits(text.toLowerCase());
  const specs = extractSpecifications(standardized);
  
  // Split into tokens
  const rawTokens = standardized
    .replace(/[^a-z0-9]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 1);

  // Filter out filler words, but keep specs and words > 2 chars
  const tokens = rawTokens.filter(t => {
    if (specs.includes(t)) return true;
    if (FILLER_TOKENS.has(t)) return false;
    return t.length >= 2;
  });

  return {
    tokens: Array.from(new Set(tokens)),
    specs,
    cleanText: standardized
  };
}

/**
 * Computes Levenshtein edit distance between two strings
 */
export function levenshteinDistance(s1: string, s2: string): number {
  if (s1 === s2) return 0;
  if (s1.length === 0) return s2.length;
  if (s2.length === 0) return s1.length;

  const m = s1.length;
  const n = s2.length;
  const dp: number[][] = [];

  for (let i = 0; i <= m; i++) {
    dp[i] = [i];
  }
  for (let j = 0; j <= n; j++) {
    dp[0][j] = j;
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,      // deletion
        dp[i][j - 1] + 1,      // insertion
        dp[i - 1][j - 1] + cost // substitution
      );
    }
  }

  return dp[m][n];
}

/**
 * String similarity using Bigram (Dice) Coefficient
 */
export function bigramSimilarity(str1: string, str2: string): number {
  const s1 = str1.toLowerCase().replace(/[^a-z0-9]/g, '');
  const s2 = str2.toLowerCase().replace(/[^a-z0-9]/g, '');

  if (s1 === s2) return 1.0;
  if (s1.length < 2 || s2.length < 2) return 0.0;

  const getBigrams = (str: string) => {
    const bigrams = new Map<string, number>();
    for (let i = 0; i < str.length - 1; i++) {
      const bg = str.slice(i, i + 2);
      bigrams.set(bg, (bigrams.get(bg) || 0) + 1);
    }
    return bigrams;
  };

  const bg1 = getBigrams(s1);
  const bg2 = getBigrams(s2);

  let intersection = 0;
  bg1.forEach((count1, bg) => {
    const count2 = bg2.get(bg) || 0;
    intersection += Math.min(count1, count2);
  });

  const total = (s1.length - 1) + (s2.length - 1);
  return (2.0 * intersection) / total;
}

/**
 * Calculates similarity between two item descriptions (0 - 100)
 */
export function calculateItemSimilarity(
  sellerDesc: string,
  taxpayerDesc: string
): {
  score: number;
  matchedTokens: string[];
  specMatch: boolean | null;
  reasons: string[];
} {
  const sellerObj = tokenizeItem(sellerDesc);
  const taxpayerObj = tokenizeItem(taxpayerDesc);

  const reasons: string[] = [];

  // Check specifications (sizes / weights / dimensions)
  let specMatch: boolean | null = null;
  let specPenalty = 0;
  let specBonus = 0;

  if (sellerObj.specs.length > 0 && taxpayerObj.specs.length > 0) {
    const sharedSpecs = sellerObj.specs.filter(s => taxpayerObj.specs.includes(s));
    if (sharedSpecs.length > 0) {
      specMatch = true;
      specBonus = 12; // Boost confidence when dimensions/weights match
      reasons.push(`Matching specifications (${sharedSpecs.join(', ')})`);
    } else {
      // Conflicting specifications (e.g. 50kg vs 25kg, or 12mm vs 16mm)
      specMatch = false;
      specPenalty = 45; // Heavy penalty for size/unit mismatch
      reasons.push(`Conflicting sizes (${sellerObj.specs.join(',')} vs ${taxpayerObj.specs.join(',')})`);
    }
  }

  // Exact normalized match check
  if (sellerObj.cleanText === taxpayerObj.cleanText && sellerObj.cleanText.length > 0) {
    return {
      score: 100,
      matchedTokens: sellerObj.tokens,
      specMatch: specMatch !== false,
      reasons: ['Exact text description match']
    };
  }

  // Token matching (with typo tolerance)
  const matchedTokens: string[] = [];
  let tokenMatchesCount = 0;

  taxpayerObj.tokens.forEach(tToken => {
    // Exact token match
    if (sellerObj.tokens.includes(tToken)) {
      matchedTokens.push(tToken);
      tokenMatchesCount++;
      return;
    }

    // Commodity synonym match (e.g. ago / diesel, cane / sugar, cemii / cement)
    const synMatch = sellerObj.tokens.find(sToken => areTokensSynonymous(sToken, tToken));
    if (synMatch) {
      matchedTokens.push(`${tToken}≈${synMatch}`);
      tokenMatchesCount += 0.95;
      return;
    }

    // Fuzzy token match for typos (length >= 4, edit distance <= 1 or <= 2 for long words)
    const typoMatch = sellerObj.tokens.find(sToken => {
      if (Math.abs(sToken.length - tToken.length) > 2) return false;
      if (tToken.length >= 7 && levenshteinDistance(sToken, tToken) <= 2) return true;
      if (tToken.length >= 4 && levenshteinDistance(sToken, tToken) <= 1) return true;
      return false;
    });

    if (typoMatch) {
      matchedTokens.push(`${tToken}~${typoMatch}`);
      tokenMatchesCount += 0.85;
    }
  });

  const shorterCount = Math.min(sellerObj.tokens.length, taxpayerObj.tokens.length);
  const unionCount = new Set([...sellerObj.tokens, ...taxpayerObj.tokens]).size;

  if (shorterCount === 0 || unionCount === 0) {
    return { score: 0, matchedTokens: [], specMatch, reasons: ['Insufficient descriptive tokens'] };
  }

  // Overlap ratio: how much of the shorter phrase is covered by the longer phrase
  const overlapRatio = tokenMatchesCount / shorterCount;
  // Jaccard similarity: intersection over union
  const jaccardRatio = tokenMatchesCount / unionCount;
  // Bigram character similarity
  const bigramRatio = bigramSimilarity(sellerDesc, taxpayerDesc);

  // Weighted composite score (0 - 100)
  // Overlap is heavily weighted because supplier descriptions are often verbose/technical
  // while taxpayer descriptions are concise/abbreviated.
  let rawScore = (overlapRatio * 55) + (jaccardRatio * 25) + (bigramRatio * 20);

  // Apply spec adjustments
  rawScore = Math.max(0, Math.min(100, rawScore + specBonus - specPenalty));

  if (matchedTokens.length > 0) {
    reasons.push(`${matchedTokens.length} shared keyword(s): ${matchedTokens.slice(0, 4).join(', ')}`);
  }

  return {
    score: Math.round(rawScore),
    matchedTokens,
    specMatch,
    reasons
  };
}

/**
 * Groups raw line items by item description and separates into purchases and sales
 */
export interface RawItemGroup {
  key: string;
  itemName: string;
  goodsCategory: string;
  items: EfrisRawLineItem[];
}

export function groupItemsByType(lineItems: EfrisRawLineItem[]): {
  purchases: Map<string, RawItemGroup>;
  sales: Map<string, RawItemGroup>;
} {
  const purchases = new Map<string, RawItemGroup>();
  const sales = new Map<string, RawItemGroup>();

  lineItems.forEach(item => {
    const rawName = item.itemName ? item.itemName.trim() : 'Unknown Item';
    const key = standardizeUnits(rawName.toLowerCase());

    const targetMap = item.type === 'purchase' ? purchases : sales;
    let group = targetMap.get(key);
    if (!group) {
      group = {
        key,
        itemName: rawName,
        goodsCategory: item.goodsCategory || 'Commercial Goods',
        items: []
      };
      targetMap.set(key, group);
    }
    group.items.push(item);
  });

  return { purchases, sales };
}

/**
 * Primary matching algorithm:
 * Matches Purchases (Seller descriptions) against Sales (Taxpayer descriptions)
 * using exact matching, fuzzy similarity, and optional auditor manual overrides.
 */
export function matchPurchasesAndSales(
  lineItems: EfrisRawLineItem[],
  options: {
    fuzzyThreshold?: number; // Defaults to 70%
    manualPairs?: Record<string, string>; // purchaseKey -> salesKey
    unlinkedPairs?: Set<string>; // "purchaseKey||salesKey"
  } = {}
): FuzzyMatchResultItem[] {
  const threshold = options.fuzzyThreshold ?? 70;
  const manualPairs = options.manualPairs || {};
  const unlinkedPairs = options.unlinkedPairs || new Set<string>();

  const { purchases: purchaseMap, sales: salesMap } = groupItemsByType(lineItems);

  const matchedResults: FuzzyMatchResultItem[] = [];
  const usedSalesKeys = new Set<string>();
  const usedPurchaseKeys = new Set<string>();

  // Helper to check if a pair was manually unlinked
  const isPairUnlinked = (pKey: string, sKey: string, pName?: string, sName?: string) => {
    if (unlinkedPairs.has(`${pKey}||${sKey}`)) return true;
    if (pName && sName) {
      if (unlinkedPairs.has(`${pName}||${sName}`)) return true;
      const stdP = standardizeUnits(pName.toLowerCase());
      const stdS = standardizeUnits(sName.toLowerCase());
      if (unlinkedPairs.has(`${stdP}||${stdS}`)) return true;
    }
    return false;
  };

  // Helper to find a matching RawItemGroup from either purchaseMap or salesMap
  const findItemGroup = (
    query: string,
    groupMap: Map<string, RawItemGroup>
  ): RawItemGroup | undefined => {
    if (!query) return undefined;
    const trimmed = query.trim();
    const lower = trimmed.toLowerCase();
    const std = standardizeUnits(lower);

    // 1. Direct key match
    if (groupMap.has(std)) return groupMap.get(std);
    if (groupMap.has(lower)) return groupMap.get(lower);
    if (groupMap.has(trimmed)) return groupMap.get(trimmed);

    // 2. Exact match on itemName or any item's itemName in group
    for (const grp of groupMap.values()) {
      if (grp.itemName.toLowerCase() === lower || grp.key === std || grp.key === lower) {
        return grp;
      }
      const grpStd = standardizeUnits(grp.itemName.toLowerCase());
      if (grpStd === std) {
        return grp;
      }
      if (grp.items.some(i => {
        if (!i.itemName) return false;
        const iLower = i.itemName.trim().toLowerCase();
        return iLower === lower || standardizeUnits(iLower) === std;
      })) {
        return grp;
      }
    }

    // 3. Fallback similarity
    let bestScore = 0;
    let bestGrp: RawItemGroup | undefined = undefined;
    for (const grp of groupMap.values()) {
      const sim = calculateItemSimilarity(trimmed, grp.itemName);
      if (sim.score > bestScore && sim.score >= 25) {
        bestScore = sim.score;
        bestGrp = grp;
      }
    }
    return bestGrp;
  };

  // 1. Process Auditor / User Manual Overrides First
  Object.entries(manualPairs).forEach(([pKey, sKey]) => {
    // Try direction 1: pKey is purchase, sKey is sales
    let pGroup = findItemGroup(pKey, purchaseMap);
    let sGroup = findItemGroup(sKey, salesMap);

    // If either is missing, try direction 2: sKey is purchase, pKey is sales
    if (!pGroup || !sGroup) {
      const pAlt = findItemGroup(sKey, purchaseMap);
      const sAlt = findItemGroup(pKey, salesMap);
      if (pAlt && sAlt) {
        pGroup = pAlt;
        sGroup = sAlt;
      } else if (!pGroup && pAlt) {
        pGroup = pAlt;
      } else if (!sGroup && sAlt) {
        sGroup = sAlt;
      }
    }

    if (pGroup && sGroup) {
      if (usedPurchaseKeys.has(pGroup.key) || usedSalesKeys.has(sGroup.key)) {
        return;
      }

      usedPurchaseKeys.add(pGroup.key);
      usedPurchaseKeys.add(pGroup.itemName);
      usedPurchaseKeys.add(pKey);
      usedPurchaseKeys.add(sKey);
      usedPurchaseKeys.add(standardizeUnits(pGroup.itemName.toLowerCase()));
      pGroup.items.forEach(it => {
        if (it.itemName) {
          usedPurchaseKeys.add(it.itemName);
          usedPurchaseKeys.add(standardizeUnits(it.itemName.toLowerCase()));
        }
      });

      usedSalesKeys.add(sGroup.key);
      usedSalesKeys.add(sGroup.itemName);
      usedSalesKeys.add(sKey);
      usedSalesKeys.add(pKey);
      usedSalesKeys.add(standardizeUnits(sGroup.itemName.toLowerCase()));
      sGroup.items.forEach(it => {
        if (it.itemName) {
          usedSalesKeys.add(it.itemName);
          usedSalesKeys.add(standardizeUnits(it.itemName.toLowerCase()));
        }
      });

      const sim = calculateItemSimilarity(pGroup.itemName, sGroup.itemName);
      matchedResults.push({
        canonicalName: sGroup.itemName || pGroup.itemName,
        goodsCategory: sGroup.goodsCategory || pGroup.goodsCategory,
        matchType: 'MANUAL',
        similarityScore: Math.max(sim.score, 100),
        matchedTokens: sim.matchedTokens.length > 0 ? sim.matchedTokens : [pGroup.itemName, sGroup.itemName],
        specMatch: sim.specMatch,
        sellerDescription: pGroup.itemName,
        taxpayerDescription: sGroup.itemName,
        allSellerDescriptions: [pGroup.itemName],
        allTaxpayerDescriptions: [sGroup.itemName],
        purchases: pGroup.items,
        sales: sGroup.items,
        explanation: 'User manual match override'
      });
    }
  });

  // 2. Exact Normalized Matches
  purchaseMap.forEach((pGroup, pKey) => {
    if (usedPurchaseKeys.has(pKey)) return;

    const sGroup = salesMap.get(pKey);
    if (sGroup && !usedSalesKeys.has(pKey)) {
      if (isPairUnlinked(pKey, pKey, pGroup.itemName, sGroup.itemName)) return;

      usedPurchaseKeys.add(pKey);
      usedSalesKeys.add(pKey);

      matchedResults.push({
        canonicalName: sGroup.itemName || pGroup.itemName,
        goodsCategory: sGroup.goodsCategory || pGroup.goodsCategory,
        matchType: 'EXACT',
        similarityScore: 100,
        matchedTokens: tokenizeItem(sGroup.itemName).tokens,
        specMatch: true,
        sellerDescription: pGroup.itemName,
        taxpayerDescription: sGroup.itemName,
        allSellerDescriptions: [pGroup.itemName],
        allTaxpayerDescriptions: [sGroup.itemName],
        purchases: pGroup.items,
        sales: sGroup.items,
        explanation: 'Exact standardized description match'
      });
    }
  });

  // 3. Fuzzy Matching across remaining unmatched candidates
  const remainingPurchases = Array.from(purchaseMap.entries()).filter(([k]) => !usedPurchaseKeys.has(k));
  const remainingSales = Array.from(salesMap.entries()).filter(([k]) => !usedSalesKeys.has(k));

  // Compute pairwise similarity matrix
  const candidates: FuzzyCandidatePair[] = [];

  remainingPurchases.forEach(([pKey, pGroup]) => {
    remainingSales.forEach(([sKey, sGroup]) => {
      if (isPairUnlinked(pKey, sKey, pGroup.itemName, sGroup.itemName)) return;

      const sim = calculateItemSimilarity(pGroup.itemName, sGroup.itemName);
      if (sim.score >= threshold) {
        candidates.push({
          purchaseKey: pKey,
          salesKey: sKey,
          purchaseName: pGroup.itemName,
          salesName: sGroup.itemName,
          score: sim.score,
          matchedTokens: sim.matchedTokens,
          specMatch: sim.specMatch,
          explanation: sim.reasons.join(' • ')
        });
      }
    });
  });

  // Sort candidates by highest similarity score first (greedy stable matching)
  candidates.sort((a, b) => b.score - a.score);

  candidates.forEach(cand => {
    if (usedPurchaseKeys.has(cand.purchaseKey) || usedSalesKeys.has(cand.salesKey)) {
      return; // Already matched to a higher-scoring candidate
    }

    const pGroup = purchaseMap.get(cand.purchaseKey);
    const sGroup = salesMap.get(cand.salesKey);
    if (!pGroup || !sGroup) return;

    usedPurchaseKeys.add(cand.purchaseKey);
    usedSalesKeys.add(cand.salesKey);

    // Prefer taxpayer's description as canonical, or fallback to seller's
    const canonical = sGroup.itemName;

    matchedResults.push({
      canonicalName: canonical,
      goodsCategory: sGroup.goodsCategory || pGroup.goodsCategory,
      matchType: 'FUZZY',
      similarityScore: cand.score,
      matchedTokens: cand.matchedTokens,
      specMatch: cand.specMatch,
      sellerDescription: pGroup.itemName,
      taxpayerDescription: sGroup.itemName,
      allSellerDescriptions: [pGroup.itemName],
      allTaxpayerDescriptions: [sGroup.itemName],
      purchases: pGroup.items,
      sales: sGroup.items,
      explanation: cand.explanation
    });
  });

  // 4. Remaining Unmatched Purchases (In Stock Only)
  purchaseMap.forEach((pGroup, pKey) => {
    const stdName = standardizeUnits(pGroup.itemName.toLowerCase());
    const isUsed = usedPurchaseKeys.has(pKey) || 
      usedPurchaseKeys.has(pGroup.key) || 
      usedPurchaseKeys.has(pGroup.itemName) || 
      usedPurchaseKeys.has(stdName) ||
      pGroup.items.some(i => i.itemName && (usedPurchaseKeys.has(i.itemName) || usedPurchaseKeys.has(standardizeUnits(i.itemName.toLowerCase()))));

    if (!isUsed) {
      matchedResults.push({
        canonicalName: pGroup.itemName,
        goodsCategory: pGroup.goodsCategory,
        matchType: 'UNMATCHED',
        similarityScore: 0,
        matchedTokens: [],
        specMatch: null,
        sellerDescription: pGroup.itemName,
        taxpayerDescription: '',
        allSellerDescriptions: [pGroup.itemName],
        allTaxpayerDescriptions: [],
        purchases: pGroup.items,
        sales: [],
        explanation: 'Purchased without matching sales record found'
      });
    }
  });

  // 5. Remaining Unmatched Sales (Sold Only)
  salesMap.forEach((sGroup, sKey) => {
    const stdName = standardizeUnits(sGroup.itemName.toLowerCase());
    const isUsed = usedSalesKeys.has(sKey) || 
      usedSalesKeys.has(sGroup.key) || 
      usedSalesKeys.has(sGroup.itemName) || 
      usedSalesKeys.has(stdName) ||
      sGroup.items.some(i => i.itemName && (usedSalesKeys.has(i.itemName) || usedSalesKeys.has(standardizeUnits(i.itemName.toLowerCase()))));

    if (!isUsed) {
      matchedResults.push({
        canonicalName: sGroup.itemName,
        goodsCategory: sGroup.goodsCategory,
        matchType: 'UNMATCHED',
        similarityScore: 0,
        matchedTokens: [],
        specMatch: null,
        sellerDescription: '',
        taxpayerDescription: sGroup.itemName,
        allSellerDescriptions: [],
        allTaxpayerDescriptions: [sGroup.itemName],
        purchases: [],
        sales: sGroup.items,
        explanation: 'Sold without corresponding purchase invoice found'
      });
    }
  });

  return matchedResults;
}
