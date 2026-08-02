import os
from datetime import datetime
from decimal import Decimal
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch

class PDFBillGenerator:
    """Generates official Electricity Bill PDFs using ReportLab."""

    @staticmethod
    def generate_bill_pdf(bill_data: dict, output_dir: str) -> str:
        """
        Generates a PDF file for a generated bill.
        Returns the absolute file path of the created PDF.
        """
        os.makedirs(output_dir, exist_ok=True)
        bill_number = bill_data["bill_number"]
        filename = f"{bill_number}.pdf"
        filepath = os.path.join(output_dir, filename)

        doc = SimpleDocTemplate(
            filepath,
            pagesize=letter,
            rightMargin=36,
            leftMargin=36,
            topMargin=36,
            bottomMargin=36
        )

        styles = getSampleStyleSheet()
        
        # Custom Typography Styles
        title_style = ParagraphStyle(
            'CompanyTitle',
            parent=styles['Heading1'],
            fontSize=20,
            leading=24,
            textColor=colors.HexColor('#1E3A8A'),
            fontName='Helvetica-Bold'
        )
        
        subtitle_style = ParagraphStyle(
            'CompanySubtitle',
            parent=styles['Normal'],
            fontSize=10,
            leading=12,
            textColor=colors.HexColor('#4B5563'),
            fontName='Helvetica'
        )

        header_label_style = ParagraphStyle(
            'HeaderLabel',
            parent=styles['Normal'],
            fontSize=9,
            leading=11,
            textColor=colors.HexColor('#6B7280'),
            fontName='Helvetica'
        )

        header_value_style = ParagraphStyle(
            'HeaderValue',
            parent=styles['Normal'],
            fontSize=10,
            leading=13,
            textColor=colors.HexColor('#111827'),
            fontName='Helvetica-Bold'
        )

        cell_style = ParagraphStyle(
            'CellText',
            parent=styles['Normal'],
            fontSize=9,
            leading=12,
            textColor=colors.HexColor('#1F2937'),
            fontName='Helvetica'
        )

        cell_bold_style = ParagraphStyle(
            'CellBoldText',
            parent=styles['Normal'],
            fontSize=10,
            leading=13,
            textColor=colors.HexColor('#1E3A8A'),
            fontName='Helvetica-Bold'
        )

        elements = []

        # 1. Company Header
        company_info = [
            [
                Paragraph("<b>POWER UTILITY CORPORATION LTD.</b>", title_style),
                Paragraph(f"<b>OFFICIAL ELECTRICITY INVOICE</b><br/><font size=8 color='#6B7280'>Bill No: {bill_number}</font>", header_value_style)
            ],
            [
                Paragraph("123 Utility Circle, Sector 4, Tech City<br/>GSTIN: 07AAACP12341Z1 | Helpline: 1800-11-2233", subtitle_style),
                Paragraph(f"Billing Date: {datetime.now().strftime('%Y-%m-%d')}<br/>Due Date: {(datetime.now()).strftime('%Y-%m-%d')}", header_label_style)
            ]
        ]
        
        header_table = Table(company_info, colWidths=[3.8 * inch, 3.4 * inch])
        header_table.setStyle(TableStyle([
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
            ('ALIGN', (1,0), (1,-1), 'RIGHT'),
            ('BOTTOMPADDING', (0,0), (-1,-1), 2),
        ]))
        elements.append(header_table)
        elements.append(Spacer(1, 10))
        elements.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#1E3A8A'), spaceBefore=2, spaceAfter=12))

        # 2. Consumer Info & Meter Reading Info Cards
        consumer_no = bill_data.get("consumer_no", "")
        consumer_name = bill_data.get("consumer_name", "")
        tariff_cat = bill_data.get("tariff_category", "LTDS-II")
        address = bill_data.get("address", "N/A")
        meter_no = bill_data.get("meter_no", "N/A")

        prev_r = f"{float(bill_data.get('previous_reading', 0)):,.2f}"
        curr_r = f"{float(bill_data.get('current_reading', 0)):,.2f}"
        units = f"{float(bill_data.get('units', 0)):,.2f}"

        info_data = [
            [
                Paragraph("<b>CONSUMER DETAILS</b>", cell_bold_style),
                Paragraph("<b>METER READING & CONSUMPTION</b>", cell_bold_style)
            ],
            [
                Paragraph(f"<b>Consumer No:</b> {consumer_no}<br/><b>Name:</b> {consumer_name}<br/><b>Tariff Category:</b> {tariff_cat}<br/><b>Address:</b> {address}<br/><b>Meter No:</b> {meter_no}", cell_style),
                Paragraph(f"<b>Previous Reading:</b> {prev_r} kWh<br/><b>Current Reading:</b> {curr_r} kWh<br/><b>Units Consumed:</b> <font color='#1E3A8A'><b>{units} Units</b></font>", cell_style)
            ]
        ]

        info_table = Table(info_data, colWidths=[3.6 * inch, 3.6 * inch])
        info_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#F3F4F6')),
            ('PADDING', (0,0), (-1,-1), 8),
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
            ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#E5E7EB')),
            ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E5E7EB')),
        ]))
        elements.append(info_table)
        elements.append(Spacer(1, 15))

        # 3. Itemized Charges Breakdown Table
        elements.append(Paragraph("<b>ITEMIZED BILL CHARGES BREAKDOWN</b>", cell_bold_style))
        elements.append(Spacer(1, 6))

        charge_rows = [
            [
                Paragraph("<b>S.No</b>", cell_bold_style),
                Paragraph("<b>Charge Component Name</b>", cell_bold_style),
                Paragraph("<b>Amount (INR ₹)</b>", ParagraphStyle('RightBold', parent=cell_bold_style, alignment=2))
            ]
        ]

        details = bill_data.get("details", [])
        idx = 1
        for item in details:
            c_name = item.get("charge_name", "")
            amt = float(item.get("amount", 0.0))
            amt_str = f"₹ {amt:,.2f}" if amt >= 0 else f"- ₹ {abs(amt):,.2f}"
            
            charge_rows.append([
                Paragraph(str(idx), cell_style),
                Paragraph(c_name, cell_style),
                Paragraph(amt_str, ParagraphStyle('RightText', parent=cell_style, alignment=2))
            ])
            idx += 1

        charges_table = Table(charge_rows, colWidths=[0.8 * inch, 4.4 * inch, 2.0 * inch])
        charges_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#1E3A8A')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.white),
            ('PADDING', (0,0), (-1,-1), 6),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E5E7EB')),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F9FAFB')])
        ]))

        # Fix column header text color for PDF table header
        for col_i in range(3):
            charge_rows[0][col_i].style.textColor = colors.white

        elements.append(charges_table)
        elements.append(Spacer(1, 15))

        # 4. Total Amount Payable Box
        total_bill = float(bill_data.get("total_bill", 0.0))
        total_str = f"₹ {total_bill:,.2f}"

        total_data = [
            [
                Paragraph("<b>TOTAL AMOUNT PAYABLE:</b>", ParagraphStyle('GrandTitle', parent=styles['Normal'], fontSize=12, leading=14, textColor=colors.HexColor('#1E3A8A'), fontName='Helvetica-Bold')),
                Paragraph(f"<b>{total_str}</b>", ParagraphStyle('GrandAmt', parent=styles['Normal'], fontSize=16, leading=18, textColor=colors.HexColor('#1E3A8A'), fontName='Helvetica-Bold', alignment=2))
            ]
        ]

        total_table = Table(total_data, colWidths=[4.2 * inch, 3.0 * inch])
        total_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#FEF3C7')),
            ('BOX', (0,0), (-1,-1), 1.5, colors.HexColor('#F59E0B')),
            ('PADDING', (0,0), (-1,-1), 10),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE')
        ]))
        elements.append(total_table)
        elements.append(Spacer(1, 20))

        # 5. Terms & Payment Instructions
        instructions = (
            "<b>Payment Instructions & Notes:</b><br/>"
            "1. Pay on or before due date to avail prompt payment rebate where applicable.<br/>"
            "2. Late payments are subject to a delayed payment surcharge.<br/>"
            "3. Cheques / DDs should be drawn in favor of 'Power Utility Corporation Ltd.'<br/>"
            "4. This is a computer-generated bill and does not require a physical signature."
        )
        elements.append(Paragraph(instructions, ParagraphStyle('Notes', parent=styles['Normal'], fontSize=8, leading=11, textColor=colors.HexColor('#4B5563'))))

        # Build PDF
        doc.build(elements)
        return filepath
