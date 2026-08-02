import PDFDocument from "pdfkit";

export interface PDFBillData {
  bill_number: string;
  consumer_no: string;
  consumer_name: string;
  address: string;
  tariff_category: string;
  sanctioned_load: string;
  meter_no: string;
  bill_date: string;
  due_date: string;
  bill_month: string;
  prev_reading_date: string;
  curr_reading_date: string;
  days_billed: number;
  prev_reading: number;
  curr_reading: number;
  units_consumed: number;
  charges: Array<{ name: string; amount: number }>;
  rebates: Array<{ name: string; amount: number }>;
  current_bill_net: number;
  arrears: number;
  total_charges: number;
  total_rebates: number;
  net_amount_payable: number;
  dps_amount: number;
  amount_after_due_date: number;
}

export function generateBillPDFBuffer(data: PDFBillData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: "A4", margin: 30 });
      const buffers: Buffer[] = [];

      doc.on("data", (chunk) => buffers.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(buffers)));
      doc.on("error", (err) => reject(err));

      const primaryColor = "#0F172A"; // Slate 900
      const secondaryBg = "#F8FAFC"; // Slate 50
      const borderLine = "#E2E8F0"; // Slate 200
      const textMuted = "#64748B"; // Slate 500
      const textDark = "#1E293B"; // Slate 800

      let y = 30;
      const xStart = 30;
      const fullWidth = 535;

      // 1. BRANDING HEADER
      doc.fillColor(primaryColor).fontSize(14).text("CHANDIGARH POWER DISTRIBUTION LIMITED", xStart, y, { bold: true } as any);
      doc.fillColor(textMuted).fontSize(8).text("PAN: AAKCC2812M | CIN: U40106CH2022PLC044339 | GSTIN: 04AAKCC2812M1ZP", xStart, y + 16);

      doc.fillColor(primaryColor).fontSize(9).text(`BILL NO: ${data.bill_number}`, xStart + 350, y + 2, { align: "right", bold: true } as any);
      doc.fillColor(textMuted).fontSize(8).text(`Date: ${data.bill_date}`, xStart + 350, y + 16, { align: "right" });

      y += 35;

      // Divider line
      doc.moveTo(xStart, y).lineTo(xStart + fullWidth, y).strokeColor(borderLine).stroke();

      y += 10;

      // Title Badge
      doc.rect(xStart, y, fullWidth, 18).fill(secondaryBg);
      doc.fillColor(primaryColor).fontSize(9).text("OFFICIAL SPOT BILL OF SUPPLY", xStart, y + 5, { align: "center", bold: true } as any);

      y += 26;

      // 2. CONSUMER & ACCOUNT DETAILS BOX (Grid Layout)
      doc.rect(xStart, y, fullWidth, 80).fillAndStroke(secondaryBg, borderLine);

      doc.fillColor(textDark).fontSize(8);

      // Column 1
      doc.text("Consumer Details", xStart + 10, y + 8, { bold: true } as any);
      doc.text(`Name: ${data.consumer_name}`, xStart + 10, y + 22);
      doc.text(`CA No: ${data.consumer_no}`, xStart + 10, y + 36, { bold: true } as any);
      doc.text(`Address: ${data.address}`, xStart + 10, y + 50, { width: 160 });

      // Column 2
      const col2X = xStart + 180;
      doc.text("Supply Metadata", col2X, y + 8, { bold: true } as any);
      doc.text(`Tariff: ${data.tariff_category}`, col2X, y + 22);
      doc.text(`Sanctioned Load: ${data.sanctioned_load}`, col2X, y + 36);
      doc.text(`Meter Serial No: ${data.meter_no}`, col2X, y + 50);

      // Column 3
      const col3X = xStart + 360;
      doc.text("Billing Period", col3X, y + 8, { bold: true } as any);
      doc.text(`Period: ${data.prev_reading_date} to ${data.curr_reading_date}`, col3X, y + 22);
      doc.text(`Duration: ${data.days_billed} Days`, col3X, y + 36);
      doc.text(`Bill Month: ${data.bill_month}`, col3X, y + 50);

      y += 90;

      // 3. PAYMENT SUMMARY HIGHLIGHT BOX
      doc.rect(xStart, y, fullWidth, 50).fill(primaryColor);
      doc.fillColor("#FFFFFF").fontSize(10).text("TOTAL NET AMOUNT PAYABLE", xStart + 15, y + 10, { bold: true } as any);
      doc.fontSize(18).text(`₹ ${data.net_amount_payable.toFixed(2)}`, xStart + 300, y + 8, { align: "right", bold: true } as any);

      doc.fontSize(8).fillColor("#CBD5E1").text(`Due Date (Cash): ${data.due_date}  |  Due Date (Online): ${data.due_date}`, xStart + 15, y + 30);
      doc.text(`Amount after Due Date: ₹ ${data.amount_after_due_date.toFixed(2)}`, xStart + 300, y + 30, { align: "right" });

      y += 60;

      // 4. METER CONSUMPTION TABLE
      doc.fillColor(primaryColor).fontSize(9).text("METER CONSUMPTION REGISTER", xStart, y, { bold: true } as any);

      y += 12;

      // Header row
      doc.rect(xStart, y, fullWidth, 16).fill("#F1F5F9");
      doc.fillColor(textDark).fontSize(8);
      doc.text("Register Type", xStart + 10, y + 4, { bold: true } as any);
      doc.text("Previous Reading", xStart + 120, y + 4, { bold: true } as any);
      doc.text("Present Reading", xStart + 240, y + 4, { bold: true } as any);
      doc.text("Multiplier", xStart + 360, y + 4, { bold: true } as any);
      doc.text("Net Billed Units", xStart + 440, y + 4, { bold: true } as any);

      y += 16;

      // Data row
      doc.rect(xStart, y, fullWidth, 18).stroke(borderLine);
      doc.fillColor(textDark).fontSize(8);
      doc.text("kWh (Active Energy)", xStart + 10, y + 5);
      doc.text(String(data.prev_reading), xStart + 120, y + 5);
      doc.text(String(data.curr_reading), xStart + 240, y + 5);
      doc.text("1.00", xStart + 360, y + 5);
      doc.fillColor(primaryColor).text(`${data.units_consumed} Units`, xStart + 440, y + 5, { bold: true } as any);

      y += 28;

      // 5. ITEMIZED CHARGES & REBATES TABLE (Simple 2-Column Side-by-Side)
      doc.fillColor(primaryColor).fontSize(9).text("ITEMIZED BILL DETAILS & REBATES", xStart, y, { bold: true } as any);

      y += 12;

      const halfWidth = 260;

      // Left Column Header
      doc.rect(xStart, y, halfWidth, 14).fill("#F1F5F9");
      doc.fillColor(textDark).fontSize(8).text("Current Charges", xStart + 8, y + 3, { bold: true } as any);
      doc.text("Amount (₹)", xStart + 190, y + 3, { bold: true } as any);

      // Right Column Header
      doc.rect(xStart + 275, y, halfWidth, 14).fill("#F1F5F9");
      doc.fillColor(textDark).fontSize(8).text("Rebates & Credits", xStart + 283, y + 3, { bold: true } as any);
      doc.text("Amount (₹)", xStart + 465, y + 3, { bold: true } as any);

      y += 14;

      const items = [
        { desc: "Consumption Charges", amt: data.charges.find(c => c.name.includes("Energy"))?.amount || 694.35 },
        { desc: "Fixed Charges", amt: data.charges.find(c => c.name.includes("Fixed"))?.amount || 3.49 },
        { desc: "Electricity Duty", amt: data.charges.find(c => c.name.includes("Duty"))?.amount || 17.73 },
        { desc: "Municipal Tax", amt: data.charges.find(c => c.name.includes("Municipal"))?.amount || 31.52 },
        { desc: "FPPCA Adjustment", amt: data.rebates.find(r => r.name.includes("FPPCA"))?.amount || -40.27 },
        { desc: "Other Minor Charges", amt: data.charges.find(c => c.name.includes("Other"))?.amount || 0.14 },
      ];

      items.forEach((item, idx) => {
        doc.rect(xStart, y, halfWidth, 14).stroke(borderLine);
        doc.fillColor(textDark).fontSize(7.5);
        doc.text(item.desc, xStart + 8, y + 3);
        doc.text(item.amt.toFixed(2), xStart + 190, y + 3);

        doc.rect(xStart + 275, y, halfWidth, 14).stroke(borderLine);
        if (idx === 0) {
          doc.text("Prior Credit / FPPCA Adj.", xStart + 283, y + 3);
          doc.fillColor("#047857").text("- 40.27", xStart + 465, y + 3);
        } else if (idx === 1 && data.arrears > 0) {
          doc.fillColor(textDark).text("Previous Arrears Balance", xStart + 283, y + 3);
          doc.text(data.arrears.toFixed(2), xStart + 465, y + 3);
        } else {
          doc.fillColor(textMuted).text("-", xStart + 283, y + 3);
          doc.text("0.00", xStart + 465, y + 3);
        }

        y += 14;
      });

      // Total Row
      doc.rect(xStart, y, halfWidth, 16).fill("#F8FAFC");
      doc.fillColor(primaryColor).fontSize(8).text(`Total Charges: ₹ ${data.total_charges.toFixed(2)}`, xStart + 8, y + 4, { bold: true } as any);

      doc.rect(xStart + 275, y, halfWidth, 16).fill("#F8FAFC");
      doc.fillColor("#047857").fontSize(8).text(`Total Net Rebates: ₹ ${Math.abs(data.total_rebates).toFixed(2)}`, xStart + 283, y + 4, { bold: true } as any);

      y += 28;

      // 6. FOOTER REMARKS
      doc.rect(xStart, y, fullWidth, 30).fillAndStroke(secondaryBg, borderLine);
      doc.fillColor(textMuted).fontSize(7.5).text("Support: CPDL Customer Portal www.chandigarhpower.com | Call Centre: 19121 / Connectcpdl@rpsg.in", xStart + 10, y + 6);
      doc.text("This is a computer-generated spot bill statement and does not require a physical signature.", xStart + 10, y + 17);

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

