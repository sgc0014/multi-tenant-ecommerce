import * as React from "react";
import {
  Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text,
} from "@react-email/components";

interface WelcomeEmailProps {
  storeName: string;
  merchantName: string;
  dashboardUrl: string;
  planName: string;
}

export function WelcomeEmail({ storeName, merchantName, dashboardUrl, planName }: WelcomeEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Welcome to {storeName} — let's build your store!</Preview>
      <Body style={{ backgroundColor: "#f6f9fc", fontFamily: "Arial, sans-serif" }}>
        <Container style={{ maxWidth: "600px", margin: "0 auto", padding: "20px 0" }}>
          <Section style={{ backgroundColor: "#ffffff", padding: "40px", borderRadius: "8px" }}>
            <Heading style={{ fontSize: "28px", color: "#111827", marginBottom: "8px" }}>
              Welcome to {storeName}! 🎉
            </Heading>
            <Text style={{ color: "#6b7280", fontSize: "16px", lineHeight: "1.6" }}>
              Hi {merchantName}, your store is ready on the <strong>{planName}</strong> plan.
              Here&apos;s how to get started in 3 steps:
            </Text>
            <Hr style={{ borderColor: "#e5e7eb", margin: "24px 0" }} />
            <Section>
              <Text style={{ fontSize: "14px", color: "#111827", margin: "0 0 8px" }}>
                <strong>1. Customize your store</strong> — Upload your logo, set your brand colors, and configure your storefront theme.
              </Text>
              <Text style={{ fontSize: "14px", color: "#111827", margin: "0 0 8px" }}>
                <strong>2. Add your products</strong> — Import via CSV or add products manually with images and variants.
              </Text>
              <Text style={{ fontSize: "14px", color: "#111827", margin: "0 0 8px" }}>
                <strong>3. Connect Stripe</strong> — Set up payments so you can start accepting orders.
              </Text>
            </Section>
            <Button
              href={dashboardUrl}
              style={{
                marginTop: "24px", backgroundColor: "#111827", color: "#ffffff",
                padding: "14px 28px", borderRadius: "6px", fontSize: "15px", fontWeight: "600",
              }}
            >
              Go to Dashboard
            </Button>
          </Section>
          <Section style={{ padding: "16px 32px", textAlign: "center" }}>
            <Text style={{ fontSize: "12px", color: "#9ca3af", margin: 0 }}>
              © {new Date().getFullYear()} {storeName}. All rights reserved.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default WelcomeEmail;
