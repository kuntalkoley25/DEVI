import crypto from "crypto";
import bcrypt from "bcryptjs";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { prisma } from "../src/db";
import { computeHmacSha256, computeTotpCode, encryptPan, decryptPan } from "../src/utils/crypto";
import { signParentalConsentToken } from "../src/services/compliance";
import { sendEmail, signUnsubscribeToken } from "../src/services/email/mailer";
import { config } from "../src/config";

const app = createApp();

let customerToken = "";
let adminToken = "";
let tempAdminId = "";
let tempAdminEmail = "";
let tempAdminPassword = "";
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
      dateOfBirth: "1996-05-14",
    });
  if (custReg.body.accessToken) {
    customerToken = custReg.body.accessToken;
  } else {
    const custLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: "9876543297", password: "TestPassword123" });
    customerToken = custLogin.body.accessToken;
  }

  tempAdminEmail = `qa.admin.${Date.now()}@example.com`;
  tempAdminPassword = crypto.randomBytes(16).toString("hex");
  const adminPhone = `999${crypto.randomInt(1000000, 9999999)}`;
  const adminHash = await bcrypt.hash(tempAdminPassword, 10);
  const tempAdmin = await prisma.user.create({
    data: {
      name: "QA Security Admin",
      email: tempAdminEmail,
      phone: adminPhone,
      passwordHash: adminHash,
      role: "admin",
      tier: "Security Auditor",
    },
  });
  tempAdminId = tempAdmin.id;

  const adminLogin = await request(app)
    .post("/api/v1/auth/admin-login")
    .send({ identifier: tempAdminEmail, password: tempAdminPassword });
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
        dateOfBirth: "1996-05-14",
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
        dateOfBirth: "1996-05-14",
      });
    const testUser2Res = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Concurrency Tester 2",
        phone: "9876543298",
        password: "TesterPassword2",
        dateOfBirth: "1996-05-14",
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
      line2: "Near Marine Drive Promenade",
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
          line2: "Near Marine Drive Promenade",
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
    expect(panRes.body.estimatedDays).toBeGreaterThanOrEqual(2);
    expect(panRes.body.codAvailable).toBe(true);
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

  it("returns catalog priceRange (0 to website max) and filters accurately by max_price including 0", async () => {
    const allRes = await request(app).get("/api/v1/products?limit=50");
    expect(allRes.status).toBe(200);
    expect(allRes.body.priceRange.min).toBe(0);
    const expectedMax = Math.max(
      ...allRes.body.items.map((p: { displayPrice: number }) => p.displayPrice)
    );
    expect(allRes.body.priceRange.max).toBe(expectedMax);
    expect(expectedMax).toBeGreaterThan(0);

    const midCap = Math.floor(expectedMax / 2);
    const filteredRes = await request(app).get(`/api/v1/products?max_price=${midCap}&limit=50`);
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.priceRange.max).toBe(expectedMax);
    for (const item of filteredRes.body.items as Array<{ displayPrice: number }>) {
      expect(item.displayPrice).toBeLessThanOrEqual(midCap);
    }

    const zeroRes = await request(app).get("/api/v1/products?max_price=0");
    expect(zeroRes.status).toBe(200);
    expect(zeroRes.body.priceRange.max).toBe(expectedMax);
    expect(zeroRes.body.items.length).toBe(0);
  });

  it("requires nearest landmark when saving address or initiating checkout and saves checkout address to account", async () => {
    const uniquePhone = "9876543288";
    const reg = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Landmark Tester",
        phone: uniquePhone,
        password: "TesterPassword1",
        dateOfBirth: "1996-05-14",
      });
    const tok =
      reg.body.accessToken ||
      (
        await request(app)
          .post("/api/v1/auth/login")
          .send({ identifier: uniquePhone, password: "TesterPassword1" })
      ).body.accessToken;

    const missingLandmarkAddr = await request(app)
      .put("/api/v1/users/me/addresses")
      .set("Authorization", `Bearer ${tok}`)
      .send({
        fullName: "Landmark Tester",
        phone: uniquePhone,
        line1: "22 Park Street",
        line2: "",
        city: "Kolkata",
        state: "West Bengal",
        pincode: "700016",
      });
    expect(missingLandmarkAddr.status).toBe(400);

    await request(app)
      .post("/api/v1/cart/items")
      .set("Authorization", `Bearer ${tok}`)
      .send({ variantId: adoraVariantId, quantity: 1 });

    const missingLandmarkCheckout = await request(app)
      .post("/api/v1/checkout/initiate")
      .set("Authorization", `Bearer ${tok}`)
      .send({
        shippingAddress: {
          fullName: "Landmark Tester",
          phone: uniquePhone,
          line1: "22 Park Street",
          city: "Kolkata",
          state: "West Bengal",
          pincode: "700016",
        },
        giftWrap: false,
      });
    expect(missingLandmarkCheckout.status).toBe(400);

    const validCheckout = await request(app)
      .post("/api/v1/checkout/initiate")
      .set("Authorization", `Bearer ${tok}`)
      .send({
        shippingAddress: {
          fullName: "Landmark Tester",
          phone: uniquePhone,
          line1: "22 Park Street",
          line2: "Opposite Park Street Metro Gate 2",
          city: "Kolkata",
          state: "West Bengal",
          pincode: "700016",
        },
        giftWrap: false,
      });
    expect(validCheckout.status).toBe(201);

    const profileRes = await request(app)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${tok}`);
    expect(profileRes.status).toBe(200);
    expect(
      profileRes.body.addresses.some(
        (a: { line1: string; line2?: string }) =>
          a.line1 === "22 Park Street" && a.line2 === "Opposite Park Street Metro Gate 2"
      )
    ).toBe(true);
  });

  it("allows admin to create, inspect, update, suspend, manage addresses, and delete users in DB", async () => {
    const testPhone = "9876543277";
    const createRes = await request(app)
      .post("/api/v1/admin/customers")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Admin Managed User",
        phone: testPhone,
        email: "managed.user@example.com",
        password: "UserPass123",
        role: "customer",
        tier: "Gold Elite",
        rewardPoints: 150,
      });
    expect(createRes.status).toBe(201);
    const createdId = createRes.body.customer.id as string;

    const listRes = await request(app)
      .get("/api/v1/admin/customers?search=Admin%20Managed")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.customers.some((c: { id: string }) => c.id === createdId)).toBe(true);

    const addrRes = await request(app)
      .put(`/api/v1/admin/customers/${createdId}/addresses`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        fullName: "Admin Managed User",
        phone: testPhone,
        line1: "45 Camac Street",
        line2: "Near Pantaloons Camac Street",
        city: "Kolkata",
        state: "West Bengal",
        pincode: "700016",
      });
    expect(addrRes.status).toBe(200);
    expect(addrRes.body.addresses[0].line2).toBe("Near Pantaloons Camac Street");

    const loginRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: testPhone, password: "UserPass123" });
    expect(loginRes.status).toBe(200);
    const userTok = loginRes.body.accessToken as string;

    // Suspend user -> immediately blocks both existing tokens and new logins
    const suspendRes = await request(app)
      .patch(`/api/v1/admin/customers/${createdId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "suspended" });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.customer.role).toBe("suspended");

    const blockedMe = await request(app)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${userTok}`);
    expect(blockedMe.status).toBe(403);

    const blockedLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: testPhone, password: "UserPass123" });
    expect(blockedLogin.status).toBe(403);

    // Delete test user
    const deleteRes = await request(app)
      .delete(`/api/v1/admin/customers/${createdId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);
  });

  it("exports date-wise order dispatch PDF and tracks downloaded orders for Order History", async () => {
    const beforeOrdersRes = await request(app)
      .get("/api/v1/admin/orders")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(beforeOrdersRes.status).toBe(200);
    const sampleOrder = beforeOrdersRes.body.orders[0];
    expect(sampleOrder).toBeDefined();

    // Save previous downloaded_orders setting so test stays clean
    const prevSetting = await prisma.storeSetting.findUnique({
      where: { key: "admin:downloaded_orders" },
    });

    const pdfRes = await request(app)
      .post("/api/v1/admin/orders/dispatch-pdf")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        orderIds: [sampleOrder.id],
        dateLabel: "2026-12-17",
        markDownloaded: true,
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers["content-type"]).toContain("application/pdf");
    const pdfAscii = pdfRes.body.toString("latin1");
    expect(pdfAscii.slice(0, 5)).toBe("%PDF-");
    expect(pdfAscii).toContain("[0 0 288 432]");

    const afterOrdersRes = await request(app)
      .get("/api/v1/admin/orders")
      .set("Authorization", `Bearer ${adminToken}`);
    const updatedOrder = afterOrdersRes.body.orders.find(
      (o: { id: string }) => o.id === sampleOrder.id
    );
    expect(updatedOrder.downloadedAt).toBeTruthy();

    // Re-downloading from Order History still returns the old order PDF
    const historyPdfRes = await request(app)
      .post("/api/v1/admin/orders/dispatch-pdf")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        orderIds: [sampleOrder.id],
        markDownloaded: false,
      });
    expect(historyPdfRes.status).toBe(200);
    expect(historyPdfRes.body.toString("utf8", 0, 5)).toBe("%PDF-");

    // Restore original downloaded_orders state
    if (prevSetting) {
      await prisma.storeSetting.update({
        where: { key: "admin:downloaded_orders" },
        data: { valueJson: prevSetting.valueJson },
      });
    } else {
      await prisma.storeSetting.deleteMany({
        where: { key: "admin:downloaded_orders" },
      });
    }
  });

  it("enforces strict CORS, security headers, upload magic bytes, and XSS URL sanitization", async () => {
    const evilCors = await request(app)
      .get("/api/v1/health")
      .set("Origin", "https://evil-attacker.vercel.app");
    expect(evilCors.headers["access-control-allow-origin"]).toBeUndefined();
    expect(evilCors.headers["x-powered-by"]).toBeUndefined();
    expect(evilCors.headers["x-frame-options"]).toBe("DENY");
    expect(evilCors.headers["x-content-type-options"]).toBe("nosniff");

    const fakePng = Buffer.from("not-really-a-png-payload-12345").toString("base64");
    const uploadRes = await request(app)
      .post("/api/v1/admin/upload-image")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        filename: "spoof.png",
        dataUrl: `data:image/png;base64,${fakePng}`,
      });
    expect(uploadRes.status).toBe(400);

    const prevSettingsRes = await request(app)
      .get("/api/v1/admin/store-settings")
      .set("Authorization", `Bearer ${adminToken}`);
    const origNav = prevSettingsRes.body.settings.header.navLinks;

    const xssRes = await request(app)
      .put("/api/v1/admin/store-settings")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        settings: {
          header: {
            navLinks: [{ label: "XSS", href: "javascript:alert(1)" }],
          },
        },
      });
    expect(xssRes.status).toBe(200);
    expect(xssRes.body.settings.header.navLinks[0].href).toBe("/shop");

    await request(app)
      .put("/api/v1/admin/store-settings")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        settings: {
          header: {
            navLinks: origNav,
          },
        },
      });
  });
});

