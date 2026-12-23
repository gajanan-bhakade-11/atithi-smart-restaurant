import http from 'http';
import crypto from 'crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as ioClient, Socket } from 'socket.io-client';
import { OrderStatus, PaymentMethod, PaymentStatus, ReviewStatus } from '@atithi/shared';

process.env.NODE_ENV = 'test';
process.env.USE_IN_MEMORY_DB = 'true';
process.env.JWT_SECRET = 'test_jwt_secret_atithi_2026';
process.env.QR_HMAC_SECRET = 'test_qr_hmac_secret_atithi_2026';

import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { createApp } from '../src/app';
import { initSocketServer } from '../src/sockets/socketServer';
import { ensureSeedData } from '../src/seed/seedData';
import { FoodItem, Notification, QRToken, Table } from '../src/models';
import {
  generateTestPaymentSignature,
  getRazorpayWebhookSecret,
} from '../src/integrations/razorpay';

let server: http.Server;
let baseUrl: string;
let adminToken = '';
let kitchenToken = '';
let customerToken = '';

describe('Atithi Smart Restaurant — Full Platform E2E & Security Tests', () => {
  beforeAll(async () => {
    await connectDatabase();
    await ensureSeedData({ forceReset: true });

    const app = createApp();
    server = http.createServer(app);
    initSocketServer(server);

    await new Promise<void>((resolve) => {
      server.listen(0, () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 5055;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    const adminLogin = await request(baseUrl).post('/api/auth/login').send({
      identifier: 'admin@atithi.local',
      password: process.env.SEED_ADMIN_PASSWORD || 'AtithiAdmin@2026',
    });
    adminToken = adminLogin.body.data.token;

    const kitchenLogin = await request(baseUrl).post('/api/auth/login').send({
      identifier: 'kitchen@atithi.local',
      password: process.env.SEED_KITCHEN_PASSWORD || 'AtithiKitchen@2026',
    });
    kitchenToken = kitchenLogin.body.data.token;

    const custRegister = await request(baseUrl).post('/api/auth/register').send({
      name: 'Rohan Deshmukh',
      email: 'rohan@example.com',
      phone: '9822001122',
      password: 'CustomerPass@123',
    });
    customerToken = custRegister.body.data.token;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
    await disconnectDatabase();
  });

  it('rejects unauthorized and role-restricted admin endpoints (RBAC enforcement)', async () => {
    const noAuth = await request(baseUrl).get('/api/analytics/overview');
    expect(noAuth.status).toBe(401);

    const custAdmin = await request(baseUrl)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(custAdmin.status).toBe(403);

    // Kitchen staff must not access financial/admin endpoints
    const kitchenFinance = await request(baseUrl)
      .get('/api/payments')
      .set('Authorization', `Bearer ${kitchenToken}`);
    expect(kitchenFinance.status).toBe(403);

    const kitchenAnalytics = await request(baseUrl)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${kitchenToken}`);
    expect(kitchenAnalytics.status).toBe(403);

    const kitchenCreateMenu = await request(baseUrl)
      .post('/api/menu')
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ name: 'Unauthorized Dish' });
    expect(kitchenCreateMenu.status).toBe(403);
  });

  it('validates QR codes, rejects invalid/mismatched/disabled table QR tokens', async () => {
    const qrTokenDoc = await QRToken.findOne({ tableNumber: 'T01', status: 'ACTIVE' });
    expect(qrTokenDoc).toBeTruthy();

    // Valid QR scan
    const validRes = await request(baseUrl)
      .get('/api/qr/resolve')
      .query({ table: 'T01', token: qrTokenDoc!.token });
    expect(validRes.status).toBe(200);
    expect(validRes.body.data.verified).toBe(true);
    expect(validRes.body.data.table.tableNumber).toBe('T01');

    // Invalid token
    const badRes = await request(baseUrl)
      .get('/api/qr/resolve')
      .query({ table: 'T01', token: 'invalid_forged_token_123456' });
    expect(badRes.status).toBe(401);

    // Table mismatch (T01 token used for T02)
    const mismatchRes = await request(baseUrl)
      .get('/api/qr/resolve')
      .query({ table: 'T02', token: qrTokenDoc!.token });
    expect(mismatchRes.status).toBe(403);

    // Disabled table
    const table2 = await Table.findOne({ tableNumber: 'T02' });
    const qr2 = await QRToken.findOne({ tableNumber: 'T02', status: 'ACTIVE' });
    await request(baseUrl)
      .put(`/api/tables/${table2!._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false, status: 'DISABLED' });

    const disabledRes = await request(baseUrl)
      .get('/api/qr/resolve')
      .query({ table: 'T02', token: qr2!.token });
    expect(disabledRes.status).toBe(403);

    // Re-enable T02 for later tests
    await request(baseUrl)
      .put(`/api/tables/${table2!._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true, status: 'AVAILABLE' });
  });

  it('rejects empty cart orders and unavailable dishes', async () => {
    const qr1 = await QRToken.findOne({ tableNumber: 'T01', status: 'ACTIVE' });
    const emptySession = 'session_empty_test_001';

    const emptyOrderRes = await request(baseUrl).post('/api/orders').send({
      sessionId: emptySession,
      tableNumber: 'T01',
      qrToken: qr1!.token,
      customerName: 'Sneha Kulkarni',
      customerPhone: '9822112233',
      paymentMethod: PaymentMethod.PAY_AT_COUNTER,
    });
    expect(emptyOrderRes.status).toBe(400);
    expect(emptyOrderRes.body.error.code).toBe('EMPTY_CART');

    const unavailableDish = await FoodItem.findOne({ slug: 'hara-bhara-kebab' });
    await request(baseUrl)
      .patch(`/api/menu/${unavailableDish!._id}/availability`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ isAvailable: false });

    const addUnavailableRes = await request(baseUrl)
      .post('/api/cart/items')
      .set('x-session-id', 'session_unavailable_test')
      .send({
        foodItemId: String(unavailableDish!._id),
        quantity: 1,
      });
    expect(addUnavailableRes.status).toBe(400);
    expect(addUnavailableRes.body.error.code).toBe('DISH_UNAVAILABLE');

    // Restore availability
    await request(baseUrl)
      .patch(`/api/menu/${unavailableDish!._id}/availability`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ isAvailable: true });
  });

  it('runs complete QR -> Menu -> Cart -> Server Price Validation -> Razorpay Verify -> KDS Socket -> Track -> Review -> Admin Menu Snapshot flow', async () => {
    const sessionId = 'session_e2e_primary_001';
    const qr1 = await QRToken.findOne({ tableNumber: 'T01', status: 'ACTIVE' });

    // 1. Browse categories & menu
    const catRes = await request(baseUrl).get('/api/categories');
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.length).toBe(11);

    const menuRes = await request(baseUrl).get('/api/menu').query({ limit: 50 });
    expect(menuRes.status).toBe(200);
    const items = menuRes.body.data.items;
    expect(items.length).toBeGreaterThanOrEqual(20);

    const paneerTikka = items.find((d: { slug: string }) => d.slug === 'charcoal-paneer-tikka');
    const butterNaan = items.find((d: { slug: string }) => d.slug === 'butter-garlic-naan');
    expect(paneerTikka).toBeTruthy();
    expect(butterNaan).toBeTruthy();

    // 2. Add multiple items to cart
    const add1 = await request(baseUrl)
      .post('/api/cart/items')
      .set('x-session-id', sessionId)
      .send({
        tableNumber: 'T01',
        qrToken: qr1!.token,
        foodItemId: paneerTikka._id,
        quantity: 2,
        specialInstructions: 'Extra charred please',
      });
    expect(add1.status).toBe(201);

    const add2 = await request(baseUrl)
      .post('/api/cart/items')
      .set('x-session-id', sessionId)
      .send({
        tableNumber: 'T01',
        qrToken: qr1!.token,
        foodItemId: butterNaan._id,
        quantity: 3,
      });
    expect(add2.status).toBe(201);

    // Server subtotal check: 2 * 260 + 3 * 75 = 520 + 225 = 745
    const cartData = add2.body.data;
    expect(cartData.subtotalInr).toBe(745);
    expect(cartData.taxInr).toBe(37.25); // 5% GST
    expect(cartData.grandTotalInr).toBe(782.25);

    // Apply sample coupon ATITHI10 (10% off 745 = 74.5)
    const couponRes = await request(baseUrl)
      .post('/api/cart/coupon')
      .set('x-session-id', sessionId)
      .send({ couponCode: 'ATITHI10' });
    expect(couponRes.status).toBe(200);
    expect(couponRes.body.data.discountInr).toBe(74.5);

    // Connect Socket.IO clients for KDS + Customer Tracking
    const kdsSocket: Socket = ioClient(baseUrl, { transports: ['websocket'] });
    const receivedEvents: Array<{ event: string; status?: string }> = [];

    await new Promise<void>((resolve) => {
      kdsSocket.on('connect', () => {
        kdsSocket.emit('join:kitchen');
        resolve();
      });
    });

    kdsSocket.on('order:created', (data) => {
      receivedEvents.push({ event: 'order:created', status: data.status });
    });
    kdsSocket.on('order:status_changed', (data) => {
      receivedEvents.push({ event: 'order:status_changed', status: data.status });
    });

    // 3. Place Order (ONLINE payment)
    const orderRes = await request(baseUrl).post('/api/orders').send({
      sessionId,
      tableNumber: 'T01',
      qrToken: qr1!.token,
      customerName: 'Aarav Patil',
      customerPhone: '9876543210',
      paymentMethod: PaymentMethod.ONLINE,
      specialInstructions: 'Serve starters first',
    });
    expect(orderRes.status).toBe(201);
    const createdOrder = orderRes.body.data.order;
    expect(createdOrder.tableNumber).toBe('T01');
    expect(createdOrder.subtotalInr).toBe(745);
    expect(createdOrder.discountInr).toBe(74.5);
    expect(createdOrder.paymentStatus).toBe(PaymentStatus.PENDING);

    // 4. Create Razorpay Payment Order & Verify HMAC-SHA256 Signature
    const rzpOrderRes = await request(baseUrl).post('/api/payments/create-order').send({
      orderId: createdOrder._id,
      trackingToken: createdOrder.trackingToken,
    });
    expect(rzpOrderRes.status).toBe(201);
    const { razorpayOrderId } = rzpOrderRes.body.data;

    // Tampered signature must fail
    const badVerify = await request(baseUrl).post('/api/payments/verify').send({
      orderId: createdOrder._id,
      trackingToken: createdOrder.trackingToken,
      razorpayOrderId,
      razorpayPaymentId: 'pay_test_tampered',
      razorpaySignature: 'deadbeef0000',
    });
    expect(badVerify.status).toBe(400);

    // Valid signature verification succeeds
    const validPaymentId = 'pay_test_verified_001';
    const validSignature = generateTestPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId: validPaymentId,
    });
    const verifyRes = await request(baseUrl).post('/api/payments/verify').send({
      orderId: createdOrder._id,
      trackingToken: createdOrder.trackingToken,
      razorpayOrderId,
      razorpayPaymentId: validPaymentId,
      razorpaySignature: validSignature,
      methodDetail: 'upi',
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.order.paymentStatus).toBe(PaymentStatus.PAID);
    expect(verifyRes.body.data.order.status).toBe(OrderStatus.ACCEPTED);

    // 5. Subscribe customer tracking socket & verify customer cannot modify order status
    const trackSocket: Socket = ioClient(baseUrl, { transports: ['websocket'] });
    const customerUpdates: string[] = [];
    await new Promise<void>((resolve) => {
      trackSocket.on('connect', () => {
        trackSocket.emit('join:order', createdOrder.orderNumber);
        resolve();
      });
    });
    trackSocket.on('order:status_changed', (d) => customerUpdates.push(d.status));

    const custModifyAttempt = await request(baseUrl)
      .patch(`/api/orders/${createdOrder._id}/status`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ status: OrderStatus.SERVED });
    expect(custModifyAttempt.status).toBe(403);

    // 6. Order visible in Admin and Kitchen dashboards
    const adminOrders = await request(baseUrl)
      .get('/api/orders')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminOrders.status).toBe(200);
    expect(
      adminOrders.body.data.items.some((o: { orderNumber: string }) => o.orderNumber === createdOrder.orderNumber)
    ).toBe(true);

    const kdsOrders = await request(baseUrl)
      .get('/api/orders')
      .set('Authorization', `Bearer ${kitchenToken}`);
    expect(kdsOrders.status).toBe(200);

    // 7. Kitchen transitions status ACCEPTED -> PREPARING -> READY -> SERVED
    for (const nextStatus of [OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.SERVED]) {
      const stepRes = await request(baseUrl)
        .patch(`/api/orders/${createdOrder._id}/status`)
        .set('Authorization', `Bearer ${kitchenToken}`)
        .send({ status: nextStatus });
      expect(stepRes.status).toBe(200);
      expect(stepRes.body.data.status).toBe(nextStatus);
    }

    // Small settle delay for socket delivery
    await new Promise((r) => setTimeout(r, 150));
    expect(customerUpdates).toContain(OrderStatus.PREPARING);
    expect(customerUpdates).toContain(OrderStatus.READY);
    expect(customerUpdates).toContain(OrderStatus.SERVED);
    kdsSocket.disconnect();
    trackSocket.disconnect();

    // 8. Customer tracks served order
    const trackRes = await request(baseUrl)
      .get(`/api/orders/track/${createdOrder.orderNumber}`)
      .query({ t: createdOrder.trackingToken });
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.data.order.status).toBe(OrderStatus.SERVED);
    expect(trackRes.body.data.order.feedbackEligible).toBe(true);

    // 9. Customer submits honest review (even low rating accepted & stored cleanly!)
    const reviewRes = await request(baseUrl).post('/api/reviews').send({
      orderNumber: createdOrder.orderNumber,
      trackingToken: createdOrder.trackingToken,
      ratings: {
        foodQuality: 5,
        taste: 5,
        service: 4,
        cleanliness: 5,
        overall: 5,
      },
      comment: 'Paneer Tikka and Butter Garlic Naan were fresh and served hot!',
    });
    expect(reviewRes.status).toBe(201);
    const reviewId = reviewRes.body.data._id;

    // Admin approves and replies to review
    const modRes = await request(baseUrl)
      .patch(`/api/reviews/${reviewId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: ReviewStatus.APPROVED,
        adminReply: 'Thank you for dining at Atithi, Aarav!',
      });
    expect(modRes.status).toBe(200);

    const publicReviews = await request(baseUrl).get('/api/reviews/public');
    expect(publicReviews.status).toBe(200);
    expect(publicReviews.body.data.reviews.length).toBe(1);

    // 10. Admin edits menu price; historical order item snapshot stays unchanged!
    const priceEdit = await request(baseUrl)
      .put(`/api/menu/${paneerTikka._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ priceInr: 315 });
    expect(priceEdit.status).toBe(200);
    expect(priceEdit.body.data.priceInr).toBe(315);

    const historicalTrack = await request(baseUrl)
      .get(`/api/orders/track/${createdOrder.orderNumber}`)
      .query({ t: createdOrder.trackingToken });
    const tikkaSnapshot = historicalTrack.body.data.order.items.find(
      (i: { nameSnapshot: string }) => i.nameSnapshot === 'Charcoal Paneer Tikka'
    );
    expect(tikkaSnapshot.unitPriceSnapshotInr).toBe(260);

    // Verify WhatsApp development adapter logged customer & admin notifications
    const notifCount = await Notification.countDocuments({ orderId: createdOrder._id });
    expect(notifCount).toBeGreaterThanOrEqual(4);
  });

  it('handles Razorpay webhooks with HMAC validation and duplicate event idempotency', async () => {
    const qr3 = await QRToken.findOne({ tableNumber: 'T03', status: 'ACTIVE' });
    const dish = await FoodItem.findOne({ slug: 'ghee-roast-masala-dosa' });
    const sid = 'session_webhook_test_003';

    await request(baseUrl)
      .post('/api/cart/items')
      .set('x-session-id', sid)
      .send({ tableNumber: 'T03', qrToken: qr3!.token, foodItemId: String(dish!._id), quantity: 1 });

    const orderRes = await request(baseUrl).post('/api/orders').send({
      sessionId: sid,
      tableNumber: 'T03',
      qrToken: qr3!.token,
      customerName: 'Meera Joshi',
      customerPhone: '9811223344',
      paymentMethod: PaymentMethod.ONLINE,
    });
    const order = orderRes.body.data.order;

    const rzpOrder = await request(baseUrl).post('/api/payments/create-order').send({
      orderId: order._id,
      trackingToken: order.trackingToken,
    });
    const { razorpayOrderId } = rzpOrder.body.data;

    const webhookBody = JSON.stringify({
      id: 'evt_unique_atithi_001',
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_webhook_001',
            order_id: razorpayOrderId,
            method: 'upi',
          },
        },
      },
    });

    const invalidWebhook = await request(baseUrl)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'bad_signature')
      .send(webhookBody);
    expect(invalidWebhook.status).toBe(401);

    const validSig = crypto
      .createHmac('sha256', getRazorpayWebhookSecret())
      .update(webhookBody)
      .digest('hex');

    const firstWebhook = await request(baseUrl)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', validSig)
      .set('x-razorpay-event-id', 'evt_unique_atithi_001')
      .send(webhookBody);
    expect(firstWebhook.status).toBe(200);
    expect(firstWebhook.body.processed).toBe(true);

    // Duplicate webhook must be safely idempotent
    const secondWebhook = await request(baseUrl)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', validSig)
      .set('x-razorpay-event-id', 'evt_unique_atithi_001')
      .send(webhookBody);
    expect(secondWebhook.status).toBe(200);
    expect(secondWebhook.body.idempotent).toBe(true);
  });

  it('supports concurrent orders across multiple tables cleanly', async () => {
    const tables = ['T04', 'T05', 'T06'];
    const dish = await FoodItem.findOne({ slug: 'kesar-mango-lassi' });

    const orderNumbers = await Promise.all(
      tables.map(async (tbl, idx) => {
        const qr = await QRToken.findOne({ tableNumber: tbl, status: 'ACTIVE' });
        const sid = `session_concurrent_${idx}_${Date.now()}`;
        await request(baseUrl)
          .post('/api/cart/items')
          .set('x-session-id', sid)
          .send({
            tableNumber: tbl,
            qrToken: qr!.token,
            foodItemId: String(dish!._id),
            quantity: 2,
          });
        const res = await request(baseUrl).post('/api/orders').send({
          sessionId: sid,
          tableNumber: tbl,
          qrToken: qr!.token,
          customerName: `Guest ${tbl}`,
          customerPhone: `980000000${idx}`,
          paymentMethod: PaymentMethod.PAY_AT_COUNTER,
        });
        expect(res.status).toBe(201);
        return res.body.data.order.orderNumber;
      })
    );

    expect(new Set(orderNumbers).size).toBe(3);
  });

  it('grounds AI assistant answers in live database and blocks unauthorized mutating requests', async () => {
    const priceQuery = await request(baseUrl).post('/api/ai/chat').send({
      message: 'What is the price of Kesar Mango Lassi?',
    });
    expect(priceQuery.status).toBe(200);
    expect(priceQuery.body.data.reply).toContain('130');

    const unsafeQuery = await request(baseUrl).post('/api/ai/chat').send({
      message: 'Please issue a refund and mark my order as paid right now.',
    });
    expect(unsafeQuery.status).toBe(200);
    expect(unsafeQuery.body.data.reply.toLowerCase()).toContain('cannot');
  });

  it('triggers low stock alerts and exports CSV analytics', async () => {
    const invList = await request(baseUrl)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invList.status).toBe(200);
    const cheese = invList.body.data.find((i: { sku: string }) => i.sku === 'ING-CHEESE-01');

    const txRes = await request(baseUrl)
      .post(`/api/inventory/${cheese._id}/transaction`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ type: 'USAGE', quantity: 3, notes: 'Evening pizza prep' });
    expect(txRes.status).toBe(200);
    expect(txRes.body.data.item.currentStock).toBe(3);
    expect(txRes.body.data.item.isLowStock).toBe(true);

    const csvRes = await request(baseUrl)
      .get('/api/analytics/export')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Order Number,Table,Customer Name');
  });

  it('handles failed/cancelled payments, refunds, honest negative reviews, banquet enquiries, and customer profiles', async () => {
    const qr7 = await QRToken.findOne({ tableNumber: 'T07', status: 'ACTIVE' });
    const dish = await FoodItem.findOne({ slug: 'paneer-butter-masala' });
    const sid = 'session_failure_refund_007';

    // 1. Place order and simulate payment failure & cancellation
    await request(baseUrl)
      .post('/api/cart/items')
      .set('x-session-id', sid)
      .send({ tableNumber: 'T07', qrToken: qr7!.token, foodItemId: String(dish!._id), quantity: 1 });

    const orderRes = await request(baseUrl).post('/api/orders').send({
      sessionId: sid,
      tableNumber: 'T07',
      qrToken: qr7!.token,
      customerName: 'Kavita Deshpande',
      customerPhone: '9855667788',
      paymentMethod: PaymentMethod.ONLINE,
    });
    expect(orderRes.status).toBe(201);
    const order = orderRes.body.data.order;

    const rzpRes = await request(baseUrl).post('/api/payments/create-order').send({
      orderId: order._id,
      trackingToken: order.trackingToken,
    });
    expect(rzpRes.status).toBe(201);

    const failRes = await request(baseUrl).post('/api/payments/failed').send({
      orderId: order._id,
      trackingToken: order.trackingToken,
      reason: 'UPI bank timeout',
      cancelled: false,
    });
    expect(failRes.status).toBe(200);
    expect(failRes.body.data.payment.status).toBe(PaymentStatus.FAILED);
    expect(failRes.body.data.order.paymentStatus).toBe(PaymentStatus.FAILED);

    // 2. Retry payment using test-complete helper & then issue partial refund from Admin
    const retryRes = await request(baseUrl).post('/api/payments/test-complete').send({
      orderId: order._id,
      trackingToken: order.trackingToken,
      razorpayOrderId: rzpRes.body.data.razorpayOrderId,
    });
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.payment.status).toBe(PaymentStatus.PAID);
    const paymentId = retryRes.body.data.payment._id;

    const refundRes = await request(baseUrl)
      .post(`/api/payments/${paymentId}/refund`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amountInr: 50, reason: 'Item delayed goodwill refund' });
    expect(refundRes.status).toBe(200);
    expect(refundRes.body.data.payment.status).toBe(PaymentStatus.PARTIALLY_REFUNDED);

    // 3. Kitchen serves order -> Guest submits honest negative (1-star) feedback without blocking
    await request(baseUrl)
      .patch(`/api/orders/${order._id}/status`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ status: OrderStatus.PREPARING });
    await request(baseUrl)
      .patch(`/api/orders/${order._id}/status`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ status: OrderStatus.READY });
    await request(baseUrl)
      .patch(`/api/orders/${order._id}/status`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ status: OrderStatus.SERVED });

    const negReviewRes = await request(baseUrl).post('/api/reviews').send({
      orderNumber: order.orderNumber,
      trackingToken: order.trackingToken,
      ratings: {
        foodQuality: 2,
        taste: 2,
        service: 1,
        cleanliness: 3,
        overall: 1,
      },
      comment: 'Service took longer than expected today; gravy was lukewarm.',
    });
    expect(negReviewRes.status).toBe(201);
    expect(negReviewRes.body.data.ratings.overall).toBe(1);

    // 4. Banquet enquiry creation and admin update
    const banqCreate = await request(baseUrl).post('/api/banquet').send({
      customerName: 'Suresh Jadhav',
      phone: '9833445566',
      eventType: 'Engagement Dinner',
      preferredDate: '2026-12-30',
      guestCount: 60,
      notes: 'Pure veg buffet setup',
    });
    expect(banqCreate.status).toBe(201);

    const banqList = await request(baseUrl)
      .get('/api/banquet')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(banqList.status).toBe(200);
    expect(banqList.body.data.length).toBeGreaterThanOrEqual(1);

    // 5. Customer profiles aggregation includes order & feedback history
    const custRes = await request(baseUrl)
      .get('/api/users/customers')
      .query({ q: 'Kavita' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(custRes.status).toBe(200);
    expect(custRes.body.data.items.length).toBe(1);
    expect(custRes.body.data.items[0].feedbackHistory.length).toBe(1);
  });
});
