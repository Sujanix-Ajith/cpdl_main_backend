import ExcelJS from "exceljs";

export interface SpotBillInput {
  // Utility & Header
  utility_name?: string;
  bill_title?: string;
  bill_no?: string;
  bill_month?: string;
  bill_cycle?: string;
  bill_date?: string;
  bill_type?: string;
  print_date_time?: string;

  // Consumer Identifiers
  consumer_name?: string;
  billing_address?: string;
  house_no?: string;
  mobile?: string;
  email?: string;
  pan?: string;
  gst?: string;
  ca_no?: string;
  old_ac_no?: string;
  bp_no?: string;
  installation_no?: string;
  group_no?: string;
  group_ledger?: string;
  ledger_no?: string;

  // Connection
  connection_status?: string;
  tariff_category?: string;
  sanctioned_load_kw?: number;
  contract_demand_kva?: number;
  security_amount?: number;
  energization_date?: string;
  supply_voltage?: string;
  division?: string;
  sub_division?: string;
  portion_no?: string;
  pole_id?: string;
  dt_no?: string;
  sequence_no?: number;
  solar_capacity?: string;

  // Meter
  meter_no?: string;
  meter_status?: string;
  meter_type?: string;
  mdi_capable?: string;

  // Reading & Consumption
  previous_reading_date?: string;
  present_reading_date?: string;
  days_billed?: number;
  reading_frequency?: string;
  meter_multiplier?: number;
  prev_reading_kwh?: number;
  present_reading_kwh?: number;
  prev_reading_export_kwh?: number;
  present_reading_export_kwh?: number;

  // Custom charges/rebates input overrides
  fppca_rate_percent?: number;
  other_charges?: number;
  acd_interest?: number;
  arrears?: number;
  last_payment_amount?: number;
  last_payment_date?: string;
  due_date_cash?: string;
  due_date_online?: string;
}

