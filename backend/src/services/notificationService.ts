import { env } from '../config/env';
import { IInventoryItem, IOrder, IPayment } from '../models';
import { sendWhatsAppTemplateMessage } from '../integrations/whatsapp';
import { dispatchN8nWorkflowEvent } from '../integrations/n8n';

export async function notifyOrderPlaced(order: IOrder) {
  const jobs: Array<Promise<unknown>> = [
    sendWhatsAppTemplateMessage({
      recipientType: 'CUSTOMER',
      phone: order.customerPhone,
      templateName: 'atithi_order_confirmation',
      eventType: 'ORDER_CONFIRMATION',
      orderId: order._id as never,
      parameters: [
        order.customerName,
        order.orderNumber,
        order.tableNumber,
        `₹${order.grandTotalInr.toFixed(2)}`,
      ],
      summaryText: `Order ${order.orderNumber} received for Table ${order.tableNumber}. Total ₹${order.grandTotalInr.toFixed(2)}.`,
    }),
    dispatchN8nWorkflowEvent({
      eventType: 'order.created',
      orderId: order._id as never,
      payload: {
        orderNumber: order.orderNumber,
        tableNumber: order.tableNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        grandTotalInr: order.grandTotalInr,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
      },
    }),
  ];

  if (env.whatsappAdminPhone || true) {
    jobs.push(
      sendWhatsAppTemplateMessage({
        recipientType: 'ADMIN',
        phone: env.whatsappAdminPhone || 'ADMIN_CONFIG_PENDING',
        templateName: 'atithi_admin_new_order',
        eventType: 'ADMIN_NEW_ORDER',
        orderId: order._id as never,
        parameters: [
          order.orderNumber,
          order.tableNumber,
          `₹${order.grandTotalInr.toFixed(2)}`,
          order.paymentMethod,
        ],
        summaryText: `New order ${order.orderNumber} on Table ${order.tableNumber} (₹${order.grandTotalInr.toFixed(2)})`,
      })
    );
  }

  await Promise.allSettled(jobs);
}

export async function notifyPaymentConfirmed(order: IOrder, payment: IPayment) {
  await Promise.allSettled([
    sendWhatsAppTemplateMessage({
      recipientType: 'CUSTOMER',
      phone: order.customerPhone,
      templateName: 'atithi_payment_receipt',
      eventType: 'PAYMENT_CONFIRMATION',
      orderId: order._id as never,
      parameters: [
        order.customerName,
        order.orderNumber,
        `₹${payment.amountInr.toFixed(2)}`,
        payment.transactionId || payment.razorpayPaymentId || 'VERIFIED',
      ],
      summaryText: `Payment of ₹${payment.amountInr.toFixed(2)} confirmed for Order ${order.orderNumber}. Receipt ID: ${payment.transactionId || payment.razorpayPaymentId}.`,
    }),
    dispatchN8nWorkflowEvent({
      eventType: 'payment.confirmed',
      orderId: order._id as never,
      payload: {
        orderNumber: order.orderNumber,
        amountInr: payment.amountInr,
        transactionId: payment.transactionId || payment.razorpayPaymentId,
        gateway: payment.gateway,
      },
    }),
  ]);
}

export async function notifyPaymentFailed(order: IOrder, reason: string) {
  await Promise.allSettled([
    sendWhatsAppTemplateMessage({
      recipientType: 'ADMIN',
      phone: env.whatsappAdminPhone || 'ADMIN_CONFIG_PENDING',
      templateName: 'atithi_admin_payment_failed',
      eventType: 'ADMIN_PAYMENT_FAILURE',
      orderId: order._id as never,
      parameters: [order.orderNumber, order.tableNumber, reason],
      summaryText: `Payment failure on Order ${order.orderNumber} (Table ${order.tableNumber}): ${reason}`,
    }),
    dispatchN8nWorkflowEvent({
      eventType: 'payment.failed',
      orderId: order._id as never,
      payload: {
        orderNumber: order.orderNumber,
        tableNumber: order.tableNumber,
        reason,
      },
    }),
  ]);
}

