const PDFDocument = require('pdfkit');
const axios = require('axios');

class AdvancedPDFGenerator {
    constructor() {
        // Sophisticated Professional Palette
        this.colors = {
            primary: '#0A2540',       // Deep Navy
            secondary: '#1A365D',     // Lighter Navy
            gold: '#CBA135',          // Rich Gold
            goldLight: '#E8C56C',     // Foil Highlight
            green: '#078930',         // Ethiopian Green
            yellow: '#FCDD09',        // Ethiopian Yellow
            red: '#DA121A',           // Ethiopian Red
            success: '#22C55E',       // Mint Green
            successBg: '#F0FDF4',
            textMain: '#1E293B',      // Slate 800
            textMuted: '#64748B',     // Slate 500
            bgLight: '#F8FAFC',       // Slate 50
            border: '#E2E8F0',        // Slate 200
            watermark: '#E2E8F0'
        };

        // Standard A4 Layout Config
        this.layout = {
            margin: 40,
            cardRadius: 12,
            pageWidth: 595.28,
            pageHeight: 841.89
        };
    }

    /**
     * Main Entry Point
     */
    async generateTCCCertificate(certificateData, paymentData = null, townId = null) {
        return new Promise(async (resolve, reject) => {
            try {
                console.log("📜 Rendering Secure TCC Certificate...");
                console.log("Payment Data received:", paymentData);
                console.log("Certificate Data payment_amount:", certificateData.payment_amount);

                // 1. Fetch Assets (Stamps & QR Code)
                const [stamps, qrBuffer] = await Promise.all([
                    this.fetchAllStampsForCertificate(townId || certificateData.town_id),
                    this.generateQRCode({
                        tcc: certificateData.tcc_number,
                        taxpayer_name: certificateData.taxpayer_name,
                        tin: certificateData.tin,
                        fayda_number: certificateData.fayda_number || '',
                        national_id_number: certificateData.national_id_number || '',
                        issue_date: certificateData.issue_date,
                        expiry_date: certificateData.expiry_date,
                        payment_amount: paymentData?.selected_payment_amount || certificateData.payment_amount || 0,
                        town: certificateData.town_name,
                        region: certificateData.region_name,
                        hash: this.generateSecurityHash(certificateData)
                    })
                ]);

                // 2. Initialize PDF Document
                const doc = new PDFDocument({
                    size: 'A4',
                    margin: this.layout.margin,
                    info: {
                        Title: `TCC - ${certificateData.taxpayer_name}`,
                        Author: 'Ministry of Revenue',
                        Subject: 'Tax Clearance Certificate'
                    }
                });

                const chunks = [];
                doc.on('data', c => chunks.push(c));
                doc.on('end', () => resolve(Buffer.concat(chunks)));

                // 3. Drawing Layers (Back to Front)
                this.drawBaseBackground(doc);
                this.drawSecurityWatermark(doc, certificateData.tin);
                this.drawGuillocheSecurityBorders(doc);
                this.drawOrnateBorders(doc);
                this.drawFlagRibbon(doc);
                
                this.drawOfficialHeader(doc, certificateData);
                this.drawTaxpayerIdentityCard(doc, certificateData);
                this.drawFinancialComplianceCard(doc, certificateData, paymentData);
                
                // 4. Footer Infrastructure (Stamps, QR, Seal)
                this.drawVerificationQR(doc, qrBuffer);
                this.drawDynamicStamps(doc, stamps);
                this.drawGoldSecuritySeal(doc);
                
                this.drawMicroPrintFooter(doc, certificateData);

                doc.end();
                console.log("✅ PDF Generation Complete.");
            } catch (err) {
                console.error("❌ PDF FATAL ERROR:", err);
                reject(err);
            }
        });
    }

    /* =========================================================
       BACKGROUND & VECTOR SECURITY
       ========================================================= */

