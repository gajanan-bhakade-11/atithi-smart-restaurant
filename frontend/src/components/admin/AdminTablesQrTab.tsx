'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { QrCode, RefreshCw, Download, Printer, ExternalLink, Plus, X } from 'lucide-react';
import { TableStatus } from '@atithi/shared';
import { apiRequest } from '@/lib/api';
import { formatInr } from '@/lib/format';

interface TableItem {
  _id: string;
  tableNumber: string;
  displayName: string;
  capacity: number;
  zone: string;
  status: TableStatus;
  isActive: boolean;
  activeOrderId?: { orderNumber: string; status: string; grandTotalInr: number } | null;
  activeQr?: { scanCount: number; orderUrl: string } | null;
}

interface QrModalData {
  table: TableItem;
  orderUrl: string;
  qrDataUrl: string;
  qrSvg: string;
  scanCount?: number;
}

export function AdminTablesQrTab({ refreshTrigger }: { refreshTrigger: number }) {
  const [tables, setTables] = useState<TableItem[]>([]);
  const [newTable, setNewTable] = useState({
    tableNumber: '',
    displayName: '',
    capacity: 4,
    zone: 'Main Dining',
  });
  const [qrModal, setQrModal] = useState<QrModalData | null>(null);
  const [tableOrdersModal, setTableOrdersModal] = useState<{
    table: TableItem;
    orders: Array<{ orderNumber: string; status: string; grandTotalInr: number; createdAt: string }>;
  } | null>(null);

  const loadTables = useCallback(() => {
    apiRequest<TableItem[]>('/tables')
      .then(setTables)
      .catch(() => null);
  }, []);

  useEffect(() => {
    loadTables();
  }, [loadTables, refreshTrigger]);

  async function handleCreateTable(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/tables', {
      method: 'POST',
      body: JSON.stringify({
        ...newTable,
        capacity: Number(newTable.capacity),
      }),
    });
    setNewTable({ tableNumber: '', displayName: '', capacity: 4, zone: 'Main Dining' });
    loadTables();
  }

  async function toggleTableActive(t: TableItem) {
    await apiRequest(`/tables/${t._id}`, {
      method: 'PUT',
      body: JSON.stringify({
        isActive: !t.isActive,
        status: !t.isActive ? TableStatus.AVAILABLE : TableStatus.DISABLED,
      }),
    });
    loadTables();
  }

  async function openQrModal(t: TableItem) {
    const data = await apiRequest<QrModalData>(`/qr/table/${t._id}`);
    setQrModal(data);
  }

  async function regenerateQr(tableId: string) {
    const data = await apiRequest<QrModalData>(`/qr/table/${tableId}/regenerate`, {
      method: 'POST',
    });
    setQrModal(data);
    loadTables();
  }

  async function viewTableOrders(t: TableItem) {
    const data = await apiRequest<{
      table: TableItem;
      orders: Array<{ orderNumber: string; status: string; grandTotalInr: number; createdAt: string }>;
    }>(`/tables/${t._id}/orders`);
    setTableOrdersModal(data);
  }

  function downloadQrPng(data: QrModalData) {
    const a = document.createElement('a');
    a.href = data.qrDataUrl;
    a.download = `Atithi-${data.table.tableNumber}-QR.png`;
    a.click();
  }

  function printQrStandee(data: QrModalData) {
    const win = window.open('', '_blank', 'width=480,height=640');
    if (!win) return;
    win.document.write(`
      <html>
        <head><title>Atithi QR Standee - ${data.table.displayName}</title></head>
        <body style="font-family: Georgia, serif; text-align:center; padding:40px; background:#FAF5EE; color:#3D0614;">
          <h1 style="margin:0; letter-spacing:4px;">ATITHI</h1>
          <p style="margin:4px 0 24px; font-size:12px; letter-spacing:2px; text-transform:uppercase;">Latur · Maharashtra</p>
          <div style="border:2px solid #C89B3C; border-radius:20px; padding:24px; background:#fff; display:inline-block;">
            <img src="${data.qrDataUrl}" style="width:260px; height:260px;" />
            <h2 style="margin:16px 0 4px;">${data.table.displayName}</h2>
            <p style="margin:0; font-size:13px; color:#5B474D;">Scan to browse menu, order & pay securely</p>
          </div>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  }

  return (
    <div className="space-y-6">
      {/* Add Table Form */}
      <form
        onSubmit={handleCreateTable}
        className="grid gap-3 rounded-2xl border border-burgundy-800/10 bg-white p-5 shadow-xs sm:grid-cols-5"
      >
        <input
          required
          type="text"
          placeholder="Code (e.g., T09)"
          value={newTable.tableNumber}
          onChange={(e) => setNewTable({ ...newTable, tableNumber: e.target.value.toUpperCase() })}
          className="rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs uppercase"
        />
        <input
          required
          type="text"
          placeholder="Display (e.g., Table 09)"
          value={newTable.displayName}
          onChange={(e) => setNewTable({ ...newTable, displayName: e.target.value })}
          className="rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
        />
        <input
          required
          type="number"
          min={1}
          max={30}
          placeholder="Seats"
          value={newTable.capacity}
          onChange={(e) => setNewTable({ ...newTable, capacity: Number(e.target.value) })}
          className="rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
        />
        <input
          type="text"
          placeholder="Zone"
          value={newTable.zone}
          onChange={(e) => setNewTable({ ...newTable, zone: e.target.value })}
          className="rounded-xl border border-burgundy-800/15 px-3 py-2 text-xs"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-burgundy-800 px-4 py-2 text-xs font-bold text-cream-50 hover:bg-burgundy-900"
        >
          <Plus className="h-3.5 w-3.5" /> Add Table & QR
        </button>
      </form>

      {/* Tables Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tables.map((t) => (
          <div
            key={t._id}
            className={`rounded-2xl border p-4 shadow-xs space-y-3 ${
              t.isActive
                ? 'border-burgundy-800/15 bg-white'
                : 'border-rose-200 bg-rose-50/50 opacity-80'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-display text-xl font-bold text-burgundy-950">
                  {t.displayName}
                </h4>
                <p className="text-xs text-ink-500">
                  {t.tableNumber} · {t.zone} · {t.capacity} seats
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  t.status === TableStatus.OCCUPIED
                    ? 'bg-amber-100 text-amber-900'
                    : t.status === TableStatus.DISABLED
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {t.status}
              </span>
            </div>

            {t.activeOrderId && (
              <div className="rounded-lg bg-cream-100 px-2.5 py-1.5 text-[11px] text-burgundy-900">
                Active: <strong>#{t.activeOrderId.orderNumber}</strong> ({t.activeOrderId.status})
              </div>
            )}

            <div className="text-[11px] text-ink-500">
              QR Scans: <strong>{t.activeQr?.scanCount || 0}</strong>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => openQrModal(t)}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-burgundy-800 px-3 py-1.5 text-[11px] font-bold text-cream-50"
              >
                <QrCode className="h-3.5 w-3.5 text-gold-400" /> View QR
              </button>
              <button
                type="button"
                onClick={() => viewTableOrders(t)}
                className="rounded-full border border-burgundy-800/20 px-2.5 py-1.5 text-[11px] font-semibold text-burgundy-900"
              >
                Orders
              </button>
              <button
                type="button"
                onClick={() => toggleTableActive(t)}
                className="rounded-full border border-burgundy-800/20 px-2.5 py-1.5 text-[11px] font-semibold text-ink-700"
              >
                {t.isActive ? 'Disable' : 'Enable'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* QR Code Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-3xl bg-cream-50 p-6 text-center shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-burgundy-950">
                {qrModal.table.displayName} QR Standee
              </h3>
              <button type="button" onClick={() => setQrModal(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mx-auto inline-block rounded-2xl border-2 border-gold-500/40 bg-white p-4">
              <img
                src={qrModal.qrDataUrl}
                alt={`QR for ${qrModal.table.tableNumber}`}
                className="h-56 w-56"
              />
            </div>

            <p className="break-all rounded-xl bg-white p-2 text-[11px] text-ink-600">
              {qrModal.orderUrl}
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => downloadQrPng(qrModal)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-burgundy-800 py-2.5 text-xs font-bold text-cream-50"
              >
                <Download className="h-3.5 w-3.5" /> Download PNG
              </button>
              <button
                type="button"
                onClick={() => printQrStandee(qrModal)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-burgundy-800/20 bg-white py-2.5 text-xs font-bold text-burgundy-900"
              >
                <Printer className="h-3.5 w-3.5" /> Print Standee
              </button>
              <button
                type="button"
                onClick={() => regenerateQr(qrModal.table._id)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 py-2.5 text-xs font-bold text-amber-900"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Regenerate Token
              </button>
              <a
                href={qrModal.orderUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-900"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Test QR Link
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Table Orders History Modal */}
      {tableOrdersModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-cream-50 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-burgundy-950">
                {tableOrdersModal.table.displayName} Order History
              </h3>
              <button type="button" onClick={() => setTableOrdersModal(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            {tableOrdersModal.orders.length === 0 ? (
              <p className="text-xs text-ink-500">No orders placed at this table yet.</p>
            ) : (
              <div className="divide-y divide-burgundy-800/10 text-xs">
                {tableOrdersModal.orders.map((o) => (
                  <div key={o.orderNumber} className="flex justify-between py-2.5">
                    <div>
                      <span className="font-bold text-burgundy-950">#{o.orderNumber}</span>
                      <span className="ml-2 text-ink-500">{o.status}</span>
                    </div>
                    <span className="font-bold">{formatInr(o.grandTotalInr)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
