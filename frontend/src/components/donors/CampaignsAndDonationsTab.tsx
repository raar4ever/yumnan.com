"use client";
import { todayRiyadhIso } from "../../lib/formatDate";

import React, { useState } from "react";
import { apiRequest } from "../../lib/api";
import { useToast } from "../ui/ToastProvider";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { EmptyState } from "../ui/EmptyState";
import { Drawer } from "../ui/Drawer";
import { Field, Input, Select } from "../ui/Field";
import { SearchableSelect } from "../ui/SearchableSelect";
import { Plus, Megaphone, Receipt, CheckCircle2 } from "lucide-react";

interface Props {
  isAr: boolean;
  currency: string;
  donors: Array<{ id: number; name: string; phone?: string | null }>;
  campaigns: any[];
  costCenters: Array<{ id: number; center_code: string; center_name: string }>;
  bankAccounts: Array<{ id: number; account_code: string; account_name: string }>;
  vouchers: any[];
  onRefresh: () => Promise<void>;
}

export function CampaignsAndDonationsTab({
  isAr,
  currency,
  donors,
  campaigns,
  costCenters,
  bankAccounts,
  vouchers,
  onRefresh,
}: Props) {
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const { showToast } = useToast();

  const [showCampaignDrawer, setShowCampaignDrawer] = useState(false);
  const [showDonationDrawer, setShowDonationDrawer] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [campaignForm, setCampaignForm] = useState({
    title: "",
    description: "",
    goal_amount: "",
    start_date: todayRiyadhIso(),
    end_date: "",
    cost_center_id: costCenters[0]?.id ? String(costCenters[0].id) : "",
    restriction_type: "temporarily_restricted",
    is_published_on_portal: true,
  });

  const [donationForm, setDonationForm] = useState({
    donor_id: donors[0]?.id ? String(donors[0].id) : "",
    campaign_id: campaigns[0]?.id ? String(campaigns[0].id) : "",
    cost_center_id: costCenters[0]?.id ? String(costCenters[0].id) : "",
    bank_account_id: bankAccounts[0]?.id ? String(bankAccounts[0].id) : "",
    amount: "",
    payment_method: "bank_transfer",
    transfer_reference: "",
    notes: "",
  });

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await apiRequest<{ success?: boolean; message?: string }>("/tenant/campaigns", {
        method: "POST",
        body: JSON.stringify({
          ...campaignForm,
          goal_amount: Number(campaignForm.goal_amount),
          cost_center_id: campaignForm.cost_center_id ? Number(campaignForm.cost_center_id) : null,
          end_date: campaignForm.end_date || null,
        }),
      });
      showToast(res?.message || tr("تم إنشاء الحملة بنجاح", "Campaign created"), "success");
      setShowCampaignDrawer(false);
      setCampaignForm({
        title: "",
        description: "",
        goal_amount: "",
        start_date: todayRiyadhIso(),
        end_date: "",
        cost_center_id: costCenters[0]?.id ? String(costCenters[0].id) : "",
        restriction_type: "temporarily_restricted",
        is_published_on_portal: true,
      });
      await onRefresh();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : tr("تعذّر إنشاء الحملة", "Failed"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await apiRequest<{ success?: boolean; message?: string }>("/tenant/donations", {
        method: "POST",
        body: JSON.stringify({
          donor_id: Number(donationForm.donor_id),
          campaign_id: donationForm.campaign_id ? Number(donationForm.campaign_id) : null,
          cost_center_id: donationForm.cost_center_id ? Number(donationForm.cost_center_id) : null,
          bank_account_id: donationForm.bank_account_id ? Number(donationForm.bank_account_id) : null,
          amount: Number(donationForm.amount),
          payment_method: donationForm.payment_method,
          transfer_reference: donationForm.transfer_reference || null,
          notes: donationForm.notes || null,
        }),
      });
      showToast(res?.message || tr("تم تسجيل التبرع وترحيل القيد المحاسبي", "Donation recorded & posted"), "success");
      setShowDonationDrawer(false);
      setDonationForm((prev) => ({ ...prev, amount: "", transfer_reference: "", notes: "" }));
      await onRefresh();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : tr("تعذّر تسجيل التبرع", "Failed"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-ink">{tr("حملات جمع التبرعات والتبرعات المرتبطة", "Fundraising Campaigns & Linked Donations")}</h3>
          <p className="text-xs text-ink-muted mt-0.5">
            {tr("كل تبرع يرتبط بمتبرع وحساب بنكي ومركز تكلفة (وحملة اختيارياً) ويولّد سند قبض وقيداً محاسبياً.", "Every donation links to donor, bank account, cost center (and optional campaign), and posts a journal entry.")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => setShowCampaignDrawer(true)}>
            <Plus className="w-4 h-4" />
            <span>{tr("حملة جديدة", "New Campaign")}</span>
          </Button>
          <Button
            variant="accent"
            onClick={() => {
              setDonationForm((prev) => ({
                ...prev,
                donor_id: prev.donor_id || (donors[0]?.id ? String(donors[0].id) : ""),
                campaign_id: prev.campaign_id || (campaigns[0]?.id ? String(campaigns[0].id) : ""),
                cost_center_id: prev.cost_center_id || (costCenters[0]?.id ? String(costCenters[0].id) : ""),
                bank_account_id: prev.bank_account_id || (bankAccounts[0]?.id ? String(bankAccounts[0].id) : ""),
              }));
              setShowDonationDrawer(true);
            }}
          >
            <Receipt className="w-4 h-4" />
            <span>{tr("تسجيل تبرع مرتبط", "Record Donation")}</span>
          </Button>
        </div>
      </div>

      {/* Campaigns Grid */}
      {campaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title={tr("لا توجد حملات مسجلة بعد", "No campaigns yet")}
          description={tr("أنشئ حملة بهدف محدد ومركز تكلفة وانشرها على البوابة العامة.", "Create a campaign with a goal and cost center to publish on the public portal.")}
          action={
            <Button onClick={() => setShowCampaignDrawer(true)}>
              <Plus className="w-4 h-4" />
              <span>{tr("إنشاء أول حملة", "Create First Campaign")}</span>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {campaigns.map((c: any) => (
            <SurfaceCard key={c.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-mono text-2xs font-bold text-brand">{c.code}</span>
                  <h4 className="text-sm font-bold text-ink mt-0.5 truncate">{c.title}</h4>
                  {c.cost_center && (
                    <p className="text-2xs text-ink-muted mt-0.5">{c.cost_center.center_name}</p>
                  )}
                </div>
                <Badge tone={c.is_published_on_portal ? "success" : "neutral"}>
                  {c.is_published_on_portal ? tr("منشورة بالبوابة", "Published") : tr("داخلية", "Internal")}
                </Badge>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-success">{Number(c.raised_amount || 0).toLocaleString()} {currency}</span>
                  <span className="text-ink-muted">/ {Number(c.goal_amount || 0).toLocaleString()} {currency} ({c.completion_percentage || 0}%)</span>
                </div>
                <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                  <div className="h-full bg-accent rounded-full" style={{ width: `${Math.min(100, Number(c.completion_percentage || 0))}%` }} />
                </div>
              </div>
            </SurfaceCard>
          ))}
        </div>
      )}

      {/* Recent Linked Vouchers (Pure donations only — Waqf rent receipts are kept separate) */}
      {(() => {
        const donationVouchers = vouchers.filter(
          (v: any) => !String(v.voucher_number || "").startsWith("RV-WQF")
        );
        return (
          <SurfaceCard className="p-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-line flex items-center justify-between">
              <h4 className="text-xs font-bold text-ink">{tr("سندات قبض التبرعات والقيود المرحّلة", "Donation Receipts & Auto-Posted Journal Entries")}</h4>
              <span className="text-2xs font-mono text-ink-muted">{donationVouchers.length}</span>
            </div>
            {donationVouchers.length === 0 ? (
              <div className="p-8 text-center text-xs text-ink-muted">{tr("لا توجد سندات تبرعات مسجلة بعد.", "No donation vouchers recorded yet.")}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead>
                    <tr className="bg-surface-muted text-ink-muted font-semibold border-b border-line">
                      <th className="py-2.5 px-4 text-start">{tr("رقم السند", "Voucher #")}</th>
                      <th className="py-2.5 px-4 text-start">{tr("المتبرع", "Donor")}</th>
                      <th className="py-2.5 px-4 text-start">{tr("الحملة / المركز", "Campaign / Cost Center")}</th>
                      <th className="py-2.5 px-4 text-start">{tr("المبلغ", "Amount")}</th>
                      <th className="py-2.5 px-4 text-end">{tr("القيد المحاسبي", "Journal Entry")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {donationVouchers.map((v: any) => (
                      <tr key={v.id} className="hover:bg-surface-muted/50">
                        <td className="py-2.5 px-4 font-mono font-bold text-brand">{v.voucher_number}</td>
                        <td className="py-2.5 px-4 font-semibold text-ink">{v.donor?.name || v.donor_name}</td>
                        <td className="py-2.5 px-4 text-ink-soft">
                          <div>{v.campaign?.title || "—"}</div>
                          <div className="text-2xs text-ink-muted">{v.cost_center?.center_name || ""}</div>
                        </td>
                        <td className="py-2.5 px-4 font-mono font-bold text-success">{Number(v.amount).toLocaleString()} {currency}</td>
                        <td className="py-2.5 px-4 text-end">
                          {v.journal_entry?.entry_number ? (
                            <Badge tone="success" className="font-mono">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{v.journal_entry.entry_number}</span>
                            </Badge>
                          ) : (
                            <Badge tone="neutral">{tr("غير مرحّل", "Unposted")}</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SurfaceCard>
        );
      })()}

      {/* Drawer: New Campaign */}
      <Drawer
        open={showCampaignDrawer}
        onClose={() => setShowCampaignDrawer(false)}
        title={tr("إنشاء حملة تبرعات جديدة", "New Fundraising Campaign")}
        footer={
          <div className="flex gap-2">
            <Button type="submit" form="campaign-create-form" variant="accent" disabled={submitting} className="flex-1">
              {submitting ? tr("جاري الحفظ...", "Saving...") : tr("إنشاء الحملة", "Create Campaign")}
            </Button>
            <Button variant="secondary" onClick={() => setShowCampaignDrawer(false)}>{tr("إلغاء", "Cancel")}</Button>
          </div>
        }
      >
        <form id="campaign-create-form" onSubmit={handleCreateCampaign} className="space-y-4">
          <Field label={tr("اسم الحملة", "Campaign Title")} required>
            <Input required value={campaignForm.title} onChange={(e) => setCampaignForm({ ...campaignForm, title: e.target.value })} />
          </Field>
          <Field label={tr(`الهدف المالي (${currency})`, `Goal Amount (${currency})`)} required>
            <Input required type="number" min={1} dir="ltr" className="font-mono text-start" value={campaignForm.goal_amount} onChange={(e) => setCampaignForm({ ...campaignForm, goal_amount: e.target.value })} />
          </Field>
          <Field label={tr("مركز التكلفة المرتبط", "Linked Cost Center")}>
            <SearchableSelect
              options={costCenters.map((cc) => ({
                value: String(cc.id),
                label: cc.center_name,
                sublabel: cc.center_code,
              }))}
              value={campaignForm.cost_center_id}
              onChange={(val) => setCampaignForm({ ...campaignForm, cost_center_id: val })}
              placeholder={tr("اختر مركز التكلفة...", "Select cost center...")}
              isAr={isAr}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("تاريخ البداية", "Start Date")}>
              <Input type="date" value={campaignForm.start_date} onChange={(e) => setCampaignForm({ ...campaignForm, start_date: e.target.value })} />
            </Field>
            <Field label={tr("تاريخ النهاية", "End Date")}>
              <Input type="date" value={campaignForm.end_date} onChange={(e) => setCampaignForm({ ...campaignForm, end_date: e.target.value })} />
            </Field>
          </div>
          <label className="flex items-center gap-2 p-3 rounded-control bg-surface-muted border border-line cursor-pointer text-xs font-semibold text-ink">
            <input type="checkbox" checked={campaignForm.is_published_on_portal} onChange={(e) => setCampaignForm({ ...campaignForm, is_published_on_portal: e.target.checked })} className="w-4 h-4 accent-brand" />
            <span>{tr("نشر الحملة على البوابة العامة للمتبرعين", "Publish campaign on public portal")}</span>
          </label>
        </form>
      </Drawer>

      {/* Drawer: Record Linked Donation */}
      <Drawer
        open={showDonationDrawer}
        onClose={() => setShowDonationDrawer(false)}
        title={tr("تسجيل تبرع وسند قبض", "Record Donation & Receipt")}
        footer={
          <div className="flex gap-2">
            <Button type="submit" form="donation-record-form" variant="accent" disabled={submitting} className="flex-1">
              {submitting ? tr("جاري التسجيل...", "Saving...") : tr("إصدار السند وترحيل القيد", "Issue Voucher & Post Entry")}
            </Button>
            <Button variant="secondary" onClick={() => setShowDonationDrawer(false)}>{tr("إلغاء", "Cancel")}</Button>
          </div>
        }
      >
        <form id="donation-record-form" onSubmit={handleRecordDonation} className="space-y-4">
          <Field label={tr("المتبرع", "Donor")} required>
            <Select required value={donationForm.donor_id} onChange={(e) => setDonationForm({ ...donationForm, donor_id: e.target.value })}>
              <option value="">{tr("اختر المتبرع", "Select donor")}</option>
              {donors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </Field>
          <Field label={tr("الحملة", "Campaign")}>
            <Select value={donationForm.campaign_id} onChange={(e) => setDonationForm({ ...donationForm, campaign_id: e.target.value })}>
              <option value="">{tr("تبرع عام (بدون حملة)", "General donation")}</option>
              {campaigns.map((c: any) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("مركز التكلفة", "Cost Center")}>
              <Select value={donationForm.cost_center_id} onChange={(e) => setDonationForm({ ...donationForm, cost_center_id: e.target.value })}>
                <option value="">{tr("تلقائي من الحملة", "From campaign")}</option>
                {costCenters.map((cc) => <option key={cc.id} value={cc.id}>{cc.center_name}</option>)}
              </Select>
            </Field>
            <Field label={tr("الحساب البنكي / الصندوق", "Bank / Cash Account")}>
              <Select value={donationForm.bank_account_id} onChange={(e) => setDonationForm({ ...donationForm, bank_account_id: e.target.value })}>
                <option value="">{tr("الحساب البنكي الرئيسي", "Main bank")}</option>
                {bankAccounts.map((b) => <option key={b.id} value={b.id}>{b.account_code} — {b.account_name}</option>)}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr(`المبلغ (${currency})`, `Amount (${currency})`)} required>
              <Input required type="number" min={1} step="0.01" dir="ltr" className="font-mono text-start" value={donationForm.amount} onChange={(e) => setDonationForm({ ...donationForm, amount: e.target.value })} />
            </Field>
            <Field label={tr("طريقة الدفع", "Payment Method")}>
              <Select value={donationForm.payment_method} onChange={(e) => setDonationForm({ ...donationForm, payment_method: e.target.value })}>
                <option value="bank_transfer">{tr("تحويل بنكي", "Bank Transfer")}</option>
                <option value="mada">{tr("مدى", "Mada")}</option>
                <option value="cash">{tr("نقداً", "Cash")}</option>
                <option value="check">{tr("شيك", "Cheque")}</option>
              </Select>
            </Field>
          </div>
          <Field label={tr("مرجع التحويل / العملية", "Transfer Reference")}>
            <Input dir="ltr" className="font-mono text-start" value={donationForm.transfer_reference} onChange={(e) => setDonationForm({ ...donationForm, transfer_reference: e.target.value })} />
          </Field>
        </form>
      </Drawer>
    </div>
  );
}