    drawBaseBackground(doc) {
        doc.rect(0, 0, this.layout.pageWidth, this.layout.pageHeight).fill(this.colors.bgLight);
        doc.save();
        doc.circle(this.layout.pageWidth / 2, this.layout.pageHeight / 2, 350)
           .fillOpacity(0.04).fill(this.colors.primary);
        doc.restore();
    }

    drawSecurityWatermark(doc, tin) {
        doc.save();
        doc.translate(this.layout.pageWidth / 2, this.layout.pageHeight / 2);
        doc.rotate(-45);
        doc.font('Helvetica-Bold').fontSize(70).fillColor(this.colors.watermark).fillOpacity(0.3)
           .text('OFFICIAL TCC', -300, -40, { align: 'center', width: 600 });
        doc.fontSize(30).text(`VERIFIED TIN: ${tin || '000000'}`, -300, 40, { align: 'center', width: 600 });
        doc.restore();
    }

    drawGuillocheSecurityBorders(doc) {
        doc.save();
        doc.lineWidth(0.4).strokeOpacity(0.2).strokeColor(this.colors.primary);
        const drawWave = (offsetY, amplitude, frequency) => {
            doc.moveTo(this.layout.margin, offsetY);
            for (let x = this.layout.margin; x <= this.layout.pageWidth - this.layout.margin; x++) {
                const y = offsetY + Math.sin(x * frequency) * amplitude;
                doc.lineTo(x, y);
            }
            doc.stroke();
        };
        for(let i = 0; i < 6; i++) drawWave(35 + (i * 2.5), 6, 0.04 + (i * 0.01));
        for(let i = 0; i < 6; i++) drawWave(this.layout.pageHeight - 35 - (i * 2.5), 6, 0.04 + (i * 0.01));
        doc.restore();
    }

    drawOrnateBorders(doc) {
        const m = this.layout.margin;
        const w = this.layout.pageWidth;
        const h = this.layout.pageHeight;
        
        doc.roundedRect(m, m, w - (m * 2), h - (m * 2), 0).lineWidth(2.5).strokeColor(this.colors.primary).stroke();
        doc.roundedRect(m + 5, m + 5, w - (m * 2) - 10, h - (m * 2) - 10, 0).lineWidth(0.8).strokeColor(this.colors.gold).stroke();

        const cornerSize = 25;
        const drawCorner = (x, y, sx, sy) => {
            doc.save().translate(x, y).scale(sx, sy);
            doc.moveTo(0, 0).lineTo(cornerSize, 0).lineTo(cornerSize, 4).lineTo(4, 4).lineTo(4, cornerSize).lineTo(0, cornerSize).fill(this.colors.gold);
            doc.restore();
        };
        drawCorner(m, m, 1, 1);
        drawCorner(w - m, m, -1, 1);
        drawCorner(m, h - m, 1, -1);
        drawCorner(w - m, h - m, -1, -1);
    }

    drawFlagRibbon(doc) {
        const m = this.layout.margin;
        const w = this.layout.pageWidth - (m * 2);
        const drawSwoosh = (y, color) => {
            doc.path(`M ${m} ${y} Q ${m + w/3} ${y + 12} ${m + w/2} ${y} T ${m + w} ${y}`).lineWidth(5).strokeColor(color).stroke();
        };
        drawSwoosh(m + 12, this.colors.green);
        drawSwoosh(m + 17, this.colors.yellow);
        drawSwoosh(m + 22, this.colors.red);
    }

    /* =========================================================
       HEADER & CONTENT CARDS
       ========================================================= */

