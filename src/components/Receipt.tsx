import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import { formatRupiah } from "@/lib/auth-context";

export type ReceiptData = {
  id: string;
  created_at: string;
  total: number;
  dibayar: number;
  kembalian: number;
  metode_bayar: string;
  items: { nama_produk: string; qty: number; harga_satuan: number; subtotal: number }[];
  member_nama?: string | null;
};

export function ReceiptDialog({
  open, onOpenChange, data,
}: { open: boolean; onOpenChange: (v: boolean) => void; data: ReceiptData | null }) {
  if (!data) return null;

  function printReceipt() {
    const el = document.getElementById("receipt-print");
    if (!el) return;
    const w = window.open("", "_blank", "width=380,height=600");
    if (!w) return;
    w.document.write(`<!doctype html><html><head><title>Struk #${data!.id.slice(0,8).toUpperCase()}</title>
      <style>
        body{font-family:'Courier New',monospace;font-size:12px;color:#000;margin:0;padding:12px;width:280px}
        h2{font-size:14px;margin:0;text-align:center}
        .muted{color:#444}
        .row{display:flex;justify-content:space-between;gap:8px}
        .sep{border-top:1px dashed #000;margin:6px 0}
        .center{text-align:center}
        .bold{font-weight:700}
      </style></head><body>${el.innerHTML}</body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => { w.print(); w.close(); }, 250);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Struk Transaksi</DialogTitle></DialogHeader>
        <div id="receipt-print" className="rounded-md border border-border/60 bg-background/60 p-4 font-mono text-xs leading-relaxed text-foreground">
          <h2 className="bold center">KEDAIFY</h2>
          <div className="center muted">POS Kedai Kopi</div>
          <div className="sep" />
          <div className="row"><span>No</span><span>#{data.id.slice(0, 8).toUpperCase()}</span></div>
          <div className="row"><span>Tgl</span><span>{new Date(data.created_at).toLocaleString("id-ID")}</span></div>
          <div className="row"><span>Bayar</span><span className="capitalize">{data.metode_bayar}</span></div>
          {data.member_nama && <div className="row"><span>Member</span><span>{data.member_nama}</span></div>}
          <div className="sep" />
          {data.items.map((i, idx) => (
            <div key={idx} className="mb-1">
              <div>{i.nama_produk}</div>
              <div className="row muted">
                <span>{i.qty} × {formatRupiah(i.harga_satuan)}</span>
                <span>{formatRupiah(i.subtotal)}</span>
              </div>
            </div>
          ))}
          <div className="sep" />
          <div className="row bold"><span>TOTAL</span><span>{formatRupiah(data.total)}</span></div>
          {data.metode_bayar === "tunai" && (
            <>
              <div className="row"><span>Dibayar</span><span>{formatRupiah(data.dibayar)}</span></div>
              <div className="row"><span>Kembalian</span><span>{formatRupiah(data.kembalian)}</span></div>
            </>
          )}
          <div className="sep" />
          <div className="center">Terima kasih!</div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Tutup</Button>
          <Button onClick={printReceipt}><Printer className="mr-2 h-4 w-4" /> Print</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}