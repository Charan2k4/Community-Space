import type { Metadata } from "next";
import { ActionForm } from "@/components/common/action-form";
import { PageHeader } from "@/components/common/page-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckOption, NativeSelect } from "@/components/ui/native-controls";
import { Textarea } from "@/components/ui/textarea";
import { saveAffordability, saveChecklistItem, saveTaxonomy } from "@/features/admin/actions";
import { Section } from "@/features/admin/components/admin-ui";
import { PRICING_UNITS } from "@/features/admin/schemas";
import { CATEGORIES } from "@/features/spaces/schemas";
import { getAffordabilitySettings, getDisabledTaxonomy } from "@/features/spaces/queries";
import { getChecklist, type ChecklistItem } from "@/features/verification/queries";
import { requireAdmin } from "@/lib/auth";
import { CATEGORY_LABELS, PRICING_UNIT_LABELS, VERIFICATION_CLAIM_LABELS } from "@/lib/constants";
import { ROUTES } from "@/lib/navigation";
import { ACTIVITY_GROUPS, PURPOSE_LABELS } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  await requireAdmin(ROUTES.adminSettings);
  const [affordability, disabled, checklist] = await Promise.all([getAffordabilitySettings(), getDisabledTaxonomy(), getChecklist({ includeInactive: true })]);
  const nextOrder = Math.max(0, ...checklist.map((i) => i.sort_order)) + 10;

  return (
    <div className="max-w-4xl space-y-12">
      <PageHeader title="Settings" description="Changes apply immediately and are recorded in the audit log." />

      <Section title="Space types and activities" description="Untick anything providers should no longer choose. Listings that already use it keep it.">
        <ActionForm action={saveTaxonomy} submits={[{ label: "Save types and activities" }]}>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Space types</legend>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {CATEGORIES.map((c) => <CheckOption key={c} name="category" value={c} label={CATEGORY_LABELS[c]} defaultChecked={!disabled.categories.includes(c)} />)}
            </div>
          </fieldset>
          {ACTIVITY_GROUPS.map((group) => (
            <fieldset key={group.id}>
              <legend className="mb-2 text-sm font-semibold">{group.title}</legend>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {group.purposes.map((p) => <CheckOption key={p} name="purpose" value={p} tone={group.tone} label={PURPOSE_LABELS[p]} defaultChecked={!disabled.purposes.includes(p)} />)}
              </div>
            </fieldset>
          ))}
        </ActionForm>
      </Section>

      <Section title="Low-cost limits" description="Paid spaces at or below these prices (in rupees) are shown as low cost.">
        <ActionForm action={saveAffordability} submits={[{ label: "Save limits" }]}>
          <div className="grid gap-4 sm:grid-cols-3">
            {PRICING_UNITS.map((unit) => (
              <div key={unit} className="space-y-1.5">
                <Label htmlFor={`limit-${unit}`}>Price {PRICING_UNIT_LABELS[unit]}</Label>
                <Input id={`limit-${unit}`} name={unit} type="number" inputMode="numeric" min={1} required defaultValue={affordability[unit] ?? ""} className="bg-card" />
              </div>
            ))}
          </div>
        </ActionForm>
      </Section>

      <Section title="Verification checklist" description="What providers answer when they ask for a women-focused verification. Switch an item off instead of deleting it, so older requests stay readable.">
        <div className="divide-y rounded-lg border bg-card">
          {checklist.map((item) => (
            <details key={item.key}>
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3">
                <span className="font-medium">{item.title}</span>
                <span className="text-sm text-muted-foreground">
                  {[item.claim && VERIFICATION_CLAIM_LABELS[item.claim], item.is_required ? "Required" : "Optional", item.evidence_required && "Evidence needed", !item.is_active && "Switched off"].filter(Boolean).join(" · ")}
                </span>
              </summary>
              <div className="border-t bg-background/50 p-4"><ChecklistForm item={item} order={item.sort_order} /></div>
            </details>
          ))}
          <details>
            <summary className="cursor-pointer px-4 py-3 font-medium text-primary">Add an item</summary>
            <div className="border-t bg-background/50 p-4"><ChecklistForm item={null} order={nextOrder} /></div>
          </details>
        </div>
      </Section>
    </div>
  );
}

function ChecklistForm({ item, order }: { item: ChecklistItem | null; order: number }) {
  const id = item?.key ?? "new";
  return (
    <ActionForm action={saveChecklistItem} submits={[{ label: item ? "Save item" : "Add item" }]} resetOnSuccess={!item}>
      <input type="hidden" name="key" value={item?.key ?? ""} />
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-title`}>Title</Label>
        <Input id={`${id}-title`} name="title" required minLength={3} maxLength={120} defaultValue={item?.title} className="bg-card" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-guidance`}>Guidance for the provider</Label>
        <Textarea id={`${id}-guidance`} name="guidance" rows={2} maxLength={600} defaultValue={item?.guidance} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-claim`}>Asked for</Label>
          <NativeSelect id={`${id}-claim`} name="claim" defaultValue={item?.claim ?? ""}>
            <option value="">Every request</option>
            <option value="women_friendly">{VERIFICATION_CLAIM_LABELS.women_friendly}</option>
            <option value="women_only">{VERIFICATION_CLAIM_LABELS.women_only}</option>
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-order`}>Position (smaller comes first)</Label>
          <Input id={`${id}-order`} name="sortOrder" type="number" min={0} max={10000} required defaultValue={order} className="bg-card" />
        </div>
      </div>
      <div className="grid gap-x-6 sm:grid-cols-2">
        <CheckOption variant="row" name="isRequired" label="An answer is required" defaultChecked={item?.is_required ?? true} />
        <CheckOption variant="row" name="evidenceRequired" label="A photo or document is required" defaultChecked={item?.evidence_required ?? false} />
        <CheckOption variant="row" name="allowNotApplicable" label="“Not applicable” is allowed" defaultChecked={item?.allow_not_applicable ?? false} />
        <CheckOption variant="row" name="isActive" label="In use" defaultChecked={item?.is_active ?? true} />
      </div>
    </ActionForm>
  );
}
