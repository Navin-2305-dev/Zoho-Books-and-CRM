"use client";

import { useRouter } from "next/navigation";
import React from 'react';
import { useEffect, useMemo, useState } from "react";
import { fetchWithAuth } from "@/auth/tokenservice";
import toast from "react-hot-toast";

type Customer = {
  id: number;
  display_name: string;
  billing_attention: string;
  billing_street1: string;
  billing_street2: string;
  billing_city: string;
  billing_state: string;
  billing_pin_code: string;
  billing_country: string;
  billing_phone: string;
  shipping_attention: string;
  shipping_street1: string;
  shipping_street2: string;
  shipping_city: string;
  shipping_state: string;
  shipping_pin_code: string;
  shipping_country: string;
  shipping_phone: string;
};


type Item = {
  id: number;
  name: string;
  hsn_code: string;
  sales_description?: string;
  sales_selling_price: string;
};


type QuoteItemRow = {
  id: string;
  itemId: number | null;
  hsn_code?: string;
  name: string;
  qty: number;
  rate: number;
  sales_description?: string;
};


const STORAGE_KEY = "quotes";


export default function NewQuote() {
  const router = useRouter();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [customerFetchError, setCustomerFetchError] = useState("");

  const [itemsList, setItemsList] = useState<Item[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const currentYear = new Date().getFullYear();

  // Form states
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | "">("");
  const [customerName, setCustomerName] = useState("");
  const [quoteNumber, setQuoteNumber] = useState("Q-" + (Math.floor(Date.now() / 1000) % 100000));
  const [dealno, setDealno] = useState("D-" + (Math.floor(Date.now() / 1000) % 10000000));
  const [lastDealId, setLastDealId] = useState(0);
  const [quoteDate, setQuoteDate] = useState(new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState("");
  const [salesperson, setSalesperson] = useState("");
  const [projectName, setProjectName] = useState("");
  const [subject, setSubject] = useState("");
  const [notes, setNotes] = useState("Looking forward to your business.");
  const [terms, setTerms] = useState("");
  const [isLoading, setIsLoading] = useState(false);


  const [quoteItems, setQuoteItems] = useState<QuoteItemRow[]>([
    { id: crypto.randomUUID(), itemId: null, name: "", qty: 1, rate: 0 },
  ]);

  const [discountPct, setDiscountPct] = useState(0);
  const [taxPct, setTaxPct] = useState(0);
  const [taxType, setTaxType] = useState<"TDS" | "TCS">("TDS");
  const [adjustment, setAdjustment] = useState(0);

  function formatAddress(cust: Customer, type: "billing" | "shipping") {
    return [
      cust[`${type}_attention`],
      cust[`${type}_street1`],
      cust[`${type}_street2`],
      `${cust[`${type}_city`]}, ${cust[`${type}_state`]} ${cust[`${type}_pin_code`]}`,
      cust[`${type}_country`],
      cust[`${type}_phone`] ? `Phone: ${cust[`${type}_phone`]}` : null,
    ].filter(Boolean).join("\n");
  }

  useEffect(() => {
    const storedId = localStorage.getItem(`lastDealId-${currentYear}`);
    setLastDealId(storedId ? Number(storedId) : 0);
  }, [currentYear]);

  useEffect(() => {
    const newDealno = `D-${currentYear}-${String(lastDealId + 1).padStart(2, "0")}`;
    setDealno(newDealno);
  }, [lastDealId, currentYear]);

  useEffect(() => {
    async function loadCustomers() {
      try {
        const res = await fetchWithAuth("https://web-production-6baf3.up.railway.app/api/customers/");
        if (!res.ok) throw new Error("Failed to fetch customers");
        const data = await res.json();
        setCustomers(data.results || []);
        setCustomerFetchError("");
      } catch {
        setCustomerFetchError("Failed to load customers");
      } finally {
        setLoadingCustomers(false);
      }
    }
    loadCustomers();
  }, []);

  useEffect(() => {
    async function loadItems() {
      try {
        const res = await fetchWithAuth("https://web-production-6baf3.up.railway.app/api/items/");
        if (!res.ok) throw new Error("Failed to fetch items");
        const data = await res.json();
        setItemsList(data.results || []);
      } catch {
        // handle error if desired
      } finally {
        setLoadingItems(false);
      }
    }
    loadItems();
  }, []);

  useEffect(() => {
    if (!selectedCustomerId) {
      setCustomer(null);
      setCustomerName("");
      return;
    }

    async function fetchCustomerDetails() {
      try {
        const res = await fetchWithAuth(`https://web-production-6baf3.up.railway.app/api/customers/${selectedCustomerId}/`);
        if (!res.ok) throw new Error("Failed to fetch customer details");
        const data = await res.json();
        setCustomer(data);
        setCustomerName(data.display_name);
      } catch {
        setCustomer(null);
      }
    }
    fetchCustomerDetails();
  }, [selectedCustomerId]);

  useEffect(() => {
    if (!selectedCustomerId) {
      setCustomerName("");
      return;
    }
    const cust = customers.find(c => c.id === selectedCustomerId);
    setCustomerName(cust?.display_name ?? "");
  }, [selectedCustomerId, customers]);

  const subTotal = useMemo(() => {
    return quoteItems.reduce((sum, item) => sum + (item.qty * item.rate), 0);
  }, [quoteItems]);

  const discountAmount = useMemo(() => (subTotal * discountPct) / 100, [subTotal, discountPct]);

  const taxAmount = useMemo(() => {
    const base = (subTotal - discountAmount) * (taxPct / 100);
    return taxType === "TDS" ? -base : base;
  }, [subTotal, discountAmount, taxPct, taxType]);

  const total = useMemo(() => subTotal - discountAmount + taxAmount + adjustment, [subTotal, discountAmount, taxAmount, adjustment]);

  const addRow = () => {
    setQuoteItems(curr => [...curr, { id: crypto.randomUUID(), itemId: null, name: "", qty: 1, rate: 0 }]);
  };

  const removeRow = (id: string) => {
    setQuoteItems(curr => (curr.length > 1 ? curr.filter(row => row.id !== id) : curr));
  };

  const updateRow = (id: string, patch: Partial<QuoteItemRow>) => {
    setQuoteItems(curr => curr.map(row => row.id === id ? { ...row, ...patch } : row));
  };

  async function saveQuote(status: 'draft' | 'sent') {
    setIsLoading(true);
  if (!selectedCustomerId) {
    toast.error("Please select a customer");
    return;
  }
  if (!dealno) {
    toast.error("Please enter deal number");
    return;
  }
  if (!quoteDate || !expiryDate) {
    toast.error("Please enter start and end date");
    return;
  }

  try {
    // Post deal info first
    const dealRes = await fetchWithAuth("https://web-production-6baf3.up.railway.app/api/deals/", {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_id: selectedCustomerId,
        deal_no: dealno,
        start_date: quoteDate,
        end_date: expiryDate
      })
    });

    if (!dealRes.ok) {
      const err = await dealRes.json();
      toast.error(`Failed to create deal: ${JSON.stringify(err)}`);
      return;
    }
    const dealData = await dealRes.json();

    // Compute total in words function (adjust as per requirements)
    function numberToWords(num: number) {
      return num.toFixed(2) + " only";
    }


    // Post quote with deal_id returned by backend
    const payload = {
      customer_id: selectedCustomerId,
      deal_id: dealData.id,
      quote_number: quoteNumber,
      quote_date: quoteDate,
      expiry_date: expiryDate,
      salesperson,
      project_name: projectName,
      subject,
      customer_notes: notes,
      terms: terms,
      subtotal: subTotal.toFixed(2),
      discount: discountPct.toFixed(2),
      tax_type: taxType,
      tax_percentage: taxPct.toString(),
      adjustment: adjustment,
      total_amount: total.toFixed(2),
      status,
      item_details: quoteItems.filter(item => item.itemId).map(item => ({
        item_id: item.itemId!,
        quantity: item.qty,
        rate: item.rate,
        amount: (item.qty * item.rate).toFixed(2),
        sales_description: item.sales_description ?? '',
      })),
    };

      const quoteRes = await fetchWithAuth("https://web-production-6baf3.up.railway.app/api/quotes/", {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!quoteRes.ok) {
        const err = await quoteRes.json();
        toast.error(`Failed to save quote: ${JSON.stringify(err)}`);
        return;
      }

      const savedQuote = await quoteRes.json();
      // Transform the saved quote to match backend PDF expect format
    const pdfPayload = {
      customer_id: savedQuote.customer.id,
      document_number: savedQuote.quote_number,
      document_date: savedQuote.quote_date,
      place_of_supply: savedQuote.customer.billing_state,
      items: savedQuote.item_details.map((item: any) => ({
        name: itemsList.find(i => i.id === item.item_id)?.name ?? "",
        hsn: item.hsn_code || "",
        quantity: item.quantity,
        rate: Number(item.rate),
        amount: Number(item.amount)
      })),
      totals: {
        subtotal: Number(savedQuote.subtotal),
        cgst: 0,
        sgst: 0,
        total: Number(savedQuote.total_amount)
      },
      total_in_words: numberToWords(Number(savedQuote.total_amount)),
      notes: [savedQuote.customer_notes || ""],
      bank_details: {
        name: "GLONIX ELECTRONICS PRIVATE LIMITED",
        number: "1234567890",
        bank_name: "HDFC Bank",
        ifsc: "HDFC0001234",
        swift: "HDFCINBBXXX"
      }
    };

    // Show loading toast - assign it an id so you can dismiss specifically
  const loadingToastId = toast.loading('Generating PDF, please wait...');

    // Call PDF generation endpoint
    const pdfRes = await fetchWithAuth("https://web-production-6baf3.up.railway.app/api/generate-pdf/", {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        document_type: 'quote',
        document_data: pdfPayload
      })
    });
    toast.dismiss(loadingToastId);

    if (!pdfRes.ok) {
      let errorMsg = "Failed to generate PDF";
      try {
        const errorData = await pdfRes.json();
        errorMsg += `: ${JSON.stringify(errorData)}`;
      } catch {
        // ignore
      }
      toast.error(errorMsg);
      return;
    }

    const blob = await pdfRes.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quote_${savedQuote.quote_number}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);

      toast.success("Quote saved successfully");
      router.push("/books/sales/quotes");

    } catch (error) {
      toast.error("An error occurred. Please try again.");
      console.error(error);
    }
    finally {
    setIsLoading(false);  // Always reset loading state here
  }
  }


  return (
    <div className="min-h-screen bg-green-50 p-6">
      <h1 className="text-3xl mb-6 text-green-800 font-semibold">New Quote</h1>
      <div className="bg-white p-6 rounded-xl shadow max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block font-medium text-green-700 mb-1">Customer</label>
            {loadingCustomers ? (
              <p>Loading customers...</p>
            ) : customerFetchError ? (
              <p className="text-red-600">{customerFetchError}</p>
            ) : (
              <select
                value={selectedCustomerId}
                onChange={e => setSelectedCustomerId(e.target.value === "" ? "" : Number(e.target.value))}
                className="w-full border border-green-300 rounded px-3 py-2"
              >
                <option value="">Select customer</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>{c.display_name}</option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="block font-medium text-green-700 mb-1">Quote Number</label>
            <input
              type="text"
              value={quoteNumber}
              onChange={e => setQuoteNumber(e.target.value)}
              className="w-full border border-green-300 rounded px-3 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          <div>
            <label className="block font-medium text-green-700 mb-1">Deal No</label>
            <input
              type="text"
              value={dealno}
              onChange={e => setDealno(e.target.value)}
              className="w-full border border-green-300 rounded px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <label className="block font-medium text-green-700 mb-1">Quote Date</label>
              <input
                type="date"
                value={quoteDate}
                onChange={e => setQuoteDate(e.target.value)}
                className="w-full border border-green-300 rounded px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-green-700 mb-1">Expiry Date</label>
              <input
                type="date"
                value={expiryDate}
                onChange={e => setExpiryDate(e.target.value)}
                className="w-full border border-green-300 rounded px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-green-700 mb-1">Salesperson</label>
            <input
              type="text"
              value={salesperson}
              onChange={e => setSalesperson(e.target.value)}
              className="w-full border border-green-300 rounded px-3 py-2"
            />
          </div>

          <div>
            <label className="block font-medium text-green-700 mb-1">Project Name</label>
            <input
              type="text"
              value={projectName}
              onChange={e => setProjectName(e.target.value)}
              className="w-full border border-green-300 rounded px-3 py-2"
            />
          </div>
        </div>

        <div className="mt-6">
          <label className="block font-medium text-green-700 mb-1">Subject</label>
          <textarea
            value={subject}
            onChange={e => setSubject(e.target.value)}
            placeholder="Subject"
            className="w-full border border-green-300 rounded px-3 py-2"
          />
        </div>

        {/* Items table */}
        <div className="overflow-hidden border rounded-xl">
          <table className="w-full">
            <thead className=" text-green-900 bg-green-100">
              <tr>
                <th className="p-2 text-left">Item</th>
                <th className="p-2 text-left">Hsn code</th>
                <th className="p-2 text-left">Quantity</th>
                <th className="p-2 text-left">Rate</th>
                <th className="p-2 text-left">Amount</th>
                <th className="p-2"></th>
              </tr>
            </thead>
            <tbody>
              {quoteItems.map(item => (
                <tr key={item.id} className="bg-green-50">
                  <td className="p-2">
                    <select
                      className="w-full border border-green-300 rounded px-2 py-1"
                      value={item.itemId ?? ""}
                      onChange={e => {
                        const id = Number(e.target.value);
                        const selectedItem = itemsList.find(i => i.id === id);
                        updateRow(item.id, {
                          itemId: id,
                          name: selectedItem?.name ?? "",
                          hsn_code: selectedItem?.hsn_code ?? "",
                          rate: selectedItem ? Number(selectedItem.sales_selling_price) : 0,
                          sales_description: selectedItem?.sales_description ?? "",
                        });
                      }}
                    >
                      <option value="">Select item</option>
                      {itemsList.map(i => (
                        <option key={i.id} value={i.id}>{i.name}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3 text-left text-gray-700 font-medium text-sm">
                      {item.hsn_code || "—"}
                    </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min={0}
                      value={item.qty}
                      onChange={e => updateRow(item.id, { qty: Number(e.target.value) })}
                      className="w-20 border border-green-300 rounded px-3 py-2"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={item.rate}
                      readOnly
                      className="w-24 border border-green-300 rounded px-3 py-2"
                    />
                  </td>
                  <td className="p-2 text-right font-semibold">{(item.qty * item.rate).toFixed(2)}</td>
                  <td className="p-2 text-center">
                    <button className="text-red-600 hover:text-red-800" onClick={() => removeRow(item.id)} title="Remove">
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button onClick={addRow} className="mt-3 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700">
            + Add Item
          </button>
        </div>

        {/* Totals and footer */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          <div>
            <label className="block font-semibold text-green-700 mb-1">Customer Notes</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full border border-green-300 rounded px-3 py-2"
              placeholder="Notes for customer"
            />
          </div>
          <div className="p-6 bg-green-50 rounded border border-green-200 space-y-3">
            <div className="flex justify-between">Subtotal <span>₹{subTotal.toFixed(2)}</span></div>
            <div className="flex justify-between items-center">
              <span>Discount %</span>
              <input
                type="number"
                min={0}
                max={100}
                value={discountPct}
                onChange={e => setDiscountPct(Number(e.target.value))}
                className="w-20 border border-green-300 rounded px-3 py-2"
              />
            </div>
            <div className="flex justify-between items-center gap-4">
              <div className="flex gap-4">
                <label className="inline-flex items-center gap-1"><input type="radio" checked={taxType === "TDS"} onChange={() => setTaxType("TDS")} /> TDS</label>
                <label className="inline-flex items-center gap-1"><input type="radio" checked={taxType === "TCS"} onChange={() => setTaxType("TCS")} /> TCS</label>
              </div>
              <select value={taxPct} onChange={e => setTaxPct(Number(e.target.value))} className="border border-green-300 rounded px-3 py-2">
                {[0,5,12,18,28].map(t => <option key={t} value={t}>{t}%</option>)}
              </select>
              <div>{taxType === "TDS" ? "-" : "+"} ₹{Math.abs(taxAmount).toFixed(2)}</div>
            </div>
            <div className="flex justify-between items-center">
              <span>Adjustment</span>
              <input
                type="number"
                value={adjustment}
                onChange={e => setAdjustment(Number(e.target.value))}
                className="w-24 border border-green-300 rounded px-3 py-2"
              />
            </div>
            <div className="flex justify-between border-t border-green-300 pt-2 font-semibold text-lg">
              <span>Total</span>
              <span>₹{total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Footer buttons */}
        <div className="flex mt-5 flex-wrap justify-end gap-3">
          <button onClick={() => saveQuote("draft")}
          disabled={isLoading}
          className="px-4 py-2 border rounded-lg hover:bg-green-100">
            Save as Draft
          </button>
          <button
            onClick={() => saveQuote("sent")}
            disabled={isLoading}
            className="px-4 py-2 text-white bg-green-600 rounded-lg shadow hover:bg-green-700"
          >
            Save and Send
          </button>
          <button onClick={() => router.push("/books/sales/quotes")} 
          disabled={isLoading}
          className="px-4 py-2 border rounded-lg hover:bg-red-100">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
