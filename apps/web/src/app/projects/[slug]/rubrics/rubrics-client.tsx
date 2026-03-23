"use client";

import { useState } from "react";
import {
  Plus,
  SlidersHorizontal,
  ChevronRight,
  ChevronDown,
  Trash2,
  Edit3,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

interface Metric {
  id: string;
  name: string;
  description: string | null;
  weight: number;
  sortOrder: number;
  guidanceText: string | null;
  parentId: string | null;
  rubricSetId: string;
}

interface RubricSet {
  id: string;
  name: string;
  description: string | null;
  scaleType: string;
  isActive: boolean;
  metrics: Metric[];
}

interface Props {
  slug: string;
  initialRubricSets: RubricSet[];
}

const SCALE_LABELS: Record<string, string> = {
  binary: "Binary (0/1)",
  discrete_1_3: "1–3 Scale",
  discrete_1_5: "1–5 Scale",
  discrete_1_10: "1–10 Scale",
  pairwise: "Pairwise",
};

export function RubricsClient({ slug, initialRubricSets }: Props) {
  const [rubricSets, setRubricSets] = useState<RubricSet[]>(initialRubricSets);
  const [expandedSets, setExpandedSets] = useState<Set<string>>(new Set());
  const [expandedMetrics, setExpandedMetrics] = useState<Set<string>>(new Set());
  const [showNewRubricDialog, setShowNewRubricDialog] = useState(false);
  const [newRubricForm, setNewRubricForm] = useState({ name: "", description: "", scaleType: "discrete_1_5" });
  const [isCreatingRubric, setIsCreatingRubric] = useState(false);
  const [addingMetricToRubric, setAddingMetricToRubric] = useState<string | null>(null);
  const [addingSubMetricTo, setAddingSubMetricTo] = useState<string | null>(null);
  const [newMetricForm, setNewMetricForm] = useState({ name: "", description: "", weight: "1", guidanceText: "" });
  const [editingMetric, setEditingMetric] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", description: "", weight: "", guidanceText: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  function toggleSet(id: string) {
    setExpandedSets((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleMetric(id: string) {
    setExpandedMetrics((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  async function createRubricSet() {
    if (!newRubricForm.name.trim()) return;
    setIsCreatingRubric(true);
    try {
      const res = await fetch(`/api/projects/${slug}/rubrics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newRubricForm),
      });
      if (!res.ok) { toast.error("Failed to create rubric set"); return; }
      const { rubricSet } = await res.json();
      setRubricSets((prev) => [{ ...rubricSet, metrics: [] }, ...prev]);
      setShowNewRubricDialog(false);
      setNewRubricForm({ name: "", description: "", scaleType: "discrete_1_5" });
      setExpandedSets((prev) => new Set([...prev, rubricSet.id]));
      toast.success("Rubric set created");
    } finally {
      setIsCreatingRubric(false);
    }
  }

  async function addMetric(rubricId: string, parentId?: string) {
    if (!newMetricForm.name.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/projects/${slug}/rubrics/${rubricId}/metrics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newMetricForm.name,
          description: newMetricForm.description || undefined,
          weight: parseFloat(newMetricForm.weight) || 1,
          guidanceText: newMetricForm.guidanceText || undefined,
          parentId: parentId ?? null,
          sortOrder: 0,
        }),
      });
      if (!res.ok) { toast.error("Failed to add metric"); return; }
      const { metric } = await res.json();
      setRubricSets((prev) =>
        prev.map((rs) =>
          rs.id === rubricId ? { ...rs, metrics: [...rs.metrics, metric] } : rs
        )
      );
      setNewMetricForm({ name: "", description: "", weight: "1", guidanceText: "" });
      setAddingMetricToRubric(null);
      setAddingSubMetricTo(null);
      toast.success("Metric added");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteMetric(rubricId: string, metricId: string) {
    const res = await fetch(
      `/api/projects/${slug}/rubrics/${rubricId}/metrics?metricId=${metricId}`,
      { method: "DELETE" }
    );
    if (!res.ok) { toast.error("Failed to delete metric"); return; }
    setRubricSets((prev) =>
      prev.map((rs) =>
        rs.id === rubricId
          ? { ...rs, metrics: rs.metrics.filter((m) => m.id !== metricId && m.parentId !== metricId) }
          : rs
      )
    );
    toast.success("Metric deleted");
  }

  function startEditMetric(metric: Metric) {
    setEditingMetric(metric.id);
    setEditForm({
      name: metric.name,
      description: metric.description ?? "",
      weight: String(metric.weight),
      guidanceText: metric.guidanceText ?? "",
    });
  }

  async function saveEditMetric(rubricId: string, metricId: string) {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/projects/${slug}/rubrics/${rubricId}/metrics`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: metricId,
          name: editForm.name,
          description: editForm.description || null,
          weight: parseFloat(editForm.weight) || 1,
          guidanceText: editForm.guidanceText || null,
        }),
      });
      if (!res.ok) { toast.error("Failed to update metric"); return; }
      const { metric } = await res.json();
      setRubricSets((prev) =>
        prev.map((rs) =>
          rs.id === rubricId
            ? { ...rs, metrics: rs.metrics.map((m) => (m.id === metricId ? metric : m)) }
            : rs
        )
      );
      setEditingMetric(null);
      toast.success("Metric updated");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Rubrics & Metrics</h1>
          <p className="text-muted-foreground mt-1">
            Define hierarchical evaluation criteria for your judge prompts
          </p>
        </div>
        <Button onClick={() => setShowNewRubricDialog(true)}>
          <Plus className="h-4 w-4" />
          New Rubric Set
        </Button>
      </div>

      {rubricSets.length === 0 ? (
        <Card className="p-12 text-center">
          <SlidersHorizontal className="h-10 w-10 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-lg font-semibold mb-2">No rubric sets yet</h2>
          <p className="text-muted-foreground mb-6">
            Upload an instruction document and extract a rubric automatically, or create one manually.
          </p>
          <Button onClick={() => setShowNewRubricDialog(true)}>
            <Plus className="h-4 w-4" />
            Create Rubric Set
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {rubricSets.map((rs) => {
            const topMetrics = rs.metrics.filter((m) => !m.parentId);
            const isExpanded = expandedSets.has(rs.id);

            return (
              <Card key={rs.id}>
                <CardHeader
                  className="cursor-pointer select-none"
                  onClick={() => toggleSet(rs.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      )}
                      <CardTitle className="text-base">{rs.name}</CardTitle>
                      <Badge variant="outline" className="text-xs">
                        {SCALE_LABELS[rs.scaleType] ?? rs.scaleType}
                      </Badge>
                      <Badge variant="secondary" className="text-xs">
                        {topMetrics.length} metrics
                      </Badge>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAddingMetricToRubric(rs.id);
                        setExpandedSets((prev) => new Set([...prev, rs.id]));
                        setNewMetricForm({ name: "", description: "", weight: "1", guidanceText: "" });
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Metric
                    </Button>
                  </div>
                  {rs.description && (
                    <p className="text-sm text-muted-foreground ml-6">{rs.description}</p>
                  )}
                </CardHeader>

                {isExpanded && (
                  <CardContent className="pt-0 space-y-2">
                    {/* Add top-level metric form */}
                    {addingMetricToRubric === rs.id && (
                      <MetricForm
                        form={newMetricForm}
                        onChange={setNewMetricForm}
                        onSubmit={() => addMetric(rs.id)}
                        onCancel={() => setAddingMetricToRubric(null)}
                        isSubmitting={isSubmitting}
                        label="New metric"
                      />
                    )}

                    {topMetrics.length === 0 && addingMetricToRubric !== rs.id && (
                      <p className="text-sm text-muted-foreground py-2 pl-2">
                        No metrics yet. Click &quot;Add Metric&quot; to get started.
                      </p>
                    )}

                    {/* Metric tree */}
                    {topMetrics.map((metric) => {
                      const subMetrics = rs.metrics.filter((m) => m.parentId === metric.id);
                      const isMetricExpanded = expandedMetrics.has(metric.id);
                      const isEditing = editingMetric === metric.id;

                      return (
                        <div key={metric.id} className="border rounded-lg overflow-hidden">
                          {/* Parent metric row */}
                          <div className="flex items-start gap-2 p-3 bg-muted/30">
                            <button
                              onClick={() => toggleMetric(metric.id)}
                              className="mt-0.5 shrink-0"
                            >
                              {isMetricExpanded ? (
                                <ChevronDown className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                              )}
                            </button>

                            {isEditing ? (
                              <MetricForm
                                form={editForm}
                                onChange={setEditForm}
                                onSubmit={() => saveEditMetric(rs.id, metric.id)}
                                onCancel={() => setEditingMetric(null)}
                                isSubmitting={isSubmitting}
                                label="Save"
                                compact
                              />
                            ) : (
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-sm">{metric.name}</span>
                                  <span className="text-xs text-muted-foreground">
                                    w={metric.weight}
                                  </span>
                                  <Badge variant="secondary" className="text-xs">
                                    {subMetrics.length} sub
                                  </Badge>
                                </div>
                                {metric.description && (
                                  <p className="text-xs text-muted-foreground mt-0.5">
                                    {metric.description}
                                  </p>
                                )}
                              </div>
                            )}

                            {!isEditing && (
                              <div className="flex items-center gap-1 shrink-0">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={() => startEditMetric(metric)}
                                >
                                  <Edit3 className="h-3 w-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={() => {
                                    setAddingSubMetricTo(metric.id);
                                    setExpandedMetrics((prev) => new Set([...prev, metric.id]));
                                    setNewMetricForm({ name: "", description: "", weight: "1", guidanceText: "" });
                                  }}
                                >
                                  <Plus className="h-3 w-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 text-destructive hover:text-destructive"
                                  onClick={() => deleteMetric(rs.id, metric.id)}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            )}
                          </div>

                          {/* Expanded: guidance + sub-metrics */}
                          {isMetricExpanded && (
                            <div className="pl-8 pr-3 py-2 space-y-2 bg-background border-t">
                              {metric.guidanceText && (
                                <p className="text-xs text-muted-foreground bg-muted rounded p-2 font-mono whitespace-pre-wrap">
                                  {metric.guidanceText}
                                </p>
                              )}

                              {/* Add sub-metric form */}
                              {addingSubMetricTo === metric.id && (
                                <MetricForm
                                  form={newMetricForm}
                                  onChange={setNewMetricForm}
                                  onSubmit={() => addMetric(rs.id, metric.id)}
                                  onCancel={() => setAddingSubMetricTo(null)}
                                  isSubmitting={isSubmitting}
                                  label="New sub-metric"
                                />
                              )}

                              {/* Sub-metrics */}
                              {subMetrics.map((sub) => {
                                const isEditingSub = editingMetric === sub.id;
                                return (
                                  <div
                                    key={sub.id}
                                    className="border rounded-md p-2.5 bg-muted/20"
                                  >
                                    {isEditingSub ? (
                                      <MetricForm
                                        form={editForm}
                                        onChange={setEditForm}
                                        onSubmit={() => saveEditMetric(rs.id, sub.id)}
                                        onCancel={() => setEditingMetric(null)}
                                        isSubmitting={isSubmitting}
                                        label="Save"
                                        compact
                                      />
                                    ) : (
                                      <div className="flex items-start gap-2">
                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-1.5">
                                            <span className="text-sm font-medium">{sub.name}</span>
                                            <span className="text-xs text-muted-foreground">
                                              w={sub.weight}
                                            </span>
                                          </div>
                                          {sub.description && (
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                              {sub.description}
                                            </p>
                                          )}
                                          {sub.guidanceText && (
                                            <p className="text-xs text-muted-foreground bg-muted rounded px-2 py-1 mt-1 font-mono whitespace-pre-wrap">
                                              {sub.guidanceText}
                                            </p>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-6 w-6"
                                            onClick={() => startEditMetric(sub)}
                                          >
                                            <Edit3 className="h-3 w-3" />
                                          </Button>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-6 w-6 text-destructive hover:text-destructive"
                                            onClick={() => deleteMetric(rs.id, sub.id)}
                                          >
                                            <Trash2 className="h-3 w-3" />
                                          </Button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* New Rubric Set Dialog */}
      <Dialog open={showNewRubricDialog} onOpenChange={setShowNewRubricDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Rubric Set</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input
                placeholder="e.g. Code Quality Rubric"
                value={newRubricForm.name}
                onChange={(e) => setNewRubricForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description <span className="text-muted-foreground">(optional)</span></Label>
              <Input
                placeholder="What does this rubric evaluate?"
                value={newRubricForm.description}
                onChange={(e) => setNewRubricForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Scale Type</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                value={newRubricForm.scaleType}
                onChange={(e) => setNewRubricForm((f) => ({ ...f, scaleType: e.target.value }))}
              >
                {Object.entries(SCALE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                Recommended: 1–5 Scale (best balance per research)
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewRubricDialog(false)}>
              Cancel
            </Button>
            <Button onClick={createRubricSet} disabled={isCreatingRubric || !newRubricForm.name.trim()}>
              {isCreatingRubric && <Loader2 className="h-4 w-4 animate-spin" />}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Inline metric form ────────────────────────────────────────────────────────

interface MetricFormProps {
  form: { name: string; description: string; weight: string; guidanceText: string };
  onChange: (f: { name: string; description: string; weight: string; guidanceText: string }) => void;
  onSubmit: () => void;
  onCancel: () => void;
  isSubmitting: boolean;
  label: string;
  compact?: boolean;
}

function MetricForm({ form, onChange, onSubmit, onCancel, isSubmitting, label, compact }: MetricFormProps) {
  return (
    <div className="border rounded-md p-3 bg-muted/10 space-y-2">
      <div className="flex gap-2">
        <Input
          placeholder="Metric name"
          value={form.name}
          onChange={(e) => onChange({ ...form, name: e.target.value })}
          className="flex-1"
          autoFocus
        />
        <Input
          placeholder="Weight"
          type="number"
          value={form.weight}
          onChange={(e) => onChange({ ...form, weight: e.target.value })}
          className="w-20"
          min={0}
          max={10}
          step={0.5}
        />
      </div>
      {!compact && (
        <>
          <Input
            placeholder="Description (optional)"
            value={form.description}
            onChange={(e) => onChange({ ...form, description: e.target.value })}
          />
          <Textarea
            placeholder="Scoring guidance (e.g. Score 1: completely wrong, 5: fully correct)"
            value={form.guidanceText}
            onChange={(e) => onChange({ ...form, guidanceText: e.target.value })}
            rows={2}
            className="text-xs"
          />
        </>
      )}
      {compact && (
        <Input
          placeholder="Description (optional)"
          value={form.description}
          onChange={(e) => onChange({ ...form, description: e.target.value })}
        />
      )}
      <div className="flex gap-2 justify-end">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          <X className="h-3.5 w-3.5" />
          Cancel
        </Button>
        <Button size="sm" onClick={onSubmit} disabled={isSubmitting || !form.name.trim()}>
          {isSubmitting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
          {label}
        </Button>
      </div>
    </div>
  );
}
