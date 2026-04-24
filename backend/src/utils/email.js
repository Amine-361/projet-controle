const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false, 
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

async function sendPVMail(to, merchantName, pvNumber, pdfData = null) {
  try {
    const attachments = [];
    if (pdfData) {
      attachments.push({
        filename: `PV_${pvNumber}.pdf`,
        content: pdfData,
        encoding: 'base64'
      });
    }

    const info = await transporter.sendMail({
      from: `"Direction du Commerce Guelma" <${process.env.SMTP_USER}>`,
      to,
      subject: `Notification de Procès-Verbal - N° ${pvNumber}`,
      text: `Bonjour ${merchantName},\n\nUn procès-verbal de constatation d'infraction (N° ${pvNumber}) a été établi à votre encontre par les services de contrôle de la Direction du Commerce de la Wilaya de Guelma.\n\nVous trouverez ci-joint une copie numérique du procès-verbal.\n\nCeci est un message automatique, merci de ne pas y répondre.`,
      html: `
        <div style="font-family: sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #c62828;">Direction du Commerce - Wilaya de Guelma</h2>
          <p>Bonjour <strong>${merchantName}</strong>,</p>
          <p>Un procès-verbal de constatation d'infraction a été établi à votre encontre. Vous trouverez le document officiel en pièce jointe de cet e-mail.</p>
          <div style="background: #f5f5f5; padding: 15px; border-radius: 8px; border-left: 4px solid #c62828;">
            <p style="margin: 0;"><strong>N° du PV :</strong> ${pvNumber}</p>
            <p style="margin: 5px 0 0 0;"><strong>Date :</strong> ${new Date().toLocaleDateString('fr-FR')}</p>
          </div>
          <p>Ceci est une notification informative. Vous serez contacté officiellement pour la suite de la procédure.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="font-size: 12px; color: #777;">Ceci est un message automatique, merci de ne pas y répondre.</p>
        </div>
      `,
      attachments
    });
    console.log('Email envoyé: %s', info.messageId);
    fs.appendFileSync(path.join(__dirname, '../../email_debug.log'), `[${new Date().toISOString()}] SUCCESS to ${to}: ${info.messageId} (Attached: ${!!pdfData})\n`);
  } catch (error) {
    console.error('Erreur lors de l\'envoi de l\'email:', error);
    fs.appendFileSync(path.join(__dirname, '../../email_debug.log'), `[${new Date().toISOString()}] ERROR to ${to}: ${error.message}\n`);
  }
}

module.exports = { sendPVMail };