export function computeSpotBill(input: SpotBillInput) {
  // 1. Core Header & Consumer details with sample defaults
  const utility_name = input.utility_name || "CPDL";
  const bill_title = input.bill_title || "Spot Bill";
  const bill_no = input.bill_no || "801000087693";
  const bill_month = input.bill_month || "JUL-2026";
  const bill_date = input.bill_date || "30.07.2026";
  const bill_type = input.bill_type || "Normal";
  const print_date_time = input.print_date_time || "30.07.2026 19:35:22";

  const consumer_name = input.consumer_name || "SH PRITAM SINGH";
  const billing_address = input.billing_address || "0103 56A, AMBEDKAR COLONY, SECTOR 56, Chandigarh 160055";
  const ca_no = input.ca_no || "3000079391";
  const old_ac_no = input.old_ac_no || "104HB44003220X";
  const bp_no = input.bp_no || "5000028700";
  const installation_no = input.installation_no || "4000045827";
  const group_no = input.group_no || "G-1B";

  const connection_status = input.connection_status || "LIVE";
  let tariff_category = (input.tariff_category || "LTDS-II").toUpperCase();
  const sanctioned_load_kw = input.sanctioned_load_kw !== undefined ? Number(input.sanctioned_load_kw) : 1.0;
  const contract_demand_kva = input.contract_demand_kva !== undefined ? Number(input.contract_demand_kva) : 1.0;
  const security_amount = input.security_amount !== undefined ? Number(input.security_amount) : 409.00;

  const meter_no = input.meter_no || "CH1E216782";
  const mdi_capable = input.mdi_capable || "No";
  const previous_reading_date = input.previous_reading_date || "30.06.2026";
  const present_reading_date = input.present_reading_date || "30.07.2026";
  const days_billed = input.days_billed !== undefined && input.days_billed > 0 ? Number(input.days_billed) : 30;
  const billing_period_months = Number((days_billed / 30.416666666666668).toFixed(2));

  const prev_reading_kwh = input.prev_reading_kwh !== undefined ? Number(input.prev_reading_kwh) : 28544;
  const present_reading_kwh = input.present_reading_kwh !== undefined ? Number(input.present_reading_kwh) : 28741;
  const meter_multiplier = input.meter_multiplier !== undefined ? Number(input.meter_multiplier) : 1.0;
  const raw_units = (present_reading_kwh - prev_reading_kwh) * meter_multiplier;
  const net_consumption = Math.max(0, Number(raw_units.toFixed(2))); // 197 kWh

  // Rule 2: LTDS-I -> LTDS-II BPL Norm Check Rollover
  let rolled_over = false;
  if ((tariff_category === "LTDS-I" || tariff_category === "LTDS-1") && (net_consumption > 100 || sanctioned_load_kw > 0.25)) {
    tariff_category = "LTDS-II";
    rolled_over = true;
  }

  // Tariff configuration lookup
  let fc_rate = 30.00;
  let qty_basis: 'flat' | 'kW' | 'kVA' = 'kW';
  let slabs = [2.95, 3.75, 4.80, 5.00, 5.40];
  let duty_rate = 0.09;
  let is_flat_tariff = false;

  if (tariff_category === "LTDS-I" || tariff_category === "LTDS-1") {
    fc_rate = 30.00;
    qty_basis = 'flat';
    slabs = [2.90];
    duty_rate = 0.09;
    is_flat_tariff = true;
  } else if (tariff_category === "LTDS-III") {
    fc_rate = 30.00;
    qty_basis = 'kW';
    slabs = [3.00, 3.80, 4.85, 5.05, 5.45];
    duty_rate = 0.09;
  } else if (tariff_category.includes("NDS")) {
    fc_rate = 120.00;
    qty_basis = 'kVA';
    slabs = [4.60, 4.80, 5.75];
    duty_rate = 0.11;
  } else {
    // Default LTDS-II
    fc_rate = 30.00;
    qty_basis = 'kW';
    slabs = [2.95, 3.75, 4.80, 5.00, 5.40];
    duty_rate = 0.09;
  }

  // 4. Proration factor f = billed_days / (365 / 12)
  const f_proration = days_billed / (365 / 12);

  // 5. Billing demand & fixed charges
  let billing_demand = 1.0;
  let fixed_charge = 0.0;

  if (qty_basis === 'flat') {
    billing_demand = 1.0;
    fixed_charge = Number((fc_rate * 1 * f_proration).toFixed(2));
  } else {
    const base_load = qty_basis === 'kVA' ? contract_demand_kva : sanctioned_load_kw;
    const floor_load = Number((0.85 * base_load).toFixed(3));
    const recorded_mdi = mdi_capable.toLowerCase() === "yes" ? 0 : 0; // fallback to floor if no MDI
    billing_demand = Math.max(recorded_mdi, floor_load);
    fixed_charge = Number((fc_rate * billing_demand * f_proration).toFixed(2)); // 30 * 0.85 * 30/30.41666 = 25.15
  }

  // 6. Slab width scaled to days
  const slab_width = 100 * (days_billed / 30); // 100 kWh for 30 days

  // 7. Energy charges (telescopic)
  let consumption_charge = 0.0;
  const slab_breakdown: Array<{ name: string; units: number; rate: number; amount: number }> = [];

  if (is_flat_tariff) {
    consumption_charge = Number((net_consumption * slabs[0]).toFixed(2));
    slab_breakdown.push({
      name: `Flat Rate (${slabs[0].toFixed(2)})`,
      units: net_consumption,
      rate: slabs[0],
      amount: consumption_charge,
    });
  } else {
    let remaining = net_consumption;
    let total_ec = 0.0;

    for (let i = 0; i < slabs.length; i++) {
      if (remaining <= 0) break;
      const rate = slabs[i];
      const take = (i === slabs.length - 1) ? remaining : Math.min(remaining, slab_width);
      const amt = Number((take * rate).toFixed(2));
      total_ec += amt;
      remaining -= take;

      let slabName = `Slab ${i + 1}`;
      if (i === 0) slabName = `Slab 1 (0.0 - ${slab_width.toFixed(1)} kWh)`;
      else if (i === 1) slabName = `Slab 2 (${slab_width.toFixed(1)} - ${(2 * slab_width).toFixed(1)} kWh)`;
      else if (i === 2) slabName = `Slab 3 (${(2 * slab_width).toFixed(1)} - ${(3 * slab_width).toFixed(1)} kWh)`;
      else slabName = `Slab ${i + 1} (> ${(i * slab_width).toFixed(1)} kWh)`;

      slab_breakdown.push({ name: slabName, units: Number(take.toFixed(2)), rate, amount: amt });
    }
    consumption_charge = Number(total_ec.toFixed(2)); // 658.75
  }

  // 8. FPPCA calculation: -5.77% * (energy_charges + fixed_charges)
  const fppca_rate_percent = input.fppca_rate_percent !== undefined ? Number(input.fppca_rate_percent) : -5.77;
  const fppca_base = consumption_charge + fixed_charge; // 658.75 + 25.15 = 683.90
  const fppca_adj = Number(((fppca_rate_percent / 100.0) * fppca_base).toFixed(2)); // -39.46

  // 9. Taxes: Electricity duty (9p / 11p) and MC tax (16p flat across all tariffs)
  const mc_tax_rate = 0.16;
  const mc_tax = Number((net_consumption * mc_tax_rate).toFixed(2)); // 197 * 0.16 = 31.52

  const electricity_duty = Number((net_consumption * duty_rate).toFixed(2)); // 197 * 0.09 = 17.73

  // 10 & 11. Aggregation & Rounding Plug
  const charges_raw = Number((fixed_charge + consumption_charge + fppca_adj + electricity_duty + mc_tax).toFixed(2)); // 693.69
  const current_bill_net = Math.round(charges_raw); // 694.00
  const other_charges = input.other_charges !== undefined ? Number(input.other_charges) : Number((current_bill_net - charges_raw).toFixed(2)); // 0.31

  const total_charges = Number((fixed_charge + consumption_charge + mc_tax + electricity_duty + other_charges).toFixed(2)); // 694.00

  const acd_interest = input.acd_interest !== undefined ? Number(input.acd_interest) : 0;
  const total_rebates = Number(fppca_adj.toFixed(2));

  // 12. Arrears & DPS
  const arrears = input.arrears !== undefined ? Number(input.arrears) : 0.0;
  const raw_payable = current_bill_net + arrears;
  const net_amount_payable = Math.round(raw_payable);

  // DPS amount is flat Rs 10 or 1.5%
  const dps = 10.00;
  const amount_after_due_date = Math.round((net_amount_payable + dps));

  const due_date_cash = input.due_date_cash || "24.08.2026";
  const due_date_online = input.due_date_online || "21.08.2026";

  return {
    summary: {
      consumer_name,
      ca_no,
      tariff_category,
      rolled_over,
      sanctioned_load_kw,
      net_consumption_kwh: net_consumption,
      total_charges_rs: total_charges,
      fppca_adj_rs: fppca_adj,
      current_bill_net_rs: current_bill_net,
      arrears_rs: arrears,
      net_amount_payable_rs: net_amount_payable,
      amount_after_due_date_rs: amount_after_due_date,
    },
    sections: {
      A_utility_header: {
        utility_name,
        bill_title,
        bill_no,
        bill_month,
        bill_cycle: "—",
        bill_date,
        bill_type,
        print_date_time,
        qr_code: "(QR)",
      },
      B_consumer_identifiers: {
        consumer_name,
        billing_address,
        house_no: "—",
        mobile: input.mobile || "98******98",
        email: "—",
        pan: "—",
        gst: "—",
        ca_no,
        old_ac_no,
        bp_no,
        installation_no,
        group_no,
        group_ledger: "—",
        ledger_no: "—",
      },
      C_connection_premise: {
        connection_status,
        tariff_category,
        rolled_over,
        sanctioned_load_kw: `${sanctioned_load_kw.toFixed(3)} KW`,
        contract_demand_kva: `${contract_demand_kva.toFixed(3)} KVA`,
        security_amount: security_amount.toFixed(2),
        energization_date: input.energization_date || "08.02.2014",
        supply_voltage: "220 V",
        division: "DIV-I",
        sub_division: "S/D NO.4",
        portion_no: "104HB400",
        sequence_no: input.sequence_no || 12,
      },
      D_meter_box: {
        meter_no,
        meter_status: "OK",
        meter_type: "Single Phase",
        mdi_capable,
      },
      E_reading_consumption: {
        previous_reading_date,
        present_reading_date,
        days_billed,
        reading_frequency: "Monthly",
        billing_period_months,
        meter_multiplier,
        prev_reading_kwh,
        present_reading_kwh,
        net_consumption,
        billing_demand_kw: billing_demand,
        slab_width,
        slab_breakdown,
      },
      F_charges: {
        fixed_charges: fixed_charge.toFixed(2),
        consumption_charges: consumption_charge.toFixed(2),
        fppca_rate_percent: `${fppca_rate_percent}%`,
        fppca_amount: fppca_adj.toFixed(2),
        mc_tax: mc_tax.toFixed(2),
        electricity_duty: electricity_duty.toFixed(2),
        other_charges: other_charges.toFixed(2),
        total_charges: total_charges.toFixed(2),
      },
      G_rebates: {
        adj_pre_bill_fppca: fppca_adj.toFixed(2),
        acd_interest: acd_interest.toFixed(2),
        total_rebates: total_rebates.toFixed(2),
      },
      H_totals_arrears_payable: {
        current_bill_net: current_bill_net.toFixed(2),
        arrears_previous_balance: arrears.toFixed(2),
        last_payment_amount: (input.last_payment_amount || 192.00).toFixed(2),
        last_payment_date: input.last_payment_date || "17.06.2026",
        net_amount_payable: net_amount_payable.toFixed(2),
        amount_within_due_date: net_amount_payable.toFixed(2),
        delayed_payment_surcharge_dps: dps.toFixed(2),
        amount_after_due_date: amount_after_due_date.toFixed(2),
        due_date_cash,
        due_date_online,
      },
    },
    calculation_logic: [
      { step: 1, name: "Net Consumption", formula: "(Present Reading - Previous Reading) * Multiplier", input: `(${present_reading_kwh} - ${prev_reading_kwh}) * ${meter_multiplier}`, result: `${net_consumption} kWh` },
      { step: 2, name: "Billing Demand", formula: "max(Recorded MDI, 85% * Sanctioned Load)", input: `max(0, 0.85 * ${sanctioned_load_kw})`, result: `${billing_demand.toFixed(3)} kW` },
      { step: 3, name: "Fixed Charges", formula: "Rate (₹30/kW) * Billing Demand * (Billed Days / (365/12))", input: `30 * ${billing_demand.toFixed(3)} * (${days_billed} / 30.4167)`, result: `₹${fixed_charge.toFixed(2)}` },
      { step: 4, name: "Consumption Charges", formula: "Telescopic sum across scaled slabs (width = 100 * days / 30)", input: slab_breakdown.map(s => `${s.units}u @ ₹${s.rate}`).join(" + "), result: `₹${consumption_charge.toFixed(2)}` },
      { step: 5, name: "FPPCA Adjustment", formula: "FPPCA Rate % * (Energy Charges + Fixed Charges)", input: `${fppca_rate_percent}% * (${consumption_charge} + ${fixed_charge})`, result: `₹${fppca_adj.toFixed(2)}` },
      { step: 6, name: "Electricity Duty", formula: "Duty Rate (₹0.09) * Billed Units", input: `0.09 * ${net_consumption}`, result: `₹${electricity_duty.toFixed(2)}` },
      { step: 7, name: "MC Tax", formula: "MC Rate (₹0.16) * Billed Units", input: `0.16 * ${net_consumption}`, result: `₹${mc_tax.toFixed(2)}` },
      { step: 8, name: "Other Charges / Rounding", formula: "Rounding plug to reach whole Rupee bill amount", input: `${current_bill_net} - ${charges_raw.toFixed(2)}`, result: `₹${other_charges.toFixed(2)}` },
      { step: 9, name: "Total Charges / Current Bill", formula: "Fixed + Energy + FPPCA + Duty + MC Tax + Rounding Plug", input: `${fixed_charge} + ${consumption_charge} + (${fppca_adj}) + ${electricity_duty} + ${mc_tax} + ${other_charges}`, result: `₹${current_bill_net.toFixed(2)}` },
      { step: 10, name: "Net Amount Payable", formula: "Current Bill Net + Arrears", input: `${current_bill_net} + ${arrears}`, result: `₹${net_amount_payable.toFixed(2)}` },
      { step: 11, name: "Amount After Due Date", formula: "Net Amount Payable + DPS (₹10.00)", input: `${net_amount_payable} + ${dps}`, result: `₹${amount_after_due_date.toFixed(2)}` },
    ],
  };
}

