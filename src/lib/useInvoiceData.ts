import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import type { AuditFinding, GrnLineItem, InvoiceWithFindings, LineItem, ThreeWayMatch } from './types';
import { computeThreeWayMatch } from './threeWayMatch';
import {
  detectIssues,
  duplicateFinding,
  findDuplicate,
  invoiceStatus,
  type NewInvoiceInput,
} from './validation';

export interface UploadResult {
  invoice: InvoiceWithFindings;
  ocrLines: string[];
}

export interface MatchRow {
  po_number: string | null;
  po: { po_number: string; items: LineItem[] } | null;
  grn: { grn_number: string; items: GrnLineItem[] } | null;
  billedItems: LineItem[];
}

export function useInvoiceData() {
  const [invoices, setInvoices] = useState<InvoiceWithFindings[]>([]);
  const [matchRows, setMatchRows] = useState<MatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const { data: invData, error: invErr } = await supabase
      .from('invoices')
      .select('*')
      .order('invoice_date', { ascending: true });
    if (invErr) {
      setError(invErr.message);
      setLoading(false);
      return;
    }
    const { data: findData, error: findErr } = await supabase
      .from('audit_findings')
      .select('*')
      .order('created_at', { ascending: true });
    if (findErr) {
      setError(findErr.message);
      setLoading(false);
      return;
    }
    const findings = (findData ?? []) as AuditFinding[];

    // Load 3-way matching reference data (POs, GRNs, line items)
    const [poRes, poItemRes, grnRes, grnItemRes, invItemRes] = await Promise.all([
      supabase.from('purchase_orders').select('id, po_number'),
      supabase.from('po_line_items').select('po_id, item_description, quantity, unit, rate'),
      supabase.from('goods_receipts').select('id, grn_number, po_number'),
      supabase.from('grn_line_items').select('grn_id, item_description, quantity_received'),
      supabase.from('invoice_line_items').select('invoice_id, item_description, quantity, unit, rate'),
    ]);

    const matchErr =
      poRes.error?.message ??
      poItemRes.error?.message ??
      grnRes.error?.message ??
      grnItemRes.error?.message ??
      invItemRes.error?.message;
    if (matchErr) {
      setError(matchErr);
      setLoading(false);
      return;
    }

    const poNumById = new Map<string, string>(
      (poRes.data ?? []).map((p: { id: string; po_number: string }) => [p.id, p.po_number]),
    );
    const poItemsByPoId = new Map<string, LineItem[]>();
    (poItemRes.data ?? []).forEach((pi: { po_id: string; item_description: string; quantity: number; unit: string; rate: number }) => {
      const list = poItemsByPoId.get(pi.po_id) ?? [];
      list.push({ id: pi.po_id, item_description: pi.item_description, quantity: pi.quantity, unit: pi.unit, rate: pi.rate });
      poItemsByPoId.set(pi.po_id, list);
    });
    const grnById = new Map<string, { grn_number: string; po_number: string; items: GrnLineItem[] }>();
    (grnRes.data ?? []).forEach((g: { id: string; grn_number: string; po_number: string }) => {
      grnById.set(g.id, { grn_number: g.grn_number, po_number: g.po_number, items: [] });
    });
    (grnItemRes.data ?? []).forEach((gi: { grn_id: string; item_description: string; quantity_received: number }) => {
      const grn = grnById.get(gi.grn_id);
      if (grn) grn.items.push({ id: gi.grn_id, item_description: gi.item_description, quantity_received: gi.quantity_received });
    });
    const billedByInvoice = new Map<string, LineItem[]>();
    (invItemRes.data ?? []).forEach((ii: { invoice_id: string; item_description: string; quantity: number; unit: string; rate: number }) => {
      const list = billedByInvoice.get(ii.invoice_id) ?? [];
      list.push({ id: ii.invoice_id, item_description: ii.item_description, quantity: ii.quantity, unit: ii.unit, rate: ii.rate });
      billedByInvoice.set(ii.invoice_id, list);
    });

    const rows: MatchRow[] = ((invData ?? []) as InvoiceWithFindings[]).map((inv) => {
      const poId = poNumById.size
        ? [...poNumById.entries()].find(([, num]) => num === inv.po_number)?.[0] ?? null
        : null;
      const po = inv.po_number && poId
        ? { po_number: inv.po_number, items: poItemsByPoId.get(poId) ?? [] }
        : null;
      const grnEntry = inv.po_number
        ? [...grnById.values()].find((g) => g.po_number === inv.po_number) ?? null
        : null;
      return {
        po_number: inv.po_number,
        po,
        grn: grnEntry ? { grn_number: grnEntry.grn_number, items: grnEntry.items } : null,
        billedItems: billedByInvoice.get(inv.id) ?? [],
      };
    });
    setMatchRows(rows);

    setInvoices(
      ((invData ?? []) as InvoiceWithFindings[]).map((inv) => ({
        ...inv,
        findings: findings.filter((f) => f.invoice_id === inv.id),
      })),
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addInvoice = useCallback(
    async (input: NewInvoiceInput): Promise<UploadResult> => {
      const duplicate = findDuplicate(input, invoices);
      const detected = detectIssues(input);
      const findingsForNew: AuditFinding[] = detected.map((d, i) => ({
        ...d,
        id: `local-${input.invoice_number}-${i}`,
        invoice_id: '',
        status: 'open' as const,
        created_at: new Date().toISOString(),
      }));
      if (duplicate) {
        findingsForNew.unshift({ ...duplicateFinding(input, duplicate), status: 'open' as const });
      }
      const status = invoiceStatus(findingsForNew);

      const { data: inserted, error: insErr } = await supabase
        .from('invoices')
        .insert({
          ...input,
          status,
          source: 'upload',
        })
        .select()
        .single();
      if (insErr) throw new Error(insErr.message);

      const withId = findingsForNew.map((f) => ({ ...f, invoice_id: inserted.id }));
      if (withId.length > 0) {
        const { error: findInsErr } = await supabase
          .from('audit_findings')
          .insert(
            withId.map((f) => ({
              invoice_id: f.invoice_id,
              type: f.type,
              severity: f.severity,
              title: f.title,
              detail: f.detail,
              impact: f.impact,
              risk_score: f.risk_score,
              variance_amount: f.variance_amount,
              expected_value: f.expected_value,
              actual_value: f.actual_value,
              duplicate_of: f.duplicate_of,
            })),
          )
          .select();
        if (findInsErr) throw new Error(findInsErr.message);
      }

      const result: InvoiceWithFindings = { ...inserted, findings: [] };
      await refresh();
      return { invoice: result, ocrLines: [] };
    },
    [invoices, refresh],
  );

  const resolveFinding = useCallback(
    async (findingId: string) => {
      const { error: updErr } = await supabase
        .from('audit_findings')
        .update({ status: 'resolved' })
        .eq('id', findingId);
      if (updErr) throw new Error(updErr.message);
      await refresh();
    },
    [refresh],
  );

  return { invoices, matchRows, loading, error, refresh, addInvoice, resolveFinding };
}