    drawOfficialHeader(doc, data) {
        const centerX = this.layout.pageWidth / 2;
        let y = 85;

        // Emblem Placeholder
        doc.circle(centerX, y + 15, 22).lineWidth(1.5).strokeColor(this.colors.gold).stroke();
        doc.fillColor(this.colors.gold).font('Helvetica-Bold').fontSize(22).text('★', centerX - 11, y + 4);

        y += 55;
        doc.fillColor(this.colors.primary).font('Helvetica-Bold').fontSize(15).text('FEDERAL DEMOCRATIC REPUBLIC OF ETHIOPIA', 0, y, { align: 'center' });
        doc.fillColor(this.colors.textMuted).fontSize(11).text('MINISTRY OF REVENUE', 0, y + 18, { align: 'center', letterSpacing: 2 });
        doc.fillColor(this.colors.primary).font('Times-Bold').fontSize(26).text('TAX CLEARANCE CERTIFICATE', 0, y + 50, { align: 'center' });

        doc.fillColor(this.colors.textMuted).font('Helvetica').fontSize(10)
           .text(`CERTIFICATE NO: `, centerX - 160, y + 90, { continued: true, align: 'right', width: 155 })
           .font('Helvetica-Bold').fillColor(this.colors.red).text(`${data.tcc_number || '---'}`);
           
        doc.fillColor(this.colors.textMuted).font('Helvetica')
           .text(`DATE OF ISSUE: `, centerX + 5, y + 90, { continued: true, width: 155 })
           .font('Helvetica-Bold').fillColor(this.colors.textMain).text(`${this.formatDate(data.issue_date)}`);
    }

    drawTaxpayerIdentityCard(doc, data) {
        const y = 285;
        const m = this.layout.margin + 20;
        const w = this.layout.pageWidth - (m * 2);

        doc.roundedRect(m, y, w, 135, this.layout.cardRadius).fillAndStroke('#FFFFFF', this.colors.border);
        doc.roundedRect(m, y, w, 35, this.layout.cardRadius).fill(this.colors.primary);
        doc.rect(m, y + 20, w, 15).fill(this.colors.primary);

        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(10).text('TAXPAYER IDENTIFICATION DETAILS', m + 15, y + 12, { letterSpacing: 1 });

        // Row 1
        this.drawDataField(doc, 'FULL NAME', data.taxpayer_name, m + 15, y + 50, 190);
        this.drawDataField(doc, 'TIN NUMBER', data.tin, m + 215, y + 50, 140);
        // FAYDA NUMBER - Now displayed prominently
        this.drawDataField(doc, 'FAYDA NUMBER', data.fayda_number || 'Not Provided', m + 365, y + 50, 120);
        
        // Row 2
        this.drawDataField(doc, 'NATIONAL ID', data.national_id_number || 'N/A', m + 15, y + 85, 190);
        this.drawDataField(doc, 'BUSINESS NAME', data.business_name || 'Self Employed', m + 215, y + 85, 140);
        this.drawDataField(doc, 'BUSINESS TYPE', data.business_type || 'Not Specified', m + 365, y + 85, 120);
        
        // Row 3
        this.drawDataField(doc, 'REGION', data.region_name || 'Not Specified', m + 15, y + 115, 190);
        this.drawDataField(doc, 'TOWN/CITY', data.town_name || 'Not Specified', m + 215, y + 115, 140);
        this.drawDataField(doc, 'VERIFIED EMAIL', data.email || 'N/A', m + 365, y + 115, 120);
    }

