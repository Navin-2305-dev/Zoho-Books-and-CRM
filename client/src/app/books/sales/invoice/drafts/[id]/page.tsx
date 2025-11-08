"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { fetchWithAuth } from "@/auth/tokenservice";

export default function DraftDetailPage() {
  const { id } = useParams();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [itemsList, setItemsList] = useState<any[]>([]);

  // Load draft data
  useEffect(() => {
    async function loadDraft() {
      try {
        const res = await fetchWithAuth(`https://web-production-6baf3.up.railway.app/api/draft-invoices/${id}/`);
        const data = await res.json();
        setDraft(data);
        setItems(data.item_details || []);
      } catch (err) {
        toast.error("Failed to load draft invoice");
      } finally {
        setLoading(false);
      }
    }

    async function loadDependencies() {
      const [custRes, itemRes] = await Promise.all([
        fetchWithAuth("https://web-production-6baf3.up.railway.app/api/customers/"),
        fetchWithAuth("https://web-production-6baf3.up.railway.app/api/items/"),
      ]);
      const custData = await custRes.json();
      const itemData = await itemRes.json();
      setCustomers(custData.results || []);
      setItemsList(itemData.results || []);
    }

    loadDraft();
    loadDependencies();
  }, [id]);

  const subTotal = useMemo(
    () => items.reduce((sum, i) => sum + Number(i.amount || 0), 0),
    [items]
  );

  const handleSaveDraft = async () => {
    try {
      const res = await fetchWithAuth(
        `https://web-production-6baf3.up.railway.app/api/draft-invoices/${id}/`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...draft,
            item_details: items.map((i) => ({
              id: i.id,
              item_id: i.item?.id,
              quantity: i.quantity,
              rate: i.rate,
              amount: i.amount,
            })),
          }),
        }
      );
      if (!res.ok) throw new Error("Failed to update draft");
      toast.success("Draft updated successfully");
    } catch (err) {
      toast.error("Error saving draft");
    }
  };

  const handlePublish = async () => {
    try {
      const res = await fetchWithAuth(
        `https://web-production-6baf3.up.railway.app/api/draft-invoices/${id}/publish/`,
        { method: "POST" }
      );
      if (!res.ok) {
        const err = await res.json();
        toast.error(`Failed to publish: ${JSON.stringify(err)}`);
        return;
      }
      toast.success("Invoice published successfully!");
      router.push("/books/sales/invoice");
    } catch (err) {
      toast.error("Error publishing invoice");
    }
  };

  if (loading) return <div className="p-6">Loading draft...</div>;

  return (
    <div className="p-6 bg-green-50 min-h-screen">
      <h1 className="text-3xl mb-4 text-green-800 font-semibold">
        Edit Draft Invoice #{draft.invoice_number}
      </h1>
      <div className="bg-white p-6 rounded-xl shadow">
        <p className="mb-2">Customer: {draft.customer_name}</p>
        <p className="mb-2">Subtotal: ₹{subTotal.toFixed(2)}</p>
        <p className="mb-2">Status: {draft.status}</p>
        

        <div className="flex gap-3 mt-4">
          <button
            onClick={handleSaveDraft}
            className="px-4 py-2 border rounded-lg hover:bg-green-100"
          >
            Save Changes
          </button>
          <button
            onClick={handlePublish}
            className="px-4 py-2 text-white bg-green-600 rounded-lg shadow hover:bg-green-700"
          >
            Publish Invoice
          </button>
          <button
            onClick={() => router.push("/books/sales/invoice/drafts")}
            className="px-4 py-2 border rounded-lg hover:bg-red-100"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
