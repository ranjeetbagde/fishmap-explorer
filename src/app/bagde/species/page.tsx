"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Fish,
  Search,
  Plus,
  Power,
  Edit2,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import ImageUploader from "@/components/ImageUploader";

interface AdminSpeciesItem {
  id: string;
  species_id: string;
  scientific_name: string;
  common_name: string;
  genus?: string;
  family?: string;
  water_type?: string;
  conservation_status?: string;
  is_active: boolean;
  primary_image?: string;
  created_at: string;
}

export default function AdminSpeciesPage() {
  const [species, setSpecies] = useState<AdminSpeciesItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [totalCount, setTotalCount] = useState(0);

  // Add species modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [commonName, setCommonName] = useState("");
  const [scientificName, setScientificName] = useState("");
  const [family, setFamily] = useState("");
  const [genus, setGenus] = useState("");
  const [waterType, setWaterType] = useState("Freshwater");
  const [typicalSize, setTypicalSize] = useState("");
  const [conservationStatus, setConservationStatus] = useState("Least Concern (LC)");
  const [imageUrl, setImageUrl] = useState("");
  const [hindiName, setHindiName] = useState("");
  const [bengaliName, setBengaliName] = useState("");
  const [savingSpecies, setSavingSpecies] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const fetchSpecies = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      params.set("limit", "100");

      const res = await fetch(`/api/admin/species?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setSpecies(data.species || []);
        setTotalCount(data.total || 0);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchSpecies();
  }, [fetchSpecies]);

  const handleToggleActive = async (speciesId: string, currentActive: boolean) => {
    try {
      const res = await fetch("/api/admin/species", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          speciesId,
          action: "toggle_active",
          isActive: !currentActive,
        }),
      });

      if (!res.ok) throw new Error("Toggle failed");
      fetchSpecies();
    } catch (err: any) {
      alert(err.message || "Failed to toggle status");
    }
  };

  const handleCreateSpecies = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSpecies(true);
    setAddError(null);

    const localNames = [];
    if (hindiName.trim()) localNames.push({ language: "Hindi", name: hindiName.trim(), name_type: "common" });
    if (bengaliName.trim()) localNames.push({ language: "Bengali", name: bengaliName.trim(), name_type: "local" });

    try {
      const res = await fetch("/api/admin/species", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          common_name: commonName.trim(),
          scientific_name: scientificName.trim(),
          family: family.trim() || undefined,
          genus: genus.trim() || undefined,
          water_type: waterType,
          typical_size: typicalSize.trim() || undefined,
          conservation_status: conservationStatus,
          image_url: imageUrl || undefined,
          local_names: localNames,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create species");
      }

      setAddModalOpen(false);
      setCommonName("");
      setScientificName("");
      setFamily("");
      setGenus("");
      setImageUrl("");
      setHindiName("");
      setBengaliName("");
      fetchSpecies();
    } catch (err: any) {
      setAddError(err.message);
    } finally {
      setSavingSpecies(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Fish Species Master Database
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage the centralized taxonomy database ({totalCount} cataloged species across India).
          </p>
        </div>

        <button
          onClick={() => setAddModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-lg self-start sm:self-auto transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Species</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by scientific name, accepted common name, genus, or family..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300"
        />
      </div>

      {/* Species Table */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
          <p className="text-xs text-slate-500">Loading species database...</p>
        </div>
      ) : species.length === 0 ? (
        <div className="py-16 text-center text-xs text-slate-500">
          No species records found.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-md">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/60 text-slate-500 uppercase tracking-wider text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Common Name</th>
                  <th className="px-4 py-3">Scientific Name</th>
                  <th className="px-4 py-3">Family</th>
                  <th className="px-4 py-3">Water Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {species.map((sp) => (
                  <tr key={sp.id} className="hover:bg-slate-100/30 transition-colors">
                    <td className="px-4 py-3 font-bold text-slate-900 max-w-xs truncate">
                      {sp.common_name}
                    </td>
                    <td className="px-4 py-3 text-teal-700 italic font-serif">
                      {sp.scientific_name}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{sp.family || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{sp.water_type || "Freshwater"}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          sp.is_active
                            ? "bg-teal-50 text-teal-700 border border-teal-200"
                            : "bg-slate-100 text-slate-500 border border-slate-200"
                        }`}
                      >
                        {sp.is_active ? "Active" : "Deactivated"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleToggleActive(sp.species_id, sp.is_active)}
                          className={`p-1.5 rounded-lg border transition-colors ${
                            sp.is_active
                              ? "bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100"
                              : "bg-teal-50 border-teal-200 text-teal-600 hover:bg-teal-100"
                          }`}
                          title={sp.is_active ? "Deactivate species" : "Reactivate species"}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add New Species Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 shadow-lg relative flex flex-col gap-4 text-xs">
            <button
              onClick={() => setAddModalOpen(false)}
              className="absolute top-4 right-4 p-1 text-slate-500 hover:text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              <span className="p-1 rounded-lg bg-teal-50 text-teal-600">
                <Fish className="w-4 h-4" />
              </span>
              <h2 className="text-lg font-bold text-slate-900">Add Species to Master Database</h2>
            </div>

            {addError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{addError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSpecies} className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Common Name *</label>
                  <input
                    type="text"
                    required
                    value={commonName}
                    onChange={(e) => setCommonName(e.target.value)}
                    placeholder="e.g. Chocolate Mahseer"
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-teal-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Scientific Name *</label>
                  <input
                    type="text"
                    required
                    value={scientificName}
                    onChange={(e) => setScientificName(e.target.value)}
                    placeholder="e.g. Neolissochilus hexagonolepis"
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-teal-300 italic"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Family</label>
                  <input
                    type="text"
                    value={family}
                    onChange={(e) => setFamily(e.target.value)}
                    placeholder="e.g. Cyprinidae"
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-teal-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Genus</label>
                  <input
                    type="text"
                    value={genus}
                    onChange={(e) => setGenus(e.target.value)}
                    placeholder="e.g. Neolissochilus"
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-teal-300 italic"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Water Type</label>
                  <select
                    value={waterType}
                    onChange={(e) => setWaterType(e.target.value)}
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-teal-300"
                  >
                    <option value="Freshwater">Freshwater</option>
                    <option value="Brackish / Coastal">Brackish / Coastal</option>
                    <option value="Marine">Marine</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Typical Size</label>
                  <input
                    type="text"
                    value={typicalSize}
                    onChange={(e) => setTypicalSize(e.target.value)}
                    placeholder="e.g. 40 - 60 cm (2 - 4 kg)"
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-teal-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Hindi Vernacular Name</label>
                  <input
                    type="text"
                    value={hindiName}
                    onChange={(e) => setHindiName(e.target.value)}
                    placeholder="e.g. महाशीर"
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-teal-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Bengali / Regional Name</label>
                  <input
                    type="text"
                    value={bengaliName}
                    onChange={(e) => setBengaliName(e.target.value)}
                    placeholder="e.g. রুই / কাতল"
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-teal-300"
                  />
                </div>
              </div>

              <ImageUploader
                label="Primary Species Identification Photo"
                onUploadComplete={(url) => setImageUrl(url)}
              />

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSpecies}
                  className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold flex items-center gap-1.5"
                >
                  {savingSpecies ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>Save to Master DB</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
