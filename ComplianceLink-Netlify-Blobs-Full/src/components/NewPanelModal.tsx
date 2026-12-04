import { useState, FormEvent } from 'react';
import { X, Shield, Plus, RefreshCw, Layers } from 'lucide-react';
import { SystemType, SYSTEM_TYPE_LABELS } from '../types';

interface NewPanelModalProps {
  token: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function NewPanelModal({ token, onClose, onSuccess }: NewPanelModalProps) {
  const [id, setId] = useState('');
  const [buildingName, setBuildingName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [systemType, setSystemType] = useState<SystemType>('fire_alarm');
  const [floorLocation, setFloorLocation] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [modelNumber, setModelNumber] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Helper to generate a standardized compliance serial code label
  const generateSerial = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Avoid ambiguous 0, O, 1, I
    let serial = 'NJ-';
    
    // Core system identifier
    if (systemType === 'fire_alarm') serial += 'ALM';
    else if (systemType === 'sprinkler') serial += 'SPK';
    else if (systemType === 'kitchen_suppression') serial += 'KCH';
    else if (systemType === 'commercial_hood') serial += 'HOD';

    serial += '-';
    for (let i = 0; i < 5; i++) {
      serial += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setId(serial);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!id.trim()) {
      setErrorMsg('Please enter or generate a unique Decal Serial Sticker ID.');
      return;
    }

    if (!buildingName.trim() || !address.trim() || !city.trim() || !postalCode.trim()) {
      setErrorMsg('Full building name and address coordinates are required.');
      return;
    }

    const cleanId = id.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanId.length < 3) {
      setErrorMsg('Decal Sticker ID must be at least 3 characters and alphanumeric.');
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/panels', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          id: cleanId,
          buildingName: buildingName.trim(),
          address: address.trim(),
          city: city.trim(),
          postalCode: postalCode.trim(),
          systemType,
          floorLocation: floorLocation.trim(),
          manufacturer: manufacturer.trim(),
          modelNumber: modelNumber.trim()
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to complete system registration.');
      }

      onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error communicating with server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-slate-900/60 backdrop-blur-sm fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden text-slate-800 dark:text-slate-100 flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center shrink-0">
          <div>
            <h3 className="font-display font-semibold text-lg text-slate-900 dark:text-white">Register Active Fire System</h3>
            <p className="text-xs text-slate-500 mt-0.5">Create a compliance link to assign a printable QR sticker.</p>
          </div>
          <button 
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1 px-2 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 dark:text-slate-300 rounded transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          {errorMsg && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900 rounded-xl text-rose-600 dark:text-rose-400 text-xs flex gap-2.5 items-start">
              <X size={16} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Decal ID Section (Most Important!) */}
          <div className="bg-yellow-500/5 dark:bg-yellow-500/5 border border-yellow-500/20 rounded-xl p-4">
            <label className="block text-xs font-bold text-slate-800 dark:text-yellow-400 uppercase tracking-wider mb-1.5 flex justify-between items-center">
              <span>Decal Sticker ID Code</span>
              <span className="text-[10px] font-medium text-slate-400 font-sans tracking-normal capitalize font-normal">Must match physical tag label</span>
            </label>
            <div className="flex gap-2">
              <input 
                type="text"
                required
                placeholder="e.g. NJ-ALM-X9202"
                value={id}
                onChange={(e) => setId(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                className="flex-1 px-3 py-2 bg-white dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded-xl text-sm font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white tracking-widest"
              />
              <button
                type="button"
                onClick={generateSerial}
                className="px-3.5 bg-slate-900 text-white dark:bg-slate-800 dark:text-white rounded-xl text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-700 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={12} />
                Auto-Gen
              </button>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5 leading-snug">
              This uniquely references your hardware panel decal. Inspectors scan the sticker's QR to resolve this identifier.
            </p>
          </div>

          {/* System Type */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">System Category Type</label>
            <select
              value={systemType}
              onChange={(e) => setSystemType(e.target.value as SystemType)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white"
            >
              {Object.entries(SYSTEM_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          {/* Building Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Building Name / Establishment</label>
            <input 
              type="text"
              required
              placeholder="e.g. Toms River Dental Care"
              value={buildingName}
              onChange={(e) => setBuildingName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white"
            />
          </div>

          {/* Location Area coordinates description */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5 font-sans">System Physical Location Inside Building</label>
            <input 
              type="text"
              placeholder="e.g. Basement boiler room, north corridor, right of elevator shaft"
              value={floorLocation}
              onChange={(e) => setFloorLocation(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white"
            />
          </div>

          {/* Address Street */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Street Address</label>
            <input 
              type="text"
              required
              placeholder="e.g. 520 Main Street, Suite 4B"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white"
            />
          </div>

          {/* City & Zip */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">City (New Jersey)</label>
              <input 
                type="text"
                required
                placeholder="e.g. Stafford Township"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Postal Code (ZIP)</label>
              <input 
                type="text"
                required
                maxLength={5}
                placeholder="08050"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Brand manufacturer and Model numbers */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Manufacturer Brand</label>
              <input 
                type="text"
                placeholder="e.g. Simplex, Ansul, Pyro-Chem"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Model Number</label>
              <input 
                type="text"
                placeholder="e.g. 4010-ES, R-102"
                value={modelNumber}
                onChange={(e) => setModelNumber(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </form>

        {/* Footer actions */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex gap-3 shrink-0">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-xl font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 dark:text-slate-300 dark:border-slate-800 dark:hover:bg-slate-800 text-sm transition-colors cursor-pointer text-center"
          >
            Cancel
          </button>
          
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSubmit}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-semibold bg-yellow-500 hover:bg-yellow-600 text-slate-950 text-sm transition-all focus:ring-4 focus:ring-yellow-400/35 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <RefreshCw size={15} className="animate-spin" />
                Saving Registry...
              </>
            ) : (
              'Create compliance link'
            )}
          </button>
        </div>

      </div>
    </div>
  );
}
