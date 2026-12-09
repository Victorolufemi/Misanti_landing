/**
 * Misanti waitlist → Google Sheet webhook.
 * 
 * Setup:
 *  1. Create a Google Sheet (e.g. "Misanti Waitlist").
 *  2. Extensions → Apps Script. Delete the sample code, paste this whole file, Save.
 *  3. Deploy → New deployment → type "Web app".
 *       Execute as: Me
 *       Who has access: Anyone
 *     Click Deploy, approve the Google permissions prompt.
 *  4. Copy the "Web app URL" (ends in /exec). That is your WAITLIST_WEBHOOK_URL.
 *  5. Pick "testWelcomeEmail" in the toolbar and click Run once. This approves the
 *     "send email as you" permission and sends a sample welcome email to you.
 *
 * Every signup gets a welcome email straight away (sent from the Google account that
 * owns this script; replies go to REPLY_TO). Gmail allows about 100 emails a day on a
 * free account. The "Welcome email" column shows "Sent …" or why it failed.
 *
 * If you edit this script later: Deploy → Manage deployments → edit (pencil) →
 * Version: "New version" → Deploy. The URL stays the same.
 */

const SHEET_NAME = "Waitlist";
const HEADERS = ["Joined at", "First name", "WhatsApp", "Email", "Source", "ID", "Welcome email"];

