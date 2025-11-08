"use client";

import { useEffect, useState } from "react";
import { saveAs } from "file-saver";
import * as XLSX from "xlsx";
import { useRouter } from "next/navigation";
import { fetchWithAuth } from "@/auth/tokenservice"; // your auth fetch helper
import toast from "react-hot-toast";
import Breadcrumb from "@/app/breadcrumb";

interface Row {
  item_name: string;
  description: string;
  item_specification: string;
  hsn_code: string;
  brand: string;
  quantity: string;
  unit_price: string;
  total_price: string;
}

interface ImportBill {
  id: number;
  vendor: { display_name: string };
  deal_no: string;
  date: string;
  currency: string;
  payment_request: "High" | "Low";
  payment_status: "Paid" | "Unpaid" | "Partially Paid";
  payment_reference_no?: string;
  paid_by: "SBI" | "ICICI" | "IOB" | "Petty Cash";
  total_amount: string;
  bill_items: Row[];
}

export default function ImportBillsPage() {
  const router = useRouter();

  const [data, setData] = useState<ImportBill[]>([]);
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [searchVendor, setSearchVendor] = useState("");
  const [searchDeal, setSearchDeal] = useState("");
  const [nextPage, setNextPage] = useState<string | null>(null);
  const [prevPage, setPrevPage] = useState<string | null>(null);
  const currencySymbols: Record<string, string> = {
    INR: "₹",
    USD: "$",
    EUR: "€",
    GBP: "£",
    JPY: "¥",
  };
  const [loading, setLoading] = useState(false);

  // Fetch data from API
  const fetchData = async (url?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();

      if (filterFrom) params.append("start_date", filterFrom);
      if (filterTo) params.append("end_date", filterTo);
      if (searchVendor) params.append("vendor_name", searchVendor.trim());
      if (searchDeal) params.append("deal_no", searchDeal.trim());

      const fetchUrl = url || `https://web-production-6baf3.up.railway.app/api/nongsts/?${params}`;
      const res = await fetchWithAuth(fetchUrl);
      if (!res.ok) throw new Error("Failed to fetch Non-Gst bills");

      const result = await res.json();
      setData(result.results || []);
      setNextPage(result.next);
      setPrevPage(result.previous);
    } catch (err) {
      console.error(err);
      setData([]);
      setNextPage(null);
      setPrevPage(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [filterFrom, filterTo, searchVendor, searchDeal]);

  // Export to Excel
  const handleExport = () => {
    const exportData = data.map((bill) => ({
      Vendor: bill.vendor.display_name,
      "Deal Number": bill.deal_no,
      "Invoice Date": bill.date,
      "Payment Request": bill.payment_request,
      "Payment Status": bill.payment_status,
      "Payment Ref": bill.payment_reference_no || "-",
      "Paid By": bill.paid_by,
      "Total Amount": parseFloat(bill.total_amount).toFixed(2)
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "NonGstBills");
    const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    saveAs(new Blob([buf]), "Non-Gst_bills.xlsx");
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this entry?")) return;
    try {
      const res = await fetchWithAuth(`https://web-production-6baf3.up.railway.app/api/nongsts/${id}/`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete entry");
      toast.success("Non-Gst Data Deleted successfully!");
      setData((prev) => prev.filter((bill) => bill.id !== id));
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="min-h-screen p-6 bg-white">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <Breadcrumb/>
        <h1 className="text-2xl font-bold text-green-800">Non Gst Bills</h1>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleExport}
            className="px-4 py-2 text-white bg-green-600 rounded hover:bg-green-700"
          >
            Download Excel
          </button>
          <button
            onClick={() => router.push("/books/purchase/nongst/new")}
            className="px-4 py-2 text-white bg-green-700 rounded hover:bg-green-800"
          >
            + New
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6 items-end">
        <label className="flex flex-col">
          <span className="text-sm text-green-700">From Date</span>
          <input
            type="date"
            className="px-2 py-1 border border-green-300 rounded"
            value={filterFrom}
            onChange={(e) => setFilterFrom(e.target.value)}
          />
        </label>
        <label className="flex flex-col">
          <span className="text-sm text-green-700">To Date</span>
          <input
            type="date"
            className="px-2 py-1 border border-green-300 rounded"
            value={filterTo}
            onChange={(e) => setFilterTo(e.target.value)}
          />
        </label>
        <label className="flex flex-col">
          <span className="text-sm text-green-700">Vendor</span>
          <input
            type="text"
            placeholder="Search vendor"
            className="px-2 py-1 border border-green-300 rounded"
            value={searchVendor}
            onChange={(e) => setSearchVendor(e.target.value)}
          />
        </label>
        <label className="flex flex-col">
          <span className="text-sm text-green-700">Deal No</span>
          <input
            type="text"
            placeholder="Search deal no"
            className="px-2 py-1 border border-green-300 rounded"
            value={searchDeal}
            onChange={(e) => setSearchDeal(e.target.value)}
          />
        </label>
        <button
          onClick={() => {
            setFilterFrom("");
            setFilterTo("");
            setSearchVendor("");
            setSearchDeal("");
          }}
          className="px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600"
        >
          Clear Filters
        </button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto border rounded shadow">
        <table className="w-full border-collapse">
          <thead className="text-green-900 bg-green-100">
            <tr>
              {[
                "Vendor",
                "Deal No",
                "Invoice Date",
                "Payment Request",
                "Payment Status",
                "Payment Ref",
                "Paid By",
                "Total Amount",
                "Actions",
              ].map((header) => (
                <th key={header} className="p-2 text-left border border-green-200">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} className="p-4 text-center text-green-600">
                  Loading...
                </td>
              </tr>
            ) : data.length > 0 ? (
              data.map((bill) => (
                <tr key={bill.id} className="border-b hover:bg-green-50">
                  <td className="p-2 border border-green-200">{bill.vendor.display_name}</td>
                  <td className="p-2 border border-green-200">{bill.deal_no}</td>
                  <td className="p-2 border border-green-200">{bill.date}</td>
                  <td className="p-2 border border-green-200">{bill.payment_request}</td>
                  <td className="p-2 border border-green-200">{bill.payment_status}</td>
                  <td className="p-2 border border-green-200">{bill.payment_reference_no || "-"}</td>
                  <td className="p-2 border border-green-200">{bill.paid_by}</td>
                  <td className="p-2 border">
                  {bill.total_amount
                    ? `${currencySymbols[bill.currency ?? ""] ?? bill.currency ?? ""} ${parseFloat(bill.total_amount).toFixed(2)}`
                    : "-"}
                </td>
                  <td className="flex gap-2 p-2 border border-green-200">
                    <button
                      onClick={() => router.push(`/books/purchase/nongst/${bill.id}`)}
                      className="px-2 py-1 text-white bg-blue-500 rounded hover:bg-green-700"
                    >
                      View
                    </button>
                    <button
                      onClick={() => router.push(`/books/purchase/nongst/${bill.id}/edit`)}
                      className="px-2 py-1 text-white bg-yellow-500 rounded hover:bg-yellow-600"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(bill.id)}
                      className="px-2 py-1 text-white bg-red-500 rounded hover:bg-red-600"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={9} className="p-4 text-center text-green-600">
                  No records found. Click "+ New" to add Non-Gst bills.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex justify-between mt-4">
        <button
          disabled={!prevPage || loading}
          onClick={() => prevPage && fetchData(prevPage)}
          className="px-4 py-2 text-white bg-green-600 rounded hover:bg-green-700 disabled:opacity-50"
        >
          Previous
        </button>
        <button
          disabled={!nextPage || loading}
          onClick={() => nextPage && fetchData(nextPage)}
          className="px-4 py-2 text-white bg-green-600 rounded hover:bg-green-700 disabled:opacity-50"
        >
          Next
        </button>
      </div>
    </div>
  );
}
