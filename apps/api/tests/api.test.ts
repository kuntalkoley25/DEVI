import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { prisma } from "../src/db";
import { computeHmacSha256, encryptPan, decryptPan } from "../src/utils/crypto";
import { config } from "../src/config";

const app = createApp();

let customerToken = "";
let adminToken = "";
let lowStockVariantId = "";
let adoraVariantId = "";

beforeAll(async () => {
  const custReg = await request(app)
    .post("/api/v1/auth/register")
    .send({
      name: "Test Customer",
      phone: "9876543297",
      email: "test.customer@example.com",
      password: "TestPassword123",
    });
  if (custReg.body.accessToken) {
    customerToken = custReg.body.accessToken;
  } else {
    const custLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: "9876543297", password: "TestPassword123" });
    customerToken = custLogin.body.accessToken;
  }

  const adminLogin = await request(app)
    .post("/api/v1/auth/admin-login")
    .send({ identifier: "kk@devi.com", password: "kuntal@2226" });
  adminToken = adminLogin.body.accessToken;

  const prodRes = await request(app).get("/api/v1/products/heritage-polki-kada-bangles");
  lowStockVariantId = prodRes.body.variants[0].id;

  const adoraRes = await request(app).get("/api/v1/products/adora-kundan-choker-set");
  adoraVariantId = adoraRes.body.variants[0].id;
});