/* ---- Welcome email: edit these if the details change -------------------- */
// Off: the website now sends the welcome email through Brevo (from admin@misantiagency.com).
// Set to true only if you stop using Brevo and want Gmail to send it instead.
const SEND_WELCOME_EMAIL = false;
const SENDER_NAME = "Misanti";
const REPLY_TO = "admin@misantiagency.com"; // replies land in the Zoho inbox
const RELEASE_LABEL = "18 December";
const PRICE = "₦24,000";
const WHATSAPP_NUMBER = "2349135355926";
const WHATSAPP_DISPLAY = "+234 913 535 5926";
const SITE_URL = "https://misantiagency.com";

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000); // avoid two signups writing to the same row
  try {
    const data = JSON.parse(e.postData.contents);
    const sheet = getSheet_();

    sheet.appendRow([
      data.createdAt ? new Date(data.createdAt) : new Date(),
      clean_(data.firstName),
      // leading apostrophe keeps "+234…" as text instead of a number
      "'" + clean_(data.whatsapp),
      clean_(data.email),
      clean_(data.source),
      clean_(data.id),
      "",
    ]);
    const row = sheet.getLastRow();

    // The signup is saved at this point. A failed email must not lose it, so the
    // outcome is written to the "Welcome email" column instead of failing the request.
    if (SEND_WELCOME_EMAIL) {
      let status;
      try {
        sendWelcome_(String(data.firstName || "").trim(), String(data.email || "").trim());
        status = "Sent " + Utilities.formatDate(new Date(), "Africa/Lagos", "d MMM HH:mm");
      } catch (mailErr) {
        status = "Failed: " + String(mailErr).slice(0, 150);
      }
      sheet.getRange(row, HEADERS.length).setValue(status);
    }

    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Visiting the URL in a browser shows this — handy to confirm the deployment works.
function doGet() {
  return json_({ ok: true, message: "Misanti waitlist webhook is live." });
}

function sendWelcome_(firstName, email) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("no valid email");

  const name = firstName || "there";
  const waText =
    "Hello Misanti, I joined the waitlist for the Under 1M Media Vendor List." +
    (firstName ? " My name is " + firstName + "." : "");
  const waLink = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(waText);
  const subject = "You are on the list, " + name + " — The Under 1M Media Vendor List";

  const text = [
    "Hi " + name + ",",
    "",
    "Thank you for joining the waitlist for the Under 1M Media Vendor List by Misanti. Your spot is saved.",
    "",
    "Nothing is charged today.",
    "",
    "What happens next:",
    "1. We finish preparing the list.",
    "2. On " + RELEASE_LABEL + ", we message you on WhatsApp and email that it is ready.",
    "3. You pay " + PRICE + ", and your list arrives on WhatsApp and email as soon as your payment is confirmed.",
    "",
    "Not the right fit? Full refund within 72 hours of receiving the list.",
    "",
    "Questions? WhatsApp us on " + WHATSAPP_DISPLAY + " (" + waLink + ") or reply to this email. We reply within 24 hours.",
    "",
    "Misanti",
    SITE_URL,
  ].join("\n");

  const esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  const step = function (n, body) {
    return (
      '<tr><td style="padding:6px 12px 6px 0;vertical-align:top;color:#a80c0c;font-family:Georgia,serif;font-size:18px;">' +
      n + '</td><td style="padding:6px 0;color:#262320;font-size:15px;line-height:1.55;">' + body + "</td></tr>"
    );
  };

  const html =
    '<div style="margin:0;padding:32px 16px;background:#faf6ec;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#fcf9f2;border:1px solid #dccfb8;">' +
    '<tr><td style="padding:36px 36px 8px;font-family:Helvetica,Arial,sans-serif;">' +
    '<div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#9a7b36;">The Under 1M Media Vendor List</div>' +
    '<h1 style="margin:14px 0 6px;font-family:Georgia,serif;font-weight:normal;font-size:30px;line-height:1.2;color:#1a1816;">' +
    esc(name) + ', <em style="color:#a80c0c;">you are on the list.</em></h1>' +
    '<div style="width:48px;height:1px;background:#c9a96e;margin:18px 0;"></div>' +
    '<p style="margin:0 0 14px;color:#262320;font-size:15px;line-height:1.6;">Thank you for joining the waitlist for the Under 1M Media Vendor List by Misanti. Your spot is saved.</p>' +
    '<p style="margin:0 0 22px;color:#262320;font-size:15px;line-height:1.6;"><strong>Nothing is charged today.</strong></p>' +
    '<div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#9a7b36;margin-bottom:6px;">What happens next</div>' +
    '<table role="presentation" cellpadding="0" cellspacing="0">' +
    step("1", "We finish preparing the list.") +
    step("2", "On <strong>" + RELEASE_LABEL + "</strong>, we message you on WhatsApp and email that it is ready.") +
    step("3", "You pay " + PRICE + ", and your list arrives on WhatsApp and email as soon as your payment is confirmed.") +
    "</table>" +
    '<p style="margin:22px 0 26px;color:#5c5444;font-size:13px;line-height:1.6;">Not the right fit? Full refund within 72 hours of receiving the list.</p>' +
    '<a href="' + waLink + '" style="display:inline-block;background:#a80c0c;color:#fcf9f2;text-decoration:none;padding:13px 26px;font-size:13px;letter-spacing:2px;text-transform:uppercase;">Message us on WhatsApp</a>' +
    '<p style="margin:26px 0 0;color:#5c5444;font-size:13px;line-height:1.6;">Questions? WhatsApp ' + WHATSAPP_DISPLAY +
    ' or simply reply to this email. We reply within 24 hours.</p>' +
    "</td></tr>" +
    '<tr><td style="padding:24px 36px 32px;font-family:Georgia,serif;font-size:18px;color:#1a1816;">Misanti' +
    '<div style="font-family:Helvetica,Arial,sans-serif;font-size:12px;margin-top:4px;"><a href="' + SITE_URL + '" style="color:#9a7b36;">misantiagency.com</a></div>' +
    "</td></tr></table></div>";

  MailApp.sendEmail({
    to: email,
    subject: subject,
    body: text,
    htmlBody: html,
    name: SENDER_NAME,
    replyTo: REPLY_TO,
  });
}

/**
 * Run this once from the Apps Script editor (select it in the toolbar → Run) to
 * approve the "send email" permission and get a sample in your own inbox.
 */
function testWelcomeEmail() {
  sendWelcome_("Test", Session.getActiveUser().getEmail());
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  } else if (sheet.getRange(1, HEADERS.length).getValue() === "") {
    // Sheet made by an older version of this script: add the new column header.
    sheet.getRange(1, HEADERS.length).setValue(HEADERS[HEADERS.length - 1]).setFontWeight("bold");
  }
  return sheet;
}

// Stops a value like "=HYPERLINK(...)" from being run as a formula in the sheet.
function clean_(v) {
  const s = String(v == null ? "" : v).slice(0, 200);
  return /^[=+\-@]/.test(s) && !/^\+\d/.test(s) ? "'" + s : s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
