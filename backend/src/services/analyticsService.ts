import { OrderStatus, PaymentStatus } from '@atithi/shared';
import { Order, OrderItem, Payment, Review } from '../models';
import { toCsv } from '../utilities/csv';

export async function getDashboardOverview() {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    todaysOrdersCount,
    pendingOrdersCount,
    completedOrdersCount,
    cancelledOrdersCount,
    salesAgg,
    bestSellers,
    recentTransactions,
  ] = await Promise.all([
    Order.countDocuments({ createdAt: { $gte: startOfToday } }),
    Order.countDocuments({
      status: { $in: [OrderStatus.NEW, OrderStatus.ACCEPTED, OrderStatus.PREPARING, OrderStatus.READY] },
    }),
    Order.countDocuments({ status: OrderStatus.SERVED }),
    Order.countDocuments({ status: { $in: [OrderStatus.CANCELLED, OrderStatus.REJECTED] } }),
    Order.aggregate([
      {
        $match: {
          status: { $nin: [OrderStatus.CANCELLED, OrderStatus.REJECTED] },
        },
      },
      {
        $group: {
          _id: null,
          totalSalesInr: { $sum: '$grandTotalInr' },
          totalOrders: { $sum: 1 },
          avgOrderValueInr: { $avg: '$grandTotalInr' },
        },
      },
    ]),
    OrderItem.aggregate([
      {
        $group: {
          _id: '$foodItemId',
          name: { $first: '$nameSnapshot' },
          totalQuantity: { $sum: '$quantity' },
          totalRevenueInr: { $sum: '$lineTotalInr' },
        },
      },
      { $sort: { totalQuantity: -1 } },
      { $limit: 8 },
    ]),
    Payment.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .select('orderNumber gateway mode amountInr status transactionId razorpayPaymentId createdAt')
      .lean(),
  ]);

  const stats = salesAgg[0] || {
    totalSalesInr: 0,
    totalOrders: 0,
    avgOrderValueInr: 0,
  };

  return {
    todaysOrders: todaysOrdersCount,
    totalSalesInr: Math.round(stats.totalSalesInr * 100) / 100,
    pendingOrders: pendingOrdersCount,
    completedOrders: completedOrdersCount,
    cancelledOrders: cancelledOrdersCount,
    averageOrderValueInr: Math.round((stats.avgOrderValueInr || 0) * 100) / 100,
    bestSellingDishes: bestSellers,
    recentTransactions,
  };
}

export async function getSalesReports(period: 'daily' | 'weekly' | 'monthly' = 'daily') {
  const now = new Date();
  const startDate = new Date(now);
  if (period === 'daily') startDate.setDate(now.getDate() - 14);
  if (period === 'weekly') startDate.setDate(now.getDate() - 84);
  if (period === 'monthly') startDate.setMonth(now.getMonth() - 12);

  const dateFormat =
    period === 'monthly' ? '%Y-%m' : period === 'weekly' ? '%Y-W%V' : '%Y-%m-%d';

  const [orderTrends, categoryPerformance, paymentBreakdown, reviewStats] = await Promise.all([
    Order.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate },
          status: { $nin: [OrderStatus.CANCELLED, OrderStatus.REJECTED] },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: dateFormat, date: '$createdAt' } },
          orders: { $sum: 1 },
          revenueInr: { $sum: '$grandTotalInr' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    OrderItem.aggregate([
      {
        $lookup: {
          from: 'fooditems',
          localField: 'foodItemId',
          foreignField: '_id',
          as: 'food',
        },
      },
      { $unwind: { path: '$food', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: 'categories',
          localField: 'food.categoryId',
          foreignField: '_id',
          as: 'category',
        },
      },
      { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ['$category.name', 'Uncategorized'] },
          quantitySold: { $sum: '$quantity' },
          revenueInr: { $sum: '$lineTotalInr' },
        },
      },
      { $sort: { revenueInr: -1 } },
    ]),
    Payment.aggregate([
      {
        $match: { status: PaymentStatus.PAID },
      },
      {
        $group: {
          _id: '$gateway',
          count: { $sum: 1 },
          totalAmountInr: { $sum: '$amountInr' },
        },
      },
    ]),
    Review.aggregate([
      {
        $group: {
          _id: null,
          totalReviews: { $sum: 1 },
          avgOverall: { $avg: '$ratings.overall' },
          avgFoodQuality: { $avg: '$ratings.foodQuality' },
          avgTaste: { $avg: '$ratings.taste' },
          avgService: { $avg: '$ratings.service' },
          avgCleanliness: { $avg: '$ratings.cleanliness' },
        },
      },
    ]),
  ]);

  return {
    period,
    orderTrends,
    categoryPerformance,
    paymentBreakdown,
    reviewAnalytics: reviewStats[0] || {
      totalReviews: 0,
      avgOverall: 0,
      avgFoodQuality: 0,
      avgTaste: 0,
      avgService: 0,
      avgCleanliness: 0,
    },
  };
}

export async function exportOrdersCsv(fromDate?: Date, toDate?: Date): Promise<string> {
  const filter: Record<string, unknown> = {};
  if (fromDate || toDate) {
    filter.createdAt = {
      ...(fromDate ? { $gte: fromDate } : {}),
      ...(toDate ? { $lte: toDate } : {}),
    };
  }

  const orders = await Order.find(filter).sort({ createdAt: -1 }).lean();
  const headers = [
    'Order Number',
    'Table',
    'Customer Name',
    'Customer Phone',
    'Status',
    'Payment Method',
    'Payment Status',
    'Subtotal (INR)',
    'Discount (INR)',
    'Tax (INR)',
    'Grand Total (INR)',
    'Created At',
  ];

  const rows = orders.map((o) => [
    o.orderNumber,
    o.tableNumber,
    o.customerName,
    o.customerPhone,
    o.status,
    o.paymentMethod,
    o.paymentStatus,
    o.subtotalInr.toFixed(2),
    o.discountInr.toFixed(2),
    o.taxInr.toFixed(2),
    o.grandTotalInr.toFixed(2),
    new Date(o.createdAt).toISOString(),
  ]);

  return toCsv(headers, rows);
}
