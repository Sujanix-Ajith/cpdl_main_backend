import React, { useState, useEffect } from 'react';
import { Filter, Users, UserCheck, Shield, CheckCircle2, AlertCircle, ArrowRight, RefreshCw, CheckSquare, Square, Layers, Building2, MapPin, Hash, BookOpen } from 'lucide-react';

interface Consumer {
  uid_no: string;
  consumer_no?: string;
  consumer_name: string;
  house_no?: string;
  address?: string;
  meter_no: string;
  category?: string;
  bill_cycle?: string;
  agency?: string;
  division?: string;
  subdivision?: string;
  group_code?: string;
  ledger?: string;
  is_assigned: boolean;
  assigned_mr_id?: string;
  assigned_mr_name?: string;
  billing_status?: string;
}

interface HierarchyOptions {
  bill_cycles: string[];
  agencies: string[];
  divisions: string[];
  subdivisions: string[];
  groups: string[];
  ledgers: string[];
}

export const AdminHierarchyAssignment: React.FC<{ authToken?: string }> = ({ authToken }) => {
  // Cascaded Selection States
  const [billCycle, setBillCycle] = useState<string>('C7');
  const [agency, setAgency] = useState<string>('');
  const [division, setDivision] = useState<string>('');
  const [subdivision, setSubdivision] = useState<string>('');
  const [groupCode, setGroupCode] = useState<string>('');
  const [ledger, setLedger] = useState<string>('');

  // Dropdown Options
  const [options, setOptions] = useState<HierarchyOptions>({
    bill_cycles: ['C7', 'C8', 'C9'],
    agencies: ['Sujanix', 'Fusion'],
    divisions: ['1', '2'],
    subdivisions: ['1', '2', '4'],
    groups: ['Group-6', 'Group-1'],
    ledgers: ['PL', '15 PL', '47 PL'],
  });

  const [loadingOptions, setLoadingOptions] = useState<boolean>(false);

  // Consumers Data
  const [consumers, setConsumers] = useState<Consumer[]>([]);
  const [loadingConsumers, setLoadingConsumers] = useState<boolean>(false);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);

  // Assignment Parameters
  const [selectedMrId, setSelectedMrId] = useState<string>('RAJINDER KAUR BD');
  const [routeCode, setRouteCode] = useState<string>('ROUTE-01');
  const [assigning, setAssigning] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Available Meter Readers List
  const meterReaders = [
    { id: 'RAJINDER KAUR BD', name: 'RAJINDER KAUR BD (Sujanix)' },
    { id: 'SANDEEP KUMAR', name: 'SANDEEP KUMAR (Fusion)' },
    { id: 'NAVDEEP SINGH', name: 'NAVDEEP SINGH (Sujanix)' },
    { id: 'ANNU CHAUHAN', name: 'ANNU CHAUHAN (Sujanix)' },
    { id: 'PREM CHAND', name: 'PREM CHAND (Fusion)' },
    { id: 'reader1', name: 'Reader 1 (Standard)' },
  ];

  // Fetch Hierarchy Options whenever higher level filters change
  const fetchOptions = async () => {
    setLoadingOptions(true);
    try {
      const params = new URLSearchParams();
      if (billCycle) params.append('bill_cycle', billCycle);
      if (agency) params.append('agency', agency);
      if (division) params.append('division', division);
      if (subdivision) params.append('subdivision', subdivision);
      if (groupCode) params.append('group_code', groupCode);

      const res = await fetch(`/api/admin/hierarchy-options?${params.toString()}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      const data = await res.json();
      if (data.success && data.options) {
        setOptions(data.options);
      }
    } catch (err) {
      console.error('Error fetching hierarchy options:', err);
    } finally {
      setLoadingOptions(false);
    }
  };

  // Fetch Consumers matching selected hierarchy
  const fetchConsumers = async () => {
    setLoadingConsumers(true);
    try {
      const params = new URLSearchParams();
      if (billCycle) params.append('bill_cycle', billCycle);
      if (agency) params.append('agency', agency);
      if (division) params.append('division', division);
      if (subdivision) params.append('subdivision', subdivision);
      if (groupCode) params.append('group_code', groupCode);
      if (ledger) params.append('ledger', ledger);

      const res = await fetch(`/api/admin/consumers-by-hierarchy?${params.toString()}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.consumers)) {
        setConsumers(data.consumers);
        // Pre-select all matching consumers by default
        setSelectedUids(data.consumers.map((c: Consumer) => c.uid_no));
      } else {
        setConsumers([]);
        setSelectedUids([]);
      }
    } catch (err) {
      console.error('Error fetching consumers:', err);
    } finally {
      setLoadingConsumers(false);
    }
  };

  useEffect(() => {
    fetchOptions();
  }, [billCycle, agency, division, subdivision, groupCode]);

  useEffect(() => {
    fetchConsumers();
  }, [billCycle, agency, division, subdivision, groupCode, ledger]);

  const toggleSelectAll = () => {
    if (selectedUids.length === consumers.length) {
      setSelectedUids([]);
    } else {
      setSelectedUids(consumers.map((c) => c.uid_no));
    }
  };

  const toggleSelectOne = (uid: string) => {
    if (selectedUids.includes(uid)) {
      setSelectedUids(selectedUids.filter((id) => id !== uid));
    } else {
      setSelectedUids([...selectedUids, uid]);
    }
  };

  const handleAssign = async () => {
    if (!selectedMrId) {
      setFeedback({ type: 'error', message: 'Please select a Meter Reader.' });
      return;
    }
    if (selectedUids.length === 0) {
      setFeedback({ type: 'error', message: 'Please select at least one consumer to assign.' });
      return;
    }

    setAssigning(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/admin/assign-by-hierarchy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          mr_id: selectedMrId,
          bill_cycle: billCycle,
          agency,
          division,
          subdivision,
          group_code: groupCode,
          ledger,
          consumer_nos: selectedUids,
          route_code: routeCode,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setFeedback({
          type: 'success',
          message: data.message || `Successfully assigned ${data.assigned_count} consumers to ${selectedMrId}`,
        });
        fetchConsumers();
      } else {
        setFeedback({
          type: 'error',
          message: data.message || 'Failed to assign consumers.',
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: 'Connection error during assignment.' });
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Pipeline Header */}
      <div className="bg-gradient-to-r from-slate-900 via-gray-900 to-black text-white rounded-xl p-6 shadow-xl border border-gray-800">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="bg-amber-500 text-black text-xs font-black px-2.5 py-0.5 rounded tracking-wide uppercase">
                Admin Management
              </span>
              <span className="text-gray-400 text-xs font-mono">Cascaded Assignment Flow</span>
            </div>
            <h2 className="text-2xl font-black font-mono tracking-tight text-white">
              Meter Reader Assignment Hierarchy
            </h2>
            <p className="text-gray-400 text-xs mt-1 max-w-2xl">
              Select Cycle ➔ Agency ➔ Division ➔ Subdivision ➔ Group ➔ Ledger to target all matching consumers and assign them to a Meter Reader in one click.
            </p>
          </div>
          <button
            onClick={() => {
              fetchOptions();
              fetchConsumers();
            }}
            className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-mono font-bold px-4 py-2.5 rounded-lg border border-gray-700 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingConsumers ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>

        {/* Visual Pipeline Steps */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 mt-6 pt-4 border-t border-gray-800 text-xs font-mono">
          <div className={`p-2.5 rounded border ${billCycle ? 'bg-amber-950/40 border-amber-500/50 text-amber-300' : 'bg-gray-800/50 border-gray-700 text-gray-400'}`}>
            <span className="text-[10px] block text-gray-400 font-bold uppercase">1. Bill Cycle</span>
            <strong className="text-sm truncate block">{billCycle || 'All Cycles'}</strong>
          </div>
          <div className={`p-2.5 rounded border ${agency ? 'bg-amber-950/40 border-amber-500/50 text-amber-300' : 'bg-gray-800/50 border-gray-700 text-gray-400'}`}>
            <span className="text-[10px] block text-gray-400 font-bold uppercase">2. Agency</span>
            <strong className="text-sm truncate block">{agency || 'All Agencies'}</strong>
          </div>
          <div className={`p-2.5 rounded border ${division ? 'bg-amber-950/40 border-amber-500/50 text-amber-300' : 'bg-gray-800/50 border-gray-700 text-gray-400'}`}>
            <span className="text-[10px] block text-gray-400 font-bold uppercase">3. Division</span>
            <strong className="text-sm truncate block">{division || 'All Divisions'}</strong>
          </div>
          <div className={`p-2.5 rounded border ${subdivision ? 'bg-amber-950/40 border-amber-500/50 text-amber-300' : 'bg-gray-800/50 border-gray-700 text-gray-400'}`}>
            <span className="text-[10px] block text-gray-400 font-bold uppercase">4. Subdivision</span>
            <strong className="text-sm truncate block">{subdivision || 'All Subdivisions'}</strong>
          </div>
          <div className={`p-2.5 rounded border ${groupCode ? 'bg-amber-950/40 border-amber-500/50 text-amber-300' : 'bg-gray-800/50 border-gray-700 text-gray-400'}`}>
            <span className="text-[10px] block text-gray-400 font-bold uppercase">5. Group</span>
            <strong className="text-sm truncate block">{groupCode || 'All Groups'}</strong>
          </div>
          <div className={`p-2.5 rounded border ${ledger ? 'bg-amber-950/40 border-amber-500/50 text-amber-300' : 'bg-gray-800/50 border-gray-700 text-gray-400'}`}>
            <span className="text-[10px] block text-gray-400 font-bold uppercase">6. Ledger</span>
            <strong className="text-sm truncate block">{ledger || 'All Ledgers'}</strong>
          </div>
        </div>
      </div>

      {/* Filter Control Bar */}
      <div className="bg-white rounded-xl border-2 border-[#141414] p-5 shadow-lg">
        <div className="flex items-center gap-2 mb-4 pb-2 border-b border-gray-200">
          <Filter className="w-4 h-4 text-gray-700" />
          <h3 className="font-mono font-bold text-sm uppercase text-gray-900 tracking-wide">
            Select Hierarchical Filter Criteria
          </h3>
          {loadingOptions && (
            <span className="text-xs font-mono text-amber-600 animate-pulse ml-auto">
              Updating dynamic options...
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 font-mono text-xs">
          {/* Step 1: Bill Cycle */}
          <div>
            <label className="block text-gray-700 font-bold mb-1 flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-blue-600" /> Cycle
            </label>
            <select
              value={billCycle}
              onChange={(e) => setBillCycle(e.target.value)}
              className="w-full bg-blue-50 border border-blue-300 rounded px-2.5 py-2 font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- All Cycles --</option>
              {options.bill_cycles.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Step 2: Agency */}
          <div>
            <label className="block text-gray-700 font-bold mb-1 flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-purple-600" /> Agency
            </label>
            <select
              value={agency}
              onChange={(e) => setAgency(e.target.value)}
              className="w-full bg-purple-50 border border-purple-300 rounded px-2.5 py-2 font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="">-- All Agencies --</option>
              {options.agencies.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          {/* Step 3: Division */}
          <div>
            <label className="block text-gray-700 font-bold mb-1 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-emerald-600" /> Division
            </label>
            <select
              value={division}
              onChange={(e) => setDivision(e.target.value)}
              className="w-full bg-emerald-50 border border-emerald-300 rounded px-2.5 py-2 font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">-- All Divisions --</option>
              {options.divisions.map((d) => (
                <option key={d} value={d}>
                  Division {d}
                </option>
              ))}
            </select>
          </div>

          {/* Step 4: Subdivision */}
          <div>
            <label className="block text-gray-700 font-bold mb-1 flex items-center gap-1">
              <Hash className="w-3.5 h-3.5 text-indigo-600" /> Subdivision
            </label>
            <select
              value={subdivision}
              onChange={(e) => setSubdivision(e.target.value)}
              className="w-full bg-indigo-50 border border-indigo-300 rounded px-2.5 py-2 font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">-- All Subdivisions --</option>
              {options.subdivisions.map((s) => (
                <option key={s} value={s}>
                  Subdivision {s}
                </option>
              ))}
            </select>
          </div>

          {/* Step 5: Group */}
          <div>
            <label className="block text-gray-700 font-bold mb-1 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-amber-600" /> Group
            </label>
            <select
              value={groupCode}
              onChange={(e) => setGroupCode(e.target.value)}
              className="w-full bg-amber-50 border border-amber-300 rounded px-2.5 py-2 font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="">-- All Groups --</option>
              {options.groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          {/* Step 6: Ledger */}
          <div>
            <label className="block text-gray-700 font-bold mb-1 flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5 text-red-600" /> Ledger
            </label>
            <select
              value={ledger}
              onChange={(e) => setLedger(e.target.value)}
              className="w-full bg-red-50 border border-red-300 rounded px-2.5 py-2 font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              <option value="">-- All Ledgers --</option>
              {options.ledgers.map((l) => (
                <option key={l} value={l}>
                  Ledger {l}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Clear Filters Button */}
        <div className="flex justify-end mt-3">
          <button
            onClick={() => {
              setBillCycle('C7');
              setAgency('');
              setDivision('');
              setSubdivision('');
              setGroupCode('');
              setLedger('');
            }}
            className="text-xs font-mono text-gray-500 hover:text-red-600 underline"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {/* Assignment Control Action Box */}
      <div className="bg-amber-50 border-2 border-amber-400 rounded-xl p-5 shadow-md">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 font-mono">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-amber-700" />
              <h4 className="font-bold text-sm text-gray-900 uppercase">
                Assign Consumers under Ledger to Meter Reader
              </h4>
            </div>
            <p className="text-xs text-gray-600">
              Selected <strong>{selectedUids.length}</strong> of <strong>{consumers.length}</strong> consumers matching the above hierarchy filter.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
            <div>
              <label className="block text-[11px] font-bold text-gray-700 mb-1">
                Target Meter Reader
              </label>
              <select
                value={selectedMrId}
                onChange={(e) => setSelectedMrId(e.target.value)}
                className="bg-white border-2 border-black rounded px-3 py-2 text-xs font-bold text-black focus:outline-none"
              >
                {meterReaders.map((mr) => (
                  <option key={mr.id} value={mr.id}>
                    {mr.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 mb-1">
                Route Code
              </label>
              <input
                type="text"
                value={routeCode}
                onChange={(e) => setRouteCode(e.target.value)}
                className="bg-white border-2 border-black rounded px-3 py-2 text-xs font-bold text-black w-28 focus:outline-none"
                placeholder="ROUTE-01"
              />
            </div>

            <div className="self-end mt-2 sm:mt-0">
              <button
                onClick={handleAssign}
                disabled={assigning || selectedUids.length === 0}
                className="w-full sm:w-auto bg-black hover:bg-gray-800 disabled:bg-gray-400 text-white font-black text-xs uppercase tracking-wider px-5 py-2.5 rounded-lg border border-black shadow flex items-center justify-center gap-2 transition"
              >
                {assigning ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Assigning...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Assign Consumers ({selectedUids.length})
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`mt-4 p-3 rounded-lg border text-xs font-mono flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                : 'bg-red-100 border-red-400 text-red-900'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}
      </div>

      {/* Consumers Table */}
      <div className="bg-white rounded-xl border-2 border-[#141414] overflow-hidden shadow-lg">
        <div className="bg-gray-100 px-5 py-3 border-b-2 border-black flex items-center justify-between font-mono text-xs">
          <div className="flex items-center gap-2 font-bold text-gray-900">
            <span>Consumers under Filtered Hierarchy ({consumers.length})</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={toggleSelectAll}
              className="flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:text-blue-900 bg-blue-50 px-2.5 py-1 rounded border border-blue-200"
            >
              {selectedUids.length === consumers.length && consumers.length > 0 ? (
                <>
                  <CheckSquare className="w-3.5 h-3.5" /> Unselect All
                </>
              ) : (
                <>
                  <Square className="w-3.5 h-3.5" /> Select All ({consumers.length})
                </>
              )}
            </button>
          </div>
        </div>

        {loadingConsumers ? (
          <div className="p-12 text-center text-gray-500 font-mono text-xs flex flex-col items-center justify-center gap-2">
            <RefreshCw className="w-6 h-6 animate-spin text-amber-600" />
            <span>Loading matching consumers from master store...</span>
          </div>
        ) : consumers.length === 0 ? (
          <div className="p-12 text-center text-gray-500 font-mono text-xs">
            No consumers match the selected hierarchy filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse font-mono text-xs text-left">
              <thead>
                <tr className="bg-gray-800 text-white border-b border-gray-700">
                  <th className="py-2.5 px-3 w-10 text-center">Select</th>
                  <th className="py-2.5 px-3">Consumer UID / No</th>
                  <th className="py-2.5 px-3">Consumer Name</th>
                  <th className="py-2.5 px-3">House / Address</th>
                  <th className="py-2.5 px-3">Meter No</th>
                  <th className="py-2.5 px-3">Cycle / Group / Ledger</th>
                  <th className="py-2.5 px-3 text-center">Assignment Status</th>
                  <th className="py-2.5 px-3 text-center">Billing Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {consumers.map((c) => {
                  const isSelected = selectedUids.includes(c.uid_no);
                  return (
                    <tr
                      key={c.uid_no}
                      className={`hover:bg-amber-50/60 transition ${
                        isSelected ? 'bg-amber-50/40' : ''
                      }`}
                    >
                      <td className="py-2 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(c.uid_no)}
                          className="w-4 h-4 accent-amber-600 rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-2 px-3 font-bold text-black">{c.uid_no}</td>
                      <td className="py-2 px-3 font-semibold text-gray-900">{c.consumer_name}</td>
                      <td className="py-2 px-3 text-gray-600">
                        {c.house_no ? `House ${c.house_no}` : c.address}
                      </td>
                      <td className="py-2 px-3 text-gray-800 font-mono">{c.meter_no}</td>
                      <td className="py-2 px-3 text-gray-700">
                        <span className="bg-gray-100 text-gray-800 px-1.5 py-0.5 rounded border border-gray-300 mr-1 font-bold">
                          {c.bill_cycle || 'C7'}
                        </span>
                        <span className="text-gray-500 mr-1">{c.group_code || 'Group-6'}</span>
                        <span className="font-bold text-purple-800">{c.ledger || 'PL'}</span>
                      </td>
                      <td className="py-2 px-3 text-center">
                        {c.is_assigned ? (
                          <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full text-[10px] font-bold border border-emerald-300">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            {c.assigned_mr_id || 'Assigned'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full text-[10px] font-bold border border-gray-300">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center">
                        {c.billing_status === 'COMPLETED' ? (
                          <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded text-[10px] font-bold border border-blue-300">
                            COMPLETED
                          </span>
                        ) : (
                          <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded text-[10px] font-bold border border-amber-300">
                            PENDING
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
