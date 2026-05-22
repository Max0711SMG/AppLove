import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Inventory from "@/pages/Inventory";
import MinifigureForm from "@/pages/MinifigureForm";
import MinifigureDetail from "@/pages/MinifigureDetail";
import Sales from "@/pages/Sales";
import Analytics from "@/pages/Analytics";
import Gallery from "@/pages/Gallery";
import Collections from "@/pages/Collections";
import CollectionDetail from "@/pages/CollectionDetail";
import Expenses from "@/pages/Expenses";
import Reports from "@/pages/Reports";
import Drafts from "@/pages/Drafts";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/inventory/new" element={<MinifigureForm />} />
            <Route path="/inventory/:id" element={<MinifigureDetail />} />
            <Route path="/inventory/:id/edit" element={<MinifigureForm />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/collections" element={<Collections />} />
            <Route path="/collections/:id" element={<CollectionDetail />} />
            <Route path="/sales" element={<Sales />} />
            <Route path="/expenses" element={<Expenses />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/drafts" element={<Drafts />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster position="bottom-right" toastOptions={{ style: { borderRadius: 2, border: "1px solid #09090B" } }} />
    </div>
  );
}

export default App;
