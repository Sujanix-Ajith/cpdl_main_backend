import React, { useState, useEffect } from 'react';
import SwaggerUI from 'swagger-ui-react';
import 'swagger-ui-react/swagger-ui.css';
import { Key, ShieldCheck, Copy, Check, Terminal, Zap, RefreshCw, Cpu, User, FileText, Download, Sparkles } from 'lucide-react';
import spec from './openapi.json';
import { CPDLBillStatement, SpotBillData } from './components/CPDLBillStatement';
import { AdminHierarchyAssignment } from './components/AdminHierarchyAssignment';

// Suppress React StrictMode / third-party UNSAFE_componentWillReceiveProps warnings from swagger-ui-react
if (typeof window !== 'undefined') {
  const originalError = console.error;
  console.error = (...args) => {
    if (
      typeof args[0] === 'string' &&
      (args[0].includes('UNSAFE_componentWillReceiveProps') ||
       args[0].includes('_ModelCollapse'))
    ) {
      return;
    }
    originalError.apply(console, args);
  };
}

export default function App() {
  const [authToken, setAuthToken] = useState<string>(localStorage.getItem('swagger_jwt_token') || '');
  const [currentUser, setCurrentUser] = useState<any>(JSON.parse(localStorage.getItem('swagger_user') || 'null'));
  const [copied, setCopied] = useState<boolean>(false);
  const [loadingRole, setLoadingRole] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (authToken) {
      localStorage.setItem('swagger_jwt_token', authToken);
    } else {
      localStorage.removeItem('swagger_jwt_token');
    }
  }, [authToken]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('swagger_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('swagger_user');
    }
  }, [currentUser]);

  const handleQuickLogin = async (username: string, roleName: string) => {
    setLoadingRole(roleName);
    setAuthError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password: 'Admin@123' })
      });
      const data = await res.json();
      if (res.ok && data.access_token) {
        setAuthToken(data.access_token);
        setCurrentUser(data.user);
      } else {
        setAuthError(data.message || 'Login failed');
      }
    } catch (err: any) {
      setAuthError('Connection error to /api/auth/login');
    } finally {
      setLoadingRole(null);
    }
  };

  const handleCopyToken = () => {
    if (!authToken) return;
    navigator.clipboard.writeText(authToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const [activeTab, setActiveTab] = useState<'hierarchy' | 'calculator' | 'swagger'>('hierarchy');
  
  // CPDL Tariff Calculator State
  const [consumerName, setConsumerName] = useState<string>('SH PRITAM SINGH');
  const [consumerNo, setConsumerNo] = useState<string>('3000079391');
  const [address, setAddress] = useState<string>('0103 56A, AMBEDKAR COLONY, SECTOR 56, Chandigarh 160055');
  const [meterNo, setMeterNo] = useState<string>('CH1E216782');
  const [prevReading, setPrevReading] = useState<number>(28544);
  const [currReading, setCurrReading] = useState<number>(28741);

  const [rateCategory, setRateCategory] = useState<string>('LTDS-II');
  const [fromDate, setFromDate] = useState<string>('2026-06-30');
  const [toDate, setToDate] = useState<string>('2026-07-30');
  const [billingDays, setBillingDays] = useState<number>(30);
  const [consumption, setConsumption] = useState<number>(197);
  const [contractedLoad, setContractedLoad] = useState<number>(1.0);
  const [recordedLoad, setRecordedLoad] = useState<number>(0.0);
  const [fppaPercent, setFppaPercent] = useState<number>(-5.77);
  const [calcResult, setCalcResult] = useState<any>(null);
  const [calcLoading, setCalcLoading] = useState<boolean>(false);

  const loadPreset = (preset: string) => {
    if (preset === 'image') {
      setConsumerName('SH PRITAM SINGH');
      setConsumerNo('3000079391');
      setAddress('0103 56A, AMBEDKAR COLONY, SECTOR 56, Chandigarh 160055');
      setMeterNo('CH1E216782');
      setRateCategory('LTDS-II');
      setFromDate('2026-06-30');
      setToDate('2026-07-30');
      setBillingDays(30);
      setPrevReading(28544);
      setCurrReading(28741);
      setConsumption(197);
      setContractedLoad(1.0);
      setRecordedLoad(0.0);
      setFppaPercent(-5.77);
    } else if (preset === 'sample1') {
      setConsumerName('MALA');
      setConsumerNo('3000027949');
      setAddress('#0322 T08, HB Dhanas, Chandigarh 160014');
      setMeterNo('CH1EP20003');
      setRateCategory('LTDS-I');
      setFromDate('2026-05-08');
      setToDate('2026-06-07');
      setBillingDays(30);
      setPrevReading(2238);
      setCurrReading(2305);
      setConsumption(67);
      setContractedLoad(0.160);
      setRecordedLoad(0.160);
      setFppaPercent(-4.93);
    } else if (preset === 'sample2') {
      setConsumerName('Rahul Sharma');
      setConsumerNo('3000027001');
      setAddress('House 102, Sector 15, Faridabad, Haryana 121007');
      setMeterNo('MTR-889901');
      setRateCategory('LTDS-II');
      setFromDate('2026-05-08');
      setToDate('2026-06-08');
      setBillingDays(31);
      setPrevReading(12500);
      setCurrReading(14184);
      setConsumption(1684);
      setContractedLoad(13.0);
      setRecordedLoad(11.12);
      setFppaPercent(2.50);
    } else if (preset === 'sample3') {
      setConsumerName('Amit Verma (Star Enterprise)');
      setConsumerNo('3000027003');
      setAddress('Plot 88, Industrial Area, Phase II, Noida 201301');
      setMeterNo('MTR-889903');
      setRateCategory('NDS-II');
      setFromDate('2026-05-02');
      setToDate('2026-06-27');
      setBillingDays(56);
      setPrevReading(45000);
      setCurrReading(50582);
      setConsumption(5582);
      setContractedLoad(15.0);
      setRecordedLoad(14.5);
      setFppaPercent(3.20);
    } else if (preset === 'sample_ltds3') {
      setConsumerName('Sunil Kumar (High Load Domestic)');
      setConsumerNo('3000028912');
      setAddress('#1204, Sector 21-A, Chandigarh 160022');
      setMeterNo('MTR-771109');
      setRateCategory('LTDS-III');
      setFromDate('2026-06-30');
      setToDate('2026-07-30');
      setBillingDays(30);
      setPrevReading(15000);
      setCurrReading(15450);
      setConsumption(450);
      setContractedLoad(5.0);
      setRecordedLoad(4.2);
      setFppaPercent(-5.77);
    } else if (preset === 'sample_nds1') {
      setConsumerName('NDS-I Commercial (Spot Billing Spec)');
      setConsumerNo('3000031120');
      setAddress('Shop 14, Main Market, Sector 17, Chandigarh 160017');
      setMeterNo('MTR-882201');
      setRateCategory('NDS-I');
      setFromDate('2026-06-30');
      setToDate('2026-07-28');
      setBillingDays(28);
      setPrevReading(28500);
      setCurrReading(28696);
      setConsumption(196);
      setContractedLoad(0.0);
      setRecordedLoad(0.0);
      setFppaPercent(-5.77);
    }
  };

  const runCalculation = async () => {
    setCalcLoading(true);
    try {
      const res = await fetch('/api/billing/calculator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rate_category: rateCategory,
          from_date: fromDate,
          to_date: toDate,
          billing_days: Number(billingDays),
          total_consumption: Number(consumption),
          contracted_load_kw: Number(contractedLoad),
          recorded_load_kw: Number(recordedLoad),
          fppa_percent: Number(fppaPercent),
        }),
      });
      const data = await res.json();
      if (data.success && data.calculator) {
        setCalcResult(data.calculator);
      }
    } catch (err) {
      console.error('Calculation error:', err);
    } finally {
      setCalcLoading(false);
    }
  };

  useEffect(() => {
    runCalculation();
  }, [rateCategory, fromDate, toDate, billingDays, consumption, contractedLoad, recordedLoad, fppaPercent]);

  return (
    <div className="min-h-screen bg-[#F4F4F0] text-[#141414] font-sans flex flex-col">
      {/* Header Banner */}
      <header className="bg-[#141414] text-white border-b border-[#262626] px-6 py-4 flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div className="flex items-center space-x-3">
          <div className="bg-[#E4E3E0] p-2 text-[#141414] rounded">
            <Zap className="w-6 h-6 fill-current" />
          </div>
          <div>
            <h1 className="text-xl font-bold font-mono tracking-tight text-white flex items-center gap-2">
              Electricity Billing System
              <span className="bg-[#E4E3E0] text-[#141414] text-xs font-mono px-2 py-0.5 rounded font-bold">SWAGGER UI</span>
            </h1>
            <p className="text-xs text-gray-400 font-mono">Interactive OpenAPI 3.0 REST Specification & API Explorer</p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono">
          <div className="flex items-center gap-2 bg-[#262626] px-3 py-1.5 rounded border border-gray-800">
            <Cpu className="w-4 h-4 text-emerald-400" />
            <span className="text-gray-300">Target Server:</span>
            <span className="text-emerald-400 font-bold">http://0.0.0.0:3000/api</span>
          </div>
          <div className="flex items-center gap-2 bg-[#262626] px-3 py-1.5 rounded border border-gray-800">
            <Terminal className="w-4 h-4 text-blue-400" />
            <span className="text-gray-300">Spec File:</span>
            <a href="/api/swagger.json" target="_blank" rel="noreferrer" className="text-blue-400 underline font-bold">swagger.json</a>
          </div>
        </div>
      </header>

      {/* Authentication Quick Toolbar */}
      <section className="bg-[#E4E3E0] border-b border-[#141414]/20 px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" /> Quick Authorize JWT:
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => handleQuickLogin('admin', 'Admin')}
              disabled={loadingRole === 'Admin'}
              className="bg-[#141414] text-white hover:bg-black px-3 py-1.5 rounded text-xs font-mono flex items-center gap-1.5 transition-colors"
            >
              <User className="w-3.5 h-3.5 text-amber-400" />
              {loadingRole === 'Admin' ? 'Authenticating...' : 'Login as Admin'}
            </button>
            <button
              onClick={() => handleQuickLogin('supervisor', 'Supervisor')}
              disabled={loadingRole === 'Supervisor'}
              className="bg-[#262626] text-white hover:bg-black px-3 py-1.5 rounded text-xs font-mono flex items-center gap-1.5 transition-colors"
            >
              <User className="w-3.5 h-3.5 text-blue-400" />
              {loadingRole === 'Supervisor' ? 'Authenticating...' : 'Login as Supervisor'}
            </button>
            <button
              onClick={() => handleQuickLogin('agent', 'Field Agent')}
              disabled={loadingRole === 'Field Agent'}
              className="bg-[#333333] text-white hover:bg-black px-3 py-1.5 rounded text-xs font-mono flex items-center gap-1.5 transition-colors"
            >
              <User className="w-3.5 h-3.5 text-emerald-400" />
              {loadingRole === 'Field Agent' ? 'Authenticating...' : 'Login as Agent'}
            </button>
          </div>
        </div>

        {/* Active Token Display */}
        <div className="flex items-center gap-2">
          {currentUser && (
            <span className="bg-[#141414] text-white text-[11px] font-mono px-2.5 py-1 rounded flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              Logged in as: <strong className="text-amber-300">{currentUser.username}</strong> ({currentUser.role})
            </span>
          )}

          {authToken ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                readOnly
                value={`Bearer ${authToken}`}
                className="bg-white border border-gray-400 text-xs font-mono px-2 py-1 rounded w-64 text-gray-700 truncate focus:outline-none"
              />
              <button
                onClick={handleCopyToken}
                className="bg-[#141414] hover:bg-black text-white px-2.5 py-1 rounded text-xs font-mono flex items-center gap-1 transition-colors"
                title="Copy Bearer Token"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                onClick={() => { setAuthToken(''); setCurrentUser(null); }}
                className="text-xs font-mono text-red-600 hover:underline px-2"
              >
                Clear
              </button>
            </div>
          ) : (
            <span className="text-xs font-mono text-gray-500 italic">
              No JWT set. Click a button or use Swagger's "Authorize" modal below.
            </span>
          )}
        </div>
      </section>

      {authError && (
        <div className="bg-red-100 border-l-4 border-red-500 text-red-700 px-6 py-2 text-xs font-mono">
          Authentication error: {authError}
        </div>
      )}

      {/* Navigation Tabs Bar */}
      <div className="bg-[#141414] border-b border-[#262626] px-6 py-2 flex items-center justify-between text-xs font-mono">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('hierarchy')}
            className={`px-4 py-2 rounded-t font-bold transition-all flex items-center gap-2 ${
              activeTab === 'hierarchy'
                ? 'bg-amber-400 text-[#141414] shadow'
                : 'text-gray-400 hover:text-white bg-[#262626]'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-black" />
            Admin MR Assignment Flow (Cycle ➔ Ledger)
          </button>
          <button
            onClick={() => setActiveTab('calculator')}
            className={`px-4 py-2 rounded-t font-bold transition-all flex items-center gap-2 ${
              activeTab === 'calculator'
                ? 'bg-white text-[#141414] shadow'
                : 'text-gray-400 hover:text-white bg-[#262626]'
            }`}
          >
            <Zap className="w-4 h-4 text-emerald-600" />
            CPDL FY 2026-27 Detailed Tariff Calculator
          </button>
          <button
            onClick={() => setActiveTab('swagger')}
            className={`px-4 py-2 rounded-t font-bold transition-all flex items-center gap-2 ${
              activeTab === 'swagger'
                ? 'bg-white text-[#141414] shadow'
                : 'text-gray-400 hover:text-white bg-[#262626]'
            }`}
          >
            <Terminal className="w-4 h-4 text-blue-500" />
            OpenAPI / Swagger API Docs
          </button>
        </div>
        <div className="text-gray-400 italic">
          {activeTab === 'hierarchy' ? 'Admin MR Hierarchy Flow' : activeTab === 'calculator' ? 'Live Tariff Calculation Engine' : 'Interactive API Tester'}
        </div>
      </div>

      {authError && (
        <div className="bg-red-100 border-l-4 border-red-500 text-red-700 px-6 py-2 text-xs font-mono">
          Authentication error: {authError}
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 p-4 md:p-6 bg-[#F4F4F0] overflow-y-auto">
        {activeTab === 'hierarchy' && (
          <div className="max-w-7xl mx-auto">
            <AdminHierarchyAssignment authToken={authToken} />
          </div>
        )}

        {activeTab === 'calculator' && (
          <div className="max-w-6xl mx-auto space-y-6">
            
            {/* Quick Presets & Sample Loader Bar */}
            <div className="bg-purple-900 text-white rounded-lg p-4 shadow-lg border-2 border-purple-950 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400 animate-pulse" />
                <div>
                  <h3 className="font-mono font-bold text-sm text-amber-300">
                    Official CPDL Spot Bill Formats (Load Sample Data)
                  </h3>
                  <p className="text-xs text-purple-200">
                    Select a reference bill format to populate consumer metadata, tariff slabs, and consumption readings.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => loadPreset('image')}
                  className="bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold px-3 py-1.5 rounded transition shadow border border-amber-500 flex items-center gap-1"
                >
                  <Zap className="w-3.5 h-3.5" /> Sample Image Bill (SH PRITAM SINGH)
                </button>
                <button
                  onClick={() => loadPreset('sample1')}
                  className="bg-purple-800 hover:bg-purple-700 text-white text-xs font-bold px-3 py-1.5 rounded transition border border-purple-600"
                >
                  Sample 1 (LTDS-I)
                </button>
                <button
                  onClick={() => loadPreset('sample2')}
                  className="bg-purple-800 hover:bg-purple-700 text-white text-xs font-bold px-3 py-1.5 rounded transition border border-purple-600"
                >
                  Sample 2 (LTDS-II)
                </button>
                <button
                  onClick={() => loadPreset('sample_ltds3')}
                  className="bg-purple-800 hover:bg-purple-700 text-white text-xs font-bold px-3 py-1.5 rounded transition border border-purple-600"
                >
                  LTDS-III
                </button>
                <button
                  onClick={() => loadPreset('sample_nds1')}
                  className="bg-purple-800 hover:bg-purple-700 text-white text-xs font-bold px-3 py-1.5 rounded transition border border-purple-600"
                >
                  NDS-I
                </button>
                <button
                  onClick={() => loadPreset('sample3')}
                  className="bg-purple-800 hover:bg-purple-700 text-white text-xs font-bold px-3 py-1.5 rounded transition border border-purple-600"
                >
                  NDS-II
                </button>
              </div>
            </div>

            {/* LIVE AUTHENTIC CPDL SPOT BILL STATEMENT DISPLAY */}
            <div className="space-y-2">
              <CPDLBillStatement
                data={{
                  consumer_name: consumerName,
                  consumer_no: consumerNo,
                  billing_address: address,
                  tariff_category: rateCategory,
                  sanctioned_load_kw: Number(contractedLoad),
                  meter_no: meterNo,
                  previous_reading_kwh: Number(prevReading),
                  present_reading_kwh: Number(currReading),
                  net_consumption: Number(consumption),
                  previous_reading_date: fromDate,
                  present_reading_date: toDate,
                  days_billed: Number(billingDays),
                  current_bill_net: calcResult?.grand_total_net ?? 694.00,
                  arrears_previous_balance: calcResult?.arrears ?? 0.00,
                  net_amount_payable: calcResult?.net_payable ?? 694.00,
                  amount_after_due_date: calcResult?.amount_after_due ?? 704.00,
                  fixed_charges: calcResult?.fixed_charge_amount ?? 25.15,
                  consumption_charges: calcResult?.total_energy_charge_amount ?? 658.75,
                  electricity_duty: calcResult?.government_duty_amount ?? 17.73,
                  mc_tax: calcResult?.municipal_charge_amount ?? 31.52,
                  fppca_charge: calcResult?.fppa_amount ?? -39.46,
                  other_charges: calcResult?.other_charges_amount ?? 0.31,
                  total_charges: calcResult?.subtotal_amount ?? 694.00,
                  total_rebates: calcResult?.fppa_amount ?? -39.46,
                  adj_pre_bill_fppca: calcResult?.fppa_amount ?? -39.46,
                  due_date_cash: '24.08.2026',
                  due_date_online: '21.08.2026',
                  bill_date: '30.07.2026',
                  bill_month: 'JUL-2026',
                }}
                onDownloadPDF={() => {
                  window.open('/api/billing/pdf/sample/1', '_blank');
                }}
              />
            </div>

            {/* Input Controls Card */}
            <div className="bg-white border-2 border-[#141414] rounded-lg p-6 shadow-md">
              <div className="flex items-center justify-between mb-4 border-b border-gray-200 pb-3">
                <h2 className="text-lg font-bold font-mono text-[#141414] flex items-center gap-2">
                  <Zap className="w-5 h-5 text-amber-500 fill-amber-500" />
                  Live Spot Bill Inputs & Consumer Details
                </h2>
                <span className="text-xs font-mono bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full font-bold">
                  Calculates Live
                </span>
              </div>

              {/* Consumer details input row */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-mono mb-4 bg-purple-50 p-3 rounded border border-purple-200">
                <div>
                  <label className="block text-purple-900 font-bold mb-1">Consumer Name</label>
                  <input
                    type="text"
                    value={consumerName}
                    onChange={(e) => setConsumerName(e.target.value)}
                    className="w-full border border-purple-300 rounded px-2.5 py-1.5 bg-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-purple-900 font-bold mb-1">CA Number (Consumer No)</label>
                  <input
                    type="text"
                    value={consumerNo}
                    onChange={(e) => setConsumerNo(e.target.value)}
                    className="w-full border border-purple-300 rounded px-2.5 py-1.5 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-purple-900 font-bold mb-1">Meter Serial No</label>
                  <input
                    type="text"
                    value={meterNo}
                    onChange={(e) => setMeterNo(e.target.value)}
                    className="w-full border border-purple-300 rounded px-2.5 py-1.5 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-purple-900 font-bold mb-1">Billing Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full border border-purple-300 rounded px-2.5 py-1.5 bg-white text-[11px]"
                  />
                </div>
              </div>

              {/* Meter readings and tariff category row */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-mono">
                <div>
                  <label className="block text-gray-700 font-bold mb-1">Rate Category</label>
                  <select
                    value={rateCategory}
                    onChange={(e) => setRateCategory(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 bg-gray-50 focus:bg-white font-bold"
                  >
                    <option value="LTDS-I">LTDS-I (Domestic Flat Rate - BPL)</option>
                    <option value="LTDS-II">LTDS-II (Domestic Telescopic)</option>
                    <option value="LTDS-III">LTDS-III (Domestic High Load)</option>
                    <option value="NDS-I">NDS-I (Non-Domestic Low Voltage)</option>
                    <option value="NDS-II">NDS-II (Non-Domestic General Commercial)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1">Previous Meter Reading</label>
                  <input
                    type="number"
                    value={prevReading}
                    onChange={(e) => {
                      const p = Number(e.target.value);
                      setPrevReading(p);
                      setConsumption(Math.max(0, currReading - p));
                    }}
                    className="w-full border border-gray-300 rounded px-3 py-2 bg-gray-50 font-bold text-gray-800"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1">Present Meter Reading</label>
                  <input
                    type="number"
                    value={currReading}
                    onChange={(e) => {
                      const c = Number(e.target.value);
                      setCurrReading(c);
                      setConsumption(Math.max(0, c - prevReading));
                    }}
                    className="w-full border border-gray-300 rounded px-3 py-2 bg-gray-50 font-bold text-purple-900"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1">Total Billed Units (kWh/kVAh)</label>
                  <input
                    type="number"
                    value={consumption}
                    onChange={(e) => setConsumption(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded px-3 py-2 bg-amber-50 font-black text-amber-900"
                  />
                </div>
                <div>
                  <label className="block text-gray-700 font-bold mb-1">From Date</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 bg-gray-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1">To Date</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 bg-gray-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1">Billing Days</label>
                  <input
                    type="number"
                    value={billingDays}
                    onChange={(e) => setBillingDays(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded px-3 py-2 bg-gray-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1">Contracted Load (KW)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={contractedLoad}
                    onChange={(e) => setContractedLoad(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded px-3 py-2 bg-gray-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1">Recorded Load (KW)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={recordedLoad}
                    onChange={(e) => setRecordedLoad(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded px-3 py-2 bg-gray-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1">FPPA %</label>
                  <input
                    type="number"
                    step="0.01"
                    value={fppaPercent}
                    onChange={(e) => setFppaPercent(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded px-3 py-2 bg-gray-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-black"
                  />
                </div>
              </div>
            </div>

            {/* Rendered Line Item Spreadsheet Table */}
            {calcResult && (
              <div className="bg-white border-2 border-[#141414] rounded-lg p-6 shadow-xl">
                <div className="border-b-2 border-black pb-3 mb-4 flex justify-between items-center">
                  <h3 className="text-md font-bold font-mono uppercase text-black">
                    {calcResult.title}
                  </h3>
                  <span className="text-xs font-mono text-gray-500">
                    Slab days: {calcResult.slab_days} | Billing Days: {calcResult.billing_days}
                  </span>
                </div>

                {/* Header Information Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-y-2 gap-x-4 mb-6 text-xs font-mono bg-gray-50 p-4 rounded border border-gray-200">
                  <div><span className="text-gray-500">Rate Category:</span> <strong className="text-black">{calcResult.rate_category}</strong></div>
                  <div><span className="text-gray-500">From Date:</span> <strong className="text-black">{calcResult.from_date}</strong></div>
                  <div><span className="text-gray-500">To Date:</span> <strong className="text-black">{calcResult.to_date}</strong></div>
                  <div><span className="text-gray-500">Billing Days:</span> <strong className="text-black">{calcResult.billing_days}</strong></div>
                  <div><span className="text-gray-500">Total Consumption:</span> <strong className="text-emerald-700 text-sm">{calcResult.total_consumption} units</strong></div>
                  <div><span className="text-gray-500">Contracted Load (KW):</span> <strong className="text-black">{calcResult.contracted_load_kw} KW</strong></div>
                  <div><span className="text-gray-500">85% of Load (KW):</span> <strong className="text-black">{calcResult.load_85_percent_kw} KW</strong></div>
                  <div><span className="text-gray-500">Recorded Load (KW):</span> <strong className="text-black">{calcResult.recorded_load_kw} KW</strong></div>
                </div>

                {/* Line Items Table */}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs font-mono">
                    <thead>
                      <tr className="bg-blue-50 border-b-2 border-blue-200 text-left text-blue-900">
                        <th className="py-2.5 px-4 font-bold border-r border-blue-200">Line Item</th>
                        <th className="py-2.5 px-4 font-bold text-center border-r border-blue-200">Billing Quantity</th>
                        <th className="py-2.5 px-4 font-bold text-center border-r border-blue-200">Rate</th>
                        <th className="py-2.5 px-4 font-bold text-right">Amount (Rs.)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {calcResult.line_items.map((item: any, idx: number) => {
                        const isTotalRow = item.line_item.startsWith('Total Energy Charges');
                        const isFppa = item.line_item.includes('FPPA');

                        return (
                          <tr
                            key={idx}
                            className={`${
                              isTotalRow
                                ? 'bg-amber-50 font-bold text-black border-t-2 border-amber-300'
                                : isFppa
                                ? 'bg-purple-50 text-purple-900 font-semibold'
                                : 'hover:bg-gray-50'
                            }`}
                          >
                            <td className="py-2 px-4 border-r border-gray-200">
                              {item.line_item}
                              {item.note && (
                                <span className="block text-[10px] text-purple-600 font-normal mt-0.5">
                                  ** {item.note}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-4 text-center border-r border-gray-200">
                              {item.billing_quantity}
                            </td>
                            <td className="py-2 px-4 text-center border-r border-gray-200">
                              {item.rate}
                            </td>
                            <td className={`py-2 px-4 text-right ${isFppa && item.amount < 0 ? 'text-red-600' : ''}`}>
                              {item.amount < 0 ? `- ₹${Math.abs(item.amount).toFixed(2)}` : `₹${Number(item.amount).toFixed(2)}`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-gray-100 font-bold border-t-2 border-black text-black">
                        <td colSpan={3} className="py-3 px-4 uppercase text-left border-r border-gray-300">
                          Subtotal (EC + FC + Duty + Municipal Charge)
                        </td>
                        <td className="py-3 px-4 text-right text-sm text-blue-900 font-extrabold">
                          ₹{calcResult.subtotal_amount?.toFixed(2)}
                        </td>
                      </tr>
                      <tr className="bg-[#141414] text-white font-extrabold text-sm">
                        <td colSpan={3} className="py-3.5 px-4 uppercase tracking-wider text-left border-r border-gray-700">
                          NET TOTAL PAYABLE (WITH FPPA)
                        </td>
                        <td className="py-3.5 px-4 text-right text-amber-400 text-lg">
                          ₹{calcResult.grand_total_net?.toFixed(2)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'swagger' && (
          <div className="bg-white rounded-lg border border-gray-300 p-4">
            <SwaggerUI
              spec={spec}
              docExpansion="list"
              requestInterceptor={(req: any) => {
                if (authToken) {
                  req.headers['Authorization'] = `Bearer ${authToken}`;
                }
                return req;
              }}
              defaultModelsExpandDepth={1}
              persistAuthorization={true}
            />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-[#141414] text-gray-400 text-xs font-mono px-6 py-3 border-t border-[#262626] flex items-center justify-between">
        <div>Electricity Billing System API - OpenAPI 3.0</div>
        <div>All Rights Reserved &copy; 2026</div>
      </footer>
    </div>
  );
}
