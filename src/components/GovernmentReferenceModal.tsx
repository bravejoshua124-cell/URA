import React, { useState } from 'react';
import { 
  X, 
  Landmark, 
  Plus, 
  Search, 
  CheckCircle, 
  GraduationCap, 
  Stethoscope, 
  MapPin, 
  Building2, 
  FileText 
} from 'lucide-react';
import { APPROVED_GOVERNMENT_ENTITIES, GovernmentEntityRule, GovernmentCategory } from '../data/governmentEntities';

interface GovernmentReferenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  customList: { name: string; tin?: string }[];
  onAddCustomEntity: (name: string, tin?: string) => void;
}

export const GovernmentReferenceModal: React.FC<GovernmentReferenceModalProps> = ({
  isOpen,
  onClose,
  customList,
  onAddCustomEntity
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [newEntityName, setNewEntityName] = useState('');
  const [newEntityTin, setNewEntityTin] = useState('');
  const [newEntityCategory, setNewEntityCategory] = useState<GovernmentCategory>('Agency / Authority');

  if (!isOpen) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntityName.trim()) return;
    onAddCustomEntity(newEntityName.trim(), newEntityTin.trim() || undefined);
    setNewEntityName('');
    setNewEntityTin('');
  };

  const allEntities: (GovernmentEntityRule & { isCustom?: boolean })[] = [
    ...APPROVED_GOVERNMENT_ENTITIES,
    ...customList.map((c, idx) => ({
      id: `custom-${idx}`,
      name: c.name,
      category: 'Agency / Authority' as GovernmentCategory,
      tin: c.tin,
      isCustom: true
    }))
  ];

  const categoryCounts = {
    ALL: allEntities.length,
    'Learning Institution / University': allEntities.filter(e => e.category === 'Learning Institution / University').length,
    'Government Hospital / Health Facility': allEntities.filter(e => e.category === 'Government Hospital / Health Facility').length,
    'Sub-County / Town Council': allEntities.filter(e => e.category === 'Sub-County / Town Council').length,
    'City / Local Government': allEntities.filter(e => e.category === 'City / Local Government').length,
    'Ministry': allEntities.filter(e => e.category === 'Ministry').length,
    'Agency / Authority': allEntities.filter(e => e.category === 'Agency / Authority').length,
    'Constitutional / Department': allEntities.filter(e => e.category === 'Constitutional / Department').length,
  };

  const filteredEntities = allEntities.filter(item => {
    if (selectedCategory !== 'ALL' && item.category !== selectedCategory) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchName = item.name.toLowerCase().includes(q);
      const matchTin = item.tin ? item.tin.toLowerCase().includes(q) : false;
      const matchCat = item.category.toLowerCase().includes(q);
      if (!matchName && !matchTin && !matchCat) return false;
    }
    return true;
  });

  const getCategoryBadgeStyle = (category: GovernmentCategory) => {
    switch (category) {
      case 'Learning Institution / University':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Government Hospital / Health Facility':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'Sub-County / Town Council':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'City / Local Government':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Ministry':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Agency / Authority':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'Constitutional / Department':
        return 'bg-teal-50 text-teal-800 border-teal-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const getCategoryIcon = (category: GovernmentCategory) => {
    switch (category) {
      case 'Learning Institution / University':
        return <GraduationCap className="w-3.5 h-3.5 text-blue-600 shrink-0" />;
      case 'Government Hospital / Health Facility':
        return <Stethoscope className="w-3.5 h-3.5 text-rose-600 shrink-0" />;
      case 'Sub-County / Town Council':
        return <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
      case 'City / Local Government':
        return <Building2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
      default:
        return <Landmark className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-xl shadow-2xl max-w-5xl w-full max-h-[92vh] flex flex-col border border-slate-300 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Section 5: Approved Government-Employer Reference Register
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950">
                  {allEntities.length} Entities
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Official statutory public-sector register including Learning Institutions, Government Hospitals, Sub-Counties, Cities & Agencies under Government Primacy Rules
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Add custom entity form */}
        <div className="bg-amber-50/70 border-b border-amber-200 px-6 py-3 shrink-0">
          <form onSubmit={handleAdd} className="flex flex-col sm:flex-row items-center gap-2">
            <span className="text-xs font-bold text-amber-900 shrink-0">Add Approved Entity:</span>
            <input
              type="text"
              placeholder="Entity Name (e.g. Kasangati Town Council, Kawolo Hospital)"
              value={newEntityName}
              onChange={(e) => setNewEntityName(e.target.value)}
              className="flex-1 px-3 py-1 bg-white border border-amber-300 rounded text-xs focus:ring-1 focus:ring-amber-500 text-slate-900"
            />
            <input
              type="text"
              placeholder="TIN (optional)"
              value={newEntityTin}
              onChange={(e) => setNewEntityTin(e.target.value)}
              className="w-28 px-3 py-1 bg-white border border-amber-300 rounded text-xs focus:ring-1 focus:ring-amber-500 text-slate-900"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded shrink-0 transition-colors cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register Entity</span>
            </button>
          </form>
        </div>

        {/* Filter bar & Quick category chips */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-3 shrink-0 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex-1 min-w-[240px] relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search register by name, category, or TIN..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-600 font-semibold text-xs">Category Filter:</span>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800 font-medium focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              >
                <option value="ALL">All Categories ({categoryCounts.ALL})</option>
                <option value="Learning Institution / University">Learning Institutions & Universities ({categoryCounts['Learning Institution / University']})</option>
                <option value="Government Hospital / Health Facility">Government Hospitals & Health Units ({categoryCounts['Government Hospital / Health Facility']})</option>
                <option value="Sub-County / Town Council">Sub-Counties & Town Councils ({categoryCounts['Sub-County / Town Council']})</option>
                <option value="City / Local Government">Cities & District Local Governments ({categoryCounts['City / Local Government']})</option>
                <option value="Ministry">Ministries & Central Organs ({categoryCounts['Ministry']})</option>
                <option value="Agency / Authority">Agencies & Authorities ({categoryCounts['Agency / Authority']})</option>
                <option value="Constitutional / Department">Constitutional Bodies ({categoryCounts['Constitutional / Department']})</option>
              </select>
            </div>
          </div>

          {/* Quick Filter Buttons / Badges */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] no-scrollbar">
            <button
              onClick={() => setSelectedCategory('ALL')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all shrink-0 cursor-pointer ${
                selectedCategory === 'ALL'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              All Entities ({categoryCounts.ALL})
            </button>
            <button
              onClick={() => setSelectedCategory('Learning Institution / University')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                selectedCategory === 'Learning Institution / University'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white text-blue-700 border border-blue-200 hover:bg-blue-50'
              }`}
            >
              <GraduationCap className="w-3 h-3" />
              Learning Institutions ({categoryCounts['Learning Institution / University']})
            </button>
            <button
              onClick={() => setSelectedCategory('Government Hospital / Health Facility')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                selectedCategory === 'Government Hospital / Health Facility'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-white text-rose-700 border border-rose-200 hover:bg-rose-50'
              }`}
            >
              <Stethoscope className="w-3 h-3" />
              Government Hospitals ({categoryCounts['Government Hospital / Health Facility']})
            </button>
            <button
              onClick={() => setSelectedCategory('Sub-County / Town Council')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                selectedCategory === 'Sub-County / Town Council'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-white text-emerald-800 border border-emerald-200 hover:bg-emerald-50'
              }`}
            >
              <MapPin className="w-3 h-3" />
              Sub-Counties & Councils ({categoryCounts['Sub-County / Town Council']})
            </button>
            <button
              onClick={() => setSelectedCategory('City / Local Government')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                selectedCategory === 'City / Local Government'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-white text-amber-800 border border-amber-200 hover:bg-amber-50'
              }`}
            >
              <Building2 className="w-3 h-3" />
              Cities & Districts ({categoryCounts['City / Local Government']})
            </button>
          </div>
        </div>

        {/* Results summary info */}
        <div className="bg-slate-100/70 border-b border-slate-200 px-6 py-2 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <div>
            Showing <span className="font-bold text-slate-800">{filteredEntities.length}</span> entities
            {selectedCategory !== 'ALL' && <span> in <span className="font-semibold text-slate-800">{selectedCategory}</span></span>}
            {searchTerm.trim() && <span> matching "<span className="font-semibold text-slate-800">{searchTerm.trim()}</span>"</span>}
          </div>
          <span className="text-[11px] text-slate-500 hidden sm:inline">
            Matches automatically trigger Rule 1 Statutory Government Primacy
          </span>
        </div>

        {/* List of entities */}
        <div className="overflow-y-auto flex-1 p-6 bg-slate-50/50">
          {filteredEntities.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <Landmark className="w-10 h-10 mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-700">No matching government entities found</p>
              <p className="text-xs text-slate-500 mt-1">Try adjusting your search query or category filter</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredEntities.map((item) => (
                <div
                  key={item.id}
                  className={`p-3 rounded-lg border text-xs flex items-start justify-between gap-2.5 transition-all shadow-2xs ${
                    item.isCustom
                      ? 'bg-amber-50/80 border-amber-300'
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5">
                      {getCategoryIcon(item.category)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5 flex-wrap">
                        <span className="truncate">{item.name}</span>
                        {item.isCustom && (
                          <span className="text-[10px] bg-amber-200 text-amber-900 px-1.5 py-0.2 rounded font-bold">
                            Custom
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${getCategoryBadgeStyle(item.category)}`}>
                          {item.category}
                        </span>
                        {item.tin && (
                          <span className="text-[11px] text-slate-500 font-mono">
                            TIN: {item.tin}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-100 px-6 py-3 border-t border-slate-200 flex justify-between items-center text-xs text-slate-500 shrink-0">
          <span className="truncate max-w-lg">
            Rule 5 Mandate: Entities on this approved reference register or matching statutory nomenclature are classified as Public Sector
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-lg text-xs transition-colors cursor-pointer shrink-0"
          >
            Close Register
          </button>
        </div>

      </div>
    </div>
  );
};
