import { Router } from 'express';
import authRoutes from './authRoutes';
import restaurantRoutes from './restaurantRoutes';
import usersRoutes from './usersRoutes';
import categoriesRoutes from './categoriesRoutes';
import menuRoutes from './menuRoutes';
import tablesRoutes from './tablesRoutes';
import qrRoutes from './qrRoutes';
import cartRoutes from './cartRoutes';
import ordersRoutes from './ordersRoutes';
import paymentsRoutes from './paymentsRoutes';
import reviewsRoutes from './reviewsRoutes';
import couponsRoutes from './couponsRoutes';
import inventoryRoutes from './inventoryRoutes';
import analyticsRoutes from './analyticsRoutes';
import notificationsRoutes from './notificationsRoutes';
import banquetRoutes from './banquetRoutes';
import aiRoutes from './aiRoutes';
import { getIntegrationStatus } from '../config/env';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    service: 'atithi-smart-restaurant-api',
    timestamp: new Date().toISOString(),
    integrations: getIntegrationStatus(),
  });
});

router.use('/auth', authRoutes);
router.use('/restaurant', restaurantRoutes);
router.use('/users', usersRoutes);
router.use('/categories', categoriesRoutes);
router.use('/menu', menuRoutes);
router.use('/tables', tablesRoutes);
router.use('/qr', qrRoutes);
router.use('/cart', cartRoutes);
router.use('/orders', ordersRoutes);
router.use('/payments', paymentsRoutes);
router.use('/reviews', reviewsRoutes);
router.use('/coupons', couponsRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/banquet', banquetRoutes);
router.use('/ai', aiRoutes);

export default router;