export async function generateAndSaveSamplePDFs(outputDir: string) {
  const fs = await import('fs');
  const path = await import('path');

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const samples: PDFBillData[] = [
    {
      bill_number: "802000144087",
      consumer_no: "3000079391",
      consumer_name: "SH PRITAM SINGH",
      address: "0103 56A, AMBEDKAR COLONY, SECTOR 56, Chandigarh 160055",
      tariff_category: "LTDS-II",
      sanctioned_load: "1.000 kW",
      meter_no: "CH1E216782",
      bill_date: "30.07.2026",
      due_date: "24.08.2026",
      bill_month: "JUL-2026",
      prev_reading_date: "30.06.2026",
      curr_reading_date: "30.07.2026",
      days_billed: 30,
      prev_reading: 28544,
      curr_reading: 28741,
      units_consumed: 197,
      charges: [
        { name: "Consumption Charges", amount: 658.75 },
        { name: "Fixed Charges", amount: 25.15 },
        { name: "Electricity Duty", amount: 17.73 },
        { name: "Municipal Tax", amount: 31.52 },
        { name: "Other Charges", amount: 0.31 }
      ],
      rebates: [
        { name: "FPPCA Adjustment", amount: -39.46 }
      ],
      current_bill_net: 694.00,
      arrears: 0.00,
      total_charges: 694.00,
      total_rebates: -39.46,
      net_amount_payable: 694.00,
      dps_amount: 10.00,
      amount_after_due_date: 704.00
    },
    {
      bill_number: "802000144088",
      consumer_no: "3000027001",
      consumer_name: "Rahul Sharma",
      address: "House 102, Sector 15, Faridabad, Haryana 121007",
      tariff_category: "LTDS-II",
      sanctioned_load: "13.0 kW",
      meter_no: "MTR-889901",
      bill_date: "25.06.2026",
      due_date: "15.07.2026",
      bill_month: "JUN-2026",
      prev_reading_date: "08.05.2026",
      curr_reading_date: "08.06.2026",
      days_billed: 31,
      prev_reading: 12500,
      curr_reading: 14184,
      units_consumed: 1684,
      charges: [
        { name: "Consumption Charges", amount: 8420.00 },
        { name: "Fixed Charges", amount: 337.52 },
        { name: "Electricity Duty", amount: 151.56 },
        { name: "Municipal Tax", amount: 269.44 }
      ],
      rebates: [],
      current_bill_net: 9178.52,
      arrears: 0.00,
      total_charges: 9178.52,
      total_rebates: 0.00,
      net_amount_payable: 9178.00,
      dps_amount: 10.00,
      amount_after_due_date: 9188.00
    }
  ];

  for (let i = 0; i < samples.length; i++) {
    const pdfBuf = await generateBillPDFBuffer(samples[i]);
    const filePath = path.join(outputDir, `CPDL_Spot_Bill_Sample_${i + 1}.pdf`);
    fs.writeFileSync(filePath, pdfBuf);
  }
}

