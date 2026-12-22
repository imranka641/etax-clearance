const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');

async function generateOfficialTCCPdf({ certificate, taxpayer, application, language = 'en', baseUrl = '' }) {
  const verifyBase = baseUrl || process.env.FRONTEND_URL || 'http://localhost:3000';
  const verifyUrl = `${verifyBase.replace(/\/$/, '')}/verify-certificate/${encodeURIComponent(certificate.tcc_number)}`;

  const qrBuffer = await QRCode.toBuffer(
    JSON.stringify({
      tcc_number: certificate.tcc_number,
      hash: certificate.verification_hash,
      verify_url: verifyUrl
    }),
    { errorCorrectionLevel: 'M', width: 160, margin: 1 }
  );

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 44, bottom: 44, left: 48, right: 48 },
        info: {
          Title: `Tax Clearance Certificate - ${certificate.tcc_number}`,
          Author: 'Ethiopian Ministry of Revenue',
          Subject: 'Official Tax Clearance Certificate'
        }
      });

      const chunks = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageW = doc.page.width;
      const pageH = doc.page.height;

      // Top Ministry Header Banner (Deep Navy + Ethiopian Accent Stripe)
      doc.rect(0, 0, pageW, 14).fill('#0F2744');
      doc.rect(0, 14, pageW / 3, 4).fill('#078930');
      doc.rect(pageW / 3, 14, pageW / 3, 4).fill('#FCDD09');
      doc.rect((pageW / 3) * 2, 14, pageW / 3, 4).fill('#DA121A');

      // Subtle border frame
      doc.rect(28, 32, pageW - 56, pageH - 64).lineWidth(1).strokeColor('#CBD5E1').stroke();

      // Header Titles
      doc.fillColor('#0F2744').font('Helvetica-Bold').fontSize(15)
        .text('FEDERAL DEMOCRATIC REPUBLIC OF ETHIOPIA', 48, 52, { align: 'center' });
      doc.fillColor('#1D4ED8').font('Helvetica-Bold').fontSize(12)
        .text('MINISTRY OF REVENUE / TAX CLEARANCE AUTHORITY', 48, 72, { align: 'center' });

      const subtitle = language === 'am'
        ? 'OFFICIAL TAX CLEARANCE CERTIFICATE (Amharic Edition / Ye-Gibir Nitsuhnet Misikir Wereket)'
        : 'OFFICIAL TAX CLEARANCE CERTIFICATE (TCC)';

      doc.fillColor('#059669').font('Helvetica-Bold').fontSize(14)
        .text(subtitle, 48, 98, { align: 'center' });

      // Certificate Reference Banner
      doc.roundedRect(48, 130, pageW - 96, 46, 6).fill('#F1F5F9').stroke('#CBD5E1');
      doc.fillColor('#475569').font('Helvetica-Bold').fontSize(9)
        .text('CERTIFICATE NUMBER', 64, 140);
      doc.fillColor('#0F2744').font('Helvetica-Bold').fontSize(15)
        .text(certificate.tcc_number, 64, 153);

      doc.fillColor('#475569').font('Helvetica-Bold').fontSize(9)
        .text('STATUS', 350, 140);
      const statusColor = certificate.status === 'REVOKED' ? '#DC2626' : '#059669';
      doc.fillColor(statusColor).font('Helvetica-Bold').fontSize(13)
        .text(certificate.status || 'ACTIVE', 350, 154);

      // Taxpayer Information Section
      let y = 200;
      doc.fillColor('#0F2744').font('Helvetica-Bold').fontSize(11)
        .text('TAXPAYER & CLEARANCE DETAILS', 48, y);
      doc.moveTo(48, y + 16).lineTo(pageW - 48, y + 16).lineWidth(0.75).strokeColor('#E2E8F0').stroke();

      y += 28;
      const rows = [
        ['Taxpayer Full Name', taxpayer.full_name || '-'],
        ['Business / Trade Name', taxpayer.business_name || taxpayer.full_name || '-'],
        ['Taxpayer Identification No. (TIN)', taxpayer.tin || '-'],
        ['Taxpayer Category', taxpayer.taxpayer_category || application.taxpayer_category || 'BUSINESS'],
        ['Application Reference', application.application_number || '-'],
        ['Clearance Purpose', application.purpose || '-'],
        ['Issuing Region & Office', certificate.issuing_authority || 'Ethiopian Ministry of Revenue'],
        ['Issue Date', String(certificate.issue_date)],
        ['Expiry Date', String(certificate.expiry_date)],
        ['Verification Hash', certificate.verification_hash || '-']
      ];

      rows.forEach(([label, val], idx) => {
        const bg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
        doc.rect(48, y - 4, pageW - 96, 24).fill(bg);
        doc.fillColor('#475569').font('Helvetica-Bold').fontSize(9.5).text(label, 58, y + 2, { width: 190 });
        doc.fillColor('#0F172A').font('Helvetica').fontSize(9.5).text(String(val), 255, y + 2, { width: 280 });
        y += 24;
      });

      // Certification Statement
      y += 18;
      doc.roundedRect(48, y, pageW - 96, 66, 6).fill('#ECFDF5').stroke('#A7F3D0');
      doc.fillColor('#065F46').font('Helvetica').fontSize(9.5).text(
        'This is to certify that the taxpayer named above has fulfilled all applicable tax filing, assessment, and payment obligations verified by the Ethiopian Tax Clearance System as of the issue date. This certificate remains valid until the stated expiry date unless earlier revoked or replaced.',
        62,
        y + 12,
        { width: pageW - 124, align: 'justify', lineGap: 3 }
      );

      // QR Code & Authority Sign-Off Footer
      y += 88;
      doc.image(qrBuffer, 52, y, { width: 96, height: 96 });
      doc.fillColor('#0F2744').font('Helvetica-Bold').fontSize(9.5)
        .text('PUBLIC VERIFICATION', 164, y + 6);
      doc.fillColor('#475569').font('Helvetica').fontSize(8.5)
        .text('Scan the QR code or verify online using the certificate number at:', 164, y + 22, { width: 230 });
      doc.fillColor('#1D4ED8').font('Helvetica').fontSize(8)
        .text(verifyUrl, 164, y + 48, { width: 230 });

      // Digital Seal Box on Right
      doc.roundedRect(pageW - 210, y + 4, 158, 86, 6).lineWidth(1).strokeColor('#0F2744').stroke();
      doc.fillColor('#0F2744').font('Helvetica-Bold').fontSize(9)
        .text('AUTHORIZED DIGITAL SEAL', pageW - 202, y + 14, { width: 142, align: 'center' });
      doc.fillColor('#059669').font('Helvetica-Bold').fontSize(10)
        .text('APPROVED & ISSUED', pageW - 202, y + 36, { width: 142, align: 'center' });
      doc.fillColor('#475569').font('Helvetica').fontSize(8)
        .text(certificate.issuing_authority || 'Ministry of Revenue', pageW - 202, y + 56, { width: 142, align: 'center' });

      // Footer
      doc.fillColor('#64748B').font('Helvetica').fontSize(8)
        .text(
          `Generated on ${new Date().toISOString().slice(0, 10)} · Language: ${language.toUpperCase()} · Ethiopian Tax Clearance Management System`,
          48,
          pageH - 56,
          { align: 'center', width: pageW - 96 }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generateOfficialTCCPdf };
