import * as React from "react";
import {
  Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text,
} from "@react-email/components";

interface ShippingNotificationEmailProps {
  storeName: string;
  customerName: string;
  orderNumber: string;
  trackingNumber?: string;
  trackingUrl?: string;
  carrier?: string;
  estimatedDelivery?: string;
  orderUrl: string;
}

export function ShippingNotificationEmail({
  storeName,
  customerName,
  orderNumber,
  trackingNumber,
  trackingUrl,
  carrier,
  estimatedDelivery,
  orderUrl,
}: ShippingNotificationEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Your order {orderNumber} has shipped! — {storeName}</Preview>
      <Body style={{ backgroundColor: "#f6f9fc", fontFamily: "Arial, sans-serif" }}>
        <Container style={{ maxWidth: "600px", margin: "0 auto", padding: "20px 0" }}>
          <Section style={{ backgroundColor: "#ffffff", padding: "32px", borderRadius: "8px" }}>
            <Heading style={{ fontSize: "24px", color: "#111827" }}>{storeName}</Heading>
            <Hr style={{ borderColor: "#e5e7eb" }} />
            <Heading style={{ fontSize: "20px", color: "#111827" }}>Your order is on its way!</Heading>
            <Text style={{ color: "#6b7280", fontSize: "14px" }}>
              Hi {customerName}, great news — your order {orderNumber} has shipped.
            </Text>
            {trackingNumber && (
              <Section style={{ backgroundColor: "#f9fafb", borderRadius: "8px", padding: "16px", margin: "16px 0" }}>
                {carrier && (
                  <Text style={{ margin: "0 0 4px", fontSize: "13px", color: "#6b7280" }}>
                    Carrier: <strong>{carrier}</strong>
                  </Text>
                )}
                <Text style={{ margin: "0 0 4px", fontSize: "13px", color: "#6b7280" }}>
                  Tracking number: <strong>{trackingNumber}</strong>
                </Text>
                {estimatedDelivery && (
                  <Text style={{ margin: "0", fontSize: "13px", color: "#6b7280" }}>
                    Estimated delivery: <strong>{estimatedDelivery}</strong>
                  </Text>
                )}
              </Section>
            )}
            <Button
              href={trackingUrl ?? orderUrl}
              style={{
                backgroundColor: "#111827", color: "#ffffff", padding: "12px 24px",
                borderRadius: "6px", fontSize: "14px", fontWeight: "600",
              }}
            >
              {trackingUrl ? "Track Package" : "View Order"}
            </Button>
          </Section>
          <Section style={{ padding: "16px 32px", textAlign: "center" }}>
            <Text style={{ fontSize: "12px", color: "#9ca3af", margin: 0 }}>
              © {new Date().getFullYear()} {storeName}
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default ShippingNotificationEmail;
