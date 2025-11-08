"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/auth/tokenservice";
import Link from "next/link";
import toast from "react-hot-toast";

type Transaction = {
  id: number;
  vendor_name: string | null;
  amount: string;
  paid_by: string;
  payment_reference_no: string | null;
  paid_on: string;
  content_object_type: string;
};

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");

  // Fetch transactions from API with optional filters
  const loadTransactions = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterFrom) params.append("start_date", filterFrom);
      if (filterTo) params.append("end_date", filterTo);

      const res = await fetchWithAuth(
        `https://web-production-6baf3.up.railway.app/api/transactions/?${params.toString()}`
      );
      if (!res.ok) throw new Error("Failed to fetch transactions");

      const data = await res.json();
      setTransactions(data.results || []);
    } catch (err) {
      toast.error("Failed to fetch transactions");
    } finally {
      setLoading(false);
    }
  };

  // Initial load + reload when filters change
  useEffect(() => {
    loadTransactions();
  }, [filterFrom, filterTo]);

  // Delete transaction
  const handleDelete = async (id: number) => {
    if (!confirm("Delete this transaction?")) return;
    try {
      const res = await fetchWithAuth(
        `https://web-production-6baf3.up.railway.app/api/transactions/${id}/`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete transaction");
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      toast.success("Transaction deleted successfully");
    } catch {
      toast.error("Failed to delete transaction");
    }
  };

  if (loading)
    return <div className="p-6 text-green-700">Loading transactions...</div>;

  return (
    <div className="page p-6 bg-green-50 min-h-screen">
      <h1 className="mb-6 text-2xl font-bold text-green-900">Transactions</h1>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-4 mb-6">
        <div>
          <label className="block mb-1 text-sm font-medium text-green-800">From</label>
          <input
            type="date"
            className="px-2 py-1 border rounded"
            value={filterFrom}
            onChange={(e) => setFilterFrom(e.target.value)}
          />
        </div>
        <div>
          <label className="block mb-1 text-sm font-medium text-green-800">To</label>
          <input
            type="date"
            className="px-2 py-1 border rounded"
            value={filterTo}
            onChange={(e) => setFilterTo(e.target.value)}
          />
        </div>
        <Link href="/books/transactions/new">
          <button className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700">
            + Add Transaction
          </button>
        </Link>
      </div>

      {/* Transactions Table */}
      <div className="bg-white shadow-md rounded overflow-auto max-h-[60vh]">
        <table className="w-full text-left border-collapse">
          <thead className="bg-green-100 sticky top-0">
            <tr>
              {["Type", "Vendor", "Paid By", "Date", "Amount", "Reference No", "Actions"].map(
                (header) => (
                  <th key={header} className="border p-2 text-green-800 uppercase">
                    {header}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody>
            {transactions.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-4 text-center italic text-gray-500">
                  No transactions found.
                </td>
              </tr>
            ) : (
              transactions.map((t) => (
                <tr key={t.id} className="hover:bg-green-50">
                  {/* Type column */}
                  <td className="border p-2 capitalize">
                    {t.content_object_type === "billorder" ? (
                      <Link
                        href={`/books/purchase/bill_order/${t.id}`}
                        className="text-green-700"
                      >
                        Bill #{t.id}
                      </Link>
                    ) : t.content_object_type === "duty" ? (
                      <span className="text-blue-700">Duty #{t.id}</span>
                    ) : (
                      <span className="text-gray-500">—</span>
                    )}
                  </td>
                  {/* Vendor */}
                  <td className="border p-2">{t.vendor_name || "-"}</td>
                  {/* Paid By */}
                  <td className="border p-2">{t.paid_by}</td>
                  {/* Date */}
                  <td className="border p-2">{new Date(t.paid_on).toLocaleDateString()}</td>
                  {/* Amount */}
                  <td className="border p-2 font-semibold text-green-700">
                    ₹{Number(t.amount).toLocaleString()}
                  </td>
                  {/* Reference No */}
                  <td className="border p-2">{t.payment_reference_no || "-"}</td>
                  {/* Actions */}
                  <td className="border p-2">
                    <button className="text-red-600" onClick={() => handleDelete(t.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