export async function notifyOrderStatusChange(order: IOrder) {
  const statusMap: Record<string, { template: string; event: string; message: string }> = {
    PREPARING: {
      template: 'atithi_order_preparing',
      event: 'ORDER_PREPARATION_UPDATE',
      message: `Your order ${order.orderNumber} is now being freshly prepared in our kitchen.`,
    },
    READY: {
      template: 'atithi_order_ready',
      event: 'ORDER_READY_NOTIFICATION',
      message: `Good news! Order ${order.orderNumber} for Table ${order.tableNumber} is ready and will be served shortly.`,
    },
    SERVED: {
      template: 'atithi_feedback_request',
      event: 'FEEDBACK_REQUEST',
      message: `Thank you for dining at Atithi Restaurant! Share your honest feedback for Order ${order.orderNumber}: ${env.frontendUrl}/feedback/${order.orderNumber}?t=${order.trackingToken}`,
    },
  };

  const info = statusMap[order.status];
  if (!info) return;

  await Promise.allSettled([
    sendWhatsAppTemplateMessage({
      recipientType: 'CUSTOMER',
      phone: order.customerPhone,
      templateName: info.template,
      eventType: info.event,
      orderId: order._id as never,
      parameters: [order.customerName, order.orderNumber, order.tableNumber],
      summaryText: info.message,
    }),
    dispatchN8nWorkflowEvent({
      eventType: `order.${order.status.toLowerCase()}`,
      orderId: order._id as never,
      payload: {
        orderNumber: order.orderNumber,
        status: order.status,
        tableNumber: order.tableNumber,
        customerPhone: order.customerPhone,
        feedbackUrl:
          order.status === 'SERVED'
            ? `${env.frontendUrl}/feedback/${order.orderNumber}?t=${order.trackingToken}`
            : undefined,
      },
    }),
  ]);
}

export async function notifyLowStock(item: IInventoryItem) {
  await Promise.allSettled([
    sendWhatsAppTemplateMessage({
      recipientType: 'ADMIN',
      phone: env.whatsappAdminPhone || 'ADMIN_CONFIG_PENDING',
      templateName: 'atithi_low_stock_alert',
      eventType: 'ADMIN_LOW_STOCK_ALERT',
      parameters: [item.name, String(item.currentStock), item.unit],
      summaryText: `Low stock alert: ${item.name} (${item.sku}) has ${item.currentStock} ${item.unit} remaining (threshold: ${item.minStockThreshold}).`,
    }),
    dispatchN8nWorkflowEvent({
      eventType: 'inventory.low_stock',
      payload: {
        itemId: String(item._id),
        name: item.name,
        sku: item.sku,
        currentStock: item.currentStock,
        minStockThreshold: item.minStockThreshold,
        unit: item.unit,
      },
    }),
  ]);
}

export async function notifyDailySalesSummary(summary: Record<string, unknown>) {
  await Promise.allSettled([
    sendWhatsAppTemplateMessage({
      recipientType: 'ADMIN',
      phone: env.whatsappAdminPhone || 'ADMIN_CONFIG_PENDING',
      templateName: 'atithi_daily_sales_summary',
      eventType: 'ADMIN_DAILY_SALES_SUMMARY',
      parameters: [
        String(summary.totalOrders ?? 0),
        `₹${Number(summary.totalSalesInr ?? 0).toFixed(2)}`,
      ],
      summaryText: `Atithi Daily Sales Summary: ${summary.totalOrders} orders, ₹${Number(
        summary.totalSalesInr ?? 0
      ).toFixed(2)} total sales.`,
    }),
    dispatchN8nWorkflowEvent({
      eventType: 'daily.sales_summary',
      payload: summary,
    }),
  ]);
}