    drawFinancialComplianceCard(doc, data, paymentData) {
        const y = 435;
        const m = this.layout.margin + 20;
        const w = this.layout.pageWidth - (m * 2);
        
        // Get payment amount from paymentData or data
        let paymentAmount = 0;
        let paymentDate = null;
        
        if (paymentData && paymentData.selected_payment_amount) {
            paymentAmount = paymentData.selected_payment_amount;
            paymentDate = paymentData.payment_date;
        } else if (data.payment_amount) {
            paymentAmount = data.payment_amount;
            paymentDate = data.payment_date;
        } else if (data.total_paid) {
            paymentAmount = data.total_paid;
        }
        
        console.log(`Financial Card - Payment Amount: ${paymentAmount}, Date: ${paymentDate}`);

        doc.roundedRect(m, y, w, 120, this.layout.cardRadius).fillAndStroke(this.colors.successBg, this.colors.success);
        doc.circle(m + 35, y + 52, 18).fill(this.colors.success);
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(16).text('✓', m + 28, y + 44);

        doc.fillColor(this.colors.textMain).font('Helvetica-Bold').fontSize(13).text('STATUS: FULLY COMPLIANT', m + 70, y + 25);
        doc.fillColor(this.colors.textMuted).font('Helvetica').fontSize(9.5)
           .text(`The Ministry of Revenue confirms that the taxpayer has fulfilled all tax obligations.`, m + 70, y + 42, { width: w - 90 });
        
        // Display the payment amount prominently
        doc.fillColor(this.colors.primary).font('Helvetica-Bold').fontSize(14)
           .text(`PAYMENT AMOUNT: ETB ${this.formatCurrency(paymentAmount)}`, m + 70, y + 65);
        
        if (paymentDate) {
            doc.fillColor(this.colors.textMuted).font('Helvetica').fontSize(8)
               .text(`Payment Date: ${this.formatDate(paymentDate)}`, m + 70, y + 85);
        }
        
        doc.fillColor(this.colors.textMuted).font('Helvetica').fontSize(8)
           .text(`Certificate Valid: ${this.formatDate(data.issue_date)} - ${this.formatDate(data.expiry_date)}`, m + 70, y + 100);
    }

    drawDataField(doc, label, value, x, y, maxWidth) {
        doc.fillColor(this.colors.textMuted).font('Helvetica-Bold').fontSize(7.5).text(label, x, y);
        doc.fillColor(this.colors.textMain).font('Helvetica').fontSize(10.5).text(value || '-', x, y + 12, { width: maxWidth, ellipsis: true });
    }

    /* =========================================================
       FOOTER: STAMPS, QR & SEAL (GRID LAYOUT)
       ========================================================= */

    drawVerificationQR(doc, qrBuffer) {
        const x = 55, y = 575, size = 85;
        doc.roundedRect(x - 5, y - 5, size + 10, size + 10, 8).lineWidth(1).strokeColor(this.colors.border).stroke();
        if (qrBuffer) doc.image(qrBuffer, x, y, { width: size });
        doc.fillColor(this.colors.textMuted).font('Helvetica-Bold').fontSize(7).text('SCAN TO VERIFY', x, y + size + 10, { width: size, align: 'center' });
    }

    drawDynamicStamps(doc, stamps) {
        const y = 575;
        
        // Slot 1: Regional Stamp
        if (stamps?.regional_admin?.buffer) {
            doc.image(stamps.regional_admin.buffer, 165, y, { width: 75 });
            this.drawStampLabel(doc, 'REGIONAL STAMP', 165, y + 85, 75);
        }

        // Slot 2: National Stamp (Super Admin)
        if (stamps?.super_admin?.buffer) {
            doc.image(stamps.super_admin.buffer, 260, y, { width: 75 });
            this.drawStampLabel(doc, 'NATIONAL STAMP', 260, y + 85, 75);
        }

        // Slot 3: Town Admin Signature
        if (stamps?.town_admin?.buffer) {
            doc.image(stamps.town_admin.buffer, 355, y + 10, { width: 85 });
            this.drawStampLabel(doc, 'AUTHORIZED SIGNATURE', 355, y + 85, 85);
        } else {
            // Fallback signature line
            doc.moveTo(355, y + 50).lineTo(440, y + 50).lineWidth(0.5).strokeColor(this.colors.border).stroke();
            doc.fillColor(this.colors.textMuted).font('Helvetica').fontSize(7).text('Authorized Signature', 355, y + 55, { width: 85, align: 'center' });
        }
    }

    drawStampLabel(doc, text, x, y, width) {
        doc.fillColor(this.colors.textMuted).font('Helvetica-Bold').fontSize(7).text(text, x, y, { width: width, align: 'center' });
    }

