import React, { useState, useMemo } from 'react';
import { 
  X, 
  Sparkles, 
  Link, 
  Search, 
  Check, 
  AlertTriangle, 
  ArrowRight,
  TrendingUp,
  Package,
  Layers,
  CheckCircle2,
  HelpCircle
} from 'lucide-react';
import { ItemPriceComparison } from '../../types/itemPriceTypes';
import { formatUGX } from '../../utils/salesPurchaseEngine';
import { calculateItemSimilarity } from '../../utils/fuzzyItemMatcher';

interface QuickMatchItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetItem: ItemPriceComparison | null;
  allComparisons: ItemPriceComparison[];
  onConfirmMatch: (purchaseName: string, salesName: string) => void;
}

export const QuickMatchItemModal: React.FC<QuickMatchItemModalProps> = ({
  isOpen,
  onClose,
  targetItem,
  allComparisons,
  onConfirmMatch
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>('');

  // Is target item a Purchase (needs Sales match) or a Sale (needs Purchase match)?
  const isTargetPurchase = targetItem 
    ? (targetItem.purchaseCount > 0 && targetItem.salesCount === 0) || (targetItem.avgPurchaseUnitPrice > 0 && targetItem.avgSalesUnitPrice === 0)
    : false;

  // Candidate pool: Opposite items from allComparisons
  const candidatePool = useMemo(() => {
    if (!targetItem) return [];
    return allComparisons.filter(c => {
      if (c.itemName === targetItem.itemName) return false;
      if (isTargetPurchase) {
        // We need items that have sales records
        return c.salesCount > 0;
      } else {
        // Target is sales; we need items that have purchase records
        return c.purchaseCount > 0;
      }
    });
  }, [allComparisons, isTargetPurchase, targetItem]);

  // Target item names
  const targetDesc = targetItem
    ? (isTargetPurchase
        ? (targetItem.sellerDescription || (targetItem.allSellerDescriptions && targetItem.allSellerDescriptions[0]) || targetItem.itemName)
        : (targetItem.taxpayerDescription || (targetItem.allTaxpayerDescriptions && targetItem.allTaxpayerDescriptions[0]) || targetItem.itemName))
    : '';

  const targetUnitPrice = targetItem
    ? (isTargetPurchase ? targetItem.avgPurchaseUnitPrice : targetItem.avgSalesUnitPrice)
    : 0;

  const targetQty = targetItem
    ? (isTargetPurchase ? targetItem.totalPurchaseQty : targetItem.totalSalesQty)
    : 0;

  // Ranked candidates with similarity score
  const rankedCandidates = useMemo(() => {
    if (!targetItem) return [];
    return candidatePool.map((cand, idx) => {
      const candDesc = isTargetPurchase
        ? (cand.taxpayerDescription || (cand.allTaxpayerDescriptions && cand.allTaxpayerDescriptions[0]) || cand.itemName)
        : (cand.sellerDescription || (cand.allSellerDescriptions && cand.allSellerDescriptions[0]) || cand.itemName);

      const purchaseDesc = isTargetPurchase ? targetDesc : candDesc;
      const salesDesc = isTargetPurchase ? candDesc : targetDesc;

      const sim = calculateItemSimilarity(purchaseDesc, salesDesc);

      const candPrice = isTargetPurchase
        ? cand.avgSalesUnitPrice
        : cand.avgPurchaseUnitPrice;

      const candQty = isTargetPurchase
        ? cand.totalSalesQty
        : cand.totalPurchaseQty;

      const candidateId = `cand-${idx}-${cand.itemName}`;

      return {
        id: candidateId,
        item: cand,
        description: candDesc,
        price: candPrice,
        qty: candQty,
        category: cand.goodsCategory,
        simScore: sim.score,
        matchedTokens: sim.matchedTokens,
        specMatch: sim.specMatch,
        explanation: sim.reasons.join(' • '),
        isAlreadyMatched: cand.purchaseCount > 0 && cand.salesCount > 0
      };
    }).sort((a, b) => {
      // Prioritize higher similarity score, then volume
      return b.simScore - a.simScore;
    });
  }, [candidatePool, isTargetPurchase, targetDesc, targetItem]);

  // Filter candidates by search
  const filteredCandidates = useMemo(() => {
    if (!searchQuery.trim()) return rankedCandidates;
    const q = searchQuery.toLowerCase();
    return rankedCandidates.filter(c => 
      c.description.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      c.matchedTokens.some(t => t.toLowerCase().includes(q))
    );
  }, [rankedCandidates, searchQuery]);

  // Top suggestions (score >= 25% or top 3)
  const topSuggestions = useMemo(() => {
    return rankedCandidates.filter(c => c.simScore >= 30).slice(0, 3);
  }, [rankedCandidates]);

  // Currently selected candidate
  const selectedCandidate = useMemo(() => {
    if (!selectedCandidateId) return null;
    return rankedCandidates.find(c => c.id === selectedCandidateId) || null;
  }, [rankedCandidates, selectedCandidateId]);

  // Computed preview metrics when candidate is selected
  const previewMetrics = useMemo(() => {
    if (!selectedCandidate) return null;

    const pCost = isTargetPurchase ? targetUnitPrice : selectedCandidate.price;
    const sPrice = isTargetPurchase ? selectedCandidate.price : targetUnitPrice;

    const diff = sPrice - pCost;
    const margin = sPrice > 0 ? ((sPrice - pCost) / sPrice) * 100 : 0;
    const markup = pCost > 0 ? ((sPrice - pCost) / pCost) * 100 : 0;
    const isBelowCost = sPrice < pCost;

    return {
      pCost,
      sPrice,
      diff,
      margin,
      markup,
      isBelowCost
    };
  }, [selectedCandidate, isTargetPurchase, targetUnitPrice]);

  // Early return only after all hooks are evaluated
  if (!isOpen || !targetItem) return null;

  // Handle submit match
  const handleConfirm = () => {
    if (!selectedCandidate || !targetItem) return;

    // Use the exact resolved item descriptions displayed on the UI
    const targetText = (targetDesc || targetItem.itemName || '').trim();
    const candText = (selectedCandidate.description || selectedCandidate.item.itemName || '').trim();

    const purchaseName = isTargetPurchase ? targetText : candText;
    const salesName = isTargetPurchase ? candText : targetText;

    onConfirmMatch(purchaseName, salesName);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* MODAL HEADER */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-600/30 border border-purple-400/40 flex items-center justify-center text-purple-300">
              <Link className="w-5 h-5 text-purple-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-tight">
                  Match Unmatched Item
                </h2>
                <span className="text-[10px] uppercase font-bold bg-purple-500/30 text-purple-200 px-2 py-0.5 rounded-full border border-purple-400/30">
                  User Pairing
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Link this {isTargetPurchase ? 'purchase (supplier cost)' : 'sales (taxpayer)'} item to an item in your records that you know it relates to.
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

        {/* TARGET ITEM SHOWCASE CARD */}
        <div className="bg-slate-50 border-b border-slate-200 p-4 shrink-0">
          <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
              <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase flex items-center gap-1 ${
                isTargetPurchase
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-blue-100 text-blue-800 border border-blue-200'
              }`}>
                <Package className="w-3 h-3" />
                <span>{isTargetPurchase ? 'Purchased Item (Supplier Description)' : 'Sold Item (Taxpayer Description)'}</span>
              </span>

              <span className="text-slate-500 text-[11px] font-medium">
                Category: <strong>{targetItem.goodsCategory}</strong>
              </span>
            </div>

            <div className="text-sm font-bold text-slate-900 leading-snug">
              {targetDesc}
            </div>

            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 text-slate-600 font-mono">
              <span>
                {isTargetPurchase ? 'Purchase Unit Cost:' : 'Selling Unit Price:'}{' '}
                <strong className={isTargetPurchase ? 'text-emerald-900 text-sm' : 'text-blue-900 text-sm'}>
                  {formatUGX(targetUnitPrice)}
                </strong>
              </span>
              <span>
                Quantity: <strong>{targetQty.toLocaleString()} units</strong>
              </span>
            </div>
          </div>
        </div>

        {/* MODAL MAIN CONTENT */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          
          {/* PROMPT & SEARCH TOOLBAR */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-800 block">
              Select the {isTargetPurchase ? 'Sales (Selling Price)' : 'Purchase (Cost)'} item it relates to:
            </label>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder={`Search ${candidatePool.length} available ${isTargetPurchase ? 'sales' : 'purchase'} items...`}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-purple-500 focus:outline-hidden"
              />
            </div>
          </div>

          {/* SMART SUGGESTIONS (IF ANY CANDIDATES HAVE PARTIAL SIMILARITY) */}
          {!searchQuery && topSuggestions.length > 0 && (
            <div className="bg-purple-50/70 border border-purple-200 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-purple-950">
                <Sparkles className="w-3.5 h-3.5 text-purple-700" />
                <span>Smart Match Suggestions (Based on keyword & size similarity)</span>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {topSuggestions.map((sug) => {
                  const isSelected = selectedCandidateId === sug.id;
                  return (
                    <div
                      key={sug.id}
                      onClick={() => setSelectedCandidateId(sug.id)}
                      className={`p-3 rounded-lg border transition-all cursor-pointer flex items-center justify-between gap-3 text-xs ${
                        isSelected
                          ? 'bg-purple-100/80 border-purple-500 shadow-2xs ring-1 ring-purple-500'
                          : 'bg-white hover:bg-purple-50/50 border-purple-200'
                      }`}
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <strong className="text-slate-900 truncate">{sug.description}</strong>
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                            {sug.simScore}% Match
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-slate-500 font-mono">
                          <span>Price: <strong className="text-slate-800">{formatUGX(sug.price)}</strong></span>
                          <span>Qty: {sug.qty.toLocaleString()}</span>
                          {sug.matchedTokens.length > 0 && (
                            <span className="text-[10px] text-purple-700 font-sans truncate">
                              Shared: {sug.matchedTokens.join(', ')}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCandidateId(sug.id);
                        }}
                        className={`px-3 py-1 rounded-md text-xs font-semibold shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-purple-700 text-white'
                            : 'bg-purple-50 text-purple-800 hover:bg-purple-200 border border-purple-200'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Select'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ALL CANDIDATE ITEMS LIST */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              All Available {isTargetPurchase ? 'Sales' : 'Purchase'} Invoices ({filteredCandidates.length})
            </span>

            {filteredCandidates.length === 0 ? (
              <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-500 text-xs">
                No items match your search. Try a different keyword or clear the search query.
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-white">
                {filteredCandidates.map((cand) => {
                  const isSelected = selectedCandidateId === cand.id;
                  return (
                    <div
                      key={cand.id}
                      onClick={() => setSelectedCandidateId(cand.id)}
                      className={`p-2.5 flex items-center justify-between gap-3 text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-purple-50 font-medium'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <input
                          type="radio"
                          name="candidateRadio"
                          checked={isSelected}
                          onChange={() => setSelectedCandidateId(cand.id)}
                          className="text-purple-600 focus:ring-purple-500 cursor-pointer"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="truncate font-semibold text-slate-900" title={cand.description}>
                            {cand.description}
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-2">
                            <span>{cand.category}</span>
                            <span>•</span>
                            <span className="font-mono">{formatUGX(cand.price)}</span>
                            <span>•</span>
                            <span>{cand.qty.toLocaleString()} units</span>
                          </div>
                        </div>
                      </div>

                      {cand.simScore > 0 && (
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-bold shrink-0 ${
                          cand.simScore >= 60 
                            ? 'bg-purple-100 text-purple-900' 
                            : 'bg-slate-100 text-slate-600'
                        }`}>
                          {cand.simScore}%
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* LIVE MARGIN & SPREAD PREVIEW CARD (WHEN AN ITEM IS SELECTED) */}
          {previewMetrics && selectedCandidate && (
            <div className="bg-emerald-50/70 border border-emerald-300 rounded-xl p-4 space-y-3 animate-in fade-in duration-150">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>Preview of Linked Price & Commercial Margin</span>
                </span>
                <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                  previewMetrics.isBelowCost
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {previewMetrics.isBelowCost ? '🚨 Selling Below Cost' : '✅ Positive Margin'}
                </span>
              </div>

              {/* Side-by-Side Comparison */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Purchase Cost</span>
                  <div className="font-bold text-emerald-950 font-mono text-sm mt-0.5">
                    {formatUGX(previewMetrics.pCost)}
                  </div>
                  <span className="text-[10px] text-slate-400 truncate block">
                    {isTargetPurchase ? targetDesc : selectedCandidate.description}
                  </span>
                </div>

                <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Selling Price</span>
                  <div className="font-bold text-blue-950 font-mono text-sm mt-0.5">
                    {formatUGX(previewMetrics.sPrice)}
                  </div>
                  <span className="text-[10px] text-slate-400 truncate block">
                    {isTargetPurchase ? selectedCandidate.description : targetDesc}
                  </span>
                </div>
              </div>

              {/* Spread & Margin row */}
              <div className="flex items-center justify-between text-xs font-mono pt-1 border-t border-emerald-200">
                <div>
                  <span className="text-slate-500 font-sans">Price Spread: </span>
                  <strong className={previewMetrics.isBelowCost ? 'text-rose-700' : 'text-emerald-800'}>
                    {previewMetrics.diff >= 0 ? '+' : ''}{formatUGX(previewMetrics.diff)}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-500 font-sans">Gross Margin: </span>
                  <strong className={previewMetrics.isBelowCost ? 'text-rose-700' : 'text-emerald-800'}>
                    {previewMetrics.margin >= 0 ? '+' : ''}{previewMetrics.margin.toFixed(1)}%
                  </strong>
                </div>

                <div>
                  <span className="text-slate-500 font-sans">Markup: </span>
                  <strong className="text-slate-700">
                    {previewMetrics.markup >= 0 ? '+' : ''}{previewMetrics.markup.toFixed(1)}%
                  </strong>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* MODAL FOOTER */}
        <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-200 flex items-center justify-between text-xs shrink-0">
          <span className="text-slate-500 flex items-center gap-1">
            <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
            <span>Matching updates all monthly calculations and schedules.</span>
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              onClick={handleConfirm}
              disabled={!selectedCandidate}
              className={`px-4 py-1.5 rounded-lg font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer ${
                selectedCandidate
                  ? 'bg-purple-700 hover:bg-purple-800 text-white'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Link className="w-3.5 h-3.5" />
              <span>Confirm & Link Match</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
