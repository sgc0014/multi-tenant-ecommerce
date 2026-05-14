import { Resend } from "resend";
import { render } from "@react-email/render";
import { OrderConfirmationEmail } from "./order-confirmation";
import { ShippingNotificationEmail } from "./shipping-notification";
import { WelcomeEmail } from "./welcome";

const resend = new Resend(process.env["RESEND_API_KEY"]);
const FROM = process.env["EMAIL_FROM"] ?? "noreply@yoursaas.com";

// ──────────────────────────────────────────────────────────────
// Type-safe email sender
// ──────────────────────────────────────────────────────────────

async function sendEmail({
  to,
  subject,
  html,
}: {
  to: string;
  subject: string;
  html: string;
}) {
  const { data, error } = await resend.emails.send({
    from: FROM,
    to,
    subject,
    html,
  });

  if (error) {
    console.error("[mailer] send error:", error);
    throw new Error(`Email send failed: ${error.message}`);
  }

  return data;
}

// ──────────────────────────────────────────────────────────────
// Typed email functions
// ──────────────────────────────────────────────────────────────

type OrderConfirmationParams = Parameters<typeof OrderConfirmationEmail>[0];
type ShippingNotificationParams = Parameters<typeof ShippingNotificationEmail>[0];
type WelcomeParams = Parameters<typeof WelcomeEmail>[0];

export async function sendOrderConfirmation(to: string, props: OrderConfirmationParams) {
  const html = await render(OrderConfirmationEmail(props) as React.ReactElement);
  return sendEmail({
    to,
    subject: `Order ${props.orderNumber} confirmed — ${props.storeName}`,
    html,
  });
}

export async function sendShippingNotification(to: string, props: ShippingNotificationParams) {
  const html = await render(ShippingNotificationEmail(props) as React.ReactElement);
  return sendEmail({
    to,
    subject: `Your order ${props.orderNumber} has shipped! — ${props.storeName}`,
    html,
  });
}

export async function sendWelcomeEmail(to: string, props: WelcomeParams) {
  const html = await render(WelcomeEmail(props) as React.ReactElement);
  return sendEmail({
    to,
    subject: `Welcome to ${props.storeName}!`,
    html,
  });
}

export { resend };