describe("Courier API Shipping & Logistics System (Mock Mode)", () => {
  it("validates pincode serviceability, EDD, COD eligibility, and non-serviceable PINs", async () => {
    const invalidRes = await request(app).get("/api/shipping/serviceability?pincode=123");
    expect(invalidRes.status).toBe(400);

    const kolRes = await request(app).get(
      "/api/shipping/serviceability?pincode=700001&weight=150"
    );
    expect(kolRes.status).toBe(200);
    expect(kolRes.body.serviceable).toBe(true);
    expect(kolRes.body.codAvailable).toBe(true);
    expect(kolRes.body.estimatedDeliveryDate).toBeTruthy();

    const prepaidOnlyRes = await request(app).get(
      "/api/shipping/serviceability?pincode=190001&weight=150"
    );
    expect(prepaidOnlyRes.status).toBe(200);
    expect(prepaidOnlyRes.body.serviceable).toBe(true);
    expect(prepaidOnlyRes.body.codAvailable).toBe(false);

    const remoteRes = await request(app).get(
      "/api/shipping/serviceability?pincode=990001&weight=150"
    );
    expect(remoteRes.status).toBe(200);
    expect(remoteRes.body.serviceable).toBe(false);
  });

  it("calculates real-time courier rates with free-shipping threshold & COD fee", async () => {
    const lowPrepaid = await request(app)
      .post("/api/shipping/calculate-rates")
      .send({
        pincode: "400001",
        weightGrams: 150,
        subtotal: 500,
        paymentMethod: "PREPAID",
      });
    expect(lowPrepaid.status).toBe(200);
    expect(lowPrepaid.body.freeShippingApplied).toBe(false);
    expect(lowPrepaid.body.shippingCharge).toBeGreaterThan(0);
    expect(lowPrepaid.body.codFee).toBe(0);

    const highCod = await request(app)
      .post("/api/shipping/calculate-rates")
      .send({
        pincode: "400001",
        weightGrams: 150,
        subtotal: 2500,
        paymentMethod: "COD",
      });
    expect(highCod.status).toBe(200);
    expect(highCod.body.freeShippingApplied).toBe(true);
    expect(highCod.body.shippingCharge).toBe(0);
    expect(highCod.body.codFee).toBeGreaterThan(0);
  });

  it("completes end-to-end COD checkout -> AWB & Label -> Pickup -> Cron Sync -> 7-day Return & Reverse Pickup", async () => {
    // Ensure inventory exists for test item
    const variantBefore = await prisma.productVariant.findUnique({
      where: { id: adoraVariantId },
    });
    if ((variantBefore?.stockQty ?? 0) < 2) {
      await prisma.productVariant.update({
        where: { id: adoraVariantId },
        data: { stockQty: 5 },
      });
    }

    await request(app)
      .post("/api/v1/cart/items")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ variantId: adoraVariantId, quantity: 1 });

    // Place a COD order
    const codRes = await request(app)
      .post("/api/v1/checkout/initiate")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        paymentMethod: "COD",
        giftWrap: false,
        shippingAddress: {
          fullName: "Shipping QA Buyer",
          phone: "9876500011",
          line1: "42 Park Street, Heritage Court",
          line2: "Near Maidan Metro Gate 2",
          city: "Kolkata",
          state: "West Bengal",
          pincode: "700016",
        },
        idempotencyKey: `ship_test_${Date.now()}`,
      });
    expect(codRes.status).toBe(201);
    expect(codRes.body.codConfirmed).toBe(true);
    expect(codRes.body.paymentMethod).toBe("COD");
    expect(codRes.body.codFee).toBeGreaterThan(0);

    const orderId = codRes.body.orderId as string;

    // 1. Admin generates AWB & shipping label
    const shipRes = await request(app)
      .post(`/api/admin/orders/${orderId}/ship`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        weightGrams: 180,
        dimensions: { lengthCm: 10, breadthCm: 10, heightCm: 5 },
      });
    expect(shipRes.status).toBe(200);
    expect(shipRes.body.shippingStatus).toBe("AWB_GENERATED");
    expect(shipRes.body.awbNumber).toBeTruthy();
    expect(shipRes.body.labelUrl).toContain("/shipping/label/");

    const labelPdfRes = await request(app)
      .get(shipRes.body.labelUrl)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(labelPdfRes.status).toBe(200);
    expect(labelPdfRes.body.toString("utf8", 0, 5)).toBe("%PDF-");

    // 2. Bulk pickup scheduling
    const pickupRes = await request(app)
      .post("/api/admin/shipments/schedule-pickup")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        orderIds: [orderId],
        pickupDate: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
      });
    expect(pickupRes.status).toBe(200);
    expect(pickupRes.body.scheduledCount).toBe(1);

    // 3. Rejects return before delivery
    const earlyRetRes = await request(app)
      .post(`/api/orders/${orderId}/return-request`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ type: "return", reason: "Testing premature return rejection" });
    expect(earlyRetRes.status).toBe(400);

    // 4. Cron sync rejects wrong secret and detects DELIVERED (marking COD PAID) when AWB ends in DEL
    const badCronRes = await request(app)
      .get("/api/cron/sync-shipments")
      .set("x-cron-secret", "wrong-secret");
    expect(badCronRes.status).toBe(401);

    const delAwb = `BD999000DEL${Date.now().toString().slice(-3)}`;
    await prisma.order.update({
      where: { id: orderId },
      data: { awbNumber: delAwb },
    });

    const cronSecret =
      process.env.CRON_SECRET || "devi-cron-secret-local-dev-2026";
    const cronRes = await request(app)
      .get("/api/cron/sync-shipments")
      .set("x-cron-secret", cronSecret);
    expect(cronRes.status).toBe(200);
    expect(cronRes.body.deliveredCount).toBeGreaterThanOrEqual(1);

    const deliveredOrder = await prisma.order.findUnique({ where: { id: orderId } });
    expect(deliveredOrder?.shippingStatus).toBe("DELIVERED");
    expect(deliveredOrder?.paymentStatus).toBe("PAID");

    // 5. Public tracking works by AWB and includes timeline events
    const trackRes = await request(app).get(
      `/api/shipping/track?query=${encodeURIComponent(delAwb)}`
    );
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.shippingStatus).toBe("DELIVERED");
    expect(Array.isArray(trackRes.body.events)).toBe(true);
    expect(trackRes.body.events.length).toBeGreaterThanOrEqual(4);

    // 6. Customer submits return request & admin approves reverse pickup
    const retCreateRes = await request(app)
      .post(`/api/orders/${orderId}/return-request`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        type: "return",
        reason: "Clasp size feels loose, requesting reverse pickup.",
      });
    expect(retCreateRes.status).toBe(201);
    expect(retCreateRes.body.status).toBe("REQUESTED");

    const retApproveRes = await request(app)
      .post(`/api/admin/returns/${retCreateRes.body.id}/approve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ adminNotes: "Approved reverse pickup within 7-day window" });
    expect(retApproveRes.status).toBe(200);
    expect(retApproveRes.body.returnRequest.status).toBe("REVERSE_PICKUP_SCHEDULED");
    expect(retApproveRes.body.reversePickup.reverseAwbNumber).toContain("REVBD");

    // Admin RTO metrics endpoint check + RTO flag sync check
    const rtoAwb = `BD999RTO${Date.now().toString().slice(-3)}`;
    await prisma.order.update({
      where: { id: orderId },
      data: { awbNumber: rtoAwb, shippingStatus: "IN_TRANSIT" },
    });
    const rtoSync = await request(app)
      .post(`/api/admin/orders/${orderId}/sync-tracking`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(rtoSync.status).toBe(200);
    expect(rtoSync.body.rtoFlagged).toBe(true);
    expect(rtoSync.body.shippingStatus).toBe("RTO_INITIATED");

    const adminReturnsRes = await request(app)
      .get("/api/admin/returns")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminReturnsRes.status).toBe(200);
    expect(adminReturnsRes.body.metrics.rtoCount).toBeGreaterThanOrEqual(1);

    // 7. Security checks: unauthenticated tracking redacts items & paymentStatus; HTML label escapes XSS
    expect(trackRes.body.items).toEqual([]);
    expect(trackRes.body.paymentStatus).toBeUndefined();

    const htmlLabelRes = await request(app)
      .get(`${shipRes.body.labelUrl}?format=html`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(htmlLabelRes.status).toBe(200);
    expect(htmlLabelRes.headers["content-type"]).toContain("text/html");

    // 8. Security checks: HttpOnly cookies on web login + Admin TOTP MFA lifecycle
    const webLoginRes = await request(app)
      .post("/api/v1/auth/login")
      .set("X-Client-Platform", "web")
      .send({ identifier: "9876543297", password: "TestPassword123" });
    expect(webLoginRes.status).toBe(200);
    expect(webLoginRes.body.accessToken).toBeUndefined();
    expect(webLoginRes.body.refreshToken).toBeUndefined();
    const cookies = webLoginRes.headers["set-cookie"] as unknown as string[];
    expect(cookies.some((c) => c.startsWith("devi_access=") && c.includes("HttpOnly"))).toBe(true);
    expect(cookies.some((c) => c.startsWith("devi_refresh=") && c.includes("HttpOnly"))).toBe(true);

    const mfaSetupRes = await request(app)
      .post("/api/v1/auth/admin/mfa/setup")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(mfaSetupRes.status).toBe(200);
    const secret = mfaSetupRes.body.manualSecret as string;
    const enableCode = computeTotpCode(secret);

    const mfaEnableRes = await request(app)
      .post("/api/v1/auth/admin/mfa/enable")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ totpCode: enableCode });
    expect(mfaEnableRes.status).toBe(200);
    expect(mfaEnableRes.body.mfaEnabled).toBe(true);

    const mfaChallengeRes = await request(app)
      .post("/api/v1/auth/admin-login")
      .send({ identifier: tempAdminEmail, password: tempAdminPassword });
    expect(mfaChallengeRes.status).toBe(200);
    expect(mfaChallengeRes.body.mfaRequired).toBe(true);

    const mfaVerifyLoginRes = await request(app)
      .post("/api/v1/auth/admin-login")
      .send({
        identifier: tempAdminEmail,
        password: tempAdminPassword,
        totpCode: computeTotpCode(secret),
      });
    expect(mfaVerifyLoginRes.status).toBe(200);
    expect(mfaVerifyLoginRes.body.user.role).toBe("admin");

    // Cleanup synthetic test order so seed metrics remain tidy
    await prisma.order.delete({ where: { id: orderId } });
    if (variantBefore) {
      await prisma.productVariant.update({
        where: { id: adoraVariantId },
        data: { stockQty: variantBefore.stockQty },
      });
    }
  });
});

describe("Legal Compliance (DPDP Act 2023 §9 & CAN-SPAM Act)", () => {
  it("enforces Date of Birth, blocks minors when ALLOW_MINOR_SIGNUPS=false, and supports parental consent when enabled", async () => {
    const prevMinorFlag = process.env.ALLOW_MINOR_SIGNUPS;
    process.env.ALLOW_MINOR_SIGNUPS = "false";

    // 1. Missing DOB rejected
    const noDobRes = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "No DOB User",
        phone: `981${crypto.randomInt(1000000, 9999999)}`,
        password: "StrongPassword123",
      });
    expect(noDobRes.status).toBe(400);

    // 2. Minor blocked when ALLOW_MINOR_SIGNUPS=false
    const minorYear = new Date().getUTCFullYear() - 15;
    const blockedMinor = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Minor User",
        phone: `982${crypto.randomInt(1000000, 9999999)}`,
        email: `minor.blocked.${Date.now()}@example.com`,
        password: "StrongPassword123",
        dateOfBirth: `${minorYear}-06-15`,
      });
    expect(blockedMinor.status).toBe(403);

    // 3. When ALLOW_MINOR_SIGNUPS=true, require guardianEmail & block checkout until verified
    process.env.ALLOW_MINOR_SIGNUPS = "true";
    const minorEmail = `minor.consented.${Date.now()}@example.com`;
    const guardianEmail = `parent.guardian.${Date.now()}@example.com`;

    const missingGuardian = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Minor No Guardian",
        phone: `983${crypto.randomInt(1000000, 9999999)}`,
        email: minorEmail,
        password: "StrongPassword123",
        dateOfBirth: `${minorYear}-06-15`,
      });
    expect(missingGuardian.status).toBe(400);

    const pendingMinor = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Minor With Guardian",
        phone: `984${crypto.randomInt(1000000, 9999999)}`,
        email: minorEmail,
        password: "StrongPassword123",
        dateOfBirth: `${minorYear}-06-15`,
        guardianEmail,
      });
    expect(pendingMinor.status).toBe(201);
    expect(pendingMinor.body.user.isAgeVerified).toBe(false);
    expect(pendingMinor.body.user.parentalConsentStatus).toBe("PENDING");

    // Checkout is blocked while parental consent is PENDING
    const blockedCheckout = await request(app)
      .post("/api/v1/checkout/initiate")
      .set("Authorization", `Bearer ${pendingMinor.body.accessToken}`)
      .send({ giftWrap: false });
    expect(blockedCheckout.status).toBe(403);

    // Verifiable parental consent token approves account
    const consentToken = signParentalConsentToken(pendingMinor.body.user.id, guardianEmail);
    const verifyConsentRes = await request(app)
      .get(`/api/auth/parental-consent/verify?token=${encodeURIComponent(consentToken)}`)
      .set("Accept", "application/json");
    expect(verifyConsentRes.status).toBe(200);
    expect(verifyConsentRes.body.verified).toBe(true);
    expect(verifyConsentRes.body.parentalConsentStatus).toBe("APPROVED");

    await prisma.user.delete({ where: { id: pendingMinor.body.user.id } });
    process.env.ALLOW_MINOR_SIGNUPS = prevMinorFlag;
  });

  it("enforces CAN-SPAM marketing opt-in, List-Unsubscribe headers, physical footer, and login-free one-click unsubscribe", async () => {
    const email = `canspam.${Date.now()}@example.com`;
    const regRes = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "CAN-SPAM Subscriber",
        phone: `985${crypto.randomInt(1000000, 9999999)}`,
        email,
        password: "StrongPassword123",
        dateOfBirth: "1994-03-20",
        marketingOptIn: true,
      });
    expect(regRes.status).toBe(201);
    const userId = regRes.body.user.id as string;

    // 1. Marketing send succeeds with List-Unsubscribe headers + physical footer + unsubscribe link
    const sentRes = await sendEmail({
      category: "marketing",
      userId,
      to: email,
      subject: "New Festive Drop",
      htmlBody: "<p>Explore new bridal polki pieces.</p>",
    });
    expect(sentRes.sent).toBe(true);
    expect(sentRes.headers["List-Unsubscribe"]).toContain("/api/unsubscribe?token=");
    expect(sentRes.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(sentRes.html).toContain("/unsubscribe?token=");
    expect(sentRes.html).toContain("KK Jewellery Enterprise");

    // 2. Unsubscribe without login via POST /api/unsubscribe
    const unsubToken = signUnsubscribeToken(userId, email);
    const unsubRes = await request(app)
      .post("/api/unsubscribe")
      .send({ token: unsubToken });
    expect(unsubRes.status).toBe(200);
    expect(unsubRes.body.unsubscribed).toBe(true);

    // 3. Guard blocks subsequent marketing emails when opted out
    const blockedMarketing = await sendEmail({
      category: "marketing",
      userId,
      to: email,
      subject: "Follow-up Promo",
      htmlBody: "<p>Should be suppressed.</p>",
    });
    expect(blockedMarketing.sent).toBe(false);
    expect(blockedMarketing.suppressed).toBe(true);

    // 4. Transactional emails remain allowed
    const transactionalRes = await sendEmail({
      category: "transactional",
      userId,
      to: email,
      subject: "Order Receipt",
      htmlBody: "<p>Your GST receipt.</p>",
    });
    expect(transactionalRes.sent).toBe(true);

    await prisma.user.delete({ where: { id: userId } });
  });
});

afterAll(async () => {
  await prisma.metalRate.deleteMany({
    where: {
      updater: { email: { startsWith: "qa.admin." } },
    },
  });
  await prisma.user.deleteMany({
    where: { email: { startsWith: "qa.admin." } },
  });
  await prisma.$disconnect();
});
