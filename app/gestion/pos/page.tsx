import { ShoppingCart } from "lucide-react";

export default function PosProvisionalPage() {
  return (
    <div className="max-w-3xl mx-auto bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-8 text-center shadow-sm">
      <div className="w-14 h-14 rounded-2xl bg-[#7DCBE3] text-[#61340E] flex items-center justify-center mx-auto mb-4">
        <ShoppingCart className="w-7 h-7" />
      </div>
      <h1 className="font-marca text-2xl text-[#61340E]">Punto de Venta (POS)</h1>
      <p className="text-[#875C38] mt-2">
        Acceso verificado por rol. Este módulo transaccional se construirá completo en el Bloque 3.
      </p>
    </div>
  );
}