import * as React from "react";
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from "@react-email/components";

interface OrderItem {
  name: string;
  variantTitle?: string;
  quantity: number;
  price: number;
  image?: string;
}

interface OrderConfirmationEmailProps {
  storeName: string;
  storeLogo?: string;
  orderNumber: string;
  customerName: string;
  orderDate: string;
  items: OrderItem[];
  subtotal: number;
  shippingCost: number;
  taxAmount: number;
  total: number;
  currency: string;
  shippingAddress: {
    firstName: string;
    lastName: string;
    address1: string;
    address2?: string;
    city: string;
    state?: string;
    postalCode: string;
    country: string;
  };
  orderUrl: string;
  supportEmail: string;
}

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
}

export function OrderConfirmationEmail({
  storeName,
  storeLogo,
  orderNumber,
  customerName,
  orderDate,
  items,
  subtotal,
  shippingCost,
  taxAmount,
  total,
  currency,
  shippingAddress,
  orderUrl,
  supportEmail,
}: OrderConfirmationEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Your order {orderNumber} has been confirmed — {storeName}</Preview>
      <Body style={{ backgroundColor: "#f6f9fc", fontFamily: "Arial, sans-serif" }}>
        <Container style={{ maxWidth: "600px", margin: "0 auto", padding: "20px 0" }}>
          {/* Header */}
          <Section style={{ backgroundColor: "#ffffff", padding: "32px", borderRadius: "8px 8px 0 0", textAlign: "center" }}>
            {storeLogo ? (
              <Img src={storeLogo} alt={storeName} width="120" height="40" style={{ objectFit: "contain" }} />
            ) : (
              <Heading style={{ margin: 0, fontSize: "24px", color: "#111827" }}>{storeName}</Heading>
            )}
          </Section>

          {/* Body */}
          <Section style={{ backgroundColor: "#ffffff", padding: "32px", borderTop: "1px solid #e5e7eb" }}>
            <Heading style={{ fontSize: "20px", color: "#111827" }}>
              Order Confirmed!
            </Heading>
            <Text style={{ color: "#6b7280", fontSize: "14px" }}>
              Hi {customerName}, thanks for your order. We&apos;ll send you a shipping confirmation when it&apos;s on its way.
            </Text>

            {/* Order Details */}
            <Section style={{ backgroundColor: "#f9fafb", borderRadius: "8px", padding: "16px", marginBottom: "24px" }}>
              <Row>
                <Text style={{ margin: 0, fontSize: "13px", color: "#6b7280" }}>Order number</Text>
                <Text style={{ margin: 0, fontSize: "14px", fontWeight: "600", color: "#111827" }}>{orderNumber}</Text>
              </Row>
              <Row>
                <Text style={{ margin: 0, fontSize: "13px", color: "#6b7280", marginTop: "8px" }}>Order date</Text>
                <Text style={{ margin: 0, fontSize: "14px", color: "#111827" }}>{orderDate}</Text>
              </Row>
            </Section>

            {/* Items */}
            <Heading style={{ fontSize: "16px", color: "#111827" }}>Order Summary</Heading>
            {items.map((item, i) => (
              <Row key={i} style={{ marginBottom: "12px" }}>
                <Section>
                  <Text style={{ margin: 0, fontSize: "14px", fontWeight: "600", color: "#111827" }}>
                    {item.name} {item.variantTitle ? `(${item.variantTitle})` : ""}
                  </Text>
                  <Text style={{ margin: 0, fontSize: "13px", color: "#6b7280" }}>
                    Qty: {item.quantity} × {formatMoney(item.price, currency)}
                  </Text>
                </Section>
              </Row>
            ))}

            <Hr style={{ borderColor: "#e5e7eb" }} />

            {/* Totals */}
            <Row>
              <Text style={{ margin: "4px 0", fontSize: "13px", color: "#6b7280" }}>
                Subtotal: {formatMoney(subtotal, currency)}
              </Text>
            </Row>
            <Row>
              <Text style={{ margin: "4px 0", fontSize: "13px", color: "#6b7280" }}>
                Shipping: {shippingCost === 0 ? "Free" : formatMoney(shippingCost, currency)}
              </Text>
            </Row>
            {taxAmount > 0 && (
              <Row>
                <Text style={{ margin: "4px 0", fontSize: "13px", color: "#6b7280" }}>
                  Tax: {formatMoney(taxAmount, currency)}
                </Text>
              </Row>
            )}
            <Row>
              <Text style={{ margin: "8px 0 0", fontSize: "16px", fontWeight: "700", color: "#111827" }}>
                Total: {formatMoney(total, currency)}
              </Text>
            </Row>

            <Hr style={{ borderColor: "#e5e7eb", margin: "24px 0" }} />

            {/* Shipping address */}
            <Heading style={{ fontSize: "16px", color: "#111827" }}>Shipping To</Heading>
            <Text style={{ margin: 0, fontSize: "14px", color: "#374151", lineHeight: "1.6" }}>
              {shippingAddress.firstName} {shippingAddress.lastName}<br />
              {shippingAddress.address1}
              {shippingAddress.address2 ? `, ${shippingAddress.address2}` : ""}<br />
              {shippingAddress.city}, {shippingAddress.state} {shippingAddress.postalCode}<br />
              {shippingAddress.country}
            </Text>

            <Button
              href={orderUrl}
              style={{
                marginTop: "24px",
                backgroundColor: "#111827",
                color: "#ffffff",
                padding: "12px 24px",
                borderRadius: "6px",
                fontSize: "14px",
                fontWeight: "600",
                textDecoration: "none",
                display: "inline-block",
              }}
            >
              View Order
            </Button>
          </Section>

          {/* Footer */}
          <Section style={{ backgroundColor: "#f9fafb", padding: "24px 32px", borderRadius: "0 0 8px 8px", textAlign: "center" }}>
            <Text style={{ fontSize: "12px", color: "#9ca3af", margin: 0 }}>
              Questions? Email us at{" "}
              <Link href={`mailto:${supportEmail}`} style={{ color: "#374151" }}>
                {supportEmail}
              </Link>
            </Text>
            <Text style={{ fontSize: "12px", color: "#9ca3af", margin: "8px 0 0" }}>
              © {new Date().getFullYear()} {storeName}. All rights reserved.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default OrderConfirmationEmail;
