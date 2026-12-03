import { useState, FormEvent } from 'react';
import { X, Save, Building2, MapPin, Layers } from 'lucide-react';
import { AlarmPanelActive, SystemType, SYSTEM_TYPE_LABELS } from '../types';

interface EditPanelModalProps {
  panel: AlarmPanelActive;
  token?: string | null;
  onClose: () => void;
  onSuccess: (updatedPanel: AlarmPanelActive) => void;
}

export default function EditPanelModal({ panel, token, onClose, onSuccess }: EditPanelModalProps) {
  const [buildingName, setBuildingName] = useState(panel.buildingName || '');
  const [address, setAddress] = useState(panel.address || '');
  const [city, setCity] = useState(panel.city || '');
  const [postalCode, setPostalCode] = useState(panel.postalCode || '');
  const [systemType, setSystemType] = useState<SystemType>(panel.systemType || 'commercial_hood');
  const [floorLocation, setFloorLocation] = useState(panel.floorLocation || '');
  const [manufacturer, setManufacturer] = useState(panel.manufacturer || '');
  const [modelNumber, setModelNumber] = useState(panel.modelNumber || '');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!buildingName.trim() || !address.trim() || !city.trim()) {
      setErrorMsg('Facility / Restaurant name, street address, and city are required.');
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(`/api/panels/${panel.id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          buildingName: buildingName.trim(),
          address: address.trim(),
          city: city.trim(),
          postalCode: postalCode.trim() || '08050',
          systemType,
          floorLocation: floorLocation.trim(),
          manufacturer: manufacturer.trim(),
          modelNumber: modelNumber.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update system information.');
      }

      onSuccess(data.panel || {
        ...panel,
        buildingName: buildingName.trim(),
        address: address.trim(),
        city: city.trim(),
        postalCode: postalCode.trim() || '08050',
        systemType,
        floorLocation: floorLocation.trim(),
        manufacturer: manufacturer.trim(),
        modelNumber: modelNumber.trim(),
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'Error updating panel details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-slate-900/60 backdrop-blur-sm fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden text-slate-800 dark:text-slate-100 flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 font-mono text-[10px] font-bold rounded border border-yellow-500/20">
                DECAL: {panel.id}
              </span>
            </div>
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mt-1">
              Edit Restaurant / Facility Details
            </h3>
          </div>
          <button 
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1 px-2 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 dark:text-slate-300 rounded-xl transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          {errorMsg && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900 rounded-xl text-rose-600 dark:text-rose-400 text-xs flex gap-2 items-start">
              <X size={14} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Restaurant / Building Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <Building2 size={13} className="text-yellow-500" />
              <span>Restaurant / Facility Name</span>
            </label>
            <input 
              type="text"
              required
              placeholder="e.g. Stafford Diner, Capri Italian Kitchen"
              value={buildingName}
              onChange={(e) => setBuildingName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white"
            />
          </div>

          {/* Address & City */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <MapPin size={13} className="text-yellow-500" />
                <span>Street Address</span>
              </label>
              <input 
                type="text"
                required
                placeholder="e.g. 78 Flipper Ave, 412 Bay Ave"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  City / Municipality
                </label>
                <input 
                  type="text"
                  required
                  placeholder="e.g. Manahawkin, Stafford"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  ZIP Code
                </label>
                <input 
                  type="text"
                  placeholder="08050"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* System Type & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Layers size={13} className="text-yellow-500" />
                <span>System Classification</span>
              </label>
              <select
                value={systemType}
                onChange={(e) => setSystemType(e.target.value as SystemType)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none text-slate-900 dark:text-white"
              >
                {Object.entries(SYSTEM_TYPE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>{lbl}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Floor / Riser Location
              </label>
              <input 
                type="text"
                placeholder="e.g. Main Kitchen Hood #1"
                value={floorLocation}
                onChange={(e) => setFloorLocation(e.target.value)}
                className="w-full px-3.5 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 px-5 py-2 bg-yellow-500 hover:bg-yellow-400 text-slate-950 text-xs font-bold rounded-xl uppercase tracking-wider transition-all shadow-sm cursor-pointer"
            >
              {isSubmitting ? (
                <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
              ) : (
                <Save size={14} />
              )}
              <span>Save Changes</span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
