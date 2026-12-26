import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import { formatDateTime, formatPrice } from '../../lib/format';
import type { Order, OrderStatus } from '../../shared/types';
import { ORDER_STATUS_LABELS } from '../../shared/types';

interface AdminOrdersTabProps {
  orders: Order[];
  onRefresh: () => Promise<void>;
}

const ALL_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
];

export function AdminOrdersTab({ orders, onRefresh }: AdminOrdersTabProps) {
  const [filterStatus, setFilterStatus] = useState<'all' | OrderStatus>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const filtered =
    filterStatus === 'all' ? orders : orders.filter((o) => o.status === filterStatus);

  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    setError('');
    try {
      await api.adminUpdateOrderStatus(orderId, status);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث حالة الطلب.');
    }
  };

  const handleDelete = async (orderId: string) => {
    setError('');
    try {
      await api.adminDeleteOrder(orderId);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف الطلب.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F7F6F3] border border-[#E6E2D8]">
          <button
            type="button"
            onClick={() => setFilterStatus('all')}
            className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              filterStatus === 'all' ? 'bg-[#0B0B0D] text-white' : 'text-[#5C5850]'
            }`}
          >
            الكل ({orders.length})
          </button>
          {ALL_STATUSES.map((st) => {
            const count = orders.filter((o) => o.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  filterStatus === st ? 'bg-[#0B0B0D] text-white' : 'text-[#5C5850]'
                }`}
              >
                {ORDER_STATUS_LABELS[st]} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E6E2D8] py-16 text-center text-sm text-[#6E695F]">
          لا توجد طلبات مسجلة في هذا التصنيف حتى الآن.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const isOpen = expandedId === order.id;
            return (
              <div key={order.id} className="bg-white border border-[#E6E2D8]">
                <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#0B0B0D]">
                      <span dir="ltr" className="tabular-nums">
                        {order.orderNumber}
                      </span>
                      <span className="mx-2 text-[#C6A15B]" aria-hidden="true">·</span>
                      <span>{order.customerName}</span>
                    </p>
                    <p className="text-xs text-[#6E695F]">
                      <span dir="ltr" className="tabular-nums">
                        {order.customerPhone}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{formatDateTime(order.createdAt)}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="tabular-nums">{order.items.length} أصناف</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-base font-bold text-[#0B0B0D] tabular-nums ml-2">
                      {formatPrice(order.total)}
                    </span>

                    <select
                      aria-label={`تغيير حالة الطلب ${order.orderNumber}`}
                      value={order.status}
                      onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                      className="px-3 py-1.5 bg-[#FAF9F6] border border-[#E6E2D8] text-xs font-medium text-[#0B0B0D] focus:outline-none focus:border-[#8F6B29]"
                    >
                      {ALL_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : order.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#E6E2D8] text-xs text-[#3C3933] hover:bg-[#FAF9F6]"
                    >
                      <span>التفاصيل</span>
                      {isOpen ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(order.id)}
                      aria-label={`حذف الطلب ${order.orderNumber}`}
                      className="p-2 text-[#8C867A] hover:text-red-700 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="px-5 py-5 bg-[#FAF9F6] border-t border-[#E6E2D8] grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                    <div className="space-y-2">
                      <h4 className="font-bold text-[#0B0B0D] mb-2">بيانات التوصيل</h4>
                      <p>
                        <span className="text-[#6E695F]">المدينة:</span> {order.city || '—'}
                      </p>
                      <p>
                        <span className="text-[#6E695F]">العنوان:</span> {order.address}
                      </p>
                      {order.customerEmail && (
                        <p>
                          <span className="text-[#6E695F]">البريد:</span>{' '}
                          <span dir="ltr">{order.customerEmail}</span>
                        </p>
                      )}
                      {order.notes && (
                        <p>
                          <span className="text-[#6E695F]">ملاحظات:</span> {order.notes}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-bold text-[#0B0B0D] mb-2">المنتجات المطلوبة</h4>
                      <ul className="divide-y divide-[#E6E2D8] mb-3">
                        {order.items.map((item) => (
                          <li key={item.id} className="py-2 flex justify-between gap-2 text-xs">
                            <span>
                              {item.productName} ({item.volumeMl} مل) ×{' '}
                              <span className="tabular-nums">{item.quantity}</span>
                            </span>
                            <span className="font-bold tabular-nums">
                              {formatPrice(item.lineTotal)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className="text-xs space-y-1 text-[#5C5850]">
                        <div className="flex justify-between">
                          <span>المجموع الفرعي</span>
                          <span className="tabular-nums">{formatPrice(order.subtotal)}</span>
                        </div>
                        {order.discountAmount > 0 && (
                          <div className="flex justify-between text-[#8F6B29]">
                            <span>الخصم ({order.offerCode})</span>
                            <span className="tabular-nums">- {formatPrice(order.discountAmount)}</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span>الشحن</span>
                          <span className="tabular-nums">{formatPrice(order.shippingAmount)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