    drawGoldSecuritySeal(doc) {
        const x = this.layout.pageWidth - 85, y = 615, radius = 32;
        doc.save();
        const points = 30, innerR = 26;
        doc.moveTo(x + radius, y);
        for (let i = 0; i <= points; i++) {
            const angle = (i / points) * Math.PI * 2;
            const r = i % 2 === 0 ? radius : innerR;
            doc.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
        }
        let grad = doc.linearGradient(x - radius, y - radius, x + radius, y + radius);
        grad.stop(0, this.colors.gold).stop(0.5, this.colors.goldLight).stop(1, this.colors.gold);
        doc.fillAndStroke(grad, '#A67C00');
        doc.circle(x, y, 20).lineWidth(1).strokeColor('#FFFFFF').strokeOpacity(0.4).stroke();
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7).text('OFFICIAL', x - 20, y - 8, { width: 40, align: 'center' }).text('SEAL', x - 20, y + 2, { width: 40, align: 'center' });
        doc.restore();
    }

    drawMicroPrintFooter(doc, data) {
        const y = this.layout.pageHeight - 55, m = this.layout.margin, w = this.layout.pageWidth - (m * 2);
        doc.moveTo(m, y).lineTo(m + w, y).lineWidth(0.5).strokeColor(this.colors.border).stroke();
        doc.fillColor(this.colors.textMuted).font('Courier').fontSize(6).text(`SECURITY HASH: ${this.generateSecurityHash(data)}`, m, y + 10);
        doc.fillColor(this.colors.textMuted).font('Helvetica').fontSize(8).text(`Valid until ${this.formatDate(data.expiry_date)}. Electronically secured by Ethiopian Ministry of Revenue Audit Systems.`, m, y + 22, { align: 'center', width: w });
        doc.fillColor(this.colors.textMuted).font('Helvetica').fontSize(7).text(`Generated on ${new Date().toLocaleString()} | Verified by ${data.reviewed_by_name || 'Ministry of Revenue'}`, m, y + 34, { align: 'center', width: w });
    }

    /* =========================================================
       UTILITIES
       ========================================================= */

    async fetchAllStampsForCertificate(townId) {
        if (!townId) return null;
        try {
            const port = process.env.PORT || 3000;
            const res = await axios.get(`http://127.0.0.1:${port}/api/stamp/certificate-stamps/${townId}`);
            const d = res.data;
            return {
                super_admin: { buffer: await this.fetchImageBuffer(d?.super_admin_stamp?.stamp_image_path) },
                regional_admin: { buffer: await this.fetchImageBuffer(d?.regional_admin_stamp?.stamp_image_path) },
                town_admin: { buffer: await this.fetchImageBuffer(d?.town_admin_signature?.signature_path) }
            };
        } catch (err) {
            console.error("Stamp fetch error:", err.message);
            return null;
        }
    }

    async fetchImageBuffer(path) {
        if (!path) return null;
        try {
            let cleanPath = path.replace(/\\/g, '/').replace(/^\/+/, '');
            const port = process.env.PORT || 3000;
            const url = path.startsWith('http') ? path : `http://127.0.0.1:${port}/${cleanPath}`;
            const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 4000 });
            return Buffer.from(res.data);
        } catch (err) {
            console.error("Image fetch error:", err.message);
            return null;
        }
    }

    async generateQRCode(data) {
        try {
            const res = await axios.get(`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(JSON.stringify(data))}`, { responseType: 'arraybuffer' });
            return Buffer.from(res.data);
        } catch (err) {
            console.error("QR generation error:", err.message);
            return null;
        }
    }

    generateSecurityHash(data) {
        const str = `${data.tin}-${data.tcc_number}-${data.issue_date}-${data.payment_amount || ''}`;
        let h = 0;
        for (let i = 0; i < str.length; i++) h = ((h << 5) - h) + str.charCodeAt(i);
        return `ETH-REV-${Math.abs(h).toString(16).toUpperCase()}-${Date.now().toString().slice(-4)}`;
    }

    formatDate(s) { 
        if (!s) return 'N/A';
        return new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
    }
    
    formatCurrency(n) { 
        return parseFloat(n).toLocaleString('en-US', { minimumFractionDigits: 2 });
    }
}

module.exports = new AdvancedPDFGenerator();