describe("DEVI Jewelry Shared API & PRD Integrity", () => {
  it("encrypts and decrypts PAN numbers with AES-256-GCM", () => {
    const enc = encryptPan("ABCDE1234F");
    expect(enc).not.toContain("ABCDE1234F");
    expect(decryptPan(enc)).toBe("ABCDE1234F");
  });

  it("computes dynamic catalog prices from finish craft rates and 3% GST", async () => {
    const res = await request(app).get("/api/v1/products/adora-kundan-choker-set");
    expect(res.status).toBe(200);
    const v = res.body.variants[0];
    expect(v.pricing.ratePerGram).toBe(35);
    expect(v.pricing.metalValue).toBe(1470);
    expect(v.pricing.makingCharges).toBe(1130);
    expect(v.pricing.stoneCharge).toBe(899);
    expect(v.pricing.subtotal).toBe(3499);
    expect(v.pricing.gstAmount).toBe(105);
  });

  it("requires new users to create an account before signing in", async () => {
    const unknownOtp = await request(app)
      .post("/api/v1/auth/verify-otp")
      .send({ identifier: "9876500001", otp: "123456" });
    expect(unknownOtp.status).toBe(404);

    const unknownLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: "9876500001", password: "SomePassword123" });
    expect(unknownLogin.status).toBe(404);

    const dupReg = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Duplicate User",
        phone: "9876543297",
        password: "Password123",
      });
    expect(dupReg.status).toBe(409);

    const validLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: "9876543297", password: "TestPassword123" });
    expect(validLogin.status).toBe(200);
    expect(validLogin.body.user.name).toBe("Test Customer");
  });

  it("enforces password credentials for admin login and blocks OTP bypass", async () => {
    const otpBypass = await request(app)
      .post("/api/v1/auth/verify-otp")
      .send({ identifier: "9876543200", otp: "123456" });
    expect(otpBypass.status).toBe(403);

    const wrongPass = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: "kk@devi.com", password: "wrong-password" });
    expect(wrongPass.status).toBe(401);

    const validAdminViaLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: "kk@devi.com", password: "kuntal@2226" });
    expect(validAdminViaLogin.status).toBe(200);
    expect(validAdminViaLogin.body.user.role).toBe("admin");
  });

  it("blocks non-admin access to /admin/* endpoints (RBAC)", async () => {
    const res = await request(app)
      .get("/api/v1/admin/overview")
      .set("Authorization", `Bearer ${customerToken}`);
    expect(res.status).toBe(403);

    const adminRes = await request(app)
      .get("/api/v1/admin/overview")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.kpis.totalSalesMtd).toBeGreaterThanOrEqual(185000);
  });

  it("recalculates catalog prices immediately when admin updates finish craft rates", async () => {
    const updateRes = await request(app)
      .post("/api/v1/admin/metal-rates")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ rates: [{ metalType: "gold-plated", purity: "1g Gold-Plated", ratePerGram: 45 }] });
    expect(updateRes.status).toBe(200);

    const prodAfter = await request(app).get("/api/v1/products/adora-kundan-choker-set");
    expect(prodAfter.body.variants[0].pricing.ratePerGram).toBe(45);
    expect(prodAfter.body.variants[0].pricing.metalValue).toBe(1890);

    // Restore 1g Gold-Plated rate back to 35
    await request(app)
      .post("/api/v1/admin/metal-rates")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ rates: [{ metalType: "gold-plated", purity: "1g Gold-Plated", ratePerGram: 35 }] });
  });

  it("prevents overselling under concurrent checkout attempts on limited stock", async () => {
    // Set stock to 1 on a test user checkout flow
    const testUserRes = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Concurrency Tester",
        phone: "9876543299",
        password: "TesterPassword1",
      });
    const testUser2Res = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Concurrency Tester 2",
        phone: "9876543298",
        password: "TesterPassword2",
      });

    const tok1 =
      testUserRes.body.accessToken ||
      (
        await request(app)
          .post("/api/v1/auth/login")
          .send({ identifier: "9876543299", password: "TesterPassword1" })
      ).body.accessToken;
    const tok2 =
      testUser2Res.body.accessToken ||
      (
        await request(app)
          .post("/api/v1/auth/login")
          .send({ identifier: "9876543298", password: "TesterPassword2" })
      ).body.accessToken;

    await request(app)
      .patch(`/api/v1/admin/variants/${lowStockVariantId}/stock`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ stockQty: 1 });

    await request(app)
      .post("/api/v1/cart/items")
      .set("Authorization", `Bearer ${tok1}`)
      .send({ variantId: lowStockVariantId, quantity: 1 });
    await request(app)
      .post("/api/v1/cart/items")
      .set("Authorization", `Bearer ${tok2}`)
      .send({ variantId: lowStockVariantId, quantity: 1 });

    const addr = {
      fullName: "Test Buyer",
      phone: "9876543299",
      line1: "10 Marine Drive",
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400001",
    };

    const [r1, r2] = await Promise.all([
      request(app)
        .post("/api/v1/checkout/initiate")
        .set("Authorization", `Bearer ${tok1}`)
        .send({ shippingAddress: addr, giftWrap: false }),
      request(app)
        .post("/api/v1/checkout/initiate")
        .set("Authorization", `Bearer ${tok2}`)
        .send({ shippingAddress: addr, giftWrap: false }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    // Restore stock back to 2
    await request(app)
      .patch(`/api/v1/admin/variants/${lowStockVariantId}/stock`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ stockQty: 2 });
  });

  it("verifies Razorpay webhook HMAC-SHA256 signature and streams GST Tax Invoice PDF", async () => {
    await request(app)
      .patch(`/api/v1/admin/variants/${adoraVariantId}/stock`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ stockQty: 5 });

    await request(app)
      .post("/api/v1/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ variantId: adoraVariantId, quantity: 1 });

    const checkoutRes = await request(app)
      .post("/api/v1/checkout/initiate")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        shippingAddress: {
          fullName: "Test Customer",
          phone: "9876543297",
          line1: "10 Marine Drive",
          city: "Mumbai",
          state: "Maharashtra",
          pincode: "400001",
        },
        giftWrap: false,
      });
    expect(checkoutRes.status).toBe(201);
    const { orderId, razorpayOrderId } = checkoutRes.body;

    const verifyRes = await request(app)
      .post("/api/v1/checkout/verify")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        orderId,
        razorpayOrderId,
        razorpayPaymentId: "pay_test_invoice_1",
        sandboxConfirm: true,
      });
    expect(verifyRes.status).toBe(200);

    // Invoice PDF check
    const invRes = await request(app)
      .get(`/api/v1/orders/${orderId}/invoice`)
      .set("Authorization", `Bearer ${customerToken}`);
    expect(invRes.status).toBe(200);
    expect(invRes.headers["content-type"]).toContain("application/pdf");

    // Bad webhook signature rejected
    const badHook = await request(app)
      .post("/api/v1/payments/razorpay-webhook")
      .set("x-razorpay-signature", "invalid_sig")
      .send({ event: "payment.captured" });
    expect(badHook.status).toBe(401);

    // Valid webhook signature accepted (idempotent on already-captured payment)
    const payload = {
      event: "payment.captured",
      payload: { payment: { entity: { order_id: razorpayOrderId, id: "pay_test_invoice_1" } } },
    };
    const sig = computeHmacSha256(JSON.stringify(payload), config.razorpayWebhookSecret);
    const goodHook = await request(app)
      .post("/api/v1/payments/razorpay-webhook")
      .set("x-razorpay-signature", sig)
      .send(payload);
    expect(goodHook.status).toBe(200);
    expect(goodHook.body.idempotent).toBe(true);
  });

  it("ensures every product has at least 3 distinct gallery images", async () => {
    const res = await request(app).get("/api/v1/products?limit=50");
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThanOrEqual(8);
    for (const item of res.body.items) {
      const urls: string[] = item.variants[0].mediaUrls;
      expect(urls.length).toBeGreaterThanOrEqual(3);
      expect(new Set(urls).size).toBe(urls.length);
    }
  });

  it("allows admin to edit store settings and products", async () => {
    const getRes = await request(app).get("/api/v1/store-settings");
    expect(getRes.status).toBe(200);
    const originalEyebrow = getRes.body.settings.hero.eyebrow;

    const putRes = await request(app)
      .put("/api/v1/admin/store-settings")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ settings: { hero: { eyebrow: "FESTIVE EDIT 2026" } } });
    expect(putRes.status).toBe(200);
    expect(putRes.body.settings.hero.eyebrow).toBe("FESTIVE EDIT 2026");

    // Restore original setting
    await request(app)
      .put("/api/v1/admin/store-settings")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ settings: { hero: { eyebrow: originalEyebrow } } });

    const prodRes = await request(app).get("/api/v1/products/adora-kundan-choker-set");
    const prodId = prodRes.body.id;
    const origName = prodRes.body.name;

    const patchProd = await request(app)
      .patch(`/api/v1/admin/products/${prodId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Adora Royal Bridal Choker Set" });
    expect(patchProd.status).toBe(200);
    expect(patchProd.body.product.name).toBe("Adora Royal Bridal Choker Set");

    // Restore original product name
    await request(app)
      .patch(`/api/v1/admin/products/${prodId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: origName });
  });

  it("allows admin to update their own profile name and title", async () => {
    const patchRes = await request(app)
      .patch("/api/v1/admin/profile")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Kuntal Koley", tier: "Founder & Director" });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.user.name).toBe("Kuntal Koley");
    expect(patchRes.body.user.tier).toBe("Founder & Director");

    // Restore original admin display profile
    const restoreRes = await request(app)
      .patch("/api/v1/admin/profile")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Vikram Mehta", tier: "Store Manager" });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.user.name).toBe("Vikram Mehta");
  });

  it("checks PIN code serviceability via Shiprocket adapter", async () => {
    const res = await request(app).get("/api/v1/shipping/serviceability?pincode=110003");
    expect(res.status).toBe(200);
    expect(res.body.serviceable).toBe(true);
    expect(res.body.city).toBe("New Delhi");

    const panRes = await request(app).get("/api/v1/shipping/serviceability?pincode=712201");
    expect(panRes.status).toBe(200);
    expect(panRes.body.serviceable).toBe(true);
    expect(panRes.body.panIndia).toBe(true);
    expect(panRes.body.deliveryFee).toBe(0);
    expect(panRes.body.codAvailable).toBe(false);
    expect(panRes.body.state).toBe("West Bengal");
  });

  it("rejects malformed or forged Firebase ID tokens on /auth/firebase", async () => {
    const emptyRes = await request(app)
      .post("/api/v1/auth/firebase")
      .send({ idToken: "short" });
    expect(emptyRes.status).toBe(400);

    const malformedRes = await request(app)
      .post("/api/v1/auth/firebase")
      .send({
        idToken: "forged.token.payload.with.enough.length.to.hit.verifier",
        mode: "signin",
      });
    expect(malformedRes.status).toBe(401);
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});
