import React, { useState } from 'react';
import { 
  X, 
  Sparkles, 
  ArrowRight, 
  CheckCircle2, 
  Unlink, 
  Link, 
  Sliders, 
  AlertTriangle,
  Info,
  Check,
  Search,
  Package
} from 'lucide-react';
import { ItemPriceComparison } from '../../types/itemPriceTypes';
import { formatUGX } from '../../utils/salesPurchaseEngine';
import { calculateItemSimilarity } from '../../utils/fuzzyItemMatcher';

interface FuzzyMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  comparisons: ItemPriceComparison[];
  fuzzyThreshold: number;
  onThresholdChange: (threshold: number) => void;
  onManualPair: (purchaseName: string, salesName: string) => void;
  onUnlinkPair: (purchaseName: string, salesName: string) => void;
  onResetOverrides: () => void;
  hasManualOverrides: boolean;
}

export const FuzzyMatchModal: React.FC<FuzzyMatchModalProps> = ({
  isOpen,
  onClose,
  comparisons,
  fuzzyThreshold,
  onThresholdChange,
  onManualPair,
  onUnlinkPair,
  onResetOverrides,
  hasManualOverrides
}) => {
  const [activeTab, setActiveTab] = useState<'matched' | 'unmatched'>('matched');
  const [searchFilter, setSearchFilter] = useState('');
  const [selectedUnmatchedPurchase, setSelectedUnmatchedPurchase] = useState<string>('');
  const [selectedUnmatchedSale, setSelectedUnmatchedSale] = useState<string>('');

  if (!isOpen) return null;

  // Filter matched comparisons (FUZZY, EXACT, MANUAL)
  const matchedPairs = comparisons.filter(c => 
    c.purchaseCount > 0 && c.salesCount > 0
  );

  // Unmatched purchase items (in stock only)
  const unmatchedPurchases = comparisons.filter(c => 
    c.purchaseCount > 0 && c.salesCount === 0
  );

  // Unmatched sales items (sold only)
  const unmatchedSales = comparisons.filter(c => 
    c.purchaseCount === 0 && c.salesCount > 0
  );

  // Filtered matched pairs by search
  const filteredMatched = matchedPairs.filter(p => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      p.itemName.toLowerCase().includes(q) ||
      (p.sellerDescription && p.sellerDescription.toLowerCase().includes(q)) ||
      (p.taxpayerDescription && p.taxpayerDescription.toLowerCase().includes(q)) ||
      p.goodsCategory.toLowerCase().includes(q)
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* MODAL HEADER */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-600/30 border border-purple-400/40 flex items-center justify-center text-purple-300">
              <Sparkles className="w-5 h-5 text-purple-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-tight">
                  Intelligent Item Description Fuzzy Matching
                </h2>
                <span className="text-[10px] uppercase font-bold bg-purple-500/30 text-purple-200 px-2 py-0.5 rounded-full border border-purple-400/30">
                  EFRIS Reconciliation
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Automatically matches differing Seller (supplier) invoice descriptions with Taxpayer (sales) descriptions to compute trading margins.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* CONTROLS & THRESHOLD TOOLBAR */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-3 flex flex-wrap items-center justify-between gap-4 shrink-0 text-xs">
          
          {/* Threshold Sensitivity Control */}
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-bold text-slate-700 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-purple-600" />
              <span>Similarity Sensitivity:</span>
            </span>

            <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 shadow-2xs">
              {[
                { label: 'Relaxed (65%)', val: 65, desc: 'Catches broader description variations' },
                { label: 'Balanced (75%)', val: 75, desc: 'Recommended standard for commodities' },
                { label: 'Strict (85%)', val: 85, desc: 'High keyword & specification overlap' },
                { label: 'Exact (100%)', val: 100, desc: 'Word-for-word identity only' }
              ].map(opt => (
                <button
                  key={opt.val}
                  onClick={() => onThresholdChange(opt.val)}
                  title={opt.desc}
                  className={`px-2.5 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
                    fuzzyThreshold === opt.val
                      ? 'bg-purple-700 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <span className="text-[11px] text-slate-500 font-mono">
              Current: &ge; {fuzzyThreshold}% similarity
            </span>
          </div>

          {/* Manual Overrides Reset if active */}
          {hasManualOverrides && (
            <button
              onClick={onResetOverrides}
              className="text-xs text-rose-700 hover:text-rose-800 font-semibold underline cursor-pointer"
            >
              Reset Manual Pairings
            </button>
          )}

        </div>

        {/* TAB NAVIGATION */}
        <div className="bg-white border-b border-slate-200 px-6 pt-3 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('matched')}
              className={`pb-2.5 px-3 text-xs font-bold border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
                activeTab === 'matched'
                  ? 'border-purple-600 text-purple-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 text-purple-600" />
              <span>Matched Pairs ({matchedPairs.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('unmatched')}
              className={`pb-2.5 px-3 text-xs font-bold border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
                activeTab === 'unmatched'
                  ? 'border-purple-600 text-purple-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Unlink className="w-4 h-4 text-amber-600" />
              <span>Unmatched Items ({unmatchedPurchases.length + unmatchedSales.length})</span>
            </button>
          </div>

          {activeTab === 'matched' && (
            <div className="relative mb-2">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                placeholder="Filter matched items..."
                value={searchFilter}
                onChange={e => setSearchFilter(e.target.value)}
                className="pl-8 pr-3 py-1 border border-slate-300 rounded-lg text-xs w-48 sm:w-60 focus:ring-1 focus:ring-purple-500 focus:outline-hidden"
              />
            </div>
          )}
        </div>

        {/* MODAL MAIN CONTENT */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          
          {/* TAB 1: MATCHED PAIRS */}
          {activeTab === 'matched' && (
            <div className="space-y-3">
              {filteredMatched.length === 0 ? (
                <div className="text-center py-12 text-slate-500 space-y-2">
                  <Package className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="font-semibold text-slate-700">No Matched Items Found</p>
                  <p className="text-xs text-slate-400">
                    Try relaxing the similarity threshold above (e.g. 65%) or link items manually in the Unmatched tab.
                  </p>
                </div>
              ) : (
                filteredMatched.map((pair, idx) => {
                  const score = pair.similarityScore ?? 100;
                  const isFuzzy = pair.matchType === 'FUZZY';
                  const isManual = pair.matchType === 'MANUAL';
                  const sellerName = pair.sellerDescription || pair.itemName;
                  const taxpayerName = pair.taxpayerDescription || pair.itemName;
                  const margin = pair.marginPercentage;
                  const isBelow = pair.isSellingBelowCost;

                  return (
                    <div
                      key={idx}
                      className="bg-slate-50 hover:bg-slate-100/70 border border-slate-200 rounded-xl p-4 transition-all space-y-3"
                    >
                      {/* Top Row: Match Badge, Similarity %, Category */}
                      <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                        <div className="flex items-center gap-2">
                          {isManual ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-900 border border-purple-200">
                              <Link className="w-3 h-3 text-purple-600" />
                              Auditor Manual Link
                            </span>
                          ) : isFuzzy ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-900 border border-indigo-200">
                              <Sparkles className="w-3 h-3 text-indigo-600" />
                              Fuzzy Matched ({score}% Similarity)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Exact Match (100%)
                            </span>
                          )}

                          <span className="text-slate-500 font-medium">{pair.goodsCategory}</span>
                        </div>

                        {/* Unlink Action Button */}
                        <button
                          onClick={() => onUnlinkPair(sellerName, taxpayerName)}
                          className="text-[11px] font-semibold text-rose-700 hover:text-rose-800 hover:bg-rose-50 px-2 py-0.5 rounded transition-colors flex items-center gap-1 cursor-pointer"
                          title="Unlink this pair if these are different items"
                        >
                          <Unlink className="w-3 h-3" />
                          <span>Unlink Pair</span>
                        </button>
                      </div>

                      {/* Middle Row: Comparison Cards (Seller Description vs Taxpayer Description) */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {/* 1. Seller's Description (Purchase Invoice) */}
                        <div className="bg-white p-3 rounded-lg border border-emerald-200 space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                            Seller's Invoice Description (Purchase Cost)
                          </span>
                          <div className="font-bold text-slate-900 font-mono text-xs leading-snug">
                            {sellerName}
                          </div>
                          <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                            <span>Cost: <strong className="text-emerald-950 font-mono">{formatUGX(pair.avgPurchaseUnitPrice)}</strong></span>
                            <span>Bought: {pair.totalPurchaseQty.toLocaleString()} units</span>
                          </div>
                        </div>

                        {/* 2. Taxpayer's Description (Sales Invoice) */}
                        <div className="bg-white p-3 rounded-lg border border-blue-200 space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                            Taxpayer's Sales Description (Selling Price)
                          </span>
                          <div className="font-bold text-slate-900 font-mono text-xs leading-snug">
                            {taxpayerName}
                          </div>
                          <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                            <span>Price: <strong className="text-blue-950 font-mono">{formatUGX(pair.avgSalesUnitPrice)}</strong></span>
                            <span>Sold: {pair.totalSalesQty.toLocaleString()} units</span>
                          </div>
                        </div>
                      </div>

                      {/* Bottom Row: Commercial Margin & Matching Insight */}
                      <div className="bg-white/80 p-2.5 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                        
                        {/* Matching Explanation & Keywords */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] text-slate-500 font-semibold">Matched Tokens:</span>
                          {(pair.matchedTokens || []).map((t, tidx) => (
                            <span
                              key={tidx}
                              className="px-1.5 py-0.2 bg-purple-50 text-purple-800 border border-purple-200 rounded text-[10px] font-mono font-medium"
                            >
                              {t}
                            </span>
                          ))}
                          {pair.matchExplanation && (
                            <span className="text-[11px] text-slate-500 italic">
                              ({pair.matchExplanation})
                            </span>
                          )}
                        </div>

                        {/* Resulting Trading Margin */}
                        <div className="flex items-center gap-3 font-mono">
                          <span className="text-[11px] text-slate-500 font-sans">Trading Spread:</span>
                          <strong className={isBelow ? 'text-rose-700' : 'text-emerald-800'}>
                            {pair.priceDifferential >= 0 ? '+' : ''}{formatUGX(pair.priceDifferential)}
                          </strong>
                          <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            isBelow ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {margin >= 0 ? '+' : ''}{margin.toFixed(1)}% Margin
                          </span>
                        </div>

                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: UNMATCHED ITEMS & MANUAL PAIRING */}
          {activeTab === 'unmatched' && (
            <div className="space-y-6">
              
              {/* Guidance Banner */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-amber-950">
                <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <strong className="font-bold text-amber-900">
                    Manual Link Assistant for Unmatched Items
                  </strong>
                  <p className="text-amber-800 leading-relaxed">
                    Below are items that appeared only in Purchases (In Stock) or only in Sales (Sold Only). Select one Purchase description and one Sales description below to link them together as the same product.
                  </p>
                </div>
              </div>

              {/* Manual Linking Action Box */}
              <div className="bg-purple-50/70 border border-purple-200 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                  <Link className="w-4 h-4 text-purple-700" />
                  <span>Link an Unmatched Purchase to an Unmatched Sale</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {/* Select Purchase */}
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 block">
                      Select Purchase Item (Seller Description):
                    </label>
                    <select
                      value={selectedUnmatchedPurchase}
                      onChange={e => setSelectedUnmatchedPurchase(e.target.value)}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white text-xs font-medium focus:ring-2 focus:ring-purple-500 focus:outline-hidden"
                    >
                      <option value="">-- Choose from {unmatchedPurchases.length} Purchase items --</option>
                      {unmatchedPurchases.map((p, idx) => (
                        <option key={idx} value={p.sellerDescription || p.itemName}>
                          {p.sellerDescription || p.itemName} ({formatUGX(p.avgPurchaseUnitPrice)})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Select Sale */}
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 block">
                      Select Sales Item (Taxpayer Description):
                    </label>
                    <select
                      value={selectedUnmatchedSale}
                      onChange={e => setSelectedUnmatchedSale(e.target.value)}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white text-xs font-medium focus:ring-2 focus:ring-purple-500 focus:outline-hidden"
                    >
                      <option value="">-- Choose from {unmatchedSales.length} Sales items --</option>
                      {unmatchedSales.map((s, idx) => (
                        <option key={idx} value={s.taxpayerDescription || s.itemName}>
                          {s.taxpayerDescription || s.itemName} ({formatUGX(s.avgSalesUnitPrice)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Similarity Preview & Link Button */}
                {selectedUnmatchedPurchase && selectedUnmatchedSale && (() => {
                  const sim = calculateItemSimilarity(selectedUnmatchedPurchase, selectedUnmatchedSale);
                  return (
                    <div className="pt-2 flex items-center justify-between gap-3 border-t border-purple-200">
                      <div className="text-xs text-purple-900 font-semibold flex items-center gap-2">
                        <span>Calculated Similarity: <strong>{sim.score}%</strong></span>
                        {sim.matchedTokens.length > 0 && (
                          <span className="text-[11px] text-purple-700 font-normal">
                            (Shared: {sim.matchedTokens.join(', ')})
                          </span>
                        )}
                      </div>

                      <button
                        onClick={() => {
                          onManualPair(selectedUnmatchedPurchase, selectedUnmatchedSale);
                          setSelectedUnmatchedPurchase('');
                          setSelectedUnmatchedSale('');
                        }}
                        className="px-4 py-1.5 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <Check className="w-4 h-4" />
                        <span>Link These Two Descriptions</span>
                      </button>
                    </div>
                  );
                })()}

              </div>

              {/* Lists of Unmatched items side by side */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                
                {/* Column 1: Unmatched Purchases */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-200 font-bold text-slate-800">
                    <span className="flex items-center gap-1.5 text-emerald-800">
                      <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                      Purchased Items (No Sales Matched)
                    </span>
                    <span className="text-xs text-slate-500 font-mono">{unmatchedPurchases.length}</span>
                  </div>

                  {unmatchedPurchases.length === 0 ? (
                    <p className="text-slate-400 italic py-4 text-center">All purchase items matched!</p>
                  ) : (
                    unmatchedPurchases.map((p, idx) => {
                      const pName = p.sellerDescription || p.itemName;
                      const isSelected = selectedUnmatchedPurchase === pName;

                      // Find top candidate sale for smart 1-click suggestion
                      let topCand: { name: string; score: number } | null = null;
                      unmatchedSales.forEach(s => {
                        const sName = s.taxpayerDescription || s.itemName;
                        const sim = calculateItemSimilarity(pName, sName);
                        if (sim.score >= 25 && (!topCand || sim.score > topCand.score)) {
                          topCand = { name: sName, score: sim.score };
                        }
                      });

                      return (
                        <div
                          key={idx}
                          className={`bg-white p-3 rounded-lg border transition-all space-y-2 ${
                            isSelected
                              ? 'border-purple-500 shadow-2xs ring-1 ring-purple-400 bg-purple-50/20'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="font-semibold text-slate-900 leading-snug">{pName}</div>
                          <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                            <span>Cost: <strong className="text-emerald-950">{formatUGX(p.avgPurchaseUnitPrice)}</strong></span>
                            <span>Qty: {p.totalPurchaseQty.toLocaleString()}</span>
                          </div>

                          <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedUnmatchedPurchase(pName)}
                              className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                                isSelected
                                  ? 'bg-purple-700 text-white'
                                  : 'bg-slate-100 hover:bg-purple-100 text-slate-700 hover:text-purple-900'
                              }`}
                            >
                              <Link className="w-3 h-3" />
                              <span>{isSelected ? 'Selected' : 'Select to Match'}</span>
                            </button>

                            {topCand && (
                              <button
                                type="button"
                                onClick={() => {
                                  onManualPair(pName, topCand!.name);
                                }}
                                className="px-2 py-1 rounded text-[10px] font-bold bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 transition-colors cursor-pointer flex items-center gap-1 truncate max-w-[150px]"
                                title={`Quick Link with ${topCand.name} (${topCand.score}% similarity)`}
                              >
                                <Sparkles className="w-2.5 h-2.5 text-purple-600 shrink-0" />
                                <span className="truncate">Quick Link ({topCand.score}%)</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Column 2: Unmatched Sales */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-200 font-bold text-slate-800">
                    <span className="flex items-center gap-1.5 text-blue-800">
                      <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                      Sold Items (No Purchase Cost Matched)
                    </span>
                    <span className="text-xs text-slate-500 font-mono">{unmatchedSales.length}</span>
                  </div>

                  {unmatchedSales.length === 0 ? (
                    <p className="text-slate-400 italic py-4 text-center">All sales items matched!</p>
                  ) : (
                    unmatchedSales.map((s, idx) => {
                      const sName = s.taxpayerDescription || s.itemName;
                      const isSelected = selectedUnmatchedSale === sName;

                      // Find top candidate purchase for smart 1-click suggestion
                      let topCand: { name: string; score: number } | null = null;
                      unmatchedPurchases.forEach(p => {
                        const pName = p.sellerDescription || p.itemName;
                        const sim = calculateItemSimilarity(pName, sName);
                        if (sim.score >= 25 && (!topCand || sim.score > topCand.score)) {
                          topCand = { name: pName, score: sim.score };
                        }
                      });

                      return (
                        <div
                          key={idx}
                          className={`bg-white p-3 rounded-lg border transition-all space-y-2 ${
                            isSelected
                              ? 'border-purple-500 shadow-2xs ring-1 ring-purple-400 bg-purple-50/20'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="font-semibold text-slate-900 leading-snug">{sName}</div>
                          <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                            <span>Selling Price: <strong className="text-blue-950">{formatUGX(s.avgSalesUnitPrice)}</strong></span>
                            <span>Qty: {s.totalSalesQty.toLocaleString()}</span>
                          </div>

                          <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedUnmatchedSale(sName)}
                              className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                                isSelected
                                  ? 'bg-purple-700 text-white'
                                  : 'bg-slate-100 hover:bg-purple-100 text-slate-700 hover:text-purple-900'
                              }`}
                            >
                              <Link className="w-3 h-3" />
                              <span>{isSelected ? 'Selected' : 'Select to Match'}</span>
                            </button>

                            {topCand && (
                              <button
                                type="button"
                                onClick={() => {
                                  onManualPair(topCand!.name, sName);
                                }}
                                className="px-2 py-1 rounded text-[10px] font-bold bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 transition-colors cursor-pointer flex items-center gap-1 truncate max-w-[150px]"
                                title={`Quick Link with ${topCand.name} (${topCand.score}% similarity)`}
                              >
                                <Sparkles className="w-2.5 h-2.5 text-purple-600 shrink-0" />
                                <span className="truncate">Quick Link ({topCand.score}%)</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

              </div>

            </div>
          )}

        </div>

        {/* MODAL FOOTER */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex items-center justify-between text-xs shrink-0">
          <span className="text-slate-500">
            Fuzzy matching uses token overlap, unit normalization, and Levenshtein distance.
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
