import type { SupabaseClient } from "@supabase/supabase-js";
import type { AdminDatabase } from "../../app/lib/admin-database";

type NotificationChannel = "email" | "in_app" | "push";

interface NotificationPayload {
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  channels?: NotificationChannel[];
  priority?: "low" | "normal" | "high";
}

interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

const emailTemplates: Record<string, (data: Record<string, unknown>) => EmailTemplate> = {
  registration_submitted: (data) => ({
    subject: "Your SSIH Registration Has Been Submitted",
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1a1a1a; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: #0D3C25; padding: 24px; border-radius: 8px 8px 0 0; text-align: center;">
          <h1 style="color: #62F8B3; margin: 0; font-size: 24px;">Sovereign Spatial Intelligence Hub</h1>
          <p style="color: #F7F4EC; margin: 8px 0 0;">Kenya National GIS Data Mesh</p>
        </div>
        <div style="background: #F7F4EC; padding: 24px; border: 1px solid #1E7A55; border-top: none; border-radius: 0 0 8px 8px;">
          <h2 style="color: #0D3C25; margin-top: 0;">Registration Submitted Successfully</h2>
          <p>Dear ${data.fullName || "Applicant"},</p>
          <p>Thank you for submitting your registration for the <strong>${data.portal || "SSIH"}</strong> portal. Your application has been received and is now pending administrative review.</p>
          <div style="background: #FFFFFF; border: 1px solid #1E7A55; border-radius: 6px; padding: 16px; margin: 16px 0;">
            <h3 style="margin: 0 0 12px; color: #0D3C25;">Application Details</h3>
            <p style="margin: 4px 0;"><strong>Portal:</strong> ${data.portal || "Not specified"}</p>
            <p style="margin: 4px 0;"><strong>Email:</strong> ${data.email || "Not specified"}</p>
            <p style="margin: 4px 0;"><strong>Submitted:</strong> ${data.submittedAt ? new Date(data.submittedAt as string).toLocaleString() : "Just now"}</p>
          </div>
          <p>Our administration team will review your application and verify your credentials. You will receive another email once a decision has been made.</p>
          <p style="color: #666; font-size: 14px;">If you did not submit this registration, please contact our support team immediately.</p>
          <hr style="border: none; border-top: 1px solid #1E7A55; margin: 24px 0;">
          <p style="color: #999; font-size: 12px; text-align: center;">© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.</p>
        </div>
      </body>
      </html>
    `,
    text: `
Sovereign Spatial Intelligence Hub - Kenya National GIS Data Mesh

Registration Submitted Successfully

Dear ${data.fullName || "Applicant"},

Thank you for submitting your registration for the ${data.portal || "SSIH"} portal. Your application has been received and is now pending administrative review.

Application Details:
- Portal: ${data.portal || "Not specified"}
- Email: ${data.email || "Not specified"}
- Submitted: ${data.submittedAt ? new Date(data.submittedAt as string).toLocaleString() : "Just now"}

Our administration team will review your application and verify your credentials. You will receive another email once a decision has been made.

If you did not submit this registration, please contact our support team immediately.

© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.
    `,
  }),

  registration_approved: (data) => ({
    subject: "Your SSIH Registration Has Been Approved",
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1a1a1a; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: #0D3C25; padding: 24px; border-radius: 8px 8px 0 0; text-align: center;">
          <h1 style="color: #62F8B3; margin: 0; font-size: 24px;">Sovereign Spatial Intelligence Hub</h1>
          <p style="color: #F7F4EC; margin: 8px 0 0;">Kenya National GIS Data Mesh</p>
        </div>
        <div style="background: #F7F4EC; padding: 24px; border: 1px solid #1E7A55; border-top: none; border-radius: 0 0 8px 8px;">
          <h2 style="color: #1E7A55; margin-top: 0;">✅ Registration Approved</h2>
          <p>Dear ${data.fullName || "User"},</p>
          <p>Great news! Your registration for the <strong>${data.portal || "SSIH"}</strong> portal has been <strong style="color: #1E7A55;">approved</strong>.</p>
          <p>You can now sign in to the platform at <a href="${data.loginUrl || "https://ssih.go.ke/login"}" style="color: #0D3C25;">${data.loginUrl || "https://ssih.go.ke/login"}</a> using your credentials.</p>
          <div style="background: #FFFFFF; border: 1px solid #1E7A55; border-radius: 6px; padding: 16px; margin: 16px 0;">
            <h3 style="margin: 0 0 12px; color: #0D3C25;">Your Access</h3>
            <p style="margin: 4px 0;"><strong>Portal:</strong> ${data.portal || "SSIH"}</p>
            <p style="margin: 4px 0;"><strong>Account Category:</strong> ${data.accountCategory || "Professional"}</p>
            <p style="margin: 4px 0;"><strong>Approved:</strong> ${data.approvedAt ? new Date(data.approvedAt as string).toLocaleString() : "Just now"}</p>
          </div>
          <p>Welcome to the Kenya National GIS Data Mesh!</p>
          <hr style="border: none; border-top: 1px solid #1E7A55; margin: 24px 0;">
          <p style="color: #999; font-size: 12px; text-align: center;">© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.</p>
        </div>
      </body>
      </html>
    `,
    text: `
Sovereign Spatial Intelligence Hub - Kenya National GIS Data Mesh

Registration Approved

Dear ${data.fullName || "User"},

Great news! Your registration for the ${data.portal || "SSIH"} portal has been approved.

You can now sign in to the platform at ${data.loginUrl || "https://ssih.go.ke/login"} using your credentials.

Your Access:
- Portal: ${data.portal || "SSIH"}
- Account Category: ${data.accountCategory || "Professional"}
- Approved: ${data.approvedAt ? new Date(data.approvedAt as string).toLocaleString() : "Just now"}

Welcome to the Kenya National GIS Data Mesh!

© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.
    `,
  }),

  registration_rejected: (data) => ({
    subject: "Update on Your SSIH Registration",
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1a1a1a; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: #0D3C25; padding: 24px; border-radius: 8px 8px 0 0; text-align: center;">
          <h1 style="color: #62F8B3; margin: 0; font-size: 24px;">Sovereign Spatial Intelligence Hub</h1>
          <p style="color: #F7F4EC; margin: 8px 0 0;">Kenya National GIS Data Mesh</p>
        </div>
        <div style="background: #F7F4EC; padding: 24px; border: 1px solid #1E7A55; border-top: none; border-radius: 0 0 8px 8px;">
          <h2 style="color: #EF4444; margin-top: 0;">Registration Not Approved</h2>
          <p>Dear ${data.fullName || "Applicant"},</p>
          <p>Thank you for your interest in the <strong>${data.portal || "SSIH"}</strong> portal. After careful review, we regret to inform you that your registration has not been approved at this time.</p>
          <div style="background: #FFFFFF; border: 1px solid #1E7A55; border-radius: 6px; padding: 16px; margin: 16px 0;">
            <h3 style="margin: 0 0 12px; color: #0D3C25;">Review Notes</h3>
            <p style="margin: 4px 0;">${data.reviewNotes || "No specific reason provided."}</p>
          </div>
          <p>You may submit a new registration with updated information if you believe this was an error, or contact our support team for clarification.</p>
          <hr style="border: none; border-top: 1px solid #1E7A55; margin: 24px 0;">
          <p style="color: #999; font-size: 12px; text-align: center;">© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.</p>
        </div>
      </body>
      </html>
    `,
    text: `
Sovereign Spatial Intelligence Hub - Kenya National GIS Data Mesh

Registration Not Approved

Dear ${data.fullName || "Applicant"},

Thank you for your interest in the ${data.portal || "SSIH"} portal. After careful review, we regret to inform you that your registration has not been approved at this time.

Review Notes: ${data.reviewNotes || "No specific reason provided."}

You may submit a new registration with updated information if you believe this was an error, or contact our support team for clarification.

© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.
    `,
  }),

  access_requested: (data) => ({
    subject: `New Access Request for "${data.datasetTitle}"`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1a1a1a; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: #0D3C25; padding: 24px; border-radius: 8px 8px 0 0; text-align: center;">
          <h1 style="color: #62F8B3; margin: 0; font-size: 24px;">Sovereign Spatial Intelligence Hub</h1>
          <p style="color: #F7F4EC; margin: 8px 0 0;">Kenya National GIS Data Mesh</p>
        </div>
        <div style="background: #F7F4EC; padding: 24px; border: 1px solid #1E7A55; border-top: none; border-radius: 0 0 8px 8px;">
          <h2 style="color: #FBBF24; margin-top: 0;">📥 New Access Request</h2>
          <p>A new access request has been submitted for your dataset.</p>
          <div style="background: #FFFFFF; border: 1px solid #1E7A55; border-radius: 6px; padding: 16px; margin: 16px 0;">
            <h3 style="margin: 0 0 12px; color: #0D3C25;">Request Details</h3>
            <p style="margin: 4px 0;"><strong>Dataset:</strong> ${data.datasetTitle}</p>
            <p style="margin: 4px 0;"><strong>Requested by:</strong> ${data.requesterOrganization}</p>
            <p style="margin: 4px 0;"><strong>Requested format:</strong> ${data.requestedFormat}</p>
            <p style="margin: 4px 0;"><strong>Intended use:</strong> ${data.intendedUse}</p>
            <p style="margin: 4px 0;"><strong>Submitted:</strong> ${data.submittedAt ? new Date(data.submittedAt as string).toLocaleString() : "Just now"}</p>
          </div>
          <p><a href="${data.reviewUrl || "https://ssih.go.ke/dashboard"}" style="color: #0D3C25;">Review this request in your dashboard</a></p>
          <hr style="border: none; border-top: 1px solid #1E7A55; margin: 24px 0;">
          <p style="color: #999; font-size: 12px; text-align: center;">© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.</p>
        </div>
      </body>
      </html>
    `,
    text: `
Sovereign Spatial Intelligence Hub - Kenya National GIS Data Mesh

New Access Request

A new access request has been submitted for your dataset.

Request Details:
- Dataset: ${data.datasetTitle}
- Requested by: ${data.requesterOrganization}
- Requested format: ${data.requestedFormat}
- Intended use: ${data.intendedUse}
- Submitted: ${data.submittedAt ? new Date(data.submittedAt as string).toLocaleString() : "Just now"}

Review this request in your dashboard: ${data.reviewUrl || "https://ssih.go.ke/dashboard"}

© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.
    `,
  }),

  access_approved: (data) => ({
    subject: `Access Approved: "${data.datasetTitle}"`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1a1a1a; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: #0D3C25; padding: 24px; border-radius: 8px 8px 0 0; text-align: center;">
          <h1 style="color: #62F8B3; margin: 0; font-size: 24px;">Sovereign Spatial Intelligence Hub</h1>
          <p style="color: #F7F4EC; margin: 8px 0 0;">Kenya National GIS Data Mesh</p>
        </div>
        <div style="background: #F7F4EC; padding: 24px; border: 1px solid #1E7A55; border-top: none; border-radius: 0 0 8px 8px;">
          <h2 style="color: #1E7A55; margin-top: 0;">✅ Access Request Approved</h2>
          <p>Your access request for <strong>"${data.datasetTitle}"</strong> has been approved.</p>
          <p>You can now download the dataset in the requested format: <strong>${data.requestedFormat}</strong>.</p>
          <div style="background: #FFFFFF; border: 1px solid #1E7A55; border-radius: 6px; padding: 16px; margin: 16px 0;">
            <h3 style="margin: 0 0 12px; color: #0D3C25;">Access Details</h3>
            <p style="margin: 4px 0;"><strong>Dataset:</strong> ${data.datasetTitle}</p>
            <p style="margin: 4px 0;"><strong>Format:</strong> ${data.requestedFormat}</p>
            <p style="margin: 4px 0;"><strong>Expires:</strong> ${data.expiresAt ? new Date(data.expiresAt as string).toLocaleString() : "Permanent"}</p>
          </div>
          <p><a href="${data.downloadUrl || "https://ssih.go.ke/dashboard"}" style="color: #0D3C25;">Download the dataset</a></p>
          <hr style="border: none; border-top: 1px solid #1E7A55; margin: 24px 0;">
          <p style="color: #999; font-size: 12px; text-align: center;">© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.</p>
        </div>
      </body>
      </html>
    `,
    text: `
Sovereign Spatial Intelligence Hub - Kenya National GIS Data Mesh

Access Request Approved

Your access request for "${data.datasetTitle}" has been approved.

You can now download the dataset in the requested format: ${data.requestedFormat}.

Access Details:
- Dataset: ${data.datasetTitle}
- Format: ${data.requestedFormat}
- Expires: ${data.expiresAt ? new Date(data.expiresAt as string).toLocaleString() : "Permanent"}

Download the dataset: ${data.downloadUrl || "https://ssih.go.ke/dashboard"}

© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.
    `,
  }),

  access_denied: (data) => ({
    subject: `Update on Your Access Request: "${data.datasetTitle}"`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1a1a1a; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: #0D3C25; padding: 24px; border-radius: 8px 8px 0 0; text-align: center;">
          <h1 style="color: #62F8B3; margin: 0; font-size: 24px;">Sovereign Spatial Intelligence Hub</h1>
          <p style="color: #F7F4EC; margin: 8px 0 0;">Kenya National GIS Data Mesh</p>
        </div>
        <div style="background: #F7F4EC; padding: 24px; border: 1px solid #1E7A55; border-top: none; border-radius: 0 0 8px 8px;">
          <h2 style="color: #EF4444; margin-top: 0;">Access Request Denied</h2>
          <p>Your access request for <strong>"${data.datasetTitle}"</strong> has been denied.</p>
          <div style="background: #FFFFFF; border: 1px solid #1E7A55; border-radius: 6px; padding: 16px; margin: 16px 0;">
            <h3 style="margin: 0 0 12px; color: #0D3C25;">Reason</h3>
            <p style="margin: 4px 0;">${data.reason || "No specific reason provided."}</p>
          </div>
          <p>If you believe this was an error, you may contact the dataset owner or submit a new request with additional information.</p>
          <hr style="border: none; border-top: 1px solid #1E7A55; margin: 24px 0;">
          <p style="color: #999; font-size: 12px; text-align: center;">© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.</p>
        </div>
      </body>
      </html>
    `,
    text: `
Sovereign Spatial Intelligence Hub - Kenya National GIS Data Mesh

Access Request Denied

Your access request for "${data.datasetTitle}" has been denied.

Reason: ${data.reason || "No specific reason provided."}

If you believe this was an error, you may contact the dataset owner or submit a new request with additional information.

© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.
    `,
  }),

  payment_received: (data) => ({
    subject: `Payment Received for "${data.datasetTitle}"`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1a1a1a; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: #0D3C25; padding: 24px; border-radius: 8px 8px 0 0; text-align: center;">
          <h1 style="color: #62F8B3; margin: 0; font-size: 24px;">Sovereign Spatial Intelligence Hub</h1>
          <p style="color: #F7F4EC; margin: 8px 0 0;">Kenya National GIS Data Mesh</p>
        </div>
        <div style="background: #F7F4EC; padding: 24px; border: 1px solid #1E7A55; border-top: none; border-radius: 0 0 8px 8px;">
          <h2 style="color: #1E7A55; margin-top: 0;">💰 Payment Received</h2>
          <p>A payment has been received for your dataset.</p>
          <div style="background: #FFFFFF; border: 1px solid #1E7A55; border-radius: 6px; padding: 16px; margin: 16px 0;">
            <h3 style="margin: 0 0 12px; color: #0D3C25;">Payment Details</h3>
            <p style="margin: 4px 0;"><strong>Dataset:</strong> ${data.datasetTitle}</p>
            <p style="margin: 4px 0;"><strong>Amount:</strong> KES ${data.amount?.toLocaleString() || "0"}</p>
            <p style="margin: 4px 0;"><strong>Payer:</strong> ${data.payerOrganization || "Unknown"}</p>
            <p style="margin: 4px 0;"><strong>Transaction ID:</strong> ${data.transactionId || "N/A"}</p>
            <p style="margin: 4px 0;"><strong>Completed:</strong> ${data.completedAt ? new Date(data.completedAt as string).toLocaleString() : "Just now"}</p>
          </div>
          <hr style="border: none; border-top: 1px solid #1E7A55; margin: 24px 0;">
          <p style="color: #999; font-size: 12px; text-align: center;">© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.</p>
        </div>
      </body>
      </html>
    `,
    text: `
Sovereign Spatial Intelligence Hub - Kenya National GIS Data Mesh

Payment Received

A payment has been received for your dataset.

Payment Details:
- Dataset: ${data.datasetTitle}
- Amount: KES ${data.amount?.toLocaleString() || "0"}
- Payer: ${data.payerOrganization || "Unknown"}
- Transaction ID: ${data.transactionId || "N/A"}
- Completed: ${data.completedAt ? new Date(data.completedAt as string).toLocaleString() : "Just now"}

© 2024 Sovereign Spatial Intelligence Hub. All rights reserved.
    `,
  }),
};

export async function sendNotification(
  supabase: SupabaseClient<AdminDatabase>,
  payload: NotificationPayload
): Promise<{ success: boolean; notificationId?: string; error?: string }> {
  const channels = payload.channels || ["in_app", "email"];
  const notificationId = crypto.randomUUID();

  try {
    // Create in-app notification
    if (channels.includes("in_app")) {
      const { error } = await supabase.from("notifications").insert({
        id: notificationId,
        user_id: payload.userId,
        type: payload.type,
        title: payload.title,
        body: payload.body,
        data: payload.data || {},
        priority: payload.priority || "normal",
        read: false,
      });

      if (error) throw error;
    }

    // Send email if requested
    if (channels.includes("email") && emailTemplates[payload.type]) {
      const template = emailTemplates[payload.type](payload.data || {});
      // In production, integrate with email service (SendGrid, Resend, etc.)
      // For now, log the email that would be sent
      console.log(`[EMAIL] To: ${payload.data?.email || "user"}, Subject: ${template.subject}`);
      console.log(`[EMAIL] HTML: ${template.html.substring(0, 200)}...`);
    }

    // Push notification (placeholder)
    if (channels.includes("push")) {
      // Integrate with push service (Firebase, OneSignal, etc.)
      console.log(`[PUSH] To user ${payload.userId}: ${payload.title}`);
    }

    return { success: true, notificationId };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to send notification" };
  }
}

export async function sendBulkNotifications(
  supabase: SupabaseClient<AdminDatabase>,
  payloads: NotificationPayload[]
): Promise<{ success: number; failed: number }> {
  let success = 0;
  let failed = 0;

  for (const payload of payloads) {
    const result = await sendNotification(supabase, payload);
    if (result.success) success++;
    else failed++;
  }

  return { success, failed };
}

export function getEmailTemplate(type: string, data: Record<string, unknown>): EmailTemplate | null {
  if (emailTemplates[type]) {
    return emailTemplates[type](data);
  }
  return null;
}