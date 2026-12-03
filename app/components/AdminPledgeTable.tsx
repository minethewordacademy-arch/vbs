"use client";

import { useState, useMemo } from "react";
import { useRealTime } from "./RealTimeProvider";
import { database } from "@/app/lib/firebase";
import { ref, remove, update } from "firebase/database";

export default function AdminPledgeTable() {
  const { pledges, items } = useRealTime();
  
  // Existing modal states
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [pendingPaymentId, setPendingPaymentId] = useState<string | null>(null);
  const [processingPayment, setProcessingPayment] = useState(false);

  // --- NEW: Search & Filter States ---
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const formatMoney = (value: number) =>
    `KES ${value.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

  // --- NEW: Filtering Logic ---
  const filteredPledges = useMemo(() => {
    if (!pledges) return [];
    
    return pledges.filter((pledge) => {
      const searchLower = searchTerm.toLowerCase().trim();
      
      // Check Name
      const matchesName = pledge.memberName?.toLowerCase().includes(searchLower);
      
      // Check Phone
      const matchesPhone = pledge.phone?.includes(searchLower);
      
      // Check Items
      const matchesItems = Object.keys(pledge.items || {}).some((itemKey) =>
        itemKey.toLowerCase().includes(searchLower)
      );

      // Check Status
      const currentStatus = (pledge.paymentStatus || "pending").toLowerCase();
      const matchesStatus = statusFilter === "all" || currentStatus === statusFilter;

      // Combine conditions
      const matchesSearch = !searchLower || matchesName || matchesPhone || matchesItems;

      return matchesSearch && matchesStatus;
    }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [pledges, searchTerm, statusFilter]);

  // Existing Handlers
  const handleDeleteClick = (id: string) => {
    setPendingDeleteId(id);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!pendingDeleteId) return;
    setDeleting(true);
    try {
      const pledgeRef = ref(database, `pledges/${pendingDeleteId}`);
      await remove(pledgeRef);
    } catch (error) {
      console.error("Delete failed:", error);
    } finally {
      setDeleting(false);
      setShowDeleteModal(false);
      setPendingDeleteId(null);
    }
  };

  const cancelDelete = () => {
    setShowDeleteModal(false);
    setPendingDeleteId(null);
  };

  const handleMarkPaidClick = (pledgeId: string) => {
    setPendingPaymentId(pledgeId);
    setShowPaymentModal(true);
  };

  const confirmMarkPaid = async () => {
    if (!pendingPaymentId) return;
    setProcessingPayment(true);
    try {
      await update(ref(database), { [`pledges/${pendingPaymentId}/paymentStatus`]: 'paid' });
    } catch (error) {
      console.error("Failed to update payment status:", error);
      alert("Error updating status. Try again.");
    } finally {
      setProcessingPayment(false);
      setShowPaymentModal(false);
      setPendingPaymentId(null);
    }
  };

  const cancelPayment = () => {
    setShowPaymentModal(false);
    setPendingPaymentId(null);
  };

  const computePledgeTotal = (pledgeItems: { [key: string]: number }): number => {
    if (!items || !pledgeItems) return 0;
    return Object.entries(pledgeItems).reduce((total, [itemName, qty]) => {
      const unitPrice = items[itemName]?.unitPrice || 0;
      return total + qty * unitPrice;
    }, 0);
  };

  if (!pledges.length) return <p className="text-gray-500 dark:text-gray-400 p-4">No pledges yet.</p>;

  return (
    <>
      {/* --- NEW: PREMIUM FILTER & SEARCH BAR --- */}
      <div className="bg-white dark:bg-gray-800 p-2 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 mb-6 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
            </svg>
          </div>
          <input
            type="text"
            placeholder="Search by name, phone, or item..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-900 border-none rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white placeholder-gray-400 text-sm transition-all"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2.5 bg-gray-50 dark:bg-gray-900 border-none rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-700 dark:text-gray-200 text-sm font-medium cursor-pointer transition-all"
          >
            <option value="all">All Statuses</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
          </select>
          {(searchTerm || statusFilter !== "all") && (
            <button
              onClick={() => { setSearchTerm(""); setStatusFilter("all"); }}
              className="px-4 py-2.5 text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* --- UPGRADED PREMIUM TABLE --- */}
      <div className="overflow-x-auto rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 transition-colors">
        <table className="min-w-full">
          <thead className="bg-gray-50/50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700">
            <tr>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Name</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Phone</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Items</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Total (KES)</th>
              <th className="px-6 py-4 text-center text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Date</th>
              <th className="px-6 py-4 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700/50">
            {filteredPledges.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                  <div className="flex flex-col items-center justify-center">
                    <svg className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                    <p className="text-lg font-medium text-gray-900 dark:text-white">No pledges found</p>
                    <p className="text-sm mt-1">Try adjusting your search or filters.</p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredPledges.map((pledge) => {
                const safeItems = pledge.items || {};
                const totalValue = computePledgeTotal(safeItems);
                const isPaid = pledge.paymentStatus === "paid";
                return (
                  <tr key={pledge.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-700/30 transition-colors group">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                      {pledge.memberName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-300">
                      {pledge.phone}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">
                      {Object.entries(safeItems)
                        .filter(([, qty]) => qty > 0)
                        .map(([itemName, qty]) => {
                          const unitPrice = items?.[itemName]?.unitPrice || 0;
                          const subtotal = qty * unitPrice;
                          const unit = items?.[itemName]?.unit || "units";
                          return (
                            <div key={itemName} className="mb-1 last:mb-0 text-xs">
                              <span className="capitalize">{itemName}</span>: {qty.toFixed(2)} {unit} × {formatMoney(unitPrice)} ={" "}
                              <span className="font-semibold text-gray-900 dark:text-gray-200">
                                {formatMoney(subtotal)}
                              </span>
                            </div>
                          );
                        })}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      {formatMoney(totalValue)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            isPaid
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
                          }`}
                        >
                          {isPaid ? "Paid" : "Pending"}
                        </span>
                        {!isPaid && (
                          <button
                            onClick={() => handleMarkPaidClick(pledge.id!)}
                            className="text-[11px] bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400 dark:hover:bg-blue-900/50 px-2 py-1 rounded-md font-medium transition-colors"
                          >
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {new Date(pledge.timestamp).toLocaleString(undefined, { 
                        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
                      })}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                      <button
                        onClick={() => pledge.id && handleDeleteClick(pledge.id)}
                        className="text-gray-400 hover:text-red-600 dark:hover:text-red-400 p-2 rounded-lg transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                        aria-label="Delete pledge"
                        title="Delete Pledge"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                        </svg>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      
      {/* Footer Summary */}
      {filteredPledges.length > 0 && (
        <div className="bg-gray-50/50 dark:bg-gray-900/50 px-6 py-3 border-x border-b border-gray-200 dark:border-gray-700 rounded-b-xl flex justify-between items-center text-xs text-gray-500 dark:text-gray-400">
          <span>Showing <strong className="text-gray-900 dark:text-white">{filteredPledges.length}</strong> pledge{filteredPledges.length !== 1 ? 's' : ''}</span>
          <span>Total filtered: <strong className="text-emerald-600 dark:text-emerald-400">{formatMoney(filteredPledges.reduce((sum, p) => sum + computePledgeTotal(p.items || {}), 0))}</strong></span>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl max-w-md w-full p-6 shadow-2xl border border-gray-200 dark:border-gray-700">
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Confirm Deletion</h3>
            <p className="mb-6 text-gray-700 dark:text-gray-300">
              Are you sure you want to delete this pledge? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={confirmDelete}
                disabled={deleting}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-2.5 rounded-lg disabled:opacity-50 transition-colors"
              >
                {deleting ? "Deleting..." : "Yes, Delete"}
              </button>
              <button
                onClick={cancelDelete}
                className="flex-1 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-white font-semibold py-2.5 rounded-lg transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Confirmation Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl max-w-md w-full p-6 shadow-2xl border border-gray-200 dark:border-gray-700">
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Confirm Payment Received</h3>
            <p className="mb-6 text-gray-700 dark:text-gray-300">
              Mark this pledge as <strong className="text-gray-900 dark:text-white">paid</strong>? This action can be undone (you can change status later if needed).
            </p>
            <div className="flex gap-3">
              <button
                onClick={confirmMarkPaid}
                disabled={processingPayment}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 rounded-lg disabled:opacity-50 transition-colors"
              >
                {processingPayment ? "Processing..." : "Yes, Mark as Paid"}
              </button>
              <button
                onClick={cancelPayment}
                className="flex-1 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-white font-semibold py-2.5 rounded-lg transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}