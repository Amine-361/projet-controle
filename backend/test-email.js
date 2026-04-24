require('dotenv').config();
const { sendPVMail } = require('./src/utils/email');

console.log("Testing email with:");
console.log("Host:", process.env.SMTP_HOST);
console.log("User:", process.env.SMTP_USER);

async function test() {
  console.log("Starting test...");
  try {
    await sendPVMail('tt989652@gmail.com', 'Test Merchant', 'TEST-000');
    console.log("Test finished (check console for info)");
  } catch (e) {
    console.error("Test failed:", e);
  }
}

test();
