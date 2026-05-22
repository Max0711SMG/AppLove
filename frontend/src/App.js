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
            <Route path="/sales" element={<Sales />} />
            <Route path="/analytics" element={<Analytics />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster position="bottom-right" toastOptions={{ style: { borderRadius: 2, border: "1px solid #09090B" } }} />
    </div>
  );
}

export default App;