export async function createSpotBillExcelWorkbook(input: SpotBillInput): Promise<Buffer> {
  const result = computeSpotBill(input);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CPDL Spot Billing Engine";
  workbook.created = new Date();

  // Sheet 1: Spot Bill Complete Inventory
  const wsBill = workbook.addWorksheet("Spot Bill Inventory");

  wsBill.columns = [
    { header: "#", key: "num", width: 8 },
    { header: "Field (as on bill)", key: "field", width: 35 },
    { header: "Sample Value / Calculated Result", key: "value", width: 45 },
    { header: "Billing Logic & Formula", key: "logic", width: 50 },
  ];

  // Header styling
  const headerRow = wsBill.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFF" } };
  headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "1E3A8A" } };
  headerRow.alignment = { vertical: "middle", horizontal: "center" };

  let rowIdx = 1;

  function addSectionHeader(title: string) {
    rowIdx++;
    const row = wsBill.addRow({ num: "", field: title, value: "", logic: "" });
    wsBill.mergeCells(`A${row.number}:D${row.number}`);
    row.font = { bold: true, size: 12, color: { argb: "1E3A8A" } };
    row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "DBEAFE" } };
  }

  function addDataRow(num: number | string, field: string, value: any, logic: string = "") {
    rowIdx++;
    const row = wsBill.addRow({ num, field, value: String(value), logic });
    row.alignment = { vertical: "middle" };
    if (typeof num === "number") {
      row.getCell(1).alignment = { horizontal: "center" };
    }
  }

  addSectionHeader("A. Utility / Bill Header");
  addDataRow(1, "Utility / Department name", result.sections.A_utility_header.utility_name, "Master Config");
  addDataRow(2, "Bill / document title", result.sections.A_utility_header.bill_title, "Master Config");
  addDataRow(3, "Bill no", result.sections.A_utility_header.bill_no, "Auto-generated Document ID");
  addDataRow(4, "Bill month", result.sections.A_utility_header.bill_month, "Billing Period Cycle");
  addDataRow(5, "Bill date", result.sections.A_utility_header.bill_date, "Date of Spot Reading");
  addDataRow(6, "Bill type", result.sections.A_utility_header.bill_type, "Normal / Revised");
  addDataRow(7, "Print date & time", result.sections.A_utility_header.print_date_time, "Timestamp");

  addSectionHeader("B. Consumer / Account Identifiers");
  addDataRow(10, "Consumer Name", result.sections.B_consumer_identifiers.consumer_name, "Master Account Record");
  addDataRow(11, "Billing Address", result.sections.B_consumer_identifiers.billing_address, "Master Account Record");
  addDataRow(17, "CA No", result.sections.B_consumer_identifiers.ca_no, "Unique Contract Account Number");
  addDataRow(18, "Old A/C No", result.sections.B_consumer_identifiers.old_ac_no, "Legacy Account Number");
  addDataRow(19, "BP No", result.sections.B_consumer_identifiers.bp_no, "Business Partner Number");
  addDataRow(20, "Installation No", result.sections.B_consumer_identifiers.installation_no, "Installation Master ID");
  addDataRow(21, "Group No", result.sections.B_consumer_identifiers.group_no, "Route Group Code");

  addSectionHeader("C. Connection / Premise");
  addDataRow(24, "Connection Status", result.sections.C_connection_premise.connection_status, "Live / Disconnected");
  addDataRow(25, "Tariff Category", result.sections.C_connection_premise.tariff_category, "Tariff Schedule Code (LTDS-I)");
  addDataRow(26, "Sanctioned Load", result.sections.C_connection_premise.sanctioned_load_kw, "Contracted Power Load (KW)");
  addDataRow(28, "Security Amount", `₹${result.sections.C_connection_premise.security_amount}`, "Security Deposit");

  addSectionHeader("D. Meter Box Details");
  addDataRow(38, "Meter No", result.sections.D_meter_box.meter_no, "Physical Meter Serial");
  addDataRow(39, "Meter Status", result.sections.D_meter_box.meter_status, "OK / Faulty");
  addDataRow(40, "Meter Type", result.sections.D_meter_box.meter_type, "Single Phase / Three Phase");

  addSectionHeader("E. Reading & Consumption");
  addDataRow(42, "Previous Reading Date", result.sections.E_reading_consumption.previous_reading_date, "Last Billing Date");
  addDataRow(43, "Present Reading Date", result.sections.E_reading_consumption.present_reading_date, "Current Reading Date");
  addDataRow(44, "No. of Days Billed", result.sections.E_reading_consumption.days_billed, "Present Date - Previous Date");
  addDataRow(49, "Prev Reading (Old)", result.sections.E_reading_consumption.prev_reading_kwh, "Meter Index Start");
  addDataRow(50, "Present Reading (New)", result.sections.E_reading_consumption.present_reading_kwh, "Meter Index End");
  addDataRow(51, "Net Consumption (kWh)", result.sections.E_reading_consumption.net_consumption, "Present Reading - Previous Reading");

  addSectionHeader("F. Charges Breakdown");
  addDataRow(69, "Fixed Charges (ZFC)", `₹${result.sections.F_charges.fixed_charges}`, "= ₹30.00 * (Days Billed / 30)");
  addDataRow(70, "Consumption Charges (ZEC)", `₹${result.sections.F_charges.consumption_charges}`, "= Net Consumption * Tariff Rate (67 kWh * ₹2.90)");
  addDataRow(71, "FPPCA Rate %", result.sections.F_charges.fppca_rate_percent, "Fuel Cost Rate % (-4.93%)");
  addDataRow(73, "MC Tax (ZMCT)", `₹${result.sections.F_charges.mc_tax}`, "= Net Consumption * ₹0.16");
  addDataRow(74, "Electricity Duty (ZGD)", `₹${result.sections.F_charges.electricity_duty}`, "= Net Consumption * ₹0.09");
  addDataRow(84, "Other Charges / Rounding", `₹${result.sections.F_charges.other_charges}`, "Minor Rounding Adjustment");
  addDataRow(85, "Total Charges (Gross)", `₹${result.sections.F_charges.total_charges}`, "= Fixed + Consumption + MC Tax + Duty + Other Charges");

  addSectionHeader("G. Rebates & Allowances");
  addDataRow(87, "Adj. of Pre. Bill / FPPCA", `₹${result.sections.G_rebates.adj_pre_bill_fppca}`, "= FPPCA Rate % * (Consumption Charge + Fixed Charge)");
  addDataRow(91, "ACD Interest Credit", `₹${result.sections.G_rebates.acd_interest}`, "Annual Security Deposit Interest Credit");
  addDataRow(100, "Total Rebates", `₹${result.sections.G_rebates.total_rebates}`, "= Sum of Rebate Lines");

  addSectionHeader("H. Totals & Net Payable");
  addDataRow(101, "Current Bill (Net)", `₹${result.sections.H_totals_arrears_payable.current_bill_net}`, "= Total Charges + FPPCA Adjustment");
  addDataRow(102, "Arrears / Previous Balance", `₹${result.sections.H_totals_arrears_payable.arrears_previous_balance}`, "Credit / Dues Balance from Previous Bills");
  addDataRow(105, "Net Amount Payable", `₹${result.sections.H_totals_arrears_payable.net_amount_payable}`, "= Current Bill Net + Arrears (Rounded)");
  addDataRow(107, "Delayed Payment Surcharge (DPS)", `₹${result.sections.H_totals_arrears_payable.delayed_payment_surcharge_dps}`, "Surcharge if Paid After Due Date");
  addDataRow(108, "Amount After Due Date", `₹${result.sections.H_totals_arrears_payable.amount_after_due_date}`, "= Net Amount Payable + DPS");

  // Sheet 2: Calculation Logic Matrix
  const wsLogic = workbook.addWorksheet("Calculation Logic Matrix");
  wsLogic.columns = [
    { header: "Step #", key: "step", width: 10 },
    { header: "Line Item Name", key: "name", width: 30 },
    { header: "Mathematical Formula", key: "formula", width: 45 },
    { header: "Sample Input Values", key: "input", width: 35 },
    { header: "Calculated Result", key: "result", width: 25 },
  ];

  const logicHeader = wsLogic.getRow(1);
  logicHeader.font = { bold: true, color: { argb: "FFFFFF" } };
  logicHeader.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "047857" } };
  logicHeader.alignment = { vertical: "middle", horizontal: "center" };

  result.calculation_logic.forEach((item) => {
    wsLogic.addRow({
      step: item.step,
      name: item.name,
      formula: item.formula,
      input: item.input,
      result: item.result,
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
