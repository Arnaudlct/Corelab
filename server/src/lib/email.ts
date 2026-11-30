import nodemailer from "nodemailer";

async function sendEmail(sendToUser: string, subject: string, text: string) {
    // Pendant les tests (Vitest), on n'envoie pas de vrais mails
    if (process.env.VITEST) return;

    const user = process.env.SMTP_USER;
    const password = process.env.SMTP_PASS;

    if (!user || !password)
        throw new Error("SMTP user et SMTP password ne sont pas définies")

    const transporter = nodemailer.createTransport({
        service: "gmail",
        host: "smtp.gmail.com",
        auth: {
            user: user,
            pass: password
        },
        secure: true,
        port: 465
    });

    await transporter.sendMail({
        from: user,
        to: sendToUser,
        subject: subject,
        html: text
    })
}

export default sendEmail